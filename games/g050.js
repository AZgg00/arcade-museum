// g050 — 粉笔节拍跳房子 (Sidewalk Chalk Hopscotch)
// Visual Style: 午后水泥地粉笔画 (自然与水彩) | Palette: ['#7c858c', '#fde047', '#f472b6']

const CHALK_COLORS = ['#fde047', '#f472b6', '#67e8f9', '#a7f3d0', '#ffffff'];
const DIRS = {
  up: { dx: 0, dy: -1, arrow: '↑', label: '上' },
  down: { dx: 0, dy: 1, arrow: '↓', label: '下' },
  left: { dx: -1, dy: 0, arrow: '←', label: '左' },
  right: { dx: 1, dy: 0, arrow: '→', label: '右' },
};
const XYLOPHONE_MELODY = [
  523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33,
  523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33,
];

export default {
  id: 'g050',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w;
    let H = view.h;

    const { clamp, lerp } = ctx.utils;
    const CELL = 94;

    // Pre-build textured afternoon concrete pattern tile
    const concreteTile = document.createElement('canvas');
    concreteTile.width = 128;
    concreteTile.height = 128;
    const ct = concreteTile.getContext('2d');
    ct.fillStyle = '#7c858c';
    ct.fillRect(0, 0, 128, 128);
    const rngTex = ctx.utils.createSeededRng(5050);
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(rngTex() * 128);
      const y = Math.floor(rngTex() * 128);
      const light = rngTex() > 0.5;
      ct.fillStyle = light ? 'rgba(255,255,255,0.065)' : 'rgba(30,36,42,0.075)';
      ct.fillRect(x, y, rngTex() > 0.7 ? 2 : 1, 1);
    }
    const concretePat = g.createPattern(concreteTile, 'repeat');

    let state = 'playing'; // 'playing' | 'gameover'
    let started = false; // Begins rhythm scoring on first hop
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let perfects = 0;
    let lives = 3;
    let step = 0;

    let path = [];
    let occupied = new Set();
    let footprints = [];
    let particles = [];
    let floaters = [];

    // Xylophone beat clock: phase runs in [-0.5, 0.5), beat occurs at 0.0
    let bpm = 96;
    let beatPhase = -0.5;
    let prevBeatPhase = -0.5;
    let beatCount = 0;
    let jumpedThisBeat = false;
    let lastJumpTime = -1;
    let beatPulse = 0;
    let missFlash = 0;
    let elapsed = 0;

    // Player visual state (grid world coordinates)
    let player = { x: 0, y: 0, sx: 0, sy: 0, tx: 0, ty: 0, hopT: 1, facing: 'up', dustTimer: 0 };
    let cam = { x: 0, y: -90 };

    // On-screen interactive hit rects (directional chalk pads + restart)
    let padRects = {};
    let restartBtn = { x: 0, y: 0, w: 0, h: 0 };

    function cellKey(gx, gy) {
      return `${gx},${gy}`;
    }

    function appendNextTile() {
      const prev = path[path.length - 1];
      const idx = path.length;

      // Candidate directions: never overlap existing tiles; keep lateral x within [-3, 3]
      // Prefer progressing upward (gy decreasing) while mixing left/right and occasional playful down-step!
      const weights = [];
      const tryAdd = (dir, w) => {
        const d = DIRS[dir];
        const nx = prev.gx + d.dx;
        const ny = prev.gy + d.dy;
        if (Math.abs(nx) > 3) return;
        if (occupied.has(cellKey(nx, ny))) return;
        // Avoid boxing ourselves into a dead-end: ensure at least 2 free neighbors from (nx, ny)
        let exits = 0;
        for (const k of ['up', 'left', 'right', 'down']) {
          const ex = nx + DIRS[k].dx;
          const ey = ny + DIRS[k].dy;
          if (Math.abs(ex) <= 3 && !occupied.has(cellKey(ex, ey))) exits++;
        }
        if (exits < 2) return;
        // Don't go back down too far below recent progress
        if (dir === 'down' && ny > prev.gy + 1) return;
        weights.push({ dir, nx, ny, w });
      };

      tryAdd('up', 46);
      tryAdd('left', prev.gx > -2 ? 26 : 10);
      tryAdd('right', prev.gx < 2 ? 26 : 10);
      if (idx > 3 && prev.dirFromPrev !== 'up') {
        tryAdd('down', 16);
      }

      let pick;
      if (!weights.length) {
        // Fallback: always safe upward step
        pick = { dir: 'up', nx: prev.gx, ny: prev.gy - 1 };
      } else {
        const total = weights.reduce((s, o) => s + o.w, 0);
        let r = Math.random() * total;
        pick = weights[0];
        for (const o of weights) {
          r -= o.w;
          if (r <= 0) { pick = o; break; }
        }
      }

      prev.dirToNext = pick.dir;
      const isStar = idx > 0 && idx % 8 === 0;
      const tile = {
        idx,
        gx: pick.nx,
        gy: pick.ny,
        x: pick.nx * CELL,
        y: pick.ny * CELL,
        dirFromPrev: pick.dir,
        dirToNext: null,
        color: isStar ? '#fde047' : CHALK_COLORS[idx % CHALK_COLORS.length],
        isStar,
        seed: idx * 73 + 19,
        landed: false,
        flash: 0,
      };

      occupied.add(cellKey(tile.gx, tile.gy));
      path.push(tile);
    }

    function ensurePathAhead() {
      while (path.length <= step + 14) {
        appendNextTile();
      }
      // Trim very old occupied keys far behind? Keep them in occupied so path never loops back.
    }

    function playXylophone(freq, accent = false) {
      // Crisp wooden xylophone bar + warm resonant overtone
      ctx.audio.playTone(freq, accent ? 0.26 : 0.19, 'triangle', accent ? 0.34 : 0.24);
      ctx.audio.playTone(freq * 2, 0.08, 'sine', accent ? 0.14 : 0.09);
      ctx.audio.playNoise(0.018, accent ? 0.18 : 0.11, 2200, 7000);
    }

    function addChalkBurst(wx, wy, color, count = 16, speed = 135) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (0.25 + Math.random() * 0.85) * speed;
        particles.push({
          x: wx,
          y: wy,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 2 + Math.random() * 4,
          color,
          life: 0.4 + Math.random() * 0.4,
          maxLife: 0.8,
        });
      }
    }

    function addFloater(wx, wy, text, color, size = 18) {
      floaters.push({ x: wx, y: wy, text, color, size, life: 0.9, maxLife: 0.9 });
    }

    function updateBpm() {
      bpm = Math.min(168, Math.round(96 + combo * 2.2));
    }

    function updateHud() {
      const hearts = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
      const nextDir = path[step]?.dirToNext;
      const hint = !started ? `按 ${DIRS[nextDir]?.arrow || '↑'} 随木琴节拍起跳` : `下格 ${DIRS[nextDir]?.arrow || ''}`;
      ctx.setHudInfo(`步数 ${step} · 连击 ${combo} · ${bpm} BPM · 粉笔心 ${hearts} · ${hint}`);
    }

    function resetGame() {
      state = 'playing';
      started = false;
      score = 0;
      combo = 0;
      maxCombo = 0;
      perfects = 0;
      lives = 3;
      step = 0;
      bpm = 96;
      beatPhase = -0.5;
      prevBeatPhase = -0.5;
      beatCount = 0;
      jumpedThisBeat = false;
      lastJumpTime = -1;
      beatPulse = 0;
      missFlash = 0;
      path = [];
      occupied = new Set();
      footprints = [];
      particles = [];
      floaters = [];

      const startTile = {
        idx: 0,
        gx: 0,
        gy: 0,
        x: 0,
        y: 0,
        dirFromPrev: 'up',
        dirToNext: null,
        color: '#ffffff',
        isStar: false,
        seed: 11,
        landed: true,
        flash: 0,
      };
      path.push(startTile);
      occupied.add(cellKey(0, 0));
      ensurePathAhead();

      player = { x: 0, y: 0, sx: 0, sy: 0, tx: 0, ty: 0, hopT: 1, facing: path[0].dirToNext || 'up' };
      cam = { x: 0, y: -90 };

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function handleMistake(reason) {
      lives--;
      combo = 0;
      updateBpm();
      missFlash = 1;
      ctx.audio.playTone(195, 0.16, 'sawtooth', 0.2, 125);
      addChalkBurst(player.x, player.y, '#e2e8f0', 14, 110);
      addFloater(player.x, player.y - 34, reason, '#fda4af', 18);
      if (lives <= 0) {
        state = 'gameover';
        ctx.audio.sfx('lose', 'wood');
        ctx.reportScore(score);
        ctx.reportState('gameover');
      }
      updateHud();
    }

    function tryJump(dir) {
      if (state !== 'playing') return;
      if (elapsed - lastJumpTime < 0.12) return; // debounce accidental double press

      const curTile = path[step];
      const nextTile = path[step + 1];
      if (!curTile || !nextTile) return;
      const expectedDir = curTile.dirToNext;

      if (!started) {
        // First hop starts rhythm scoring cleanly (must match arrow direction)
        if (dir !== expectedDir) {
          ctx.audio.playTone(220, 0.1, 'triangle', 0.16, 170);
          addFloater(player.x, player.y - 32, `请按 ${DIRS[expectedDir].arrow}`, '#fde047', 16);
          return;
        }
        started = true;
        jumpedThisBeat = true;
        beatPhase = 0.02; // sync groove cleanly right onto player's opening jump!
        prevBeatPhase = 0.02;
        lastJumpTime = elapsed;
        performHop(nextTile, dir, '完美开跳!', 100, '#fde047', true);
        return;
      }

      if (jumpedThisBeat) {
        // Already jumped for this beat cycle
        return;
      }

      const err = Math.abs(beatPhase);
      if (dir !== expectedDir) {
        jumpedThisBeat = true;
        lastJumpTime = elapsed;
        handleMistake(`踩偏! 应按 ${DIRS[expectedDir].arrow}`);
        return;
      }

      if (err <= 0.44) {
        jumpedThisBeat = true;
        lastJumpTime = elapsed;
        const isPerfect = err <= 0.22;
        if (isPerfect) perfects++;
        const label = isPerfect ? '完美!' : '不错';
        const base = isPerfect ? 100 : 60;
        const col = isPerfect ? '#fde047' : '#f472b6';
        performHop(nextTile, dir, label, base, col, isPerfect);
      } else {
        jumpedThisBeat = true;
        lastJumpTime = elapsed;
        handleMistake('抢拍太早!');
      }
    }

    function performHop(nextTile, dir, label, basePts, col, isPerfect) {
      step++;
      ensurePathAhead();
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      updateBpm();

      const mult = 1 + Math.min(3, Math.floor(combo / 5) * 0.5);
      const starBonus = nextTile.isStar ? 150 : 0;
      const pts = Math.round(basePts * mult) + starBonus;
      score += pts;

      nextTile.landed = true;
      nextTile.flash = 1;

      player.sx = player.x;
      player.sy = player.y;
      player.tx = nextTile.x;
      player.ty = nextTile.y;
      player.hopT = 0;
      player.facing = dir;

      footprints.push({
        x: nextTile.x,
        y: nextTile.y,
        dir,
        color: nextTile.color,
        idx: nextTile.idx,
      });
      if (footprints.length > 26) footprints.shift();

      if (nextTile.isStar) {
        playXylophone(1046.5, true);
        ctx.setTimeout(() => playXylophone(1318.5, true), 55);
        addChalkBurst(nextTile.x, nextTile.y, '#fde047', 20, 170);
        addChalkBurst(nextTile.x, nextTile.y, '#f472b6', 14, 150);
        addFloater(nextTile.x, nextTile.y - 36, `★ 彩星 +${pts}`, '#fde047', 20);
      } else {
        const note = XYLOPHONE_MELODY[step % XYLOPHONE_MELODY.length];
        playXylophone(note * (isPerfect ? 1.5 : 1), isPerfect);
        addChalkBurst(nextTile.x, nextTile.y, nextTile.color, isPerfect ? 16 : 10, 130);
        addFloater(nextTile.x, nextTile.y - 30, `${label} +${pts}`, col, isPerfect ? 18 : 15);
      }

      ctx.reportScore(score);
      updateHud();
    }

    ctx.onKey((e) => {
      if (e.key.startsWith('Arrow') || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
      }
      if (state === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') resetGame();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') tryJump('up');
      else if (k === 'arrowdown' || k === 's') tryJump('down');
      else if (k === 'arrowleft' || k === 'a') tryJump('left');
      else if (k === 'arrowright' || k === 'd') tryJump('right');
    });

    function onPointerDown(e) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (state === 'gameover') {
        if (
          px >= restartBtn.x && px <= restartBtn.x + restartBtn.w &&
          py >= restartBtn.y && py <= restartBtn.y + restartBtn.h
        ) {
          resetGame();
        }
        return;
      }
      // Check clickable chalk directional pads
      for (const dir of ['up', 'down', 'left', 'right']) {
        const r = padRects[dir];
        if (r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
          tryJump(dir);
          return;
        }
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    // Helper: hand-drawn chalk rectangle with deterministic dusty double-stroke jitter
    function drawChalkRect(x, y, size, color, seed, filledAlpha = 0.14, lineW = 3.2) {
      const half = size / 2;
      const r = ctx.utils.createSeededRng(seed);
      g.save();
      g.fillStyle = color;
      g.globalAlpha = filledAlpha;
      g.fillRect(x - half + 3, y - half + 3, size - 6, size - 6);
      g.globalAlpha = 0.92;
      g.strokeStyle = color;
      g.lineCap = 'round';
      g.lineJoin = 'round';

      for (let pass = 0; pass < 2; pass++) {
        g.lineWidth = pass === 0 ? lineW : lineW * 0.55;
        g.globalAlpha = pass === 0 ? 0.88 : 0.45;
        const j = () => (r() - 0.5) * 4.5;
        g.beginPath();
        g.moveTo(x - half + j(), y - half + j());
        g.lineTo(x + half + j(), y - half + j());
        g.lineTo(x + half + j(), y + half + j());
        g.lineTo(x - half + j(), y + half + j());
        g.closePath();
        g.stroke();
      }
      g.restore();
    }

    function drawChalkStar(cx, cy, rOuter, rInner, color) {
      g.save();
      g.strokeStyle = color;
      g.fillStyle = 'rgba(253, 224, 71, 0.25)';
      g.lineWidth = 2.4;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? rOuter : rInner;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    function drawSidewalkWorld(t) {
      // Textured concrete scrolling smoothly with camera
      g.save();
      const ox = -cam.x + W * 0.5;
      const oy = -cam.y + H * 0.56;
      g.translate(ox % 128, oy % 128);
      g.fillStyle = concretePat || '#7c858c';
      g.fillRect(-128, -128, W + 256, H + 256);
      g.restore();

      // Concrete sidewalk slab expansion seams
      const slabSize = 240;
      const startX = Math.floor((cam.x - W * 0.6) / slabSize) * slabSize;
      const startY = Math.floor((cam.y - H * 0.7) / slabSize) * slabSize;
      g.save();
      g.strokeStyle = 'rgba(42, 48, 54, 0.32)';
      g.lineWidth = 2;
      for (let sx = startX; sx < cam.x + W * 0.6; sx += slabSize) {
        const px = sx - cam.x + W * 0.5;
        g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke();
      }
      for (let sy = startY; sy < cam.y + H * 0.7; sy += slabSize) {
        const py = sy - cam.y + H * 0.56;
        g.beginPath(); g.moveTo(0, py); g.lineTo(W, py); g.stroke();
        // Tiny green clover tufts occasionally poking out of horizontal seam
        const cx = ((Math.abs(sy) * 19) % Math.max(160, W - 80)) + 40;
        g.fillStyle = 'rgba(134, 239, 172, 0.35)';
        g.beginPath();
        g.arc(cx, py - 2, 3, 0, Math.PI * 2);
        g.arc(cx + 5, py + 1, 2.5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      // Warm golden afternoon sunlight shafts & soft swaying tree-leaf shadows
      g.save();
      const sunGrad = g.createLinearGradient(0, 0, W * 0.85, H);
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
      sunGrad.addColorStop(0.55, 'rgba(254, 240, 138, 0.04)');
      sunGrad.addColorStop(1, 'rgba(30, 41, 59, 0.14)');
      g.fillStyle = sunGrad;
      g.fillRect(0, 0, W, H);

      // Drifting dappled leaf shadows on top-right corner
      g.fillStyle = 'rgba(30, 38, 46, 0.08)';
      for (let i = 0; i < 6; i++) {
        const sway = Math.sin(t * 0.9 + i * 1.4) * 10;
        g.beginPath();
        g.ellipse(W - 40 - i * 36 + sway, 46 + i * 28, 42, 16, -0.5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawHopscotchCourse() {
      const ox = W * 0.5 - cam.x;
      const oy = H * 0.56 - cam.y;

      g.save();
      g.translate(ox, oy);

      const minDraw = Math.max(0, step - 5);
      const maxDraw = Math.min(path.length - 1, step + 10);

      // Dotted chalk connectors between consecutive tiles
      g.save();
      g.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      g.lineWidth = 2.5;
      g.setLineDash([5, 6]);
      g.beginPath();
      for (let i = minDraw; i < maxDraw; i++) {
        g.moveTo(path[i].x, path[i].y);
        g.lineTo(path[i + 1].x, path[i + 1].y);
      }
      g.stroke();
      g.setLineDash([]);
      g.restore();

      // Draw each chalk tile
      for (let i = minDraw; i <= maxDraw; i++) {
        const tile = path[i];
        const isCurrent = i === step;
        const isNext = i === step + 1;
        const fade = i < step ? clamp(1 - (step - i) * 0.22, 0.25, 0.8) : 1;

        g.save();
        g.globalAlpha = fade;
        const size = isNext ? 76 + beatPulse * 4 : 74;
        const fillA = isCurrent ? 0.28 : isNext ? 0.22 : tile.landed ? 0.18 : 0.1;
        drawChalkRect(tile.x, tile.y, size, tile.color, tile.seed, fillA, isNext ? 4 : 3);

        if (tile.flash > 0) {
          g.fillStyle = `rgba(255, 255, 255, ${tile.flash * 0.45})`;
          g.fillRect(tile.x - 36, tile.y - 36, 72, 72);
        }

        // Tile number in chalk
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.font = 'bold 13px "Comic Sans MS", "Marker Felt", sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(`${tile.idx}`, tile.x - 30, tile.y - 30);

        // Star tile decoration
        if (tile.isStar) {
          drawChalkStar(tile.x + 20, tile.y - 20, 10, 4.5, '#fde047');
        }

        // Directional arrow cue on the NEXT target tile & upcoming tiles
        if (i > step && i <= step + 4) {
          const d = DIRS[tile.dirFromPrev];
          g.fillStyle = isNext ? '#ffffff' : 'rgba(255,255,255,0.62)';
          g.font = `bold ${isNext ? 30 : 22}px sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(d.arrow, tile.x, tile.y + 3);
        }

        // Shrinking chalk rhythm ring around the NEXT tile synchronized to beatPhase!
        if (isNext && state === 'playing') {
          // beatPhase goes -0.5 -> 0.0 -> +0.5
          const distToBeat = Math.max(0, -beatPhase); // 0.5 -> 0 at beat
          const ringScale = 1 + distToBeat * 1.15;
          const onSweetSpot = Math.abs(beatPhase) <= 0.22;
          g.strokeStyle = onSweetSpot ? '#fde047' : '#f472b6';
          g.lineWidth = onSweetSpot ? 4 : 2.6;
          g.globalAlpha = onSweetSpot ? 0.95 : 0.75;
          g.beginPath();
          g.arc(tile.x, tile.y, 38 * ringScale, 0, Math.PI * 2);
          g.stroke();
        }
        g.restore();
      }

      // Chalk sneaker footprints left on landed tiles
      for (const fp of footprints) {
        g.save();
        g.translate(fp.x, fp.y + 16);
        g.fillStyle = 'rgba(255, 255, 255, 0.32)';
        g.beginPath();
        g.ellipse(-6, 0, 4, 7, -0.15, 0, Math.PI * 2);
        g.ellipse(6, 2, 4, 7, 0.15, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Draw jumping player sneaker character + ground shadow
      const jumpArc = Math.sin(player.hopT * Math.PI) * 34;
      const px = player.x;
      const py = player.y;

      // Ground shadow shrinks during jump arc
      g.fillStyle = 'rgba(20, 26, 32, 0.34)';
      g.beginPath();
      g.ellipse(px, py + 12, 18 - jumpArc * 0.18, 9 - jumpArc * 0.08, 0, 0, Math.PI * 2);
      g.fill();

      // Expressive chalk-styled hopping sneakers / kid token
      g.save();
      g.translate(px, py - jumpArc);
      const squash = player.hopT < 0.2 ? 1.12 : 1;
      g.scale(squash, 1 / squash);
      // Warm coral-pink chalk sneaker badge
      g.fillStyle = '#f472b6';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, -6, 17, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // Yellow star emblem & eyes
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(0, -6, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(-3, -7, 1.8, 0, Math.PI * 2);
      g.arc(3, -7, 1.8, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Chalk dust particles in world space
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Floating chalk feedback
      for (const f of floaters) {
        g.save();
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.fillStyle = f.color;
        g.font = `bold ${f.size}px "Comic Sans MS", sans-serif`;
        g.textAlign = 'center';
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      g.restore();
    }

    function drawRhythmHud() {
      // Top-left chalk scoreboard
      g.save();
      g.fillStyle = 'rgba(42, 49, 56, 0.56)';
      g.beginPath();
      g.roundRect(14, 14, 210, 68, 14);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 1.6;
      g.stroke();

      g.fillStyle = '#fde047';
      g.font = 'bold 17px sans-serif';
      g.textAlign = 'left';
      g.fillText(`得分 ${score}`, 28, 38);
      g.fillStyle = '#ffffff';
      g.font = 'bold 13px sans-serif';
      g.fillText(`连击 ×${combo}   ${bpm} BPM`, 28, 62);

      // Top-right chalk hearts
      const hearts = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
      g.fillStyle = 'rgba(42, 49, 56, 0.56)';
      g.beginPath();
      g.roundRect(W - 140, 14, 126, 44, 14);
      g.fill();
      g.strokeStyle = 'rgba(244,114,182,0.6)';
      g.stroke();
      g.fillStyle = '#f472b6';
      g.font = 'bold 20px sans-serif';
      g.textAlign = 'center';
      g.fillText(hearts, W - 77, 43);

      // Bottom xylophone beat-bar metronome
      const barW = Math.min(320, W - 180);
      const barX = W * 0.5;
      const barY = H - 34;

      g.fillStyle = 'rgba(38, 45, 52, 0.52)';
      g.beginPath();
      g.roundRect(barX - barW / 2, barY - 14, barW, 28, 14);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 1.5;
      g.stroke();

      // Center beat star marker
      const pulseR = 9 + beatPulse * 5;
      g.fillStyle = Math.abs(beatPhase) <= 0.22 ? '#fde047' : '#ffffff';
      g.beginPath();
      g.arc(barX, barY, pulseR, 0, Math.PI * 2);
      g.fill();

      // Converging chalk pebbles from left & right edges toward center on each beat
      const offset = Math.abs(beatPhase) * (barW * 0.9);
      g.fillStyle = '#f472b6';
      g.beginPath();
      g.arc(barX - offset, barY, 5.5, 0, Math.PI * 2);
      g.arc(barX + offset, barY, 5.5, 0, Math.PI * 2);
      g.fill();

      if (!started) {
        const nextDir = path[0]?.dirToNext || 'up';
        g.fillStyle = '#fde047';
        g.font = 'bold 14px sans-serif';
        g.textAlign = 'center';
        g.fillText(`聆听木琴节拍 · 按 ${DIRS[nextDir].arrow} / WASD 开始跳房子!`, barX, barY - 26);
      }

      // Compact clickable chalk D-pad in bottom-right for mouse/touch accessibility
      const px = W - 76;
      const py = H - 68;
      const s = 30;
      const pads = [
        { dir: 'up', x: px - s / 2, y: py - s - 4 },
        { dir: 'down', x: px - s / 2, y: py + 4 },
        { dir: 'left', x: px - s * 1.5 - 4, y: py - s / 2 },
        { dir: 'right', x: px + s * 0.5 + 4, y: py - s / 2 },
      ];
      const expected = path[step]?.dirToNext;
      padRects = {};
      for (const p of pads) {
        padRects[p.dir] = { x: p.x, y: p.y, w: s, h: s };
        const isHint = p.dir === expected;
        g.fillStyle = isHint ? 'rgba(253, 224, 71, 0.32)' : 'rgba(38, 45, 52, 0.45)';
        g.strokeStyle = isHint ? '#fde047' : 'rgba(255,255,255,0.45)';
        g.lineWidth = isHint ? 2 : 1.2;
        g.beginPath();
        g.roundRect(p.x, p.y, s, s, 7);
        g.fill();
        g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 14px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(DIRS[p.dir].arrow, p.x + s / 2, p.y + s / 2 + 1);
      }

      g.restore();
    }

    function drawGameOverOverlay() {
      g.save();
      g.fillStyle = 'rgba(42, 48, 54, 0.72)';
      g.fillRect(0, 0, W, H);

      const cw = Math.min(360, W - 36);
      const ch = 250;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      g.fillStyle = '#6c757d';
      g.beginPath();
      g.roundRect(cx, cy, cw, ch, 18);
      g.fill();
      g.strokeStyle = '#fde047';
      g.lineWidth = 3;
      g.stroke();

      g.fillStyle = '#fde047';
      g.font = 'bold 24px "Comic Sans MS", sans-serif';
      g.textAlign = 'center';
      g.fillText('午后跳房子 · 终曲', W / 2, cy + 48);

      const best = Math.max(score, ctx.getBestScore() || 0);
      g.fillStyle = '#ffffff';
      g.font = 'bold 15px sans-serif';
      g.fillText(`最终得分：${score}   历史最佳：${best}`, W / 2, cy + 94);
      g.fillText(`跃过粉笔格：${step}   完美节拍：${perfects}`, W / 2, cy + 124);
      g.fillStyle = '#f472b6';
      g.fillText(`最高连击：×${maxCombo}   巅峰速度：${Math.min(168, Math.round(96 + maxCombo * 2.2))} BPM`, W / 2, cy + 154);

      const bw = 180;
      const bh = 42;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 62;
      restartBtn = { x: bx, y: by, w: bw, h: bh };
      g.fillStyle = '#fde047';
      g.beginPath();
      g.roundRect(bx, by, bw, bh, 12);
      g.fill();
      g.fillStyle = '#2b3036';
      g.font = 'bold 15px sans-serif';
      g.fillText('再来一局 [回车]', W / 2, by + 26);
      g.restore();
    }

    ctx.raf((dt) => {
      elapsed += dt;

      if (state === 'playing') {
        const beatDur = 60 / bpm;
        prevBeatPhase = beatPhase;
        beatPhase += dt / beatDur;

        // Xylophone beat pulse fires whenever phase crosses 0.0
        if (prevBeatPhase < 0 && beatPhase >= 0) {
          beatPulse = 1;
          beatCount++;
          const baseFreq = XYLOPHONE_MELODY[beatCount % XYLOPHONE_MELODY.length];
          playXylophone(baseFreq * 0.5, beatCount % 4 === 0);
        }

        // Check missed beat once past late window (+0.44)
        if (started && !jumpedThisBeat && beatPhase >= 0.44) {
          jumpedThisBeat = true;
          handleMistake('漏拍!');
        }

        // Wrap beatPhase from +0.5 -> -0.5 for next beat cycle
        if (beatPhase >= 0.5) {
          beatPhase -= 1.0;
          jumpedThisBeat = false;
        }
      }

      // Smooth hopping interpolation & camera tracking
      if (player.hopT < 1) {
        player.hopT = Math.min(1, player.hopT + dt * 7.2);
        player.x = lerp(player.sx, player.tx, player.hopT);
        player.y = lerp(player.sy, player.ty, player.hopT);
      }

      // Look slightly ahead of current tile toward next 2 tiles
      const lookTile = path[Math.min(path.length - 1, step + 2)] || path[step];
      const targetCamX = lerp(player.x, lookTile.x, 0.36);
      const targetCamY = lerp(player.y, lookTile.y, 0.48) - 24;
      cam.x = lerp(cam.x, targetCamX, Math.min(1, dt * 6.5));
      cam.y = lerp(cam.y, targetCamY, Math.min(1, dt * 6.5));

      beatPulse = Math.max(0, beatPulse - dt * 5.2);
      missFlash = Math.max(0, missFlash - dt * 3.2);
      for (let i = Math.max(0, step - 4); i < Math.min(path.length, step + 4); i++) {
        path[i].flash = Math.max(0, path[i].flash - dt * 3.5);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].y -= 32 * dt;
        floaters[i].life -= dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }

      drawSidewalkWorld(elapsed);
      drawHopscotchCourse();
      drawRhythmHud();

      if (missFlash > 0) {
        g.fillStyle = `rgba(244, 63, 94, ${missFlash * 0.24})`;
        g.fillRect(0, 0, W, H);
      }

      if (state === 'gameover') drawGameOverOverlay();
    });

    resetGame();

    return {
      destroy() {},
      restart: resetGame,
    };
  },
};
