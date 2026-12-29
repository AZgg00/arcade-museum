// p008 (#116) - 双人草坪节拍拔河 (2P Rhythm Tug-of-War)
// Visual Style: 复古校运会绿白草坪 (自然与水彩)
// Palette: ['#dcfce7', '#dc2626', '#2563eb']

export default {
  id: 'p008',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#dcfce7';

    const surface = createHiDPICanvas(container);
    const { ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_DISPLAY = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    const FONT_MONO = '"SF Mono", "Menlo", "Consolas", monospace';

    const P1_RED = '#dc2626';
    const P1_SOFT = '#fee2e2';
    const P2_BLUE = '#2563eb';
    const P2_SOFT = '#dbeafe';
    const GOLD = '#f59e0b';
    const GOLD_LIGHT = '#fef08a';
    const INK = '#14532d';
    const TARGET_WINS = 3; // BO5: first to 3

    // DOM overlay for Start & Victory screens
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:12; font-family:${FONT_DISPLAY};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Decorative grass tufts & clouds
    const grassBlades = Array.from({ length: 72 }, () => ({
      rx: Math.random(),
      ry: 0.24 + Math.random() * 0.56,
      h: 6 + Math.random() * 7,
      lean: (Math.random() - 0.5) * 6,
      phase: Math.random() * Math.PI * 2,
    }));

    const clouds = Array.from({ length: 5 }, (_, i) => ({
      rx: i * 0.23 + 0.05,
      ry: 0.05 + (i % 2) * 0.045,
      s: 0.75 + (i % 3) * 0.22,
      spd: 0.006 + (i % 3) * 0.003,
    }));

    // Match state
    let state = 'ready'; // 'ready' | 'countdown' | 'playing' | 'roundEnd' | 'gameover'
    let roundNum = 1;
    let p1Wins = 0;
    let p2Wins = 0;
    let winner = 0;
    let countdownTimer = 0;
    let roundEndTimer = 0;
    let lastRoundWinner = 0;

    // Rope physics: -1 (P1 wins) to +1 (P2 wins)
    let ropePos = 0;
    let ropeVel = 0;
    let ropeWave = 0;
    let ropeWaveAmp = 0;

    // Juice
    let shake = 0;
    let hitStop = 0;
    let flashColor = '#ffffff';
    let flashAlpha = 0;
    let particles = [];
    let floatTexts = [];
    let confetti = [];

    function createPlayer(id) {
      return {
        id,
        cursor: Math.random() * 0.6 + 0.2,
        dir: id === 1 ? 1 : -1,
        speed: 1.25,
        targetCenter: 0.5,
        perfectHalf: 0.068,
        goodHalf: 0.165,
        combo: 0,
        maxCombo: 0,
        perfects: 0,
        goods: 0,
        slips: 0,
        fever: 0, // >0 shows burst aura
        slipTimer: 0,
        pullAnim: 0,
        lockTimer: 0,
        hitFlash: 0,
        hitRingColor: GOLD,
        lastGrade: '',
        lastGradeTimer: 0,
      };
    }

    let p1 = createPlayer(1);
    let p2 = createPlayer(2);

    function syncHud() {
      ctx.setHudInfo(`P1 ${p1Wins} : ${p2Wins} P2`);
      ctx.reportScore(Math.max(p1Wins, p2Wins));
    }

    function spawnParticles(x, y, color, count = 14, speed = 200, upBias = 80) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.75);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - upBias,
          size: 3 + Math.random() * 4,
          color,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          life: 0.4 + Math.random() * 0.4,
          maxLife: 0.8,
        });
      }
    }

    function spawnFloat(x, y, text, color, scale = 1) {
      floatTexts.push({
        x,
        y,
        vy: -58,
        text,
        color,
        scale,
        life: 0.95,
        maxLife: 0.95,
      });
    }

    function spawnConfetti(count = 70) {
      const cols = [P1_RED, P2_BLUE, '#facc15', '#22c55e', '#ffffff', '#fb923c'];
      for (let i = 0; i < count; i++) {
        confetti.push({
          x: Math.random() * W,
          y: -20 - Math.random() * 140,
          vx: (Math.random() - 0.5) * 90,
          vy: 90 + Math.random() * 160,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          color: cols[i % cols.length],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          life: 2.8 + Math.random() * 1.4,
        });
      }
    }

    function resetRound() {
      ropePos = 0;
      ropeVel = 0;
      ropeWaveAmp = 0;
      [p1, p2].forEach((pl, idx) => {
        pl.cursor = idx === 0 ? 0.15 : 0.85;
        pl.dir = idx === 0 ? 1 : -1;
        pl.speed = 1.22 + (roundNum - 1) * 0.08;
        pl.targetCenter = 0.5;
        pl.perfectHalf = 0.068;
        pl.goodHalf = 0.165;
        pl.combo = 0;
        pl.fever = 0;
        pl.slipTimer = 0;
        pl.pullAnim = 0;
        pl.lockTimer = 0;
        pl.hitFlash = 0;
        pl.lastGrade = '';
        pl.lastGradeTimer = 0;
      });
      state = 'countdown';
      countdownTimer = 1.35;
      ctx.audio.playTone(440, 0.09, 'triangle', 0.25);
    }

    function startMatch() {
      p1Wins = 0;
      p2Wins = 0;
      roundNum = 1;
      winner = 0;
      lastRoundWinner = 0;
      particles = [];
      floatTexts = [];
      confetti = [];
      p1 = createPlayer(1);
      p2 = createPlayer(2);
      overlay.innerHTML = '';
      overlay.style.pointerEvents = 'none';
      syncHud();
      ctx.reportState('playing');
      resetRound();
    }

    function showReadyOverlay() {
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = `
        <div style="
          background:rgba(254,252,243,0.96); border:3px solid #15803d; border-radius:18px;
          padding:24px 30px; max-width:500px; width:90%; text-align:center;
          box-shadow:0 16px 40px rgba(20,83,45,0.22), inset 0 0 0 3px #dcfce7;
          color:#14532d;
        ">
          <div style="display:inline-block; background:#15803d; color:#fefce8; font-size:12px; font-weight:700; letter-spacing:2px; padding:4px 12px; border-radius:99px; margin-bottom:10px;">
            校运会双人对抗 · BO5 五局三胜
          </div>
          <h2 style="margin:0 0 8px; font-size:28px; font-weight:900; letter-spacing:1px;">双人草坪节拍拔河</h2>
          <p style="margin:0 0 18px; font-size:14px; color:#166534; line-height:1.6;">
            指针滑过<strong style="color:#b45309;">金色甜心区</strong>瞬间卡点发力！<br/>
            3连完美触发<strong>爆发猛拽</strong>，按偏则会<strong>脚滑倒退</strong>！
          </p>
          <div style="display:flex; gap:12px; justify-content:center; margin-bottom:20px;">
            <div style="flex:1; background:#fef2f2; border:2px solid #dc2626; border-radius:12px; padding:10px 12px;">
              <div style="font-weight:900; color:#dc2626; font-size:15px;">红队 P1</div>
              <div style="margin-top:6px; display:flex; gap:6px; justify-content:center; align-items:center;">
                <kbd style="background:#dc2626; color:#fff; padding:3px 9px; border-radius:6px; font-size:13px; font-weight:700; box-shadow:0 2px 0 #991b1b;">空格</kbd>
                <span style="font-size:12px; color:#7f1d1d;">或</span>
                <kbd style="background:#dc2626; color:#fff; padding:3px 9px; border-radius:6px; font-size:13px; font-weight:700; box-shadow:0 2px 0 #991b1b;">F</kbd>
              </div>
            </div>
            <div style="flex:1; background:#eff6ff; border:2px solid #2563eb; border-radius:12px; padding:10px 12px;">
              <div style="font-weight:900; color:#2563eb; font-size:15px;">蓝队 P2</div>
              <div style="margin-top:6px; display:flex; gap:6px; justify-content:center; align-items:center;">
                <kbd style="background:#2563eb; color:#fff; padding:3px 9px; border-radius:6px; font-size:13px; font-weight:700; box-shadow:0 2px 0 #1e40af;">回车</kbd>
                <span style="font-size:12px; color:#1e3a8a;">或</span>
                <kbd style="background:#2563eb; color:#fff; padding:3px 9px; border-radius:6px; font-size:13px; font-weight:700; box-shadow:0 2px 0 #1e40af;">L</kbd>
              </div>
            </div>
          </div>
          <button id="p008-start" style="
            background:linear-gradient(180deg, #16a34a, #15803d); color:#fff; border:none;
            border-radius:12px; padding:12px 34px; font-size:17px; font-weight:800;
            cursor:pointer; box-shadow:0 4px 0 #14532d; letter-spacing:1px;
          ">吹哨开赛！</button>
        </div>
      `;
      const btn = overlay.querySelector('#p008-start');
      if (btn) btn.addEventListener('click', startMatch);
    }

    function showVictoryOverlay() {
      const isP1 = winner === 1;
      const winColor = isP1 ? P1_RED : P2_BLUE;
      const winName = isP1 ? '红队 P1 夺冠！' : '蓝队 P2 夺冠！';
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = `
        <div style="
          background:rgba(254,252,243,0.97); border:4px solid ${winColor}; border-radius:20px;
          padding:24px 30px; max-width:480px; width:90%; text-align:center;
          box-shadow:0 20px 50px rgba(0,0,0,0.28); color:#14532d;
        ">
          <div style="font-size:13px; font-weight:800; letter-spacing:2px; color:${winColor}; margin-bottom:4px;">
            校运会拔河总冠军
          </div>
          <h2 style="margin:0 0 8px; font-size:32px; font-weight:900; color:${winColor};">${winName}</h2>
          <div style="font-size:28px; font-weight:900; font-family:${FONT_MONO}; margin-bottom:14px;">
            <span style="color:${P1_RED};">P1 ${p1Wins}</span>
            <span style="color:#64748b; margin:0 10px;">:</span>
            <span style="color:${P2_BLUE};">${p2Wins} P2</span>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:18px; font-size:13px;">
            <div style="background:#fef2f2; border:1.5px solid #fca5a5; border-radius:10px; padding:10px;">
              <div style="font-weight:800; color:${P1_RED}; margin-bottom:4px;">红队战报</div>
              <div>金心完美：<b>${p1.perfects}</b></div>
              <div>最高连击：<b>${p1.maxCombo}</b> · 脚滑：<b>${p1.slips}</b></div>
            </div>
            <div style="background:#eff6ff; border:1.5px solid #93c5fd; border-radius:10px; padding:10px;">
              <div style="font-weight:800; color:${P2_BLUE}; margin-bottom:4px;">蓝队战报</div>
              <div>金心完美：<b>${p2.perfects}</b></div>
              <div>最高连击：<b>${p2.maxCombo}</b> · 脚滑：<b>${p2.slips}</b></div>
            </div>
          </div>
          <button id="p008-rematch" style="
            background:${winColor}; color:#fff; border:none; border-radius:12px;
            padding:12px 32px; font-size:16px; font-weight:800; cursor:pointer;
            box-shadow:0 4px 0 rgba(0,0,0,0.28);
          ">再来一局 (Rematch)</button>
        </div>
      `;
      const btn = overlay.querySelector('#p008-rematch');
      if (btn) btn.addEventListener('click', startMatch);
    }

    function getBarLayout(playerId) {
      const barW = clamp(W * 0.37, 170, 340);
      const barH = 26;
      const y = H - 68;
      const x = playerId === 1 ? W * 0.26 - barW * 0.5 : W * 0.74 - barW * 0.5;
      return { x, y, w: barW, h: barH };
    }

    function triggerPull(pl) {
      if (state !== 'playing') return;
      if (pl.slipTimer > 0 || pl.lockTimer > 0) return;

      const d = Math.abs(pl.cursor - pl.targetCenter);
      const dirSign = pl.id === 1 ? -1 : 1; // P1 pulls left (-), P2 pulls right (+)
      const bar = getBarLayout(pl.id);
      const hitX = bar.x + pl.cursor * bar.w;
      const hitY = bar.y + bar.h * 0.5;
      const teamX = W * 0.5 + ropePos * (W * 0.25) + dirSign * clamp(W * 0.16, 95, 165);
      const fieldY = H * 0.52;

      pl.lockTimer = 0.13;

      if (d <= pl.perfectHalf) {
        // PERFECT gold heart hit
        pl.combo += 1;
        pl.perfects += 1;
        if (pl.combo > pl.maxCombo) pl.maxCombo = pl.combo;
        const isBurst = pl.combo >= 3;
        const force = isBurst ? 0.58 : 0.36;
        ropeVel += dirSign * force;
        ropePos = clamp(ropePos + dirSign * (isBurst ? 0.085 : 0.055), -1.05, 1.05);
        ropeWaveAmp = isBurst ? 13 : 8;
        pl.pullAnim = 1;
        pl.hitFlash = 1;
        pl.hitRingColor = GOLD;
        pl.lastGrade = isBurst ? `爆发拽动 x${pl.combo}!` : '金心完美!';
        pl.lastGradeTimer = 0.75;

        if (isBurst) {
          pl.fever = 1.0;
          hitStop = 0.045;
          shake = 10;
          flashColor = GOLD_LIGHT;
          flashAlpha = 0.22;
          ctx.audio.sfx('bell');
          ctx.audio.playTone(523.25 + Math.min(pl.combo, 8) * 55, 0.18, 'triangle', 0.35);
          spawnParticles(hitX, hitY, '#facc15', 22, 240, 90);
          spawnParticles(teamX, fieldY + 26, '#86efac', 14, 190, 110);
          spawnFloat(hitX, bar.y - 16, `🔥 爆发连击 x${pl.combo}!`, '#d97706', 1.25);
        } else {
          shake = 5;
          ctx.audio.sfx('drum');
          ctx.audio.playTone(580 + pl.combo * 60, 0.12, 'triangle', 0.28);
          spawnParticles(hitX, hitY, GOLD, 14, 180, 70);
          spawnParticles(teamX, fieldY + 26, '#bbf7d0', 9, 130, 80);
          spawnFloat(hitX, bar.y - 14, '金心完美!', '#b45309', 1.08);
        }

        // Shift target gently and slightly increase tempo for exciting rhythm escalation
        pl.targetCenter = clamp(0.32 + Math.random() * 0.36, 0.28, 0.72);
        pl.speed = clamp(1.22 + (roundNum - 1) * 0.08 + Math.min(pl.combo, 6) * 0.075, 1.15, 1.85);
      } else if (d <= pl.goodHalf) {
        // GOOD hit
        pl.goods += 1;
        pl.combo = Math.max(1, pl.combo);
        ropeVel += dirSign * 0.21;
        ropePos = clamp(ropePos + dirSign * 0.028, -1.05, 1.05);
        ropeWaveAmp = Math.max(ropeWaveAmp, 4.5);
        pl.pullAnim = 0.72;
        pl.hitFlash = 0.7;
        pl.hitRingColor = '#22c55e';
        pl.lastGrade = '发力精准';
        pl.lastGradeTimer = 0.55;
        ctx.audio.sfx('rim');
        spawnParticles(hitX, hitY, '#22c55e', 8, 130, 50);
        spawnFloat(hitX, bar.y - 12, '精准发力', '#15803d', 0.95);
        pl.targetCenter = clamp(0.34 + Math.random() * 0.32, 0.3, 0.7);
      } else {
        // MISS -> SLIP backward!
        pl.slips += 1;
        pl.combo = 0;
        pl.fever = 0;
        pl.slipTimer = 0.42;
        pl.hitFlash = 0.9;
        pl.hitRingColor = '#ef4444';
        pl.lastGrade = '脚滑倒退!';
        pl.lastGradeTimer = 0.75;
        // Yields rope toward opponent
        ropeVel -= dirSign * 0.24;
        ropePos = clamp(ropePos - dirSign * 0.042, -1.05, 1.05);
        shake = 6;
        ctx.audio.playTone(190, 0.16, 'sawtooth', 0.24, 95);
        ctx.audio.playNoise(0.08, 0.22, 600, 2600);
        spawnParticles(teamX, fieldY + 28, '#fef3c7', 12, 140, 60);
        spawnFloat(hitX, bar.y - 14, '💦 脚滑倒退!', '#dc2626', 1.05);
        pl.speed = Math.max(1.18, pl.speed - 0.15);
      }
    }

    function finishRound(roundWinner) {
      lastRoundWinner = roundWinner;
      if (roundWinner === 1) p1Wins += 1;
      else p2Wins += 1;
      syncHud();

      shake = 14;
      flashColor = roundWinner === 1 ? P1_RED : P2_BLUE;
      flashAlpha = 0.28;
      spawnConfetti(55);

      if (p1Wins >= TARGET_WINS || p2Wins >= TARGET_WINS) {
        winner = p1Wins >= TARGET_WINS ? 1 : 2;
        state = 'gameover';
        ctx.audio.sfx('win');
        ctx.reportState('won');
        spawnConfetti(110);
        showVictoryOverlay();
      } else {
        state = 'roundEnd';
        roundEndTimer = 1.65;
        ctx.audio.sfx('score');
        ctx.audio.sfx('bell');
      }
    }

    // Simultaneous 2P keyboard handling (case-insensitive + code-based for IME/CapsLock safety)
    ctx.onKey((e) => {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (e.repeat) return;

      const isP1 = code === 'Space' || code === 'KeyF' || key === ' ' || key === 'f';
      const isP2 = code === 'Enter' || code === 'NumpadEnter' || code === 'KeyL' || key === 'enter' || key === 'l';

      if (state === 'ready') {
        if (isP1 || isP2) startMatch();
        return;
      }
      if (state === 'gameover') {
        if (code === 'KeyR' || key === 'r') startMatch();
        return;
      }
      if (state === 'playing') {
        if (isP1) triggerPull(p1);
        if (isP2) triggerPull(p2);
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // --- Drawing Helpers ---
    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    function drawLawnField(t) {
      // Sky band (retro school field horizon)
      const horizonY = H * 0.21;
      const sky = g.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, '#bae6fd');
      sky.addColorStop(1, '#ecfdf5');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, horizonY);

      // Soft drifting clouds
      g.fillStyle = 'rgba(255,255,255,0.78)';
      for (const c of clouds) {
        const cx = ((c.rx + t * c.spd) % 1.2 - 0.1) * W;
        const cy = c.ry * H;
        const r = 18 * c.s;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.arc(cx + r * 0.9, cy - r * 0.2, r * 0.8, 0, Math.PI * 2);
        g.arc(cx + r * 1.7, cy + r * 0.08, r * 0.72, 0, Math.PI * 2);
        g.fill();
      }

      // Distant trees / school hedgerow
      g.fillStyle = '#86efac';
      for (let x = -20; x < W + 40; x += 48) {
        const rad = 22 + Math.sin(x * 0.07) * 6;
        g.beginPath();
        g.arc(x, horizonY + 2, rad, Math.PI, 0);
        g.fill();
      }

      // Mowed retro lawn alternating stripes
      const stripeCount = 12;
      const stripeW = W / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        g.fillStyle = i % 2 === 0 ? '#dcfce7' : '#bbf7d0';
        g.fillRect(i * stripeW, horizonY, stripeW + 1, H - horizonY);
      }

      // Subtle watercolor sunlight radial wash
      const sunWash = g.createRadialGradient(W * 0.5, horizonY, 20, W * 0.5, H * 0.55, Math.max(W, H) * 0.72);
      sunWash.addColorStop(0, 'rgba(254, 249, 195, 0.32)');
      sunWash.addColorStop(1, 'rgba(21, 128, 61, 0.08)');
      g.fillStyle = sunWash;
      g.fillRect(0, horizonY, W, H - horizonY);

      // Swaying watercolor grass blades
      g.strokeStyle = 'rgba(22, 101, 52, 0.24)';
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      for (const b of grassBlades) {
        const bx = b.rx * W;
        const by = b.ry * H;
        const sway = Math.sin(t * 2.2 + b.phase) * 2.5;
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + b.lean * 0.5, by - b.h * 0.6, bx + b.lean + sway, by - b.h);
        g.stroke();
      }

      // Chalk sports field markings
      const fieldY = H * 0.53;
      const span = clamp(W * 0.23, 125, 220);

      // Horizontal chalk lane borders
      g.save();
      g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      g.lineWidth = 4;
      g.setLineDash([12, 8]);
      g.beginPath();
      g.moveTo(W * 0.06, fieldY - 56);
      g.lineTo(W * 0.94, fieldY - 56);
      g.moveTo(W * 0.06, fieldY + 56);
      g.lineTo(W * 0.94, fieldY + 56);
      g.stroke();
      g.setLineDash([]);

      // Center chalk circle & line
      g.strokeStyle = 'rgba(255,255,255,0.92)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(W * 0.5, fieldY, 44, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(W * 0.5, fieldY - 62);
      g.lineTo(W * 0.5, fieldY + 62);
      g.stroke();

      // P1 Win Chalk Line (Left) & P2 Win Chalk Line (Right)
      const leftWinX = W * 0.5 - span;
      const rightWinX = W * 0.5 + span;

      // Red victory chalk line
      g.strokeStyle = P1_RED;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(leftWinX, fieldY - 60);
      g.lineTo(leftWinX, fieldY + 60);
      g.stroke();

      // Blue victory chalk line
      g.strokeStyle = P2_BLUE;
      g.beginPath();
      g.moveTo(rightWinX, fieldY - 60);
      g.lineTo(rightWinX, fieldY + 60);
      g.stroke();

      // Little triangular corner flags on win lines
      drawFlag(leftWinX, fieldY - 60, P1_RED, '红胜线');
      drawFlag(rightWinX, fieldY - 60, P2_BLUE, '蓝胜线');
      g.restore();

      // Festive sports-day bunting across top
      drawBunting(t, horizonY);
    }

    function drawFlag(x, y, color, label) {
      g.save();
      g.strokeStyle = '#78350f';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, y + 4);
      g.lineTo(x, y - 28);
      g.stroke();

      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x, y - 28);
      g.lineTo(x + (color === P1_RED ? -22 : 22), y - 20);
      g.lineTo(x, y - 12);
      g.closePath();
      g.fill();

      g.font = `700 11px ${FONT_DISPLAY}`;
      g.fillStyle = color;
      g.textAlign = 'center';
      g.fillText(label, x, y + 138);
      g.restore();
    }

    function drawBunting(t, horizonY) {
      const colors = [P1_RED, '#ffffff', P2_BLUE, '#facc15', '#22c55e'];
      const count = Math.max(10, Math.floor(W / 54));
      g.save();
      g.strokeStyle = 'rgba(120, 53, 15, 0.45)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, 12);
      g.quadraticCurveTo(W * 0.5, horizonY * 0.44, W, 12);
      g.stroke();

      for (let i = 1; i < count; i++) {
        const u = i / count;
        const x = u * W;
        const sag = 4 * u * (1 - u) * (horizonY * 0.44 - 12);
        const y = 12 + sag;
        const flutter = Math.sin(t * 4.2 + i * 0.9) * 3;
        g.fillStyle = colors[i % colors.length];
        g.beginPath();
        g.moveTo(x - 10, y);
        g.lineTo(x + 10, y);
        g.lineTo(x + flutter, y + 18);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    function drawAthlete(x, y, side, idx, pullAnim, slipTimer, fever, t) {
      // side: -1 = P1 (left, facing right, leaning left), +1 = P2 (right, facing left, leaning right)
      const isP1 = side === -1;
      const jersey = isP1 ? P1_RED : P2_BLUE;
      const shorts = isP1 ? '#7f1d1d' : '#1e3a8a';
      const slipTilt = slipTimer > 0 ? -side * 0.34 : 0;
      const lean = side * (0.22 + pullAnim * 0.24) + slipTilt;
      const bounce = slipTimer > 0 ? Math.sin(t * 36) * 2.5 : Math.abs(Math.sin(t * 6 + idx)) * (1 + pullAnim * 2.5);

      g.save();
      g.translate(x, y);

      // Ground shadow
      g.fillStyle = 'rgba(20, 83, 45, 0.22)';
      g.beginPath();
      g.ellipse(0, 28, 17, 6, 0, 0, Math.PI * 2);
      g.fill();

      // Fever golden aura
      if (fever > 0.05) {
        g.fillStyle = `rgba(250, 204, 21, ${0.26 * fever})`;
        g.beginPath();
        g.arc(0, 0, 32 + Math.sin(t * 20) * 4, 0, Math.PI * 2);
        g.fill();
      }

      // Legs
      g.strokeStyle = '#fed7aa';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-4, 8);
      g.lineTo(-side * 12, 24);
      g.moveTo(4, 8);
      g.lineTo(side * 10, 25);
      g.stroke();

      // White sneakers
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(-side * 13, 26, 7, 4, 0, 0, Math.PI * 2);
      g.ellipse(side * 11, 26, 7, 4, 0, 0, Math.PI * 2);
      g.fill();

      // Torso (leaning)
      g.translate(0, 8 - bounce);
      g.rotate(lean);

      // Shorts
      g.fillStyle = shorts;
      drawRoundRect(-9, -4, 18, 12, 4);
      g.fill();

      // Retro school gym jersey with white stripe
      g.fillStyle = jersey;
      drawRoundRect(-10, -24, 20, 22, 6);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(-10, -16, 20, 4);

      // Head
      g.fillStyle = '#fde68a';
      g.beginPath();
      g.arc(0, -34, 11, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#92400e';
      g.lineWidth = 1.5;
      g.stroke();

      // Headband (校运会头带)
      g.fillStyle = jersey;
      g.fillRect(-11, -40, 22, 5);
      // Fluttering headband tails
      g.beginPath();
      g.moveTo(side * 10, -38);
      g.lineTo(side * 21, -41 + Math.sin(t * 14 + idx) * 3);
      g.lineTo(side * 18, -34 + Math.cos(t * 12 + idx) * 3);
      g.closePath();
      g.fill();

      // Expressive eyes
      const eyeX = -side * 4;
      g.fillStyle = '#1e293b';
      if (slipTimer > 0) {
        // Dizzy X eyes
        g.strokeStyle = '#1e293b';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(eyeX - 2.5, -35);
        g.lineTo(eyeX + 2.5, -31);
        g.moveTo(eyeX + 2.5, -35);
        g.lineTo(eyeX - 2.5, -31);
        g.stroke();
      } else {
        g.beginPath();
        g.arc(eyeX, -33, 2, 0, Math.PI * 2);
        g.fill();
      }

      // Arms reaching toward the rope
      g.strokeStyle = '#fed7aa';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(-side * 4, -17);
      g.lineTo(-side * 18, -11);
      g.stroke();

      // Sweat drops when straining or slipping
      if (pullAnim > 0.35 || slipTimer > 0) {
        g.fillStyle = '#38bdf8';
        g.beginPath();
        g.arc(side * 12, -46 - (t * 20 % 10), 2.8, 0, Math.PI * 2);
        g.fill();
      }

      g.restore();
    }

    function drawRopeAndTeams(t) {
      const fieldY = H * 0.53;
      const span = clamp(W * 0.23, 125, 220);
      const knotX = W * 0.5 + ropePos * span;
      const ropeLen = clamp(W * 0.32, 170, 300);
      const leftEnd = knotX - ropeLen;
      const rightEnd = knotX + ropeLen;
      const ropeY = fieldY - 3;

      // Draw P1 team (3 athletes on left) & P2 team (3 athletes on right)
      const spacing = clamp(ropeLen * 0.27, 40, 66);
      for (let i = 0; i < 3; i++) {
        const ax1 = knotX - 64 - i * spacing;
        drawAthlete(ax1, fieldY + (i % 2 === 0 ? 0 : 4), -1, i, p1.pullAnim, p1.slipTimer, p1.fever, t);
        const ax2 = knotX + 64 + i * spacing;
        drawAthlete(ax2, fieldY + (i % 2 === 0 ? 0 : 4), 1, i, p2.pullAnim, p2.slipTimer, p2.fever, t);
      }

      // Hemp rope shadow
      g.save();
      g.strokeStyle = 'rgba(20, 83, 45, 0.2)';
      g.lineWidth = 8;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(leftEnd, ropeY + 28);
      g.lineTo(rightEnd, ropeY + 28);
      g.stroke();

      // Main braided hemp rope with vibration wave
      g.strokeStyle = '#92400e';
      g.lineWidth = 10;
      g.beginPath();
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const rx = lerp(leftEnd, rightEnd, u);
        const env = Math.sin(u * Math.PI);
        const ry = ropeY + Math.sin(u * Math.PI * 6 + ropeWave) * ropeWaveAmp * env;
        if (i === 0) g.moveTo(rx, ry);
        else g.lineTo(rx, ry);
      }
      g.stroke();

      // Inner lighter braid dashes
      g.strokeStyle = '#d97706';
      g.lineWidth = 5;
      g.setLineDash([7, 7]);
      g.stroke();
      g.setLineDash([]);

      // Fever electric sparks on rope
      if (p1.fever > 0.1 || p2.fever > 0.1) {
        g.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        g.lineWidth = 2.5;
        g.beginPath();
        for (let i = 0; i <= 18; i++) {
          const u = i / 18;
          const rx = lerp(leftEnd + 30, rightEnd - 30, u);
          const ry = ropeY + (Math.random() - 0.5) * 14;
          if (i === 0) g.moveTo(rx, ry);
          else g.lineTo(rx, ry);
        }
        g.stroke();
      }

      // Center ribbon knot (red-gold scarf tied to rope center)
      g.translate(knotX, ropeY);
      const sway = Math.sin(t * 7) * 0.16 - ropeVel * 0.4;
      g.rotate(sway);
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.moveTo(-6, 4);
      g.lineTo(-14, 34);
      g.lineTo(-2, 26);
      g.lineTo(10, 36);
      g.lineTo(6, 4);
      g.closePath();
      g.fill();
      g.strokeStyle = '#b45309';
      g.lineWidth = 1.5;
      g.stroke();

      // Knot badge
      g.fillStyle = '#dc2626';
      g.beginPath();
      g.arc(0, 0, 9, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fef08a';
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();

      // Tug progress mini-rail below the teams
      const railW = clamp(W * 0.44, 240, 420);
      const railX = (W - railW) * 0.5;
      const railY = fieldY + 72;
      g.save();
      drawRoundRect(railX, railY, railW, 12, 6);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fill();
      g.strokeStyle = '#15803d';
      g.lineWidth = 2;
      g.stroke();

      // Colored fill from center toward leading team
      const midX = railX + railW * 0.5;
      const fillW = clamp(ropePos, -1, 1) * (railW * 0.5);
      g.fillStyle = ropePos < 0 ? P1_RED : P2_BLUE;
      if (fillW < 0) {
        g.fillRect(midX + fillW, railY + 2, -fillW, 8);
      } else if (fillW > 0) {
        g.fillRect(midX, railY + 2, fillW, 8);
      }

      // Marker pip
      const pipX = midX + fillW;
      g.fillStyle = '#facc15';
      g.strokeStyle = '#78350f';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(pipX, railY + 6, 8, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }

    function drawRhythmBar(pl, t) {
      const { x, y, w, h } = getBarLayout(pl.id);
      const isP1 = pl.id === 1;
      const mainCol = isP1 ? P1_RED : P2_BLUE;
      const softCol = isP1 ? P1_SOFT : P2_SOFT;
      const keyLabel = isP1 ? '空格 / F' : '回车 / L';
      const title = isP1 ? '红队 P1' : '蓝队 P2';

      g.save();

      // Card plate
      drawRoundRect(x - 14, y - 42, w + 28, h + 74, 14);
      g.fillStyle = 'rgba(255, 255, 255, 0.92)';
      g.fill();
      g.lineWidth = pl.fever > 0.1 ? 3.5 : 2.5;
      g.strokeStyle = pl.slipTimer > 0 ? '#ef4444' : pl.fever > 0.1 ? GOLD : mainCol;
      g.stroke();

      // Header row: Player title + Keycap + Combo pill
      g.font = `900 14px ${FONT_DISPLAY}`;
      g.fillStyle = mainCol;
      g.textAlign = 'left';
      g.fillText(title, x - 2, y - 19);

      // Keycap badge
      const badgeW = 72;
      drawRoundRect(x + 64, y - 33, badgeW, 20, 6);
      g.fillStyle = mainCol;
      g.fill();
      g.font = `700 11px ${FONT_DISPLAY}`;
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.fillText(keyLabel, x + 64 + badgeW * 0.5, y - 19);

      // Combo / Slip status on right side of header
      g.textAlign = 'right';
      if (pl.slipTimer > 0) {
        g.font = `800 13px ${FONT_DISPLAY}`;
        g.fillStyle = '#dc2626';
        g.fillText('脚滑僵直!', x + w + 2, y - 19);
      } else if (pl.combo >= 3) {
        g.font = `900 13px ${FONT_DISPLAY}`;
        g.fillStyle = '#d97706';
        g.fillText(`🔥 爆发连击 x${pl.combo}`, x + w + 2, y - 19);
      } else if (pl.combo > 0) {
        g.font = `800 13px ${FONT_DISPLAY}`;
        g.fillStyle = '#15803d';
        g.fillText(`连击 x${pl.combo}`, x + w + 2, y - 19);
      } else {
        g.font = `700 12px ${FONT_DISPLAY}`;
        g.fillStyle = '#64748b';
        g.fillText('瞄准金心区', x + w + 2, y - 19);
      }

      // Track background (slip zone)
      drawRoundRect(x, y, w, h, 13);
      g.fillStyle = pl.slipTimer > 0 ? '#fecaca' : softCol;
      g.fill();
      g.strokeStyle = 'rgba(15, 23, 42, 0.16)';
      g.lineWidth = 1.5;
      g.stroke();

      // Clip inside bar for zones
      g.save();
      drawRoundRect(x + 1, y + 1, w - 2, h - 2, 12);
      g.clip();

      // Good zone (emerald green)
      const goodLeft = (pl.targetCenter - pl.goodHalf) * w;
      const goodW = pl.goodHalf * 2 * w;
      g.fillStyle = '#86efac';
      g.fillRect(x + goodLeft, y, goodW, h);

      // Perfect Gold Heart zone
      const perfLeft = (pl.targetCenter - pl.perfectHalf) * w;
      const perfW = pl.perfectHalf * 2 * w;
      const goldGrad = g.createLinearGradient(x + perfLeft, y, x + perfLeft, y + h);
      goldGrad.addColorStop(0, '#fde047');
      goldGrad.addColorStop(0.5, '#f59e0b');
      goldGrad.addColorStop(1, '#fde047');
      g.fillStyle = goldGrad;
      g.fillRect(x + perfLeft, y, perfW, h);

      // Pulsing center star/tick
      const tcX = x + pl.targetCenter * w;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(tcX, y + 3);
      g.lineTo(tcX, y + h - 3);
      g.stroke();
      g.restore();

      // Gliding rhythm needle
      const needleX = x + pl.cursor * w;
      if (pl.hitFlash > 0) {
        g.strokeStyle = pl.hitRingColor;
        g.globalAlpha = pl.hitFlash;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(needleX, y + h * 0.5, 14 + (1 - pl.hitFlash) * 20, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

      // Needle handle
      drawRoundRect(needleX - 5, y - 5, 10, h + 10, 5);
      g.fillStyle = pl.slipTimer > 0 ? '#94a3b8' : '#0f172a';
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.stroke();

      // Sub-label feedback
      g.font = `700 11px ${FONT_DISPLAY}`;
      g.textAlign = 'center';
      if (pl.lastGradeTimer > 0) {
        g.fillStyle = pl.lastGrade.includes('脚滑') ? '#dc2626' : pl.lastGrade.includes('爆发') ? '#d97706' : '#15803d';
        g.fillText(pl.lastGrade, x + w * 0.5, y + h + 21);
      } else {
        g.fillStyle = '#475569';
        const pulse = 0.7 + 0.3 * Math.sin(t * 5);
        g.globalAlpha = pulse;
        g.fillText('金心猛拉 · 绿区稳拉 · 外区脚滑', x + w * 0.5, y + h + 21);
        g.globalAlpha = 1;
      }

      g.restore();
    }

    function drawScoreboard() {
      const boardW = clamp(W * 0.52, 290, 460);
      const boardH = 54;
      const bx = (W - boardW) * 0.5;
      const by = 14;

      g.save();
      drawRoundRect(bx, by, boardW, boardH, 14);
      g.fillStyle = 'rgba(254, 252, 243, 0.94)';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#15803d';
      g.stroke();

      // P1 side badge
      g.fillStyle = P1_RED;
      drawRoundRect(bx + 8, by + 8, 86, boardH - 16, 10);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `900 15px ${FONT_DISPLAY}`;
      g.textAlign = 'center';
      g.fillText('红队 P1', bx + 51, by + 32);

      // P2 side badge
      g.fillStyle = P2_BLUE;
      drawRoundRect(bx + boardW - 94, by + 8, 86, boardH - 16, 10);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillText('蓝队 P2', bx + boardW - 51, by + 32);

      // Center score pips & digits
      g.font = `900 24px ${FONT_MONO}`;
      g.fillStyle = P1_RED;
      g.textAlign = 'right';
      g.fillText(String(p1Wins), W * 0.5 - 24, by + 34);

      g.fillStyle = '#64748b';
      g.textAlign = 'center';
      g.font = `800 18px ${FONT_MONO}`;
      g.fillText(':', W * 0.5, by + 33);

      g.font = `900 24px ${FONT_MONO}`;
      g.fillStyle = P2_BLUE;
      g.textAlign = 'left';
      g.fillText(String(p2Wins), W * 0.5 + 24, by + 34);

      // Round label underneath center
      g.font = `700 11px ${FONT_DISPLAY}`;
      g.fillStyle = '#166534';
      g.textAlign = 'center';
      g.fillText(`第 ${roundNum} 局 · 先胜 ${TARGET_WINS} 局`, W * 0.5, by + 48);

      // Win pips for P1 & P2
      for (let i = 0; i < TARGET_WINS; i++) {
        g.beginPath();
        g.arc(bx + 110 + i * 15, by + 27, 4.5, 0, Math.PI * 2);
        g.fillStyle = i < p1Wins ? P1_RED : '#e2e8f0';
        g.fill();
        g.beginPath();
        g.arc(bx + boardW - 110 - i * 15, by + 27, 4.5, 0, Math.PI * 2);
        g.fillStyle = i < p2Wins ? P2_BLUE : '#e2e8f0';
        g.fill();
      }
      g.restore();
    }

    function drawCenterBanner(text, subtext, color) {
      g.save();
      const bw = 270;
      const bh = 74;
      const bx = (W - bw) * 0.5;
      const by = H * 0.27;
      drawRoundRect(bx, by, bw, bh, 16);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = color;
      g.stroke();

      g.font = `900 28px ${FONT_DISPLAY}`;
      g.fillStyle = color;
      g.textAlign = 'center';
      g.fillText(text, W * 0.5, by + 38);

      if (subtext) {
        g.font = `700 13px ${FONT_DISPLAY}`;
        g.fillStyle = '#475569';
        g.fillText(subtext, W * 0.5, by + 60);
      }
      g.restore();
    }

    // Main RAF Loop
    ctx.raf((dt, t) => {
      // Hit-stop freeze for juicy bursts
      if (hitStop > 0) {
        hitStop -= dt;
      } else {
        if (state === 'countdown') {
          const prevStep = Math.ceil(countdownTimer * 2.2);
          countdownTimer -= dt;
          const nextStep = Math.ceil(countdownTimer * 2.2);
          if (nextStep !== prevStep && nextStep > 0) {
            ctx.audio.playTone(520, 0.08, 'triangle', 0.22);
          }
          if (countdownTimer <= 0) {
            state = 'playing';
            ctx.audio.playTone(880, 0.22, 'triangle', 0.32, 1046);
            spawnFloat(W * 0.5, H * 0.34, '开拉!', '#15803d', 1.4);
          }
        } else if (state === 'playing') {
          // Update players' rhythm cursors & timers
          for (const pl of [p1, p2]) {
            pl.lockTimer = Math.max(0, pl.lockTimer - dt);
            pl.slipTimer = Math.max(0, pl.slipTimer - dt);
            pl.pullAnim = Math.max(0, pl.pullAnim - dt * 3.4);
            pl.hitFlash = Math.max(0, pl.hitFlash - dt * 3.2);
            pl.fever = Math.max(0, pl.fever - dt * 0.55);
            pl.lastGradeTimer = Math.max(0, pl.lastGradeTimer - dt);

            const moveSpd = pl.slipTimer > 0 ? pl.speed * 0.35 : pl.speed;
            pl.cursor += pl.dir * moveSpd * dt;
            if (pl.cursor >= 0.97) {
              pl.cursor = 0.97;
              pl.dir = -1;
            } else if (pl.cursor <= 0.03) {
              pl.cursor = 0.03;
              pl.dir = 1;
            }
          }

          // Rope momentum & friction
          ropePos += ropeVel * dt;
          ropeVel *= Math.exp(-3.6 * dt);
          ropeWave += dt * 26;
          ropeWaveAmp *= Math.exp(-5.5 * dt);

          // Check round victory
          if (ropePos <= -1) {
            ropePos = -1;
            finishRound(1);
          } else if (ropePos >= 1) {
            ropePos = 1;
            finishRound(2);
          }
        } else if (state === 'roundEnd') {
          roundEndTimer -= dt;
          ropeWave += dt * 14;
          ropeWaveAmp *= Math.exp(-4 * dt);
          if (roundEndTimer <= 0) {
            roundNum += 1;
            resetRound();
          }
        }
      }

      // Decay juice
      shake = Math.max(0, shake - dt * 32);
      flashAlpha = Math.max(0, flashAlpha - dt * 1.4);

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Update float texts
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const f = floatTexts[i];
        f.y += f.vy * dt;
        f.vy *= Math.exp(-2.4 * dt);
        f.life -= dt;
        if (f.life <= 0) floatTexts.splice(i, 1);
      }

      // Update confetti
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.x += (c.vx + Math.sin(t * 5 + i) * 35) * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        c.life -= dt;
        if (c.life <= 0 || c.y > H + 30) confetti.splice(i, 1);
      }

      // --- Render ---
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawLawnField(t);
      drawRopeAndTeams(t);
      drawScoreboard();
      drawRhythmBar(p1, t);
      drawRhythmBar(p2, t);

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        g.restore();
      }

      // Confetti
      for (const c of confetti) {
        g.save();
        g.translate(c.x, c.y);
        g.rotate(c.rot);
        g.fillStyle = c.color;
        g.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        g.restore();
      }

      // Float texts
      for (const f of floatTexts) {
        g.save();
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.font = `900 ${Math.round(16 * f.scale)}px ${FONT_DISPLAY}`;
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(255,255,255,0.92)';
        g.strokeText(f.text, f.x, f.y);
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      // Countdown / Round End banners
      if (state === 'countdown') {
        const num = Math.ceil(countdownTimer * 2.2);
        const txt = num >= 3 ? '各就各位...' : num === 2 ? '抓紧绳子!' : '准备!';
        drawCenterBanner(txt, `第 ${roundNum} 局即将吹哨`, '#15803d');
      } else if (state === 'roundEnd') {
        const isP1 = lastRoundWinner === 1;
        drawCenterBanner(
          isP1 ? '红队 P1 拿下本局!' : '蓝队 P2 拿下本局!',
          '准备进入下一局...',
          isP1 ? P1_RED : P2_BLUE
        );
      }

      // Screen flash
      if (flashAlpha > 0.01) {
        g.fillStyle = flashColor;
        g.globalAlpha = flashAlpha;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }

      g.restore();
    });

    syncHud();
    showReadyOverlay();

    return {
      destroy() {},
      restart() {
        startMatch();
      },
    };
  },
};
