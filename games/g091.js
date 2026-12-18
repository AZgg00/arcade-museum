// g091 - 拉力俯视漂移 (Top-Down Rally Drift)
// Visual Style: 复古拉力赛涂装 (工业与科技) | Palette: ['#2f3e46', '#ef4444', '#facc15']

export default {
  id: 'g091',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#2f3e46';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const WORLD_W = 1000;
    const WORLD_H = 640;
    const TOTAL_LAPS = 3;

    // 3 handcrafted closed rally tracks (Catmull-Rom control points in 1000x640 space)
    const TRACKS = [
      {
        name: '蒙特卡洛发卡弯',
        tag: '柏油竞速',
        roadWidth: 84,
        roadColor: '#37464f',
        shoulderColor: '#52626b',
        bgColor: '#243138',
        grip: 7.4,
        skidColor: 'rgba(18, 22, 26, 0.42)',
        dustColor: 'rgba(226, 232, 240, 0.55)',
        aiSpeed: 245,
        pts: [
          [260, 520], [640, 525], [855, 470], [885, 315],
          [750, 220], [610, 310], [490, 235], [575, 115],
          [320, 105], [140, 175], [120, 345], [160, 480],
        ],
      },
      {
        name: '芬兰林间砂石道',
        tag: '砂石大漂移',
        roadWidth: 88,
        roadColor: '#7a6348',
        shoulderColor: '#5c4b37',
        bgColor: '#253830',
        grip: 5.0,
        skidColor: 'rgba(54, 38, 24, 0.46)',
        dustColor: 'rgba(218, 190, 140, 0.62)',
        aiSpeed: 235,
        pts: [
          [230, 535], [520, 540], [790, 505], [880, 385],
          [820, 210], [660, 115], [470, 155], [385, 295],
          [260, 145], [135, 190], [115, 375],
        ],
      },
      {
        name: '阿尔卑斯云端盘山',
        tag: '发卡组合弯',
        roadWidth: 78,
        roadColor: '#3a4954',
        shoulderColor: '#64748b',
        bgColor: '#2b363e',
        grip: 6.7,
        skidColor: 'rgba(15, 20, 25, 0.46)',
        dustColor: 'rgba(241, 245, 249, 0.52)',
        aiSpeed: 252,
        pts: [
          [240, 530], [720, 530], [880, 440], [835, 305],
          [645, 345], [580, 230], [820, 155], [700, 90],
          [370, 115], [150, 130], [125, 270], [295, 340], [135, 435],
        ],
      },
    ];

    // Offscreen baked track & persistent tire skid layer
    const trackCanvas = document.createElement('canvas');
    trackCanvas.width = WORLD_W;
    trackCanvas.height = WORLD_H;
    const tCtx = trackCanvas.getContext('2d');

    const skidCanvas = document.createElement('canvas');
    skidCanvas.width = WORLD_W;
    skidCanvas.height = WORLD_H;
    const sCtx = skidCanvas.getContext('2d');

    let trackIdx = 0;
    let spline = [];
    let state = 'ready'; // 'ready' | 'countdown' | 'playing' | 'won'
    let countdown = 3;
    let raceTime = 0;
    let lapStartTime = 0;
    let lap = 1;
    let bestLap = Infinity;
    let lapTimes = [];
    let lastSegIdx = 0;
    let progressFlags = [false, false, false];
    let particles = [];
    let driftScore = 0;

    const keys = new Set();
    const player = {
      x: 0, y: 0, vx: 0, vy: 0, angle: 0,
      steer: 0, boost: 0, boosting: 0, drifting: false, offroad: false,
      prevRL: null, prevRR: null,
    };
    const rival = {
      x: 0, y: 0, angle: 0, s: 0, lap: 1,
    };

    // Catmull-Rom closed spline sampler
    function buildSpline(pts, stepsPerSeg = 16) {
      const out = [];
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        for (let s = 0; s < stepsPerSeg; s++) {
          const t = s / stepsPerSeg;
          const t2 = t * t;
          const t3 = t2 * t;
          const x = 0.5 * (
            (2 * p1[0]) + (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
          );
          const y = 0.5 * (
            (2 * p1[1]) + (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
          );
          out.push({ x, y });
        }
      }
      // Compute tangent & normal
      for (let i = 0; i < out.length; i++) {
        const a = out[(i - 1 + out.length) % out.length];
        const b = out[(i + 1) % out.length];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        out[i].tx = dx / len;
        out[i].ty = dy / len;
        out[i].nx = -out[i].ty;
        out[i].ny = out[i].tx;
        out[i].ang = Math.atan2(dy, dx);
      }
      return out;
    }

    function nearestSplinePoint(x, y) {
      let bestI = 0;
      let bestD2 = Infinity;
      for (let i = 0; i < spline.length; i++) {
        const dx = x - spline[i].x;
        const dy = y - spline[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestI = i; }
      }
      return { idx: bestI, d: Math.sqrt(bestD2) };
    }

    function bakeTrack() {
      const tr = TRACKS[trackIdx];
      spline = buildSpline(tr.pts, 18);
      sCtx.clearRect(0, 0, WORLD_W, WORLD_H);

      const c = tCtx;
      c.fillStyle = tr.bgColor;
      c.fillRect(0, 0, WORLD_W, WORLD_H);

      // Subtle topo contour grid lines (industrial rally map aesthetic)
      c.strokeStyle = 'rgba(255,255,255,0.035)';
      c.lineWidth = 1;
      for (let x = 0; x <= WORLD_W; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, WORLD_H); c.stroke(); }
      for (let y = 0; y <= WORLD_H; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(WORLD_W, y); c.stroke(); }

      const tracePath = () => {
        c.beginPath();
        spline.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
        c.closePath();
      };

      // Outer gravel/curb runoff
      c.lineJoin = 'round';
      c.lineCap = 'round';
      tracePath();
      c.strokeStyle = tr.shoulderColor;
      c.lineWidth = tr.roadWidth + 24;
      c.stroke();

      // Red & white vintage rally apex curbing
      tracePath();
      c.strokeStyle = '#f8fafc';
      c.lineWidth = tr.roadWidth + 8;
      c.stroke();

      tracePath();
      c.strokeStyle = '#ef4444';
      c.lineWidth = tr.roadWidth + 8;
      c.setLineDash([16, 16]);
      c.stroke();
      c.setLineDash([]);

      // Main tarmac / gravel surface
      tracePath();
      c.strokeStyle = tr.roadColor;
      c.lineWidth = tr.roadWidth - 2;
      c.stroke();

      // Center racing guide dashes
      tracePath();
      c.strokeStyle = 'rgba(250, 204, 21, 0.28)';
      c.lineWidth = 2;
      c.setLineDash([14, 18]);
      c.stroke();
      c.setLineDash([]);

      // Start / Finish checkered line & yellow rally gantry
      const st = spline[0];
      c.save();
      c.translate(st.x, st.y);
      c.rotate(st.ang);
      const rw = tr.roadWidth * 0.5;
      const sq = 7;
      for (let row = -Math.floor(rw / sq); row < Math.ceil(rw / sq); row++) {
        for (let col = 0; col < 2; col++) {
          c.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#111827';
          c.fillRect(col * sq - sq, row * sq, sq, sq);
        }
      }
      // Yellow side pylons
      c.fillStyle = '#facc15';
      c.fillRect(-5, -rw - 12, 10, 10);
      c.fillRect(-5, rw + 2, 10, 10);
      c.restore();

      // Deterministic trees & rally banners safely outside the road
      let seed = (trackIdx + 1) * 9137;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < 65; i++) {
        const tx = 28 + rand() * (WORLD_W - 56);
        const ty = 28 + rand() * (WORLD_H - 56);
        if (nearestSplinePoint(tx, ty).d < tr.roadWidth * 0.85 + 22) continue;
        const r = 8 + rand() * 10;
        c.fillStyle = 'rgba(0,0,0,0.28)';
        c.beginPath();
        c.arc(tx + 4, ty + 4, r, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = trackIdx === 1 ? '#1e4d38' : '#1f3b34';
        c.beginPath();
        c.arc(tx, ty, r, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = trackIdx === 1 ? '#2e6f52' : '#2c5349';
        c.beginPath();
        c.arc(tx - 2, ty - 2, r * 0.62, 0, Math.PI * 2);
        c.fill();
      }
    }

    function resetCars() {
      const p0 = spline[spline.length - 5];
      const pR = spline[spline.length - 9];
      player.x = p0.x + p0.nx * 14;
      player.y = p0.y + p0.ny * 14;
      player.angle = p0.ang;
      player.vx = 0;
      player.vy = 0;
      player.steer = 0;
      player.boost = 25;
      player.boosting = 0;
      player.drifting = false;
      player.offroad = false;
      player.prevRL = null;
      player.prevRR = null;

      rival.s = spline.length - 9;
      rival.x = pR.x - pR.nx * 14;
      rival.y = pR.y - pR.ny * 14;
      rival.angle = pR.ang;
      rival.lap = 1;

      raceTime = 0;
      lapStartTime = 0;
      lap = 1;
      bestLap = Infinity;
      lapTimes = [];
      lastSegIdx = spline.length - 5;
      progressFlags = [false, false, false];
      particles = [];
      driftScore = 0;
    }

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      z-index:10; pointer-events:none; font-family:"SF Pro Display", "PingFang SC", system-ui, sans-serif;
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    function fmtTime(sec) {
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      const cs = Math.floor((sec % 1) * 100);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
    }

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing' || mode === 'countdown') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const best = ctx.getBestScore();
      const trackButtons = TRACKS.map((tr, i) => `
        <button data-track="${i}" style="
          padding:6px 11px; border-radius:6px; cursor:pointer; font-size:12px; font-weight:700;
          border:1.5px solid ${i === trackIdx ? '#facc15' : 'rgba(255,255,255,0.22)'};
          background:${i === trackIdx ? '#ef4444' : 'rgba(255,255,255,0.08)'};
          color:#f8fafc; transition:all .15s;
        ">${i + 1}. ${tr.name}</button>
      `).join('');

      const card = document.createElement('div');
      card.style.cssText = `
        background:rgba(30, 41, 47, 0.94); border:2px solid #facc15; border-radius:12px;
        padding:24px 28px; text-align:center; color:#f8fafc; max-width:460px; width:90%;
        box-shadow:0 16px 40px rgba(0,0,0,0.45);
      `;
      if (mode === 'ready') {
        card.innerHTML = `
          <div style="display:inline-block;background:#ef4444;color:#fff;padding:2px 10px;font-size:11px;font-weight:800;letter-spacing:2px;border-radius:3px;margin-bottom:8px;">GROUP-B RALLY · 3 LAPS</div>
          <h2 style="margin:0 0 8px;font-size:28px;letter-spacing:3px;color:#facc15;">拉力俯视漂移</h2>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.7;color:#cbd5e1;">
            <b>WASD / 方向键</b> 驾驶转向 · <b>空格</b> 手刹甩尾 · <b>Shift</b> 漂移氮气加速<br/>
            保持漂亮漂移角度积攒氮气，在 3 条复古赛道冲击最快三圈纪录！
          </p>
          <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-bottom:16px;">${trackButtons}</div>
          ${best > 0 ? `<div style="font-size:12px;color:#facc15;margin-bottom:12px;">历史最快三圈：${fmtTime(best)}</div>` : ''}
          <button id="g091-go" style="background:#facc15;color:#1e292f;border:none;border-radius:8px;padding:10px 30px;font-size:16px;font-weight:900;letter-spacing:2px;cursor:pointer;">发车起跑</button>
        `;
      } else {
        card.innerHTML = `
          <div style="display:inline-block;background:#facc15;color:#1e292f;padding:2px 10px;font-size:11px;font-weight:900;letter-spacing:2px;border-radius:3px;margin-bottom:8px;">FINISH · ${TRACKS[trackIdx].name}</div>
          <h2 style="margin:0 0 8px;font-size:30px;color:#f8fafc;font-family:monospace;">${fmtTime(raceTime)}</h2>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.8;color:#cbd5e1;">
            单圈最快：<b>${fmtTime(bestLap)}</b> &nbsp;|&nbsp; 漂移积分：<b>${Math.round(driftScore)}</b><br/>
            ${best > 0 ? `全赛道最佳纪录：<b>${fmtTime(Math.min(best, raceTime))}</b>` : ''}
          </p>
          <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-bottom:16px;">${trackButtons}</div>
          <button id="g091-go" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:10px 28px;font-size:15px;font-weight:800;letter-spacing:2px;cursor:pointer;">再冲一轮</button>
        `;
      }
      overlay.appendChild(card);
      card.querySelectorAll('[data-track]').forEach((btn) => {
        btn.onclick = () => {
          trackIdx = Number(btn.dataset.track);
          ctx.audio.sfx('click', 'retro');
          bakeTrack();
          resetCars();
          showOverlay(mode);
        };
      });
      card.querySelector('#g091-go').onclick = () => startRace();
    }

    function startRace() {
      bakeTrack();
      resetCars();
      state = 'countdown';
      countdown = 2.6;
      ctx.reportState('playing');
      showOverlay('countdown');
      ctx.audio.sfx('rim', 'retro');
    }

    // Input listeners
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      keys.add(e.code);
      if ((state === 'ready' || state === 'won') && (e.code === 'Enter' || e.code === 'Space')) {
        startRace();
      }
      if (state === 'ready' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        trackIdx = Number(e.code[5]) - 1;
        bakeTrack();
        resetCars();
        showOverlay('ready');
      }
    }, 'keydown');
    ctx.onKey((e) => keys.delete(e.code), 'keyup');

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
    });

    function spawnDust(x, y, vx, vy, color, size) {
      if (particles.length > 140) return;
      particles.push({ x, y, vx, vy, life: 0.45 + Math.random() * 0.3, maxLife: 0.7, color, size });
    }

    function updatePhysics(dt) {
      const tr = TRACKS[trackIdx];
      const throttle = (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0;
      const brake = (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0;
      const left = (keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0;
      const right = (keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0;
      const handbrake = keys.has('Space');
      const wantBoost = keys.has('ShiftLeft') || keys.has('ShiftRight');

      if (wantBoost && player.boost >= 32 && player.boosting <= 0) {
        player.boosting = 0.85;
        player.boost = Math.max(0, player.boost - 35);
        ctx.audio.sfx('laser', 'retro');
      }

      const cos = Math.cos(player.angle);
      const sin = Math.sin(player.angle);
      let vFwd = player.vx * cos + player.vy * sin;
      let vLat = -player.vx * sin + player.vy * cos;

      const near = nearestSplinePoint(player.x, player.y);
      player.offroad = near.d > tr.roadWidth * 0.54;

      // Steering sensitivity scales with speed
      const steerInput = right - left;
      player.steer = lerp(player.steer, steerInput, clamp(dt * 12, 0, 1));
      const speedFactor = clamp(Math.abs(vFwd) / 110, 0.25, 1.15);
      const turnDir = vFwd >= -5 ? 1 : -1;
      const turnRate = (handbrake ? 4.25 : 3.25) * speedFactor;
      player.angle += player.steer * turnRate * turnDir * dt;

      // Acceleration & Nitro
      const maxSpd = player.offroad ? 195 : (player.boosting > 0 ? 415 : 335);
      const accel = (player.boosting > 0 ? 470 : 320) * (player.offroad ? 0.68 : 1);
      if (throttle) vFwd += accel * dt;
      if (brake) vFwd -= (vFwd > 20 ? 390 : 175) * dt;
      if (player.boosting > 0) {
        player.boosting = Math.max(0, player.boosting - dt);
        vFwd += 210 * dt;
      }

      // Drag & rolling friction
      const drag = player.offroad ? 2.4 : (handbrake ? 1.4 : 0.72);
      vFwd -= vFwd * drag * dt;
      vFwd = clamp(vFwd, -105, maxSpd);

      // Lateral slip & drift grip
      const latGrip = handbrake ? 1.75 : (player.offroad ? 3.2 : tr.grip);
      vLat -= vLat * Math.min(1, latGrip * dt);

      // Reconstruct world velocity
      const c2 = Math.cos(player.angle);
      const s2 = Math.sin(player.angle);
      player.vx = vFwd * c2 - vLat * s2;
      player.vy = vFwd * s2 + vLat * c2;
      player.x += player.vx * dt;
      player.y += player.vy * dt;

      // World boundary bounce
      if (player.x < 22 || player.x > WORLD_W - 22) {
        player.x = clamp(player.x, 22, WORLD_W - 22);
        player.vx *= -0.45;
        ctx.audio.sfx('hit', 'wood');
      }
      if (player.y < 22 || player.y > WORLD_H - 22) {
        player.y = clamp(player.y, 22, WORLD_H - 22);
        player.vy *= -0.45;
        ctx.audio.sfx('hit', 'wood');
      }

      // Drift detection, tire marks & boost gain
      const slipMag = Math.abs(vLat);
      player.drifting = (slipMag > 42 && Math.abs(vFwd) > 75) || (handbrake && Math.abs(vFwd) > 95);
      const rearX = player.x - c2 * 11;
      const rearY = player.y - s2 * 11;
      const rl = { x: rearX - s2 * 6.5, y: rearY + c2 * 6.5 };
      const rr = { x: rearX + s2 * 6.5, y: rearY - c2 * 6.5 };

      if (player.drifting) {
        if (!player.offroad) {
          player.boost = Math.min(100, player.boost + dt * (18 + slipMag * 0.14));
          driftScore += dt * slipMag * 0.6;
        }
        if (player.prevRL && dist(player.prevRL.x, player.prevRL.y, rl.x, rl.y) < 35) {
          sCtx.strokeStyle = player.offroad ? 'rgba(42,30,18,0.45)' : tr.skidColor;
          sCtx.lineWidth = 3.2;
          sCtx.beginPath();
          sCtx.moveTo(player.prevRL.x, player.prevRL.y);
          sCtx.lineTo(rl.x, rl.y);
          sCtx.moveTo(player.prevRR.x, player.prevRR.y);
          sCtx.lineTo(rr.x, rr.y);
          sCtx.stroke();
        }
        spawnDust(rl.x, rl.y, -player.vx * 0.15 + (Math.random() - 0.5) * 28, -player.vy * 0.15 + (Math.random() - 0.5) * 28, tr.dustColor, 4 + Math.random() * 4);
        spawnDust(rr.x, rr.y, -player.vx * 0.15 + (Math.random() - 0.5) * 28, -player.vy * 0.15 + (Math.random() - 0.5) * 28, tr.dustColor, 4 + Math.random() * 4);
      }
      if (player.boosting > 0) {
        spawnDust(rearX, rearY, -c2 * 95 + (Math.random() - 0.5) * 25, -s2 * 95 + (Math.random() - 0.5) * 25, '#facc15', 5);
      }
      player.prevRL = rl;
      player.prevRR = rr;

      // Checkpoint & lap logic
      const seg = near.idx;
      const n = spline.length;
      const frac = seg / n;
      if (frac > 0.22 && frac < 0.36) progressFlags[0] = true;
      if (frac > 0.48 && frac < 0.64) progressFlags[1] = true;
      if (frac > 0.74 && frac < 0.90) progressFlags[2] = true;

      if (lastSegIdx > n * 0.82 && seg < n * 0.18 && progressFlags[0] && progressFlags[1] && progressFlags[2]) {
        const thisLap = raceTime - lapStartTime;
        lapTimes.push(thisLap);
        bestLap = Math.min(bestLap, thisLap);
        lapStartTime = raceTime;
        progressFlags = [false, false, false];
        if (lap >= TOTAL_LAPS) {
          state = 'won';
          const finalSec = Math.round(raceTime * 100) / 100;
          ctx.reportScore(finalSec, { lowerIsBetter: true });
          ctx.reportState('won');
          ctx.audio.sfx('win', 'retro');
          showOverlay('won');
        } else {
          lap++;
          ctx.audio.sfx('coin', 'retro');
        }
      }
      lastSegIdx = seg;

      // Update AI rival rally car
      const curPt = spline[Math.floor(rival.s) % n];
      const aheadPt = spline[(Math.floor(rival.s) + 8) % n];
      const curveTurn = Math.abs(Math.atan2(
        curPt.tx * aheadPt.ty - curPt.ty * aheadPt.tx,
        curPt.tx * aheadPt.tx + curPt.ty * aheadPt.ty
      ));
      const aiSpd = tr.aiSpeed * (1 - clamp(curveTurn * 0.52, 0, 0.38));
      const segLen = dist(curPt.x, curPt.y, spline[(Math.floor(rival.s) + 1) % n].x, spline[(Math.floor(rival.s) + 1) % n].y) || 12;
      rival.s = (rival.s + (aiSpd * dt) / segLen) % n;
      const rPt = spline[Math.floor(rival.s)];
      const targetX = rPt.x - rPt.nx * 12;
      const targetY = rPt.y - rPt.ny * 12;
      rival.x = lerp(rival.x, targetX, clamp(dt * 10, 0, 1));
      rival.y = lerp(rival.y, targetY, clamp(dt * 10, 0, 1));
      rival.angle = rPt.ang;
    }

    function drawRallyCar(x, y, ang, primary, stripe, num, boosting) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      // Drop shadow
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(-13, -6, 28, 16);
      // Tires
      g.fillStyle = '#111827';
      g.fillRect(5, -9.5, 7, 3);
      g.fillRect(5, 6.5, 7, 3);
      g.fillRect(-12, -9.5, 7, 3);
      g.fillRect(-12, 6.5, 7, 3);
      // Body
      g.fillStyle = primary;
      g.beginPath();
      g.roundRect(-15, -8, 30, 16, 4);
      g.fill();
      // Racing livery stripes
      g.fillStyle = stripe;
      g.fillRect(-15, -2.5, 30, 5);
      // Cabin windshield
      g.fillStyle = '#1e293b';
      g.fillRect(-5, -6, 11, 12);
      g.fillStyle = 'rgba(186,230,253,0.45)';
      g.fillRect(1, -5, 4, 10);
      // Rear spoiler
      g.fillStyle = '#111827';
      g.fillRect(-16, -8.5, 3, 17);
      // Headlight cones
      g.fillStyle = 'rgba(254, 240, 138, 0.22)';
      g.beginPath();
      g.moveTo(15, -5); g.lineTo(44, -14); g.lineTo(44, 14); g.lineTo(15, 5);
      g.closePath();
      g.fill();
      // Number badge
      g.fillStyle = '#f8fafc';
      g.fillRect(-4, -3.5, 7, 7);
      g.fillStyle = '#111827';
      g.font = 'bold 6px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(num, -0.5, 0.5);
      if (boosting > 0) {
        g.fillStyle = '#facc15';
        g.beginPath();
        g.moveTo(-16, -3); g.lineTo(-27 - Math.random() * 6, 0); g.lineTo(-16, 3);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    function render() {
      g.fillStyle = TRACKS[trackIdx].bgColor;
      g.fillRect(0, 0, W, H);

      const scale = Math.min(W / WORLD_W, H / WORLD_H);
      const ox = (W - WORLD_W * scale) * 0.5;
      const oy = (H - WORLD_H * scale) * 0.5;

      g.save();
      g.translate(ox, oy);
      g.scale(scale, scale);

      g.drawImage(trackCanvas, 0, 0);
      g.drawImage(skidCanvas, 0, 0);

      // Dust & smoke particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size * (1.3 - p.life / p.maxLife * 0.5), 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Rival & Player cars
      drawRallyCar(rival.x, rival.y, rival.angle, '#e2e8f0', '#0284c7', '02', 0);
      drawRallyCar(player.x, player.y, player.angle, '#ef4444', '#facc15', '01', player.boosting);

      g.restore();

      // In-canvas Rally Telemetry HUD
      const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * 0.55);
      g.save();
      g.fillStyle = 'rgba(20, 29, 34, 0.84)';
      g.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(12, 12, 224, 58, 8);
      g.fill();
      g.stroke();

      g.fillStyle = '#facc15';
      g.font = '700 13px "SF Pro Display", "PingFang SC", sans-serif';
      g.fillText(`${TRACKS[trackIdx].name} · 圈 ${lap}/${TOTAL_LAPS}`, 22, 31);
      g.fillStyle = '#f8fafc';
      g.font = '700 16px monospace';
      g.fillText(`${fmtTime(raceTime)}  ${String(speedKmh).padStart(3, ' ')} km/h`, 22, 55);

      // Nitro Gauge bottom-left
      const gw = 160;
      g.fillStyle = 'rgba(20, 29, 34, 0.84)';
      g.beginPath();
      g.roundRect(12, H - 44, gw + 20, 32, 8);
      g.fill();
      g.fillStyle = '#cbd5e1';
      g.font = '700 11px sans-serif';
      g.fillText(player.boost >= 32 ? '氮气就绪 [Shift]' : '漂移蓄能', 22, H - 28);
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.fillRect(22, H - 22, gw, 7);
      g.fillStyle = player.boost >= 32 ? '#facc15' : '#ef4444';
      g.fillRect(22, H - 22, gw * (player.boost / 100), 7);

      // Countdown Lights
      if (state === 'countdown') {
        const n = Math.ceil(countdown);
        g.fillStyle = 'rgba(15,23,28,0.72)';
        g.beginPath();
        g.roundRect(W * 0.5 - 70, H * 0.5 - 48, 140, 96, 14);
        g.fill();
        g.fillStyle = n <= 1 ? '#facc15' : '#ef4444';
        g.font = '900 54px monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(n > 0 ? String(n) : 'GO!', W * 0.5, H * 0.5);
      }
      g.restore();
    }

    bakeTrack();
    resetCars();
    showOverlay('ready');
    ctx.setHudInfo('拉力俯视漂移 · 选择赛道起跑');

    ctx.raf((dt) => {
      if (state === 'countdown') {
        const prev = Math.ceil(countdown);
        countdown -= dt;
        const cur = Math.ceil(countdown);
        if (cur !== prev && cur > 0) ctx.audio.sfx('rim', 'retro');
        if (countdown <= 0) {
          state = 'playing';
          ctx.audio.sfx('bell', 'retro');
        }
      } else if (state === 'playing') {
        raceTime += dt;
        updatePhysics(dt);
        ctx.setHudInfo(`${TRACKS[trackIdx].name} · 圈 ${lap}/${TOTAL_LAPS} · ${fmtTime(raceTime)}`);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      render();
    });

    return {
      restart() { startRace(); },
      destroy() {},
    };
  },
};
