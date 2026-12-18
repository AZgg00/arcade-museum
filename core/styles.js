// Procedural surface textures & aesthetic generators for radically diverse game worlds
const noiseTileCache = new Map();
const ctxPatternMap = new WeakMap();
const rawStyleRandom = Math.random.bind(Math);

export function makeNoisePattern(ctx, colorA, colorB, alpha = 0.06, size = 64) {
  const key = `${colorA}|${colorB}|${alpha}|${size}`;
  let tile = noiseTileCache.get(key);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const g = tile.getContext('2d');
    g.fillStyle = colorA;
    g.fillRect(0, 0, size, size);
    g.fillStyle = colorB;
    g.globalAlpha = alpha;
    for (let i = 0; i < size * size * 0.45; i++) {
      const x = Math.floor(rawStyleRandom() * size);
      const y = Math.floor(rawStyleRandom() * size);
      g.fillRect(x, y, 1, 1);
    }
    noiseTileCache.set(key, tile);
  }
  const realTarget = ctx._t !== undefined ? ctx._t : ctx;
  if (!realTarget) return ctx.createPattern(tile, 'repeat');
  let perCtx = ctxPatternMap.get(realTarget);
  if (!perCtx) {
    perCtx = new Map();
    ctxPatternMap.set(realTarget, perCtx);
  }
  if (perCtx.has(key)) return perCtx.get(key);
  const pat = realTarget.createPattern(tile, 'repeat');
  perCtx.set(key, pat);
  return pat;
}

export const StyleRenderer = {
  // Warm rice paper / Chinese Shuimo ink wash backdrop
  drawInkPaper(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f6f1e5');
    grad.addColorStop(0.5, '#efe7d5');
    grad.addColorStop(1, '#e6dcc5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const pat = makeNoisePattern(ctx, 'rgba(0,0,0,0)', '#5c4d3c', 0.06, 96);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
    }
    // Subtle distant ink mountain wash
    ctx.save();
    ctx.fillStyle = 'rgba(42, 46, 52, 0.06)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) {
      const y = h * 0.72 + Math.sin(x * 0.008) * 35 + Math.cos(x * 0.021) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  // Architectural Blueprint CAD grid
  drawBlueprint(ctx, w, h) {
    ctx.fillStyle = '#0f3666';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(135, 206, 250, 0.14)';
    ctx.lineWidth = 1;
    const step = 24;
    ctx.beginPath();
    for (let x = 0; x <= w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.beginPath();
    for (let x = 0; x <= w; x += step * 4) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += step * 4) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  },

  // Green/Amber phosphor CRT oscilloscope
  drawCRT(ctx, w, h, tint = '#05150c', lineColor = 'rgba(56, 255, 130, 0.05)') {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, tint);
    grad.addColorStop(1, '#020604');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = lineColor;
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  },

  // Dusty classroom slate chalkboard
  drawChalkboard(ctx, w, h) {
    const grad = ctx.createRadialGradient(w * 0.45, h * 0.4, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    grad.addColorStop(0, '#2a4236');
    grad.addColorStop(1, '#1a2c24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const pat = makeNoisePattern(ctx, 'rgba(0,0,0,0)', '#ffffff', 0.04, 80);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
    }
  },

  // Warm polished wood tabletop
  drawWood(ctx, w, h, base = '#c89b6e', grain = 'rgba(92, 52, 20, 0.08)') {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = grain;
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 9) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 60) {
        ctx.lineTo(x, y + Math.sin(x * 0.015 + y * 0.1) * 3);
      }
      ctx.stroke();
    }
  },

  // Spiral notebook / graph paper
  drawGraphPaper(ctx, w, h, paper = '#fcfbf7', line = 'rgba(66, 133, 244, 0.16)') {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 22) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += 22) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(234, 67, 53, 0.25)';
    ctx.beginPath();
    ctx.moveTo(48, 0);
    ctx.lineTo(48, h);
    ctx.stroke();
  },

  // Emerald casino / tabletop felt
  drawFelt(ctx, w, h, center = '#1b5e3c', edge = '#0f3b25') {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, center);
    grad.addColorStop(1, edge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const pat = makeNoisePattern(ctx, 'rgba(0,0,0,0)', '#ffffff', 0.035, 64);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
    }
  },

  // Olive dot-matrix GameBoy LCD
  drawGameBoyLCD(ctx, w, h) {
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15, 56, 15, 0.07)';
    for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  },

  // Parchment / vintage manuscript
  drawParchment(ctx, w, h) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, '#f5e8c8');
    grad.addColorStop(0.75, '#e8d3a3');
    grad.addColorStop(1, '#cda96e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const pat = makeNoisePattern(ctx, 'rgba(0,0,0,0)', '#5c3d1e', 0.06, 80);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
    }
  },

  // Synthwave sunset grid
  drawSynthwave(ctx, w, h, horizonRatio = 0.56) {
    const hy = h * horizonRatio;
    const sky = ctx.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#0c0424');
    sky.addColorStop(0.6, '#2d0b52');
    sky.addColorStop(1, '#b8256b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, hy);
    // Sun
    const sunGrad = ctx.createLinearGradient(0, hy - 95, 0, hy + 10);
    sunGrad.addColorStop(0, '#ffe66d');
    sunGrad.addColorStop(1, '#ff2a85');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w / 2, hy - 18, Math.min(w, h) * 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Ground
    const gnd = ctx.createLinearGradient(0, hy, 0, h);
    gnd.addColorStop(0, '#1c0538');
    gnd.addColorStop(1, '#090118');
    ctx.fillStyle = gnd;
    ctx.fillRect(0, hy, w, h - hy);
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.28)';
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 28, hy);
      ctx.lineTo(w / 2 + i * 160, h);
      ctx.stroke();
    }
    for (let k = 1; k <= 8; k++) {
      const y = hy + Math.pow(k / 8, 2) * (h - hy);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  },
};
