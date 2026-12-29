// g076: 植物压花翻翻乐 (Herbarium Memory Match)
// 复古植物压花标本 — 精美程序绘制叶脉花卉标本，三档棋盘尺寸，连击配对解锁高分

const MODES = [
  { id: 'easy', label: '初阶 4×3', cols: 4, rows: 3, mult: 1.0 },
  { id: 'med', label: '典藏 4×4', cols: 4, rows: 4, mult: 1.35 },
  { id: 'hard', label: '博物 6×4', cols: 6, rows: 4, mult: 1.8 },
];

const SPECIMENS = [
  { id: 'ginkgo', zh: '银杏', latin: 'Ginkgo biloba', tint: '#d4a234', accent: '#8c6b1f' },
  { id: 'maple', zh: '红枫', latin: 'Acer palmatum', tint: '#c0483e', accent: '#7c2520' },
  { id: 'fern', zh: '蕨叶', latin: 'Dryopteris', tint: '#4a7c59', accent: '#274d33' },
  { id: 'rose', zh: '玫瑰', latin: 'Rosa gallica', tint: '#b56576', accent: '#753345' },
  { id: 'lavender', zh: '薰衣草', latin: 'Lavandula', tint: '#7b68a6', accent: '#4a3a70' },
  { id: 'monstera', zh: '龟背竹', latin: 'Monstera', tint: '#3b6e52', accent: '#1e422e' },
  { id: 'dandelion', zh: '蒲公英', latin: 'Taraxacum', tint: '#8d7b68', accent: '#5a4a3a' },
  { id: 'daisy', zh: '雏菊', latin: 'Bellis perennis', tint: '#d9a441', accent: '#6d5830' },
  { id: 'oak', zh: '橡叶', latin: 'Quercus robur', tint: '#8a7a3e', accent: '#4f441f' },
  { id: 'orchid', zh: '蕙兰', latin: 'Cymbidium', tint: '#c27b9e', accent: '#783c5b' },
  { id: 'poppy', zh: '虞美人', latin: 'Papaver rhoeas', tint: '#d1493f', accent: '#2c2220' },
  { id: 'eucalyptus', zh: '尤加利', latin: 'Eucalyptus', tint: '#5d8a7e', accent: '#35574e' },
];

function drawSpecimenArt(g, sp, r) {
  g.save();
  // Soft watercolor wash halo
  const halo = g.createRadialGradient(0, -r * 0.06, r * 0.08, 0, -r * 0.06, r * 0.92);
  halo.addColorStop(0, sp.tint + '38');
  halo.addColorStop(0.7, sp.tint + '14');
  halo.addColorStop(1, sp.tint + '00');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, -r * 0.05, r * 0.92, 0, Math.PI * 2);
  g.fill();

  g.lineCap = 'round';
  g.lineJoin = 'round';

  switch (sp.id) {
    case 'ginkgo': {
      // Stem
      g.strokeStyle = sp.accent;
      g.lineWidth = r * 0.065;
      g.beginPath(); g.moveTo(0, r * 0.78); g.quadraticCurveTo(r * 0.05, r * 0.35, 0, r * 0.12); g.stroke();
      // Bilobed fan leaf
      g.fillStyle = sp.tint;
      g.beginPath();
      g.moveTo(0, r * 0.14);
      g.bezierCurveTo(-r * 0.75, -r * 0.02, -r * 0.84, -r * 0.65, -r * 0.16, -r * 0.68);
      g.quadraticCurveTo(-r * 0.05, -r * 0.42, 0, -r * 0.34);
      g.quadraticCurveTo(r * 0.05, -r * 0.42, r * 0.16, -r * 0.68);
      g.bezierCurveTo(r * 0.84, -r * 0.65, r * 0.75, -r * 0.02, 0, r * 0.14);
      g.fill();
      g.strokeStyle = sp.accent;
      g.lineWidth = r * 0.032;
      g.stroke();
      // Radiating veins
      g.strokeStyle = 'rgba(110,78,16,0.42)';
      g.lineWidth = r * 0.02;
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        const a = -Math.PI * 0.5 + i * 0.19;
        g.beginPath();
        g.moveTo(0, r * 0.12);
        g.lineTo(Math.cos(a) * r * 0.64, r * 0.12 + Math.sin(a) * r * 0.7);
        g.stroke();
      }
      break;
    }
    case 'maple': {
      g.strokeStyle = sp.accent;
      g.lineWidth = r * 0.055;
      g.beginPath(); g.moveTo(0, r * 0.82); g.lineTo(0, r * 0.15); g.stroke();
      g.fillStyle = sp.tint;
      g.beginPath();
      const lobes = [
        [-0.58, 0.25], [-0.42, 0.06], [-0.82, -0.18], [-0.36, -0.14],
        [-0.44, -0.62], [-0.14, -0.34], [0, -0.82], [0.14, -0.34],
        [0.44, -0.62], [0.36, -0.14], [0.82, -0.18], [0.42, 0.06], [0.58, 0.25], [0, 0.18],
      ];
      g.moveTo(0, r * 0.18);
      for (const [lx, ly] of lobes) g.lineTo(lx * r, ly * r);
      g.closePath();
      g.fill();
      g.strokeStyle = sp.accent; g.lineWidth = r * 0.03; g.stroke();
      g.strokeStyle = 'rgba(255,235,215,0.45)'; g.lineWidth = r * 0.022;
      for (const [tx, ty] of [[0, -0.7], [-0.66, -0.15], [0.66, -0.15], [-0.48, 0.2], [0.48, 0.2]]) {
        g.beginPath(); g.moveTo(0, r * 0.14); g.lineTo(tx * r, ty * r); g.stroke();
      }
      break;
    }
    case 'fern': {
      g.strokeStyle = sp.accent;
      g.lineWidth = r * 0.055;
      g.beginPath(); g.moveTo(0, r * 0.82); g.quadraticCurveTo(-r * 0.05, 0, 0, -r * 0.78); g.stroke();
      g.fillStyle = sp.tint;
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const y = r * (0.55 - t * 1.24);
        const len = r * (0.58 - Math.abs(t - 0.32) * 0.55);
        for (const side of [-1, 1]) {
          g.save();
          g.translate(0, y);
          g.rotate(side * (-0.36 - t * 0.24));
          g.beginPath();
          g.ellipse(side * len * 0.52, 0, len * 0.54, r * (0.11 - t * 0.045), 0, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = sp.accent + '88'; g.lineWidth = r * 0.018; g.stroke();
          g.restore();
        }
      }
      break;
    }
    case 'rose': {
      g.strokeStyle = '#4a7c59';
      g.lineWidth = r * 0.055;
      g.beginPath(); g.moveTo(0, r * 0.82); g.quadraticCurveTo(r * 0.08, r * 0.4, 0, r * 0.05); g.stroke();
      // Small leaves
      g.fillStyle = '#4a7c59';
      for (const [sx, sy, rot] of [[-0.28, 0.48, -0.6], [0.28, 0.4, 0.65]]) {
        g.save(); g.translate(sx * r, sy * r); g.rotate(rot);
        g.beginPath(); g.ellipse(0, 0, r * 0.24, r * 0.11, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // Layered pressed petals
      const layers = [
        { cnt: 6, rad: 0.42, pr: 0.34, col: '#c97b8a' },
        { cnt: 5, rad: 0.24, pr: 0.28, col: '#b56576' },
        { cnt: 4, rad: 0.11, pr: 0.19, col: '#924457' },
      ];
      for (const L of layers) {
        g.fillStyle = L.col;
        for (let i = 0; i < L.cnt; i++) {
          const a = (i / L.cnt) * Math.PI * 2 + L.rad * 4;
          const px = Math.cos(a) * L.rad * r;
          const py = -r * 0.22 + Math.sin(a) * L.rad * r;
          g.beginPath(); g.arc(px, py, L.pr * r, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#6e2c3c88'; g.lineWidth = r * 0.022; g.stroke();
        }
      }
      break;
    }
    case 'lavender': {
      for (const [ox, tilt] of [[-0.22, -0.14], [0, 0], [0.22, 0.14]]) {
        g.save();
        g.translate(ox * r, r * 0.78);
        g.rotate(tilt);
        g.strokeStyle = '#4a7c59';
        g.lineWidth = r * 0.04;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 1.48); g.stroke();
        for (let k = 0; k < 7; k++) {
          const yy = -r * (0.68 + k * 0.125);
          const sz = r * (0.12 - k * 0.008);
          g.fillStyle = k % 2 ? '#7b68a6' : '#9682c4';
          g.beginPath(); g.ellipse(-sz * 0.7, yy, sz * 0.75, sz * 1.15, -0.35, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(sz * 0.7, yy, sz * 0.75, sz * 1.15, 0.35, 0, Math.PI * 2); g.fill();
        }
        g.restore();
      }
      break;
    }
    case 'monstera': {
      g.strokeStyle = sp.accent; g.lineWidth = r * 0.06;
      g.beginPath(); g.moveTo(0, r * 0.82); g.lineTo(0, r * 0.24); g.stroke();
      g.fillStyle = sp.tint;
      g.beginPath();
      g.moveTo(0, -r * 0.74);
      g.bezierCurveTo(r * 0.85, -r * 0.42, r * 0.82, r * 0.44, 0, r * 0.36);
      g.bezierCurveTo(-r * 0.82, r * 0.44, -r * 0.85, -r * 0.42, 0, -r * 0.74);
      g.fill();
      // Fenestration cutouts in paper color
      g.fillStyle = '#faf6ea';
      for (const side of [-1, 1]) {
        for (const [ry, rw] of [[-0.28, 0.42], [0.02, 0.46]]) {
          g.beginPath();
          g.ellipse(side * r * 0.48, ry * r, rw * r, r * 0.075, side * 0.22, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.strokeStyle = '#a4c9b2'; g.lineWidth = r * 0.032;
      g.beginPath(); g.moveTo(0, r * 0.32); g.lineTo(0, -r * 0.64); g.stroke();
      break;
    }
    case 'dandelion': {
      g.strokeStyle = '#6c7c56'; g.lineWidth = r * 0.05;
      g.beginPath(); g.moveTo(-r * 0.14, r * 0.82); g.quadraticCurveTo(-r * 0.04, r * 0.32, 0, -r * 0.14); g.stroke();
      // Puffball spokes
      g.strokeStyle = sp.accent;
      g.lineWidth = r * 0.02;
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const len = r * (0.46 + (i % 3) * 0.05);
        const x2 = Math.cos(a) * len;
        const y2 = -r * 0.16 + Math.sin(a) * len;
        g.beginPath(); g.moveTo(0, -r * 0.16); g.lineTo(x2, y2); g.stroke();
        g.fillStyle = '#fffdf6';
        g.beginPath(); g.arc(x2, y2, r * 0.055, 0, Math.PI * 2); g.fill();
        g.stroke();
      }
      g.fillStyle = sp.accent;
      g.beginPath(); g.arc(0, -r * 0.16, r * 0.11, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'daisy': {
      g.strokeStyle = '#4a7c59'; g.lineWidth = r * 0.05;
      g.beginPath(); g.moveTo(0, r * 0.82); g.lineTo(0, -r * 0.12); g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.save();
        g.translate(0, -r * 0.18);
        g.rotate(a);
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#b9ad99';
        g.lineWidth = r * 0.024;
        g.beginPath(); g.ellipse(r * 0.38, 0, r * 0.28, r * 0.105, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.restore();
      }
      g.fillStyle = '#e0a938';
      g.beginPath(); g.arc(0, -r * 0.18, r * 0.21, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#a37117'; g.lineWidth = r * 0.028; g.stroke();
      break;
    }
    case 'oak': {
      g.strokeStyle = sp.accent; g.lineWidth = r * 0.055;
      g.beginPath(); g.moveTo(0, r * 0.82); g.lineTo(0, r * 0.32); g.stroke();
      g.fillStyle = sp.tint;
      g.beginPath();
      g.moveTo(0, r * 0.38);
      for (const side of [1, -1]) {
        const pts = side === 1
          ? [[0.34, 0.22], [0.22, 0.08], [0.58, -0.05], [0.28, -0.22], [0.52, -0.42], [0.22, -0.56], [0, -0.78]]
          : [[-0.22, -0.56], [-0.52, -0.42], [-0.28, -0.22], [-0.58, -0.05], [-0.22, 0.08], [-0.34, 0.22], [0, 0.38]];
        for (const [px, py] of pts) g.quadraticCurveTo(px * r * 1.05, py * r, px * r, py * r);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = sp.accent; g.lineWidth = r * 0.03; g.stroke();
      g.strokeStyle = 'rgba(248,238,200,0.45)'; g.lineWidth = r * 0.025;
      g.beginPath(); g.moveTo(0, r * 0.34); g.lineTo(0, -r * 0.68); g.stroke();
      break;
    }
    case 'orchid': {
      g.strokeStyle = '#4a7c59'; g.lineWidth = r * 0.048;
      g.beginPath(); g.moveTo(-r * 0.24, r * 0.82); g.quadraticCurveTo(-r * 0.2, -r * 0.1, r * 0.22, -r * 0.62); g.stroke();
      for (const [fx, fy, sc] of [[-0.12, 0.22, 0.85], [0.06, -0.14, 0.96], [0.24, -0.52, 0.78]]) {
        g.save(); g.translate(fx * r, fy * r); g.scale(sc, sc);
        g.fillStyle = '#e8b9cf';
        g.strokeStyle = sp.accent; g.lineWidth = r * 0.025;
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI * 0.5 + k * (Math.PI * 2 / 5);
          g.beginPath();
          g.ellipse(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18, r * 0.17, r * 0.1, a, 0, Math.PI * 2);
          g.fill(); g.stroke();
        }
        g.fillStyle = sp.accent;
        g.beginPath(); g.arc(0, r * 0.04, r * 0.08, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      break;
    }
    case 'poppy': {
      g.strokeStyle = '#4a7c59'; g.lineWidth = r * 0.05;
      g.beginPath(); g.moveTo(0, r * 0.82); g.quadraticCurveTo(-r * 0.08, r * 0.32, 0, -r * 0.12); g.stroke();
      g.fillStyle = sp.tint;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        g.beginPath();
        g.arc(Math.cos(a) * r * 0.26, -r * 0.18 + Math.sin(a) * r * 0.26, r * 0.34, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#92292288'; g.lineWidth = r * 0.025; g.stroke();
      }
      g.fillStyle = '#251d1b';
      g.beginPath(); g.arc(0, -r * 0.18, r * 0.16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e7c972';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.beginPath(); g.arc(Math.cos(a) * r * 0.19, -r * 0.18 + Math.sin(a) * r * 0.19, r * 0.026, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case 'eucalyptus': {
      g.strokeStyle = '#6f5c49'; g.lineWidth = r * 0.048;
      g.beginPath(); g.moveTo(0, r * 0.82); g.quadraticCurveTo(r * 0.06, 0, -r * 0.04, -r * 0.72); g.stroke();
      for (let i = 0; i < 5; i++) {
        const y = r * (0.48 - i * 0.26);
        const rad = r * (0.24 - i * 0.024);
        for (const side of [-1, 1]) {
          g.fillStyle = i % 2 ? '#5d8a7e' : '#73a194';
          g.beginPath(); g.arc(side * rad * 1.05, y + side * r * 0.04, rad, 0, Math.PI * 2); g.fill();
          g.strokeStyle = sp.accent + '88'; g.lineWidth = r * 0.022; g.stroke();
        }
      }
      break;
    }
  }

  // Translucent archival masking tape holding the stem
  g.save();
  g.translate(0, r * 0.52);
  g.rotate(-0.08);
  g.fillStyle = 'rgba(232, 222, 194, 0.78)';
  g.fillRect(-r * 0.34, -r * 0.09, r * 0.68, r * 0.18);
  g.strokeStyle = 'rgba(155, 138, 108, 0.38)';
  g.lineWidth = 1;
  g.strokeRect(-r * 0.34, -r * 0.09, r * 0.68, r * 0.18);
  g.restore();

  g.restore();
}

export default {
  id: 'g076',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';

    const hi = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = hi;
    let cw = hi.w;
    let ch = hi.h;

    let modeIdx = 1; // default 4x4
    let cards = [];
    let flipped = [];
    let lockUntil = 0;
    let pendingHide = null;
    let moves = 0;
    let combo = 0;
    let maxCombo = 0;
    let matchedPairs = 0;
    let totalPairs = 8;
    let score = 0;
    let elapsed = 0;
    let started = false;
    let won = false;
    let hintsLeft = 2;
    let hoveredIdx = -1;
    let petals = [];
    let uiButtons = [];
    let cardRects = [];

    function shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    function computeLayout() {
      const m = MODES[modeIdx];
      const topBar = 54;
      const botPad = 24;
      const sidePad = Math.max(20, cw * 0.05);
      const availW = cw - sidePad * 2;
      const availH = ch - topBar - botPad;
      const gap = clamp(Math.min(availW, availH) * 0.025, 8, 16);

      // Ideal specimen card aspect ratio ~ 0.78 (portrait folio)
      let cardW = (availW - gap * (m.cols - 1)) / m.cols;
      let cardH = (availH - gap * (m.rows - 1)) / m.rows;
      if (cardW / cardH > 0.84) cardW = cardH * 0.84;
      else cardH = Math.min(cardH, cardW / 0.72);

      const gridW = cardW * m.cols + gap * (m.cols - 1);
      const gridH = cardH * m.rows + gap * (m.rows - 1);
      const ox = (cw - gridW) * 0.5;
      const oy = topBar + (availH - gridH) * 0.5;

      cardRects = [];
      for (let r = 0; r < m.rows; r++) {
        for (let c = 0; c < m.cols; c++) {
          cardRects.push({
            x: ox + c * (cardW + gap),
            y: oy + r * (cardH + gap),
            w: cardW,
            h: cardH,
          });
        }
      }

      // Header buttons
      uiButtons = [];
      const btnH = 30;
      const btnY = 12;
      let bx = Math.max(16, ox);
      MODES.forEach((md, i) => {
        const bw = 78;
        uiButtons.push({ id: `mode_${i}`, label: md.label, x: bx, y: btnY, w: bw, h: btnH, active: i === modeIdx });
        bx += bw + 8;
      });
      const hintW = 86;
      const hintX = Math.min(cw - hintW - 16, ox + gridW - hintW);
      if (hintX > bx + 8) {
        uiButtons.push({ id: 'hint', label: `提示 (${hintsLeft})`, x: hintX, y: btnY, w: hintW, h: btnH, active: false });
      } else {
        uiButtons.push({ id: 'hint', label: `提示(${hintsLeft})`, x: bx + 4, y: btnY, w: 68, h: btnH, active: false });
      }
    }

    function startRound(idx = modeIdx) {
      modeIdx = idx;
      const m = MODES[modeIdx];
      totalPairs = (m.cols * m.rows) / 2;
      const chosen = shuffle([...SPECIMENS]).slice(0, totalPairs);
      const deck = shuffle([...chosen, ...chosen]);
      cards = deck.map((sp, i) => ({
        sp,
        idx: i,
        flip: 0,
        targetFlip: 0,
        matched: false,
        matchAnim: 0,
        shake: 0,
        hintGlow: 0,
        dealDelay: i * 0.025,
      }));
      flipped = [];
      pendingHide = null;
      lockUntil = 0;
      moves = 0;
      combo = 0;
      maxCombo = 0;
      matchedPairs = 0;
      score = 0;
      elapsed = 0;
      started = false;
      won = false;
      hintsLeft = 2;
      petals = [];
      computeLayout();
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const m = MODES[modeIdx];
      ctx.setHudInfo(
        `${m.label} · 已收录 ${matchedPairs}/${totalPairs} · 步数 ${moves} · 连击 ×${Math.max(1, combo)} · 得分 ${score}`
      );
    }

    function spawnPetals(cx, cy, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 95;
        petals.push({
          x: cx, y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 25,
          rot: Math.random() * 6.28,
          vrot: (Math.random() - 0.5) * 6,
          size: 4 + Math.random() * 4.5,
          color,
          life: 0.9 + Math.random() * 0.5,
          max: 1.4,
        });
      }
    }

    function triggerHint() {
      if (won || hintsLeft <= 0 || pendingHide) return;
      const unmatched = cards.filter((c) => !c.matched && c.targetFlip === 0);
      if (unmatched.length < 2) return;
      const byId = new Map();
      let pair = null;
      for (const c of unmatched) {
        if (byId.has(c.sp.id)) { pair = [byId.get(c.sp.id), c]; break; }
        byId.set(c.sp.id, c);
      }
      if (!pair) return;
      hintsLeft--;
      pair[0].hintGlow = 1.6;
      pair[1].hintGlow = 1.6;
      ctx.audio.sfx('bell', 'paper');
      computeLayout();
    }

    function handleCardClick(idx, now) {
      if (won) return;
      if (now < lockUntil) return;
      if (pendingHide) {
        pendingHide.forEach((c) => { c.targetFlip = 0; });
        pendingHide = null;
      }
      const card = cards[idx];
      if (!card || card.matched || card.targetFlip === 1) return;

      started = true;
      card.targetFlip = 1;
      flipped.push(card);
      ctx.audio.sfx('click', 'paper');

      if (flipped.length === 2) {
        moves++;
        const [a, b] = flipped;
        flipped = [];
        if (a.sp.id === b.sp.id) {
          a.matched = true;
          b.matched = true;
          a.matchAnim = 1;
          b.matchAnim = 1;
          matchedPairs++;
          combo++;
          maxCombo = Math.max(maxCombo, combo);
          const m = MODES[modeIdx];
          score += Math.round((100 + (combo - 1) * 60) * m.mult);
          const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
          ctx.audio.playTone(notes[Math.min(notes.length - 1, combo - 1)], 0.24, 'triangle', 0.22);
          for (const c of [a, b]) {
            const r = cardRects[c.idx];
            if (r) spawnPetals(r.x + r.w * 0.5, r.y + r.h * 0.5, c.sp.tint, 12);
          }
          ctx.reportScore(score);
          if (matchedPairs >= totalPairs) {
            const effBonus = Math.max(0, Math.round((totalPairs * 2.6 - moves) * 45 * m.mult));
            const timeBonus = Math.max(0, Math.round((95 - elapsed) * 6 * m.mult));
            score += effBonus + timeBonus;
            won = true;
            ctx.reportScore(score);
            ctx.reportState('won');
            ctx.audio.sfx('win', 'guzheng');
            spawnPetals(cw * 0.5, ch * 0.42, '#b56576', 24);
            spawnPetals(cw * 0.5, ch * 0.42, '#4a7c59', 20);
          }
        } else {
          combo = 0;
          a.shake = 0.36;
          b.shake = 0.36;
          pendingHide = [a, b];
          lockUntil = now + 0.62;
          ctx.audio.sfx('error', 'paper');
        }
        updateHud();
      }
    }

    function getCanvasPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    const onPointerDown = (e) => {
      const p = getCanvasPos(e);
      const now = performance.now() / 1000;
      for (const b of uiButtons) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          ctx.audio.sfx('click', 'paper');
          if (b.id === 'hint') triggerHint();
          else if (b.id.startsWith('mode_')) startRound(Number(b.id.slice(5)));
          return;
        }
      }
      if (won) {
        startRound((modeIdx + 1) % MODES.length);
        ctx.audio.sfx('click', 'paper');
        return;
      }
      for (let i = 0; i < cardRects.length; i++) {
        const r = cardRects[i];
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
          handleCardClick(i, now);
          return;
        }
      }
    };

    const onPointerMove = (e) => {
      const p = getCanvasPos(e);
      hoveredIdx = -1;
      for (let i = 0; i < cardRects.length; i++) {
        const r = cardRects[i];
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
          hoveredIdx = i;
          break;
        }
      }
      const overBtn = uiButtons.some((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      canvas.style.cursor = hoveredIdx >= 0 || overBtn || won ? 'pointer' : 'default';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (won) startRound(modeIdx);
      } else if (e.key === '1') startRound(0);
      else if (e.key === '2') startRound(1);
      else if (e.key === '3') startRound(2);
      else if (e.key === 'h' || e.key === 'H') triggerHint();
    });

    ctx.onResize(() => {
      const s = hi.resize();
      cw = s.w;
      ch = s.h;
      computeLayout();
    });

    function drawCard(card, rect, isHover) {
      const cx = rect.x + rect.w * 0.5;
      const cy = rect.y + rect.h * 0.5;
      const lift = isHover && !card.matched && card.targetFlip === 0 ? -3 : 0;
      const shakeX = card.shake > 0 ? Math.sin(card.shake * 42) * 5 * card.shake : 0;
      const angle = card.flip * Math.PI;
      const scaleX = Math.max(0.03, Math.abs(Math.cos(angle)));
      const showFront = card.flip >= 0.5;
      const pulse = card.matchAnim > 0 ? 1 + Math.sin(card.matchAnim * Math.PI) * 0.06 : 1;

      g.save();
      g.translate(cx + shakeX, cy + lift);
      g.scale(scaleX * pulse, pulse);

      const hw = rect.w * 0.5;
      const hh = rect.h * 0.5;

      // Drop shadow
      g.fillStyle = 'rgba(72, 58, 40, 0.18)';
      g.beginPath();
      g.roundRect(-hw + 2, -hh + 4, rect.w, rect.h, 7);
      g.fill();

      if (!showFront) {
        // Botanical specimen folio cover (back)
        g.fillStyle = card.hintGlow > 0 ? '#dbe7d4' : '#e6dfc8';
        g.beginPath();
        g.roundRect(-hw, -hh, rect.w, rect.h, 7);
        g.fill();

        g.strokeStyle = card.hintGlow > 0 ? '#b56576' : '#4a7c59';
        g.lineWidth = card.hintGlow > 0 ? 2.4 : 1.5;
        g.stroke();

        // Inner ornamental frame
        g.strokeStyle = 'rgba(74, 124, 89, 0.45)';
        g.lineWidth = 1;
        g.strokeRect(-hw + 6, -hh + 6, rect.w - 12, rect.h - 12);

        // Minimal pressed-leaf emblem in center
        const er = Math.min(rect.w, rect.h) * 0.22;
        g.strokeStyle = '#4a7c59';
        g.fillStyle = 'rgba(74, 124, 89, 0.16)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(0, 0, er * 0.55, er, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.beginPath(); g.moveTo(0, er * 0.85); g.lineTo(0, -er * 0.85); g.stroke();
        // Tiny wax rose dot
        g.fillStyle = '#b56576';
        g.beginPath(); g.arc(0, 0, er * 0.18, 0, Math.PI * 2); g.fill();
      } else {
        // Herbarium specimen front sheet
        g.fillStyle = card.matched ? '#fdfaf0' : '#faf6ea';
        g.beginPath();
        g.roundRect(-hw, -hh, rect.w, rect.h, 7);
        g.fill();

        g.strokeStyle = card.matched ? '#4a7c59' : '#c6baa0';
        g.lineWidth = card.matched ? 2 : 1.2;
        g.stroke();

        // Hairline specimen mount border
        g.strokeStyle = 'rgba(130, 114, 90, 0.25)';
        g.lineWidth = 0.8;
        g.strokeRect(-hw + 5, -hh + 5, rect.w - 10, rect.h - 10);

        // Procedural botanical drawing
        const artR = Math.min(rect.w * 0.37, rect.h * 0.32);
        g.save();
        g.translate(0, -rect.h * 0.08);
        drawSpecimenArt(g, card.sp, artR);
        g.restore();

        // Specimen caption at bottom
        const zhSize = clamp(Math.floor(rect.w * 0.145), 11, 16);
        const latSize = clamp(Math.floor(rect.w * 0.088), 8, 11);
        g.textAlign = 'center';
        g.fillStyle = '#3b3026';
        g.font = `600 ${zhSize}px "Noto Serif SC", Georgia, serif`;
        g.fillText(card.sp.zh, 0, hh - Math.max(18, rect.h * 0.14));

        g.fillStyle = '#7a6c5d';
        g.font = `italic ${latSize}px Georgia, serif`;
        g.fillText(card.sp.latin, 0, hh - Math.max(7, rect.h * 0.055));

        // Archival collector stamp when matched
        if (card.matched) {
          g.save();
          g.translate(hw - 16, -hh + 16);
          g.rotate(0.22);
          g.strokeStyle = 'rgba(181, 101, 118, 0.78)';
          g.lineWidth = 1.2;
          g.strokeRect(-10, -7, 20, 14);
          g.fillStyle = 'rgba(181, 101, 118, 0.85)';
          g.font = 'bold 8px "Noto Serif SC", serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('藏', 0, 0.5);
          g.restore();
        }
      }
      g.restore();
    }

    function render(dt, now) {
      // Aged cotton rag herbarium desk paper
      ctx.styles.drawInkPaper(g, cw, ch);
      g.fillStyle = 'rgba(245, 240, 225, 0.52)';
      g.fillRect(0, 0, cw, ch);

      // Subtle botanical frame border around viewport
      g.strokeStyle = 'rgba(74, 124, 89, 0.22)';
      g.lineWidth = 1;
      g.strokeRect(8, 8, cw - 16, ch - 16);

      // Top mode & hint buttons
      for (const b of uiButtons) {
        g.save();
        g.fillStyle = b.active ? '#4a7c59' : 'rgba(250, 246, 234, 0.9)';
        g.beginPath();
        g.roundRect(b.x, b.y, b.w, b.h, 15);
        g.fill();
        g.strokeStyle = b.active ? '#355c41' : 'rgba(74, 124, 89, 0.45)';
        g.lineWidth = 1.2;
        g.stroke();
        g.fillStyle = b.active ? '#f5f0e1' : '#3e5946';
        g.font = '600 12px "Noto Serif SC", system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 0.5);
        g.restore();
      }

      // Update animations
      if (started && !won) elapsed += dt;
      if (pendingHide && now >= lockUntil) {
        pendingHide.forEach((c) => { c.targetFlip = 0; });
        pendingHide = null;
      }

      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        c.flip = lerp(c.flip, c.targetFlip, 1 - Math.exp(-15 * dt));
        if (Math.abs(c.flip - c.targetFlip) < 0.005) c.flip = c.targetFlip;
        if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
        if (c.matchAnim > 0) c.matchAnim = Math.max(0, c.matchAnim - dt * 2.2);
        if (c.hintGlow > 0) c.hintGlow = Math.max(0, c.hintGlow - dt);
        if (cardRects[i]) drawCard(c, cardRects[i], i === hoveredIdx);
      }

      // Floating pressed-petal particles
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 42 * dt;
        p.vx *= 0.98;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) { petals.splice(i, 1); continue; }
        g.save();
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.beginPath();
        g.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Victory archival seal card
      if (won) {
        g.save();
        g.fillStyle = 'rgba(42, 34, 24, 0.45)';
        g.fillRect(0, 0, cw, ch);
        const w = Math.min(360, cw - 36);
        const h = 210;
        const x = (cw - w) * 0.5;
        const y = (ch - h) * 0.5;
        g.fillStyle = '#faf6ea';
        g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
        g.strokeStyle = '#4a7c59'; g.lineWidth = 2.5; g.stroke();
        g.strokeStyle = 'rgba(181, 101, 118, 0.55)'; g.lineWidth = 1;
        g.strokeRect(x + 8, y + 8, w - 16, h - 16);

        g.textAlign = 'center';
        g.fillStyle = '#365840';
        g.font = 'bold 24px "Noto Serif SC", Georgia, serif';
        g.fillText('标本集收录圆满', cw * 0.5, y + 52);

        g.fillStyle = '#5a4c3d';
        g.font = '14px system-ui, sans-serif';
        g.fillText(`翻牌 ${moves} 步 · 用时 ${elapsed.toFixed(1)} 秒 · 最高连击 ×${maxCombo}`, cw * 0.5, y + 96);

        g.fillStyle = '#b56576';
        g.font = 'bold 26px Georgia, serif';
        g.fillText(`${score} 分`, cw * 0.5, y + 138);

        g.fillStyle = '#4a7c59';
        g.font = '600 14px system-ui, sans-serif';
        g.fillText('点击画面切换下一尺寸 · 或点击上方标签重开', cw * 0.5, y + 180);
        g.restore();
      }
    }

    startRound(1);

    ctx.raf((dt, now) => {
      render(dt, now);
    });

    return {
      restart() {
        startRound(modeIdx);
      },
      destroy() {},
    };
  },
};
