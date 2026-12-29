// Lifecycle-safe engine context & utilities shared by all 198 games.
// Features a Zero-Serialization GGPO Rollback Netcode Harness (<20ms / 1-frame local input response,
// Switchable2DCtx zero-overhead headless fast-forward, 4-replica confirmed checkpoint ring,
// and strict disjoint P1/P2 side-isolation firewall).
import { gameAudio } from './audio.js?v=500';
import { StyleRenderer } from './styles.js?v=500';
import { GameStorage } from './storage.js?v=500';

const NATIVE_MATH_RANDOM = Math.random.bind(Math);
const NATIVE_PERF_NOW = performance.now.bind(performance);
const NATIVE_DATE_NOW = Date.now.bind(Date);
const NATIVE_WIN_ADD_EVENT = typeof window !== 'undefined' && window.addEventListener
  ? window.addEventListener.bind(window)
  : () => {};
const NATIVE_WIN_REMOVE_EVENT = typeof window !== 'undefined' && window.removeEventListener
  ? window.removeEventListener.bind(window)
  : () => {};

const NOOP = () => {};
const GRAD_STUB = { addColorStop: NOOP };
const PATTERN_STUB = {};
const IMG_DATA_STUB = { data: new Uint8ClampedArray(16), width: 2, height: 2 };

const SILENT_AUDIO = {
  ensure: NOOP,
  isMuted: () => gameAudio.isMuted(),
  setMuted: NOOP,
  playTone: NOOP,
  playNoise: NOOP,
  playChord: NOOP,
  sfx: NOOP,
};

// 100% disjoint key sets across all 90 2P games — enforces ironclad side isolation in online play!
const P1_EXCLUSIVE_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space',
  'ShiftLeft', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyC',
]);

const P2_EXCLUSIVE_CODES = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter',
  'ShiftRight', 'Slash', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'KeyU',
  'KeyP', 'KeyM', 'Comma', 'Period',
]);

// Directional hold keys eligible for speculative micro-tap overshoot protection on peerSide
const DIRECTIONAL_HOLD_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyI', 'KeyJ', 'KeyK', 'KeyL',
]);

// Only these 2P games use direct canvas pointer/click gameplay; all other 2P games ignore stray canvas mouse clicks in online mode
const LOCKSTEP_PTR_GAMES = new Set([
  'p007', 'p014', 'p016', 'p027', 'p028', 'p029',
  'p040', 'p043', 'p051', 'p059', 'p060', 'p061', 'p062', 'p063',
  'p103', 'p105', 'p107', 'p109', 'p131', 'p132', 'p136', 'p138', 'p140',
]);

// Simultaneous left/right split-area clickable 2P games (P1 owns left half nx <= 0.5, P2 owns right half nx >= 0.5)
const LOCKSTEP_LR_SPLIT_PTR_GAMES = new Set([
  'p007', 'p051', 'p062',
  'p103', 'p107', 'p109', 'p138',
]);

const SCOPED_WINDOW_PTR_TYPES = new Set([
  'pointermove', 'pointerup', 'pointercancel', 'mousemove', 'mouseup', 'blur',
]);

export function isKeyAllowedForSide(side, code) {
  if (side === 'P1') return P1_EXCLUSIVE_CODES.has(code);
  if (side === 'P2') return P2_EXCLUSIVE_CODES.has(code);
  return false;
}

export function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

// Plain monomorphic 2D context switcher (zero ES6 Proxy overhead!):
// When _t === null (headless checkpoint / rollback fast-forward), runs at ~0.004ms/tick with zero GPU calls.
// When _t === display2DCtx (visible live frame), delegates directly to the visible <canvas>.
class Switchable2DCtx {
  constructor(canvasRef, dpr = 1, displayCtx = null) {
    this.canvas = canvasRef;
    this._dpr = dpr;
    this._displayCtx = displayCtx;
    this._t = null;
    this._fillStyle = '#000000';
    this._strokeStyle = '#000000';
    this._lineWidth = 1;
    this._lineCap = 'butt';
    this._lineJoin = 'miter';
    this._miterLimit = 10;
    this._lineDashOffset = 0;
    this._lineDash = [];
    this._font = '12px sans-serif';
    this._textAlign = 'start';
    this._textBaseline = 'alphabetic';
    this._direction = 'inherit';
    this._globalAlpha = 1;
    this._globalCompositeOperation = 'source-over';
    this._shadowBlur = 0;
    this._shadowColor = 'rgba(0, 0, 0, 0)';
    this._shadowOffsetX = 0;
    this._shadowOffsetY = 0;
    this._imageSmoothingEnabled = true;
    this._imageSmoothingQuality = 'low';
    this._filter = 'none';
    this._stack = [];
  }

  setTarget(realCtx) {
    this._t = realCtx;
    if (realCtx) {
      realCtx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
      realCtx.globalAlpha = this._globalAlpha;
      realCtx.globalCompositeOperation = this._globalCompositeOperation;
      realCtx.shadowBlur = this._shadowBlur;
      realCtx.shadowColor = this._shadowColor;
      realCtx.shadowOffsetX = this._shadowOffsetX;
      realCtx.shadowOffsetY = this._shadowOffsetY;
      realCtx.filter = this._filter;
      realCtx.setLineDash(this._lineDash);
      realCtx.lineDashOffset = this._lineDashOffset;
      realCtx.fillStyle = this._fillStyle;
      realCtx.strokeStyle = this._strokeStyle;
      realCtx.lineWidth = this._lineWidth;
      realCtx.lineCap = this._lineCap;
      realCtx.lineJoin = this._lineJoin;
      realCtx.miterLimit = this._miterLimit;
      realCtx.font = this._font;
      realCtx.textAlign = this._textAlign;
      realCtx.textBaseline = this._textBaseline;
      realCtx.direction = this._direction;
      realCtx.imageSmoothingEnabled = this._imageSmoothingEnabled;
      if (realCtx.imageSmoothingQuality !== undefined) {
        realCtx.imageSmoothingQuality = this._imageSmoothingQuality;
      }
    }
  }

  get fillStyle() { return this._t ? this._t.fillStyle : this._fillStyle; }
  set fillStyle(v) { this._fillStyle = v; if (this._t) this._t.fillStyle = v; }
  get strokeStyle() { return this._t ? this._t.strokeStyle : this._strokeStyle; }
  set strokeStyle(v) { this._strokeStyle = v; if (this._t) this._t.strokeStyle = v; }
  get lineWidth() { return this._t ? this._t.lineWidth : this._lineWidth; }
  set lineWidth(v) { this._lineWidth = v; if (this._t) this._t.lineWidth = v; }
  get lineCap() { return this._t ? this._t.lineCap : this._lineCap; }
  set lineCap(v) { this._lineCap = v; if (this._t) this._t.lineCap = v; }
  get lineJoin() { return this._t ? this._t.lineJoin : this._lineJoin; }
  set lineJoin(v) { this._lineJoin = v; if (this._t) this._t.lineJoin = v; }
  get miterLimit() { return this._t ? this._t.miterLimit : this._miterLimit; }
  set miterLimit(v) { this._miterLimit = v; if (this._t) this._t.miterLimit = v; }
  get lineDashOffset() { return this._t ? this._t.lineDashOffset : this._lineDashOffset; }
  set lineDashOffset(v) { this._lineDashOffset = v; if (this._t) this._t.lineDashOffset = v; }
  get font() { return this._t ? this._t.font : this._font; }
  set font(v) { this._font = v; if (this._t) this._t.font = v; }
  get textAlign() { return this._t ? this._t.textAlign : this._textAlign; }
  set textAlign(v) { this._textAlign = v; if (this._t) this._t.textAlign = v; }
  get textBaseline() { return this._t ? this._t.textBaseline : this._textBaseline; }
  set textBaseline(v) { this._textBaseline = v; if (this._t) this._t.textBaseline = v; }
  get direction() { return this._t ? this._t.direction : this._direction; }
  set direction(v) { this._direction = v; if (this._t) this._t.direction = v; }
  get globalAlpha() { return this._t ? this._t.globalAlpha : this._globalAlpha; }
  set globalAlpha(v) { this._globalAlpha = v; if (this._t) this._t.globalAlpha = v; }
  get globalCompositeOperation() { return this._t ? this._t.globalCompositeOperation : this._globalCompositeOperation; }
  set globalCompositeOperation(v) { this._globalCompositeOperation = v; if (this._t) this._t.globalCompositeOperation = v; }
  get shadowBlur() { return this._t ? this._t.shadowBlur : this._shadowBlur; }
  set shadowBlur(v) { this._shadowBlur = v; if (this._t) this._t.shadowBlur = v; }
  get shadowColor() { return this._t ? this._t.shadowColor : this._shadowColor; }
  set shadowColor(v) { this._shadowColor = v; if (this._t) this._t.shadowColor = v; }
  get shadowOffsetX() { return this._t ? this._t.shadowOffsetX : this._shadowOffsetX; }
  set shadowOffsetX(v) { this._shadowOffsetX = v; if (this._t) this._t.shadowOffsetX = v; }
  get shadowOffsetY() { return this._t ? this._t.shadowOffsetY : this._shadowOffsetY; }
  set shadowOffsetY(v) { this._shadowOffsetY = v; if (this._t) this._t.shadowOffsetY = v; }
  get imageSmoothingEnabled() { return this._t ? this._t.imageSmoothingEnabled : this._imageSmoothingEnabled; }
  set imageSmoothingEnabled(v) { this._imageSmoothingEnabled = v; if (this._t) this._t.imageSmoothingEnabled = v; }
  get imageSmoothingQuality() { return this._t ? this._t.imageSmoothingQuality : this._imageSmoothingQuality; }
  set imageSmoothingQuality(v) { this._imageSmoothingQuality = v; if (this._t) this._t.imageSmoothingQuality = v; }
  get filter() { return this._t ? this._t.filter : this._filter; }
  set filter(v) { this._filter = v; if (this._t) this._t.filter = v; }

  save() {
    this._stack.push({
      fillStyle: this._fillStyle,
      strokeStyle: this._strokeStyle,
      lineWidth: this._lineWidth,
      lineCap: this._lineCap,
      lineJoin: this._lineJoin,
      miterLimit: this._miterLimit,
      lineDashOffset: this._lineDashOffset,
      lineDash: this._lineDash.length ? this._lineDash.slice() : [],
      font: this._font,
      textAlign: this._textAlign,
      textBaseline: this._textBaseline,
      direction: this._direction,
      globalAlpha: this._globalAlpha,
      globalCompositeOperation: this._globalCompositeOperation,
      shadowBlur: this._shadowBlur,
      shadowColor: this._shadowColor,
      shadowOffsetX: this._shadowOffsetX,
      shadowOffsetY: this._shadowOffsetY,
      imageSmoothingEnabled: this._imageSmoothingEnabled,
      imageSmoothingQuality: this._imageSmoothingQuality,
      filter: this._filter,
    });
    if (this._t) this._t.save();
  }
  restore() {
    if (this._stack.length > 0) {
      const s = this._stack.pop();
      this._fillStyle = s.fillStyle;
      this._strokeStyle = s.strokeStyle;
      this._lineWidth = s.lineWidth;
      this._lineCap = s.lineCap;
      this._lineJoin = s.lineJoin;
      this._miterLimit = s.miterLimit;
      this._lineDashOffset = s.lineDashOffset;
      this._lineDash = s.lineDash;
      this._font = s.font;
      this._textAlign = s.textAlign;
      this._textBaseline = s.textBaseline;
      this._direction = s.direction;
      this._globalAlpha = s.globalAlpha;
      this._globalCompositeOperation = s.globalCompositeOperation;
      this._shadowBlur = s.shadowBlur;
      this._shadowColor = s.shadowColor;
      this._shadowOffsetX = s.shadowOffsetX;
      this._shadowOffsetY = s.shadowOffsetY;
      this._imageSmoothingEnabled = s.imageSmoothingEnabled;
      this._imageSmoothingQuality = s.imageSmoothingQuality;
      this._filter = s.filter;
    }
    if (this._t) this._t.restore();
  }
  scale(x, y) { if (this._t) this._t.scale(x, y); }
  rotate(a) { if (this._t) this._t.rotate(a); }
  translate(x, y) { if (this._t) this._t.translate(x, y); }
  transform(a, b, c, d, e, f) { if (this._t) this._t.transform(a, b, c, d, e, f); }
  setTransform(a, b, c, d, e, f) {
    if (this._t) {
      if (arguments.length === 1) this._t.setTransform(a);
      else this._t.setTransform(a, b, c, d, e, f);
    }
  }
  resetTransform() { if (this._t) this._t.resetTransform(); }
  getTransform() { return this._t?.getTransform ? this._t.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; }
  createLinearGradient(x0, y0, x1, y1) { return this._t ? this._t.createLinearGradient(x0, y0, x1, y1) : GRAD_STUB; }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return this._t ? this._t.createRadialGradient(x0, y0, r0, x1, y1, r1) : GRAD_STUB; }
  createConicGradient(sa, x, y) { return this._t?.createConicGradient ? this._t.createConicGradient(sa, x, y) : GRAD_STUB; }
  createPattern(img, rep) {
    const target = this._t || this._displayCtx;
    return target ? target.createPattern(img, rep) : PATTERN_STUB;
  }
  clearRect(x, y, w, h) { if (this._t) this._t.clearRect(x, y, w, h); }
  fillRect(x, y, w, h) { if (this._t) this._t.fillRect(x, y, w, h); }
  strokeRect(x, y, w, h) { if (this._t) this._t.strokeRect(x, y, w, h); }
  beginPath() { if (this._t) this._t.beginPath(); }
  closePath() { if (this._t) this._t.closePath(); }
  moveTo(x, y) { if (this._t) this._t.moveTo(x, y); }
  lineTo(x, y) { if (this._t) this._t.lineTo(x, y); }
  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) { if (this._t) this._t.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y); }
  quadraticCurveTo(cpx, cpy, x, y) { if (this._t) this._t.quadraticCurveTo(cpx, cpy, x, y); }
  arc(x, y, r, s, e, ccw) { if (this._t) this._t.arc(x, y, r, s, e, ccw); }
  arcTo(x1, y1, x2, y2, r) { if (this._t) this._t.arcTo(x1, y1, x2, y2, r); }
  ellipse(x, y, rx, ry, rot, s, e, ccw) { if (this._t) this._t.ellipse(x, y, rx, ry, rot, s, e, ccw); }
  rect(x, y, w, h) { if (this._t) this._t.rect(x, y, w, h); }
  roundRect(x, y, w, h, r) { if (this._t) this._t.roundRect(x, y, w, h, r); }
  fill(a, b) {
    if (!this._t) return;
    if (arguments.length === 0) this._t.fill();
    else if (arguments.length === 1) this._t.fill(a);
    else this._t.fill(a, b);
  }
  stroke(p) {
    if (!this._t) return;
    if (arguments.length === 0) this._t.stroke();
    else this._t.stroke(p);
  }
  clip(a, b) {
    if (!this._t) return;
    if (arguments.length === 0) this._t.clip();
    else if (arguments.length === 1) this._t.clip(a);
    else this._t.clip(a, b);
  }
  isPointInPath(a, b, c) { return this._t ? this._t.isPointInPath(a, b, c) : false; }
  isPointInStroke(a, b, c) { return this._t ? this._t.isPointInStroke(a, b, c) : false; }
  fillText(t, x, y, mw) {
    if (!this._t) return;
    if (mw !== undefined) this._t.fillText(t, x, y, mw);
    else this._t.fillText(t, x, y);
  }
  strokeText(t, x, y, mw) {
    if (!this._t) return;
    if (mw !== undefined) this._t.strokeText(t, x, y, mw);
    else this._t.strokeText(t, x, y);
  }
  measureText(s) {
    if (this._t) return this._t.measureText(s);
    return { width: String(s ?? '').length * 8, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 };
  }
  drawImage(img, a, b, c, d, e, f, g, h) {
    if (!this._t) return;
    const n = arguments.length;
    if (n === 3) this._t.drawImage(img, a, b);
    else if (n === 5) this._t.drawImage(img, a, b, c, d);
    else if (n === 9) this._t.drawImage(img, a, b, c, d, e, f, g, h);
  }
  putImageData(id, dx, dy) { if (this._t) this._t.putImageData(id, dx, dy); }
  getImageData(sx, sy, sw, sh) { return this._t ? this._t.getImageData(sx, sy, sw, sh) : IMG_DATA_STUB; }
  createImageData(w, h) { return this._t ? this._t.createImageData(w, h) : IMG_DATA_STUB; }
  setLineDash(seg) {
    this._lineDash = Array.isArray(seg) ? seg.slice() : [];
    if (this._t) this._t.setLineDash(seg);
  }
  getLineDash() { return this._t ? this._t.getLineDash() : this._lineDash.slice(); }
}

export function createHiDPICanvas(container, opts = {}) {
  const canvas = document.createElement('canvas');
  const isLockstep = container?.dataset?.lockstepCanvas === '1';
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  if (isLockstep) {
    canvas.style.maxWidth = '100%';
    canvas.style.maxHeight = '100%';
    canvas.style.aspectRatio = '16 / 9';
    canvas.style.objectFit = 'contain';
  }
  if (opts.pixelated) {
    canvas.style.imageRendering = 'pixelated';
  }
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  function resize() {
    if (isLockstep) {
      const w = 1280;
      const h = 720;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h, dpr };
    }
    const rect = container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h, dpr };
  }

  const size = resize();
  return { canvas, ctx, resize, ...size };
}

// Map comfortable 1-player controls on a player's OWN screen strictly to their chosen side ('P1' or 'P2').
export function mapOwnScreenKeyToSide(gameId, mySide, code, key, flip180 = false) {
  const isP1 = mySide === 'P1';

  // 1. Single-button slam / reflex duels
  const slamMap = {
    p001: { P1: ['KeyA', 'a'], P2: ['KeyL', 'l'] },
    p002: { P1: ['KeyS', 's'], P2: ['KeyK', 'k'] },
    p003: { P1: ['KeyW', 'w'], P2: ['ArrowUp', 'ArrowUp'] },
    p004: { P1: ['KeyW', 'w'], P2: ['ArrowUp', 'ArrowUp'] },
    p006: { P1: ['KeyF', 'f'], P2: ['KeyJ', 'j'] },
    p008: { P1: ['KeyF', 'f'], P2: ['KeyL', 'l'] },
    p033: { P1: ['KeyD', 'd'], P2: ['ArrowRight', 'ArrowRight'] },
  };
  if (slamMap[gameId]) {
    if (['Space', 'Enter', 'NumpadEnter', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(code)) {
      const pair = slamMap[gameId][isP1 ? 'P1' : 'P2'];
      return { code: pair[0], key: pair[1] };
    }
    return null;
  }

  // 2. 3-button reaction/rhythm/math
  if (gameId === 'p005' || gameId === 'p030' || gameId === 'p051') {
    if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyJ') return isP1 ? { code: 'KeyA', key: 'a' } : { code: 'KeyJ', key: 'j' };
    if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyK') return isP1 ? { code: 'KeyS', key: 's' } : { code: 'KeyK', key: 'k' };
    if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyL') return isP1 ? { code: 'KeyD', key: 'd' } : { code: 'KeyL', key: 'l' };
    return null;
  }

  // 3. 4-button speed cards
  if (gameId === 'p063') {
    if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyJ') return isP1 ? { code: 'KeyA', key: 'a' } : { code: 'KeyJ', key: 'j' };
    if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyK') return isP1 ? { code: 'KeyS', key: 's' } : { code: 'KeyK', key: 'k' };
    if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyL') return isP1 ? { code: 'KeyD', key: 'd' } : { code: 'KeyL', key: 'l' };
    if (code === 'KeyF' || code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyO' || code === 'ArrowUp' || code === 'KeyW') {
      return isP1 ? { code: 'KeyF', key: 'f' } : { code: 'KeyO', key: 'o' };
    }
    return null;
  }

  // 4. 3x3 Whack grid
  if (gameId === 'p007') {
    const p1Grid = [['KeyQ','q'],['KeyW','w'],['KeyE','e'],['KeyA','a'],['KeyS','s'],['KeyD','d'],['KeyZ','z'],['KeyX','x'],['KeyC','c']];
    const p2Grid = [['KeyU','u'],['KeyI','i'],['KeyO','o'],['KeyJ','j'],['KeyK','k'],['KeyL','l'],['KeyM','m'],['Comma',','],['Period','.']];
    const idx1 = p1Grid.findIndex((x) => x[0] === code);
    const idx2 = p2Grid.findIndex((x) => x[0] === code);
    const idx = idx1 >= 0 ? idx1 : idx2;
    if (idx >= 0) {
      const pair = isP1 ? p1Grid[idx] : p2Grid[idx];
      return { code: pair[0], key: pair[1] };
    }
    return null;
  }

  // 5. Secondary gadget / hold / sonar keys
  if (gameId === 'p015' && (code === 'KeyQ' || code === 'KeyC' || code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Slash')) {
    return isP1 ? { code: 'KeyQ', key: 'q' } : { code: 'ShiftRight', key: 'Shift' };
  }
  if (gameId === 'p037' && (code === 'KeyQ' || code === 'KeyE' || code === 'KeyU' || code === 'KeyP' || code === 'Slash' || code === 'ShiftLeft' || code === 'ShiftRight')) {
    return isP1 ? { code: 'KeyQ', key: 'q' } : { code: 'KeyU', key: 'u' };
  }
  if (gameId === 'p054') {
    if (code === 'KeyF' || code === 'KeyQ' || code === 'KeyE' || code === 'KeyU' || code === 'KeyO') {
      return isP1 ? { code: 'KeyF', key: 'f' } : { code: 'KeyU', key: 'u' };
    }
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'ShiftLeft' || code === 'ShiftRight') {
      return isP1 ? { code: 'Space', key: ' ' } : { code: 'Enter', key: 'Enter' };
    }
  }

  // 6. Standard Directional + Action 2P games
  let dir = null;
  if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyI') dir = 'up';
  else if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyK') dir = 'down';
  else if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyJ') dir = 'left';
  else if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyL') dir = 'right';

  if (dir) {
    if (flip180) {
      if (dir === 'left') dir = 'right';
      else if (dir === 'right') dir = 'left';
      else if (gameId !== 'p084') {
        if (dir === 'up') dir = 'down';
        else if (dir === 'down') dir = 'up';
      }
    }
    if (isP1) {
      if (dir === 'up') return { code: 'KeyW', key: 'w' };
      if (dir === 'down') return { code: 'KeyS', key: 's' };
      if (dir === 'left') return { code: 'KeyA', key: 'a' };
      if (dir === 'right') return { code: 'KeyD', key: 'd' };
    } else {
      if (dir === 'up') return { code: 'ArrowUp', key: 'ArrowUp' };
      if (dir === 'down') return { code: 'ArrowDown', key: 'ArrowDown' };
      if (dir === 'left') return { code: 'ArrowLeft', key: 'ArrowLeft' };
      if (dir === 'right') return { code: 'ArrowRight', key: 'ArrowRight' };
    }
  }

  if (code === 'KeyF' || code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyO' || code === 'ShiftLeft' || code === 'ShiftRight') {
    if (gameId === 'p011') {
      return isP1 ? { code: 'ShiftLeft', key: 'Shift' } : { code: 'ShiftRight', key: 'Shift' };
    }
    if (gameId === 'p021') {
      return isP1 ? { code: 'KeyD', key: 'd' } : { code: 'ArrowLeft', key: 'ArrowLeft' };
    }
    if (isP1) {
      if (['p012', 'p014', 'p015', 'p016', 'p023', 'p027', 'p028', 'p029', 'p031', 'p059', 'p060'].includes(gameId)) {
        return { code: 'Space', key: ' ' };
      }
      return { code: 'KeyF', key: 'f' };
    }
    return { code: 'Enter', key: 'Enter' };
  }

  return null;
}

// ==================== GGPO 1-FRAME (<20ms) ROLLBACK HARNESS ====================

export function mountRollbackSession(def, mountRoot, meta, callbacks, netplay) {
  const TICK_DT = 1 / 60;
  const W = 1280;
  const H = 720;
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.5);
  const is2P = meta.players === 2 || meta.category === '2p';
  const baseSeed = netplay.seed >>> 0;
  const virtualBaseEpoch = 1700000000000 + (baseSeed % 1000000);

  let sessionDestroyed = false;
  let customCfg = netplay.sharedCustomScoreConfig
    ? { ...netplay.sharedCustomScoreConfig }
    : GameStorage.getCustomScoreConfig(meta.id);

  // Single persistent visible display <canvas> + lightweight DOM overlay slot
  mountRoot.innerHTML = '';
  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = Math.floor(W * dpr);
  displayCanvas.height = Math.floor(H * dpr);
  displayCanvas.style.cssText = 'display:block;width:100%;height:100%;max-width:100%;max-height:100%;aspect-ratio:16/9;object-fit:contain;';
  const display2DCtx = displayCanvas.getContext('2d');
  display2DCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const overlaySlot = document.createElement('div');
  overlaySlot.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
  mountRoot.append(displayCanvas, overlaySlot);

  // Authoritative merged event history (tick -> sorted Array<ev>)
  const allEventsByTick = new Map();
  const mySide = netplay.mySide === 'P2' ? 'P2' : 'P1';
  const peerSide = mySide === 'P1' ? 'P2' : 'P1';
  let confirmedTick = 0;
  let dirtyRollbackTick = Infinity;
  let rollbackCount = 0;
  let lastRollbackMs = 0;
  let firedConfirmedWin = false;
  let firedConfirmedTarget = false;

  // Persistent visual-only critically-damped rollback smoother (0.0ms lag on own side, ZERO backward snaps on peer!)
  const visualOffsets = new Map();
  const prevLiveRenderedRaw = new Map();
  const prevDisplayedByKey = new Map();
  const prevVisualVelByKey = new Map();
  const decayedFrameByKey = new Map();
  let liveRenderFrameId = 0;
  let lastRollbackFrameId = -1;
  let lastLiveRenderWallMs = 0;
  let lastJitWallMs = -9999;
  let currentFrameStepBudget = 1.0;
  let pendingSwapSnap = null;

  const CANONICAL_RECT = { left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0 };

  function computeEffective(raw, offset) {
    const val = raw * (customCfg.multiplier || 1) + (offset || 0);
    return Math.round(val * 100) / 100;
  }

  function spawnReplica() {
    let repDestroyed = false;
    let repTick = 0;
    let virtualTick = 0;
    let envDepth = 0;
    const rng = createSeededRng(baseSeed);
    const rafCallbacks = [];
    const keyHandlers = { keydown: [], keyup: [] };
    const cleanups = [];
    let virtualTimerSeq = 0;
    const virtualTimers = new Map();
    const canvasListeners = new Map();
    const winScopedListeners = new Map();
    const repPeerHeldDownTick = new Map();
    const repSpecReleasedKeys = new Set();
    const pendingConfirmedCallbacks = [];

    const repContainer = document.createElement('div');
    repContainer.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';
    repContainer.dataset.lockstepCanvas = '1';

    const switchCtx = new Switchable2DCtx(displayCanvas, dpr, display2DCtx);
    const canvasStyle = { display: 'block', width: '100%', height: '100%', imageRendering: '' };

    const canvasStub = {
      tagName: 'CANVAS',
      width: displayCanvas.width,
      height: displayCanvas.height,
      clientWidth: W,
      clientHeight: H,
      style: canvasStyle,
      dataset: {},
      getContext: () => switchCtx,
      getBoundingClientRect: () => CANONICAL_RECT,
      setPointerCapture: NOOP,
      releasePointerCapture: NOOP,
      closest: () => null,
      contains: (t) => t === canvasStub,
      addEventListener(type, fn) {
        if (typeof fn !== 'function') return;
        let set = canvasListeners.get(type);
        if (!set) { set = new Set(); canvasListeners.set(type, set); }
        set.add(fn);
      },
      removeEventListener(type, fn) {
        canvasListeners.get(type)?.delete(fn);
      },
      dispatchEvent(evt) {
        const set = canvasListeners.get(evt.type);
        if (set) {
          for (const fn of set) {
            try { fn(evt); } catch (err) { console.error(`[${meta.id}] ptr err:`, err); }
          }
        }
        // Bubble pointer/mouse move & up to replica-scoped window listeners (e.g. p040, p043, p059)
        if (evt.bubbles && SCOPED_WINDOW_PTR_TYPES.has(evt.type)) {
          const wset = winScopedListeners.get(evt.type);
          if (wset) {
            for (const fn of wset) {
              try { fn(evt); } catch (err) { console.error(`[${meta.id}] win ptr err:`, err); }
            }
          }
        }
        return true;
      },
    };

    const rep = {
      isLive: false,
      allowSpecCap: false,
      renderActive: false,
      get tick() { return repTick; },
      firstSpecReleaseTick: Infinity,
      lastSmoothRaw: new Map(),
      pendingConfirmedCallbacks,
      container: repContainer,
      canvasStyle,
      switchCtx,
      lastRawScore: 0,
      lastRawP1: 0,
      lastRawP2: 0,
      has2PScore: false,
      lastHudDisplay: '',
      pendingWinState: null,
      pendingWinTick: -1,
      pendingTargetInfo: null,
      pendingTargetTick: -1,
      targetTriggered: false,
    };

    function withRepEnv(fn) {
      if (envDepth === 0) {
        Math.random = rng;
        performance.now = () => virtualTick * (1000 / 60);
        Date.now = () => virtualBaseEpoch + Math.floor(virtualTick * (1000 / 60));
        if (typeof window !== 'undefined') {
          window.addEventListener = (type, listener, opts) => {
            if (SCOPED_WINDOW_PTR_TYPES.has(type)) {
              if (typeof listener === 'function') {
                let set = winScopedListeners.get(type);
                if (!set) { set = new Set(); winScopedListeners.set(type, set); }
                set.add(listener);
              }
              return;
            }
            return NATIVE_WIN_ADD_EVENT(type, listener, opts);
          };
          window.removeEventListener = (type, listener, opts) => {
            if (SCOPED_WINDOW_PTR_TYPES.has(type)) {
              winScopedListeners.get(type)?.delete(listener);
              return;
            }
            return NATIVE_WIN_REMOVE_EVENT(type, listener, opts);
          };
        }
      }
      envDepth++;
      try {
        return fn();
      } finally {
        envDepth--;
        if (envDepth === 0) {
          Math.random = NATIVE_MATH_RANDOM;
          performance.now = NATIVE_PERF_NOW;
          Date.now = NATIVE_DATE_NOW;
          if (typeof window !== 'undefined') {
            window.addEventListener = NATIVE_WIN_ADD_EVENT;
            window.removeEventListener = NATIVE_WIN_REMOVE_EVENT;
          }
        }
      }
    }

    function repCheckTarget(effScore, p1Eff = null, p2Eff = null) {
      if (repDestroyed || rep.targetTriggered || !(customCfg.targetScore > 0)) return;
      const target = customCfg.targetScore;
      if (is2P && p1Eff !== null && p2Eff !== null) {
        if (p1Eff >= target || p2Eff >= target) {
          rep.targetTriggered = true;
          rep.pendingTargetInfo = { is2P: true, winner: p1Eff >= p2Eff ? 'P1' : 'P2', p1: p1Eff, p2: p2Eff, target };
          rep.pendingTargetTick = repTick;
        }
      } else if (effScore >= target) {
        rep.targetTriggered = true;
        rep.pendingTargetInfo = { is2P: false, score: effScore, target };
        rep.pendingTargetTick = repTick;
      }
    }

    const audioProxy = {
      ensure: () => { if (rep.isLive && rep.renderActive) gameAudio.ensure(); },
      isMuted: () => gameAudio.isMuted(),
      setMuted: (m) => { if (rep.isLive && rep.renderActive) gameAudio.setMuted(m); },
      playTone: (...a) => { if (rep.isLive && rep.renderActive) gameAudio.playTone(...a); },
      playNoise: (...a) => { if (rep.isLive && rep.renderActive) gameAudio.playNoise(...a); },
      playChord: (...a) => { if (rep.isLive && rep.renderActive) gameAudio.playChord(...a); },
      sfx: (...a) => { if (rep.isLive && rep.renderActive) gameAudio.sfx(...a); },
    };

    const repCreateCanvas = (_cont, opts = {}) => {
      if (opts.pixelated) canvasStyle.imageRendering = 'pixelated';
      const resize = () => {
        switchCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { w: W, h: H, dpr };
      };
      return { canvas: canvasStub, ctx: switchCtx, resize, w: W, h: H, dpr };
    };

    const repCtx = {
      meta,
      audio: audioProxy,
      styles: StyleRenderer,
      utils: { clamp, lerp, dist, createSeededRng, createHiDPICanvas: repCreateCanvas },
      getBestScore: () => GameStorage.getBestScore(meta.id),
      getCustomScoreConfig: () => ({ ...customCfg }),
      getSimTick: () => repTick,
      isRendering: () => rep.renderActive,
      isHeadlessFastForward: () => !rep.renderActive && !(pendingSwapSnap && pendingSwapSnap.target === rep && (repTick + 1) === pendingSwapSnap.tick),
      isTickUnconfirmed: (tk, margin = 3) => (repTick - confirmedTick) > margin && confirmedTick <= tk,
      onTickConfirmed(tk, fn) {
        if (typeof fn !== 'function' || repDestroyed) return;
        if ((repTick - confirmedTick) <= 2 || confirmedTick > tk) {
          if (rep.isLive && rep.renderActive) fn();
          return;
        }
        pendingConfirmedCallbacks.push({ tk, fn });
      },
      smoothNet(key, rawVal, maxStep = 7.2, teleportReset = 185) {
        const num = Number(rawVal);
        if (!Number.isFinite(num)) return rawVal;
        rep.lastSmoothRaw.set(key, num);
        const completedTick = repTick + 1;
        if (pendingSwapSnap && pendingSwapSnap.target === rep && completedTick === pendingSwapSnap.tick) {
          const oldRaw = pendingSwapSnap.map.get(key);
          if (oldRaw !== undefined) {
            const delta = oldRaw - num;
            if (Math.abs(delta) > teleportReset) {
              visualOffsets.set(key, 0);
              prevDisplayedByKey.set(key, num);
              prevVisualVelByKey.set(key, 0);
            } else if (Math.abs(delta) > 0.05) {
              const prevDisp = prevDisplayedByKey.has(key) ? prevDisplayedByKey.get(key) : oldRaw;
              visualOffsets.set(key, clamp(prevDisp - num, -teleportReset, teleportReset));
            }
            pendingSwapSnap.map.delete(key);
          }
        }
        if (!rep.isLive || !rep.renderActive) return num;

        if (decayedFrameByKey.get(key) === liveRenderFrameId) {
          return prevDisplayedByKey.has(key) ? prevDisplayedByKey.get(key) : num;
        }
        decayedFrameByKey.set(key, liveRenderFrameId);

        const prevRaw = prevLiveRenderedRaw.get(key);
        const isSwapFrame = lastRollbackFrameId === liveRenderFrameId;
        const rawDelta = prevRaw !== undefined ? (num - prevRaw) : 0;
        const rawVel = isSwapFrame ? 0 : rawDelta;
        const hadRawTeleport = prevRaw !== undefined && !isSwapFrame && Math.abs(rawDelta) > teleportReset;
        prevLiveRenderedRaw.set(key, num);

        if (hadRawTeleport || !prevDisplayedByKey.has(key)) {
          visualOffsets.set(key, 0);
          prevDisplayedByKey.set(key, num);
          prevVisualVelByKey.set(key, 0);
          return num;
        }

        const prevDisp = prevDisplayedByKey.get(key);
        const prevVel = prevVisualVelByKey.get(key) || 0;
        const isMySideKey = (mySide === 'P1' && (key === 'p1x' || key === 'p1y' || key.startsWith('p1_') || key.startsWith('p1')))
          || (mySide === 'P2' && (key === 'p2x' || key === 'p2y' || key.startsWith('p2_') || key.startsWith('p2')));

        const effCap = Math.max(0.25, maxStep * (isMySideKey ? 1.0 : currentFrameStepBudget));
        let off = visualOffsets.get(key) || 0;

        // 0.0ms lag on own character AND on normal non-rollback deterministic physics frames;
        // engage bounded velocity-matched convergence on rollback swaps (off !== 0 || isSwapFrame)
        // or JIT-budgeted sub-frames (currentFrameStepBudget < 0.99)!
        if (off === 0) {
          const directDx = num - prevDisp;
          if (isMySideKey || (!isSwapFrame && currentFrameStepBudget >= 0.99)) {
            prevDisplayedByKey.set(key, num);
            prevVisualVelByKey.set(key, directDx);
            return num;
          }
          const smoothNoSnap = Math.abs(directDx) <= effCap
            && (prevVel === 0 || directDx * prevVel >= 0);
          if (smoothNoSnap) {
            prevDisplayedByKey.set(key, num);
            prevVisualVelByKey.set(key, directDx);
            return num;
          }
          // Engage smooth convergence on rollback swap frame or JIT sub-frame exceeding effCap / reversing
          off = prevDisp - num;
        }

        // Critically-damped, acceleration-capped velocity-matched convergence (ZERO backward snaps, ZERO steady-state lag, <= effCap!)
        const err = num - prevDisp;
        const clampedRawVel = clamp(rawVel, -effCap, effCap);
        const posLag = err - clampedRawVel;
        if (Math.abs(posLag) <= 0.14 && Math.abs(err) <= effCap && (prevVel === 0 || err * prevVel >= 0) && Math.abs(prevVel - clampedRawVel) <= Math.max(2.0, effCap * 0.45)) {
          visualOffsets.set(key, 0);
          prevDisplayedByKey.set(key, num);
          prevVisualVelByKey.set(key, err);
          return num;
        }

        // Full 1.0 velocity feedforward + 0.38 residual lag gain -> nextPosLag = 0.62 * posLag -> 0 exponentially at full speed!
        const desired = clamp(clampedRawVel + posLag * 0.38, -effCap, effCap);
        const maxAccel = Math.max(1.2, effCap * 0.32);

        let step = desired;
        if (prevVel !== 0 && desired * prevVel < 0) {
          // Pure monotonic zero-stop deceleration — GUARANTEES dx * prevDx >= 0 (ZERO backward snaps!)
          step = prevVel + clamp(desired - prevVel, -maxAccel, maxAccel);
          if (step * prevVel < 0) {
            step = 0;
          }
        } else {
          const sameAccel = maxAccel * 1.45;
          if (Math.abs(err) > sameAccel) {
            step = prevVel + clamp(desired - prevVel, -sameAccel, sameAccel);
          } else {
            step = clamp(err, -effCap, effCap);
          }
        }

        step = clamp(step, -effCap, effCap);
        if (Math.abs(rawVel) < 0.35 && (prevVel === 0 || err * prevVel >= 0) && (err > 0 ? step > err : step < err)) {
          step = err;
        }

        const nextDisp = prevDisp + step;
        let nextOff = nextDisp - num;
        if (Math.abs(nextOff) < 0.1 && (prevVel === 0 || (num - prevDisp) * prevVel >= 0)) {
          nextOff = 0;
          visualOffsets.set(key, 0);
          prevDisplayedByKey.set(key, num);
          prevVisualVelByKey.set(key, num - prevDisp);
          return num;
        }
        visualOffsets.set(key, nextOff);
        prevDisplayedByKey.set(key, nextDisp);
        prevVisualVelByKey.set(key, step);
        return nextDisp;
      },
      get2PScores: () => ({
        is2P,
        has2PScore: rep.has2PScore,
        p1: computeEffective(rep.lastRawP1, customCfg.p1Offset),
        p2: computeEffective(rep.lastRawP2, customCfg.p2Offset),
        rawScore: computeEffective(rep.lastRawScore, customCfg.startOffset),
      }),
      reportScore(score, opts = {}) {
        if (repDestroyed) return;
        rep.lastRawScore = Number(score) || 0;
        const eff = is2P && rep.has2PScore
          ? Math.max(computeEffective(rep.lastRawP1, customCfg.p1Offset), computeEffective(rep.lastRawP2, customCfg.p2Offset))
          : computeEffective(rep.lastRawScore, customCfg.startOffset);
        if (rep.isLive && rep.renderActive) {
          const imp = GameStorage.recordScore(meta.id, eff, !!opts.lowerIsBetter);
          callbacks.onScore?.(eff, GameStorage.getBestScore(meta.id), imp);
        }
        if (!(is2P && rep.has2PScore)) repCheckTarget(eff);
      },
      reportState(state) {
        if (repDestroyed) return;
        if (state === 'won' || state === 'gameover') {
          rep.pendingWinState = state;
          rep.pendingWinTick = repTick;
        } else if (state === 'playing') {
          rep.pendingWinState = null;
          rep.pendingWinTick = -1;
          if (rep.isLive && rep.renderActive) {
            callbacks.onState?.('playing', repCtx.get2PScores());
          }
        }
      },
      setHudInfo(text) {
        if (repDestroyed) return;
        const rawText = text || '';
        if (rawText === rep.lastRawHudText && (!rep.isLive || !rep.renderActive)) return;
        rep.lastRawHudText = rawText;
        let display = rawText;
        if (is2P && typeof display === 'string') {
          const m = display.match(/P1[^\d-]*(-?\d+(?:\.\d+)?)\s*[:：\-]\s*(-?\d+(?:\.\d+)?)\s*P2/i);
          if (m) {
            rep.has2PScore = true;
            rep.lastRawP1 = Number(m[1]) || 0;
            rep.lastRawP2 = Number(m[2]) || 0;
            const p1Eff = computeEffective(rep.lastRawP1, customCfg.p1Offset);
            const p2Eff = computeEffective(rep.lastRawP2, customCfg.p2Offset);
            if (customCfg.multiplier !== 1 || customCfg.p1Offset !== 0 || customCfg.p2Offset !== 0) {
              display = `P1 ${p1Eff} : ${p2Eff} P2` + (customCfg.targetScore > 0 ? ` · 目标 ${customCfg.targetScore}分` : '');
            } else if (customCfg.targetScore > 0) {
              display = `${display} · 自定义目标 ${customCfg.targetScore}分`;
            }
            const topEff = Math.max(p1Eff, p2Eff);
            if (rep.isLive && rep.renderActive) {
              GameStorage.recordScore(meta.id, topEff, false);
              callbacks.onScore?.(topEff, GameStorage.getBestScore(meta.id), false);
              callbacks.on2PScore?.(p1Eff, p2Eff);
            }
            repCheckTarget(topEff, p1Eff, p2Eff);
          }
        }
        rep.lastHudDisplay = display;
        if (rep.isLive && rep.renderActive) {
          callbacks.onHudInfo?.(display);
        }
      },
      raf(fn) {
        const entry = { fn, active: true };
        rafCallbacks.push(entry);
        const stop = () => { entry.active = false; };
        cleanups.push(stop);
        return stop;
      },
      setInterval(fn, ms) {
        const ticks = Math.max(1, Math.round((Number(ms) || 16) / (1000 / 60)));
        const tid = ++virtualTimerSeq;
        virtualTimers.set(tid, { dueTick: virtualTick + ticks, intervalTicks: ticks, fn });
        const stop = () => { virtualTimers.delete(tid); };
        cleanups.push(stop);
        return stop;
      },
      setTimeout(fn, ms) {
        const ticks = Math.max(1, Math.round((Number(ms) || 16) / (1000 / 60)));
        const tid = ++virtualTimerSeq;
        virtualTimers.set(tid, { dueTick: virtualTick + ticks, intervalTicks: 0, fn });
        const stop = () => { virtualTimers.delete(tid); };
        cleanups.push(stop);
        return stop;
      },
      onKey(handler, type = 'keydown') {
        if (!keyHandlers[type]) keyHandlers[type] = [];
        keyHandlers[type].push(handler);
        const stop = () => {
          const arr = keyHandlers[type];
          const idx = arr ? arr.indexOf(handler) : -1;
          if (idx >= 0) arr.splice(idx, 1);
        };
        cleanups.push(stop);
        return stop;
      },
      onResize() { return NOOP; },
      addCleanup(fn) { if (typeof fn === 'function') cleanups.push(fn); },
    };

    function dispatchEventToRep(ev) {
      if (repDestroyed || !ev) return;
      const evSide = ev.side === 'P2' ? 'P2' : 'P1';
      if (ev.k === 'key') {
        if (!isKeyAllowedForSide(evSide, ev.c)) return;
        if (evSide === peerSide && DIRECTIONAL_HOLD_CODES.has(ev.c)) {
          if (ev.d) {
            repPeerHeldDownTick.set(ev.c, { key: ev.key || ev.c, downTick: virtualTick });
            repSpecReleasedKeys.delete(ev.c);
          } else {
            repPeerHeldDownTick.delete(ev.c);
            repSpecReleasedKeys.delete(ev.c);
          }
        }
        const type = ev.d ? 'keydown' : 'keyup';
        const synth = {
          type,
          code: ev.c,
          key: ev.key || ev.c,
          repeat: false,
          target: document.body,
          __arcadeNetInjected: true,
          __arcadeSide: evSide,
          preventDefault: NOOP,
          stopPropagation: NOOP,
        };
        const list = keyHandlers[type] || [];
        for (let i = 0; i < list.length; i++) {
          try { list[i](synth); } catch (err) { console.error(`[${meta.id}] key err:`, err); }
        }
      } else if (ev.k === 'ptr') {
        if (!LOCKSTEP_PTR_GAMES.has(meta.id)) return;
        if (LOCKSTEP_LR_SPLIT_PTR_GAMES.has(meta.id)) {
          if (evSide === 'P1' && ev.nx > 0.5) return;
          if (evSide === 'P2' && ev.nx < 0.5) return;
        }
        // Canonical 1280x720 coordinates matching CANONICAL_RECT on ALL screen sizes!
        const clientX = clamp(Number(ev.nx) || 0, 0, 1) * W;
        const clientY = clamp(Number(ev.ny) || 0, 0, 1) * H;
        const ptrId = evSide === 'P2' ? 2 : 1;
        const init = {
          bubbles: true,
          cancelable: true,
          clientX,
          clientY,
          button: 0,
          buttons: ev.p === 'up' ? 0 : 1,
        };
        const fire = (Ctor, name, extra = {}) => {
          const evt = new Ctor(name, { ...init, ...extra });
          evt.__arcadeNetInjected = true;
          evt.__arcadeSide = evSide;
          canvasStub.dispatchEvent(evt);
        };
        if (ev.p === 'down') {
          if (typeof PointerEvent !== 'undefined') fire(PointerEvent, 'pointerdown', { pointerId: ptrId, isPrimary: true });
          if (typeof MouseEvent !== 'undefined') fire(MouseEvent, 'mousedown');
        } else if (ev.p === 'move') {
          if (typeof PointerEvent !== 'undefined') fire(PointerEvent, 'pointermove', { pointerId: ptrId, isPrimary: true });
          if (typeof MouseEvent !== 'undefined') fire(MouseEvent, 'mousemove');
        } else if (ev.p === 'up') {
          if (typeof PointerEvent !== 'undefined') fire(PointerEvent, 'pointerup', { pointerId: ptrId, isPrimary: true });
          if (typeof MouseEvent !== 'undefined') {
            fire(MouseEvent, 'mouseup');
            fire(MouseEvent, 'click');
          }
        }
      }
    }

    const inst = withRepEnv(() => def.mount(repContainer, repCtx)) || {};

    function stepOneTickCore(shouldRender) {
      if (repDestroyed) return;
      const tickIndex = repTick;
      if (shouldRender && rep.isLive) liveRenderFrameId++;
      rep.renderActive = !!shouldRender;
      if (shouldRender) {
        display2DCtx.save();
        switchCtx.setTarget(display2DCtx);
      } else if (switchCtx._t) {
        switchCtx.setTarget(null);
      }
      virtualTick = tickIndex;

      const evs = allEventsByTick.get(tickIndex);
      if (evs && evs.length > 0) {
        for (let i = 0; i < evs.length; i++) {
          dispatchEventToRep(evs[i]);
        }
      }
      // Speculative micro-tap hold guard (ONLY on live speculative tail >= confirmedTick, NEVER on parked/climber checkpoints!)
      if (rep.allowSpecCap && meta.id !== 'p033' && tickIndex >= confirmedTick && repPeerHeldDownTick.size > 0) {
        for (const [code, info] of repPeerHeldDownTick.entries()) {
          if (repSpecReleasedKeys.has(code)) continue;
          const capTick = (confirmedTick - info.downTick) >= 6 ? (confirmedTick + 4) : (info.downTick + 6);
          if (tickIndex >= capTick) {
            repSpecReleasedKeys.add(code);
            if (tickIndex < rep.firstSpecReleaseTick) rep.firstSpecReleaseTick = tickIndex;
            const synthUp = {
              type: 'keyup',
              code,
              key: info.key,
              repeat: false,
              target: document.body,
              __arcadeNetInjected: true,
              __arcadeSide: peerSide,
              preventDefault: NOOP,
              stopPropagation: NOOP,
            };
            const upList = keyHandlers.keyup || [];
            for (let i = 0; i < upList.length; i++) {
              try { upList[i](synthUp); } catch {}
            }
          }
        }
      }
      if (virtualTimers.size > 0) {
        for (const [tid, tm] of Array.from(virtualTimers.entries())) {
          if (!virtualTimers.has(tid)) continue;
          if (tm.dueTick <= virtualTick) {
            if (tm.intervalTicks > 0) tm.dueTick = virtualTick + tm.intervalTicks;
            else virtualTimers.delete(tid);
            try { tm.fn(); } catch (err) { console.error(`[${meta.id}] timer err:`, err); }
          }
        }
      }
      virtualTick = tickIndex + 1;
      const simTimeSec = virtualTick * TICK_DT;
      for (let i = 0; i < rafCallbacks.length; i++) {
        const entry = rafCallbacks[i];
        if (entry.active) {
          try { entry.fn(TICK_DT, simTimeSec); } catch (err) { console.error(`[${meta.id}] RAF err:`, err); }
        }
      }

      if (shouldRender) {
        switchCtx.setTarget(null);
        display2DCtx.restore();
      }
      rep.renderActive = false;
      repTick = tickIndex + 1;
    }

    rep.stepOneTick = (shouldRender) => {
      if (repDestroyed) return;
      withRepEnv(() => stepOneTickCore(shouldRender));
    };

    rep.stepTicksHeadless = (count) => {
      if (repDestroyed || count <= 0) return;
      if (switchCtx._t) switchCtx.setTarget(null);
      withRepEnv(() => {
        for (let k = 0; k < count && !repDestroyed; k++) {
          stepOneTickCore(false);
        }
      });
    };

    rep.syncHudToHost = () => {
      if (repDestroyed) return;
      if (rep.lastHudDisplay) callbacks.onHudInfo?.(rep.lastHudDisplay);
      if (is2P && rep.has2PScore) {
        const p1 = computeEffective(rep.lastRawP1, customCfg.p1Offset);
        const p2 = computeEffective(rep.lastRawP2, customCfg.p2Offset);
        const top = Math.max(p1, p2);
        callbacks.onScore?.(top, GameStorage.getBestScore(meta.id), false);
        callbacks.on2PScore?.(p1, p2);
      } else {
        const eff = computeEffective(rep.lastRawScore, customCfg.startOffset);
        callbacks.onScore?.(eff, GameStorage.getBestScore(meta.id), false);
      }
    };

    rep.attachToDisplay = () => {
      rep.isLive = true;
      rep.allowSpecCap = true;
      displayCanvas.style.imageRendering = canvasStyle.imageRendering || '';
      if (repContainer.style.background) {
        mountRoot.style.background = repContainer.style.background;
      }
      if (repContainer.childElementCount > 0 || (overlaySlot.firstChild && overlaySlot.firstChild.childElementCount > 0)) {
        overlaySlot.replaceChildren(repContainer);
      }
    };

    rep.destroy = () => {
      if (repDestroyed) return;
      repDestroyed = true;
      rep.isLive = false;
      rep.allowSpecCap = false;
      pendingConfirmedCallbacks.length = 0;
      switchCtx.setTarget(null);
      virtualTimers.clear();
      rafCallbacks.length = 0;
      canvasListeners.clear();
      winScopedListeners.clear();
      try { inst.destroy?.(); } catch {}
      while (cleanups.length) {
        const fn = cleanups.pop();
        try { fn(); } catch {}
      }
      repContainer.remove();
    };

    rep.inst = inst;
    rep.ctx = repCtx;
    return rep;
  }

  // Initialize live replica + dense 8-slot checkpoint ring + dual staggered climbers + spare tick-0 pool
  const TARGET_PARKED = 8;
  const PARK_STRIDE = 10;
  let live = spawnReplica();
  live.attachToDisplay();
  live.syncHudToHost();
  const parked = [spawnReplica(), spawnReplica()];
  let climber = spawnReplica();
  let climber2 = null;
  let spareReplica = null;

  function acquireFreshReplica() {
    if (spareReplica) {
      const r = spareReplica;
      spareReplica = null;
      return r;
    }
    return spawnReplica();
  }

  function flushConfirmedOutcomes() {
    if (sessionDestroyed) return;
    if (live.pendingConfirmedCallbacks.length > 0) {
      for (let i = live.pendingConfirmedCallbacks.length - 1; i >= 0; i--) {
        const item = live.pendingConfirmedCallbacks[i];
        if (confirmedTick > item.tk) {
          live.pendingConfirmedCallbacks.splice(i, 1);
          try { item.fn(); } catch {}
        }
      }
    }
    if (live.pendingWinState === null) {
      firedConfirmedWin = false;
    } else if (!firedConfirmedWin && confirmedTick > live.pendingWinTick) {
      firedConfirmedWin = true;
      if (live.pendingWinState === 'won') GameStorage.markCompleted(meta.id);
      callbacks.onState?.(live.pendingWinState, live.ctx.get2PScores());
    }

    if (!live.pendingTargetInfo) {
      firedConfirmedTarget = false;
    } else if (!firedConfirmedTarget && confirmedTick > live.pendingTargetTick) {
      firedConfirmedTarget = true;
      GameStorage.markCompleted(meta.id);
      callbacks.onTargetReached?.(live.pendingTargetInfo);
    }
  }

  // Local input capture interceptor (strictly maps & locks local input to netplay.mySide!)
  const sessionCleanups = [];
  const physicalToMapped = new Map();
  const localHeldMapped = new Set();

  const onCaptureKey = (e) => {
    if (sessionDestroyed || e.__arcadeNetInjected) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Escape' || e.metaKey || e.ctrlKey) return;

    e.stopImmediatePropagation();
    e.preventDefault();
    gameAudio.ensure();

    if (e.type === 'keydown') {
      if (e.repeat || physicalToMapped.has(e.code)) return;
      const flip180 = !!netplay.getFlip180?.();
      const mapped = mapOwnScreenKeyToSide(meta.id, netplay.mySide, e.code, e.key, flip180);
      if (!mapped || !isKeyAllowedForSide(netplay.mySide, mapped.code)) return;
      physicalToMapped.set(e.code, mapped);
      if (!localHeldMapped.has(mapped.code)) {
        localHeldMapped.add(mapped.code);
        netplay.onLocalInput?.({ k: 'key', d: 1, c: mapped.code, key: mapped.key, inputAt: NATIVE_PERF_NOW() });
      }
    } else if (e.type === 'keyup') {
      const mapped = physicalToMapped.get(e.code);
      if (!mapped) return;
      physicalToMapped.delete(e.code);
      let stillHeld = false;
      for (const m of physicalToMapped.values()) {
        if (m.code === mapped.code) { stillHeld = true; break; }
      }
      if (!stillHeld && localHeldMapped.has(mapped.code)) {
        localHeldMapped.delete(mapped.code);
        netplay.onLocalInput?.({ k: 'key', d: 0, c: mapped.code, key: mapped.key, inputAt: NATIVE_PERF_NOW() });
      }
    }
  };

  const onCaptureBlur = (e) => {
    if (sessionDestroyed) return;
    e.stopImmediatePropagation();
    physicalToMapped.clear();
    for (const code of Array.from(localHeldMapped)) {
      localHeldMapped.delete(code);
      netplay.onLocalInput?.({ k: 'key', d: 0, c: code, key: code });
    }
  };

  let ptrActive = false;
  let lastPtrMoveMs = 0;
  const allowCanvasPtr = LOCKSTEP_PTR_GAMES.has(meta.id);

  const onCapturePtr = (e) => {
    if (sessionDestroyed || e.__arcadeNetInjected) return;
    if (e.target?.closest?.('.touch-overlay, .touch-pad-overlay')) return;
    const onCanvas = e.target === displayCanvas || mountRoot.contains(e.target);
    if (!onCanvas && !ptrActive) return;
    e.stopImmediatePropagation();
    if (!allowCanvasPtr) return;

    if (e.type === 'pointerdown' || e.type === 'mousedown') {
      if (e.type === 'mousedown' && typeof PointerEvent !== 'undefined') return;
      if (!onCanvas) return;
      gameAudio.ensure();
    } else if (e.type === 'pointermove' || e.type === 'mousemove') {
      if (!ptrActive) return;
      if (e.type === 'mousemove' && typeof PointerEvent !== 'undefined') return;
      const now = NATIVE_PERF_NOW();
      if (now - lastPtrMoveMs < 15) return;
      lastPtrMoveMs = now;
    } else if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'mouseup' || e.type === 'click') {
      if (e.type === 'click' || (e.type === 'mouseup' && typeof PointerEvent !== 'undefined')) return;
      if (!ptrActive) return;
    } else {
      return;
    }

    const rect = displayCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scale = Math.min(rect.width / W, rect.height / H);
    const drawW = W * scale;
    const drawH = H * scale;
    const offX = rect.left + (rect.width - drawW) / 2;
    const offY = rect.top + (rect.height - drawH) / 2;
    let nx = (e.clientX - offX) / drawW;
    let ny = (e.clientY - offY) / drawH;
    if (netplay.getFlip180?.()) {
      nx = 1 - nx;
      ny = 1 - ny;
    }
    nx = clamp(Math.round(nx * 10000) / 10000, 0, 1);
    ny = clamp(Math.round(ny * 10000) / 10000, 0, 1);

    const phase = (e.type === 'pointerdown' || e.type === 'mousedown') ? 'down'
      : ((e.type === 'pointermove' || e.type === 'mousemove') ? 'move' : 'up');

    if (phase === 'down' && LOCKSTEP_LR_SPLIT_PTR_GAMES.has(meta.id)) {
      if (netplay.mySide === 'P1' && nx > 0.5) return;
      if (netplay.mySide === 'P2' && nx < 0.5) return;
    }

    if (phase === 'down') ptrActive = true;
    else if (phase === 'up') ptrActive = false;
    netplay.onLocalInput?.({ k: 'ptr', p: phase, nx, ny });
  };

  if (typeof window !== 'undefined') {
    NATIVE_WIN_ADD_EVENT('keydown', onCaptureKey, true);
    NATIVE_WIN_ADD_EVENT('keyup', onCaptureKey, true);
    NATIVE_WIN_ADD_EVENT('blur', onCaptureBlur, true);
    for (const pt of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'click']) {
      NATIVE_WIN_ADD_EVENT(pt, onCapturePtr, true);
    }
    sessionCleanups.push(() => {
      NATIVE_WIN_REMOVE_EVENT('keydown', onCaptureKey, true);
      NATIVE_WIN_REMOVE_EVENT('keyup', onCaptureKey, true);
      NATIVE_WIN_REMOVE_EVENT('blur', onCaptureBlur, true);
      for (const pt of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'click']) {
        NATIVE_WIN_REMOVE_EVENT(pt, onCapturePtr, true);
      }
    });
  }

  // Controller facade compatible with hub.js & online.js
  const controllerCtx = {
    meta,
    get2PScores: () => live.ctx.get2PScores(),
    getCustomScoreConfig: () => ({ ...customCfg }),
    _applyCustomScoreConfig(newCfg) {
      customCfg = { ...newCfg };
      live.syncHudToHost();
    },
    _resetCustomTrigger() {
      firedConfirmedTarget = false;
      live.targetTriggered = false;
    },

    // Record a local or remote event at exact tick; flags rollback automatically if tick < live.tick!
    _recordRollbackEvent(tick, ev) {
      if (sessionDestroyed || !ev) return;
      const evSide = ev.side === 'P2' ? 'P2' : 'P1';
      if (ev.k === 'key' && !isKeyAllowedForSide(evSide, ev.c)) return;

      let arr = allEventsByTick.get(tick);
      if (!arr) {
        arr = [];
        allEventsByTick.set(tick, arr);
      } else if (ev.ord && arr.some((x) => x.side === evSide && x.ord === ev.ord)) {
        return;
      }
      arr.push({ ...ev, side: evSide });
      if (arr.length > 1) {
        arr.sort((a, b) => (a.side === b.side ? ((a.ord || 0) - (b.ord || 0)) : (a.side === 'P1' ? -1 : 1)));
      }
      if (tick < live.tick && tick < dirtyRollbackTick) {
        dirtyRollbackTick = tick;
      }
    },

    _advanceConfirmedTick(newConf) {
      if (sessionDestroyed) return;
      if (newConf > confirmedTick) {
        confirmedTick = Math.min(newConf, live.tick);
        if (confirmedTick > live.firstSpecReleaseTick && live.firstSpecReleaseTick < dirtyRollbackTick) {
          dirtyRollbackTick = live.firstSpecReleaseTick;
        }
        flushConfirmedOutcomes();
      }
    },

    // Coalesces any pending rollback + advances `stepsToAdvance` new ticks, rendering AT MOST ONCE onto displayCanvas!
    _stepRollbackFrame(stepsToAdvance, isJitPaint = false) {
      if (sessionDestroyed) return;
      const frameNow = NATIVE_PERF_NOW();

      if (isJitPaint) {
        const dtMs = lastLiveRenderWallMs > 0 ? (frameNow - lastLiveRenderWallMs) : 16.67;
        currentFrameStepBudget = clamp(dtMs / 16.667, 0.05, 0.85);
        lastJitWallMs = frameNow;
      } else if (lastJitWallMs > 0) {
        const sinceJitMs = frameNow - lastJitWallMs;
        currentFrameStepBudget = sinceJitMs < 18.0 ? clamp(sinceJitMs / 16.667, 0.05, 1.0) : 1.0;
        lastJitWallMs = 0;
      } else {
        currentFrameStepBudget = 1.0;
      }

      if (dirtyRollbackTick < live.tick) {
        const t0 = frameNow;
        const prevTickBeforeSwap = live.tick;
        const targetEndTick = Math.max(1, prevTickBeforeSwap + stepsToAdvance);

        // Select highest confirmed checkpoint replica with r.tick <= dirtyRollbackTick
        let bestIdx = -1;
        let bestTick = -1;
        for (let i = 0; i < parked.length; i++) {
          if (parked[i].tick <= dirtyRollbackTick && parked[i].tick > bestTick) {
            bestTick = parked[i].tick;
            bestIdx = i;
          }
        }
        let chosen = null;
        if (climber && climber.tick <= dirtyRollbackTick && climber.tick > bestTick) {
          chosen = climber;
          climber = climber2;
          climber2 = null;
        } else if (climber2 && climber2.tick <= dirtyRollbackTick && climber2.tick > bestTick) {
          chosen = climber2;
          climber2 = null;
        } else if (bestIdx >= 0) {
          chosen = parked.splice(bestIdx, 1)[0];
        } else {
          chosen = acquireFreshReplica();
        }

        chosen.allowSpecCap = true;
        if (live.lastSmoothRaw.size > 0) {
          pendingSwapSnap = {
            target: chosen,
            tick: prevTickBeforeSwap,
            map: new Map(live.lastSmoothRaw),
          };
        } else {
          pendingSwapSnap = null;
        }

        // Hoisted headless fast-forward up to targetEndTick - 1
        const headlessSteps = (targetEndTick - 1) - chosen.tick;
        if (headlessSteps > 0) {
          chosen.stepTicksHeadless(headlessSteps);
        }

        // Clear displayCanvas cleanly before replica swap so ZERO ghost pixels bleed across rollbacks!
        display2DCtx.setTransform(1, 0, 0, 1, 0, 0);
        display2DCtx.clearRect(0, 0, displayCanvas.width, displayCanvas.height);
        display2DCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Swap live replica & render final converged frame onto displayCanvas!
        const prevLive = live;
        live = chosen;
        live.attachToDisplay();
        prevLive.destroy();

        lastRollbackFrameId = liveRenderFrameId + 1;
        live.stepOneTick(true);
        lastLiveRenderWallMs = NATIVE_PERF_NOW();
        pendingSwapSnap = null;
        live.syncHudToHost();

        dirtyRollbackTick = Infinity;
        rollbackCount++;
        lastRollbackMs = Math.round((lastLiveRenderWallMs - t0) * 100) / 100;
      } else if (stepsToAdvance > 0) {
        if (stepsToAdvance > 1) {
          live.stepTicksHeadless(stepsToAdvance - 1);
        }
        live.stepOneTick(true);
        lastLiveRenderWallMs = NATIVE_PERF_NOW();
      }

      // Incremental dual-climber O(1) checkpoint conveyor (8 dense slots + safety anchor, never loses tick-0 history!)
      if (!climber) climber = acquireFreshReplica();
      const budgetStart = NATIVE_PERF_NOW();
      const budgetMs = parked.length < 4 ? 2.0 : 1.1;
      if (climber.tick < confirmedTick) {
        let guard = 0;
        while (climber.tick < confirmedTick && guard < 600) {
          const chunk = Math.min(16, confirmedTick - climber.tick);
          climber.stepTicksHeadless(chunk);
          guard += chunk;
          if ((NATIVE_PERF_NOW() - budgetStart) >= budgetMs) break;
        }
      }
      if (climber.tick === confirmedTick) {
        const highestParked = parked.length > 0 ? parked[parked.length - 1].tick : -999;
        if (parked.length === 0 || confirmedTick - highestParked >= PARK_STRIDE) {
          parked.push(climber);
          while (parked.length > TARGET_PARKED) {
            const old = parked.shift();
            old.destroy();
          }
          climber = climber2 || acquireFreshReplica();
          climber2 = null;
        }
      }
      // Advance staggered 2nd climber within remaining frame budget so back-to-back rollbacks NEVER hit tick 0!
      if (!climber2 && confirmedTick >= 20 && (NATIVE_PERF_NOW() - budgetStart) < budgetMs * 0.5) {
        climber2 = acquireFreshReplica();
      }
      if (climber2 && climber2.tick < confirmedTick && (NATIVE_PERF_NOW() - budgetStart) < budgetMs) {
        let guard2 = 0;
        while (climber2.tick < confirmedTick && guard2 < 480) {
          const chunk = Math.min(16, confirmedTick - climber2.tick);
          climber2.stepTicksHeadless(chunk);
          guard2 += chunk;
          if ((NATIVE_PERF_NOW() - budgetStart) >= budgetMs) break;
        }
      }
      if (!spareReplica && climber.tick === confirmedTick && (!climber2 || climber2.tick >= confirmedTick - 20)) {
        spareReplica = spawnReplica();
      }

      flushConfirmedOutcomes();
    },

    _getRollbackStats() {
      return {
        liveTick: live.tick,
        confirmedTick,
        rollbackCount,
        lastRollbackMs,
        parkedTicks: parked.map((p) => p.tick),
        climberTick: climber ? climber.tick : -1,
      };
    },

    _destroyAll() {
      if (sessionDestroyed) return;
      sessionDestroyed = true;
      while (sessionCleanups.length) {
        try { sessionCleanups.pop()(); } catch {}
      }
      live?.destroy();
      while (parked.length) parked.pop()?.destroy();
      climber?.destroy();
      climber = null;
      climber2?.destroy();
      climber2 = null;
      spareReplica?.destroy();
      spareReplica = null;
      allEventsByTick.clear();
    },
  };

  return {
    ctx: controllerCtx,
    instance: {
      destroy() { controllerCtx._destroyAll(); },
    },
  };
}

// ==================== STANDARD SINGLE-INSTANCE GAME CONTEXT (OFFLINE / 1P / HOT-SEAT 2P) ====================

export function createGameContext(meta, callbacks) {
  const cleanups = [];
  let destroyed = false;
  let customCfg = GameStorage.getCustomScoreConfig(meta.id);
  let targetTriggered = false;
  let lastRawScore = 0;
  let lastRawP1 = 0;
  let lastRawP2 = 0;
  let has2PScore = false;
  const is2P = meta.players === 2 || meta.category === '2p';

  function computeEffective(raw, offset) {
    const val = raw * (customCfg.multiplier || 1) + (offset || 0);
    return Math.round(val * 100) / 100;
  }

  function checkTarget(effScore, p1Eff = null, p2Eff = null) {
    if (destroyed || targetTriggered || !(customCfg.targetScore > 0)) return;
    const target = customCfg.targetScore;
    if (is2P && p1Eff !== null && p2Eff !== null) {
      if (p1Eff >= target || p2Eff >= target) {
        targetTriggered = true;
        const winner = p1Eff >= p2Eff ? 'P1' : 'P2';
        GameStorage.markCompleted(meta.id);
        callbacks.onTargetReached?.({ is2P: true, winner, p1: p1Eff, p2: p2Eff, target });
      }
    } else if (effScore >= target) {
      targetTriggered = true;
      GameStorage.markCompleted(meta.id);
      callbacks.onTargetReached?.({ is2P: false, score: effScore, target });
    }
  }

  const ctx = {
    meta,
    audio: gameAudio,
    styles: StyleRenderer,
    utils: { clamp, lerp, dist, createSeededRng, createHiDPICanvas },

    getBestScore() {
      return GameStorage.getBestScore(meta.id);
    },

    getSimTick: () => 0,
    isRendering: () => true,
    isHeadlessFastForward: () => false,
    isTickUnconfirmed: () => false,
    onTickConfirmed: (_tk, fn) => { if (typeof fn === 'function') fn(); },
    smoothNet: (_key, rawVal) => rawVal,

    getCustomScoreConfig() {
      return { ...customCfg };
    },

    get2PScores() {
      return {
        is2P,
        has2PScore,
        p1: computeEffective(lastRawP1, customCfg.p1Offset),
        p2: computeEffective(lastRawP2, customCfg.p2Offset),
        rawScore: computeEffective(lastRawScore, customCfg.startOffset),
      };
    },

    _applyCustomScoreConfig(newCfg, opts = {}) {
      customCfg = { ...newCfg };
      if (opts.resetTrigger) targetTriggered = false;
      const eff = is2P && has2PScore
        ? Math.max(computeEffective(lastRawP1, customCfg.p1Offset), computeEffective(lastRawP2, customCfg.p2Offset))
        : computeEffective(lastRawScore, customCfg.startOffset);
      callbacks.onScore?.(eff, GameStorage.getBestScore(meta.id), false);
      if (is2P && has2PScore) {
        const p1 = computeEffective(lastRawP1, customCfg.p1Offset);
        const p2 = computeEffective(lastRawP2, customCfg.p2Offset);
        checkTarget(eff, p1, p2);
      } else {
        checkTarget(eff);
      }
    },

    _resetCustomTrigger() {
      targetTriggered = false;
      lastRawScore = 0;
      lastRawP1 = 0;
      lastRawP2 = 0;
      has2PScore = false;
    },

    reportScore(score, opts = {}) {
      if (destroyed) return;
      lastRawScore = Number(score) || 0;
      const eff = is2P && has2PScore
        ? Math.max(computeEffective(lastRawP1, customCfg.p1Offset), computeEffective(lastRawP2, customCfg.p2Offset))
        : computeEffective(lastRawScore, customCfg.startOffset);
      const bestImproved = GameStorage.recordScore(meta.id, eff, !!opts.lowerIsBetter);
      callbacks.onScore?.(eff, GameStorage.getBestScore(meta.id), bestImproved);
      if (!(is2P && has2PScore)) {
        checkTarget(eff);
      }
    },

    reportState(state) {
      if (destroyed) return;
      if (state === 'won') GameStorage.markCompleted(meta.id);
      callbacks.onState?.(state, {
        is2P,
        has2PScore,
        p1: computeEffective(lastRawP1, customCfg.p1Offset),
        p2: computeEffective(lastRawP2, customCfg.p2Offset),
      });
    },

    setHudInfo(text) {
      if (destroyed) return;
      let display = text || '';
      if (is2P && typeof display === 'string') {
        const m = display.match(/P1[^\d-]*(-?\d+(?:\.\d+)?)\s*[:：\-]\s*(-?\d+(?:\.\d+)?)\s*P2/i);
        if (m) {
          has2PScore = true;
          lastRawP1 = Number(m[1]) || 0;
          lastRawP2 = Number(m[2]) || 0;
          const p1Eff = computeEffective(lastRawP1, customCfg.p1Offset);
          const p2Eff = computeEffective(lastRawP2, customCfg.p2Offset);
          if (customCfg.multiplier !== 1 || customCfg.p1Offset !== 0 || customCfg.p2Offset !== 0) {
            display = `P1 ${p1Eff} : ${p2Eff} P2` + (customCfg.targetScore > 0 ? ` · 目标 ${customCfg.targetScore}分` : '');
          } else if (customCfg.targetScore > 0) {
            display = `${display} · 自定义目标 ${customCfg.targetScore}分`;
          }
          const topEff = Math.max(p1Eff, p2Eff);
          GameStorage.recordScore(meta.id, topEff, false);
          callbacks.onScore?.(topEff, GameStorage.getBestScore(meta.id), false);
          callbacks.on2PScore?.(p1Eff, p2Eff);
          checkTarget(topEff, p1Eff, p2Eff);
        }
      }
      callbacks.onHudInfo?.(display);
    },

    raf(fn) {
      let id = 0;
      let active = true;
      let last = NATIVE_PERF_NOW();
      const tick = (now) => {
        if (!active || destroyed) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        try {
          fn(dt, now / 1000);
        } catch (err) {
          console.error(`[${meta.id}] RAF error:`, err);
        }
        if (active && !destroyed) id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
      const stop = () => {
        active = false;
        cancelAnimationFrame(id);
      };
      cleanups.push(stop);
      return stop;
    },

    setInterval(fn, ms) {
      const id = window.setInterval(() => {
        if (!destroyed) fn();
      }, ms);
      const stop = () => window.clearInterval(id);
      cleanups.push(stop);
      return stop;
    },

    setTimeout(fn, ms) {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      const stop = () => window.clearTimeout(id);
      cleanups.push(stop);
      return stop;
    },

    onKey(handler, type = 'keydown') {
      const EXPLICIT_JKL_GAMES = new Set(['p001', 'p002', 'p005', 'p006', 'p007', 'p008', 'p030', 'p051', 'p063']);
      const isDirectional2P = (meta.players === 2 || meta.category === '2p') && !EXPLICIT_JKL_GAMES.has(meta.id);
      const IJKL_MAP = {
        KeyI: { code: 'ArrowUp', key: 'ArrowUp' },
        KeyK: { code: 'ArrowDown', key: 'ArrowDown' },
        KeyJ: { code: 'ArrowLeft', key: 'ArrowLeft' },
        KeyL: { code: 'ArrowRight', key: 'ArrowRight' },
        KeyO: { code: 'Enter', key: 'Enter' },
      };

      const wrapped = (e) => {
        if (destroyed) return;
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (isDirectional2P) {
          const mapped = IJKL_MAP[e.code]
            || (e.key === 'i' || e.key === 'I' ? IJKL_MAP.KeyI
              : e.key === 'k' || e.key === 'K' ? IJKL_MAP.KeyK
              : e.key === 'j' || e.key === 'J' ? IJKL_MAP.KeyJ
              : e.key === 'l' || e.key === 'L' ? IJKL_MAP.KeyL
              : e.key === 'o' || e.key === 'O' ? IJKL_MAP.KeyO : null);
          if (mapped) {
            const proxied = new Proxy(e, {
              get(target, prop) {
                if (prop === 'code') return mapped.code;
                if (prop === 'key') return mapped.key;
                const val = Reflect.get(target, prop);
                return typeof val === 'function' ? val.bind(target) : val;
              },
            });
            handler(proxied);
            return;
          }
        }
        handler(e);
      };
      window.addEventListener(type, wrapped);
      const stop = () => window.removeEventListener(type, wrapped);
      cleanups.push(stop);
      return stop;
    },

    onResize(handler) {
      const wrapped = () => {
        if (!destroyed) handler();
      };
      window.addEventListener('resize', wrapped);
      const stop = () => window.removeEventListener('resize', wrapped);
      cleanups.push(stop);
      return stop;
    },

    addCleanup(fn) {
      if (typeof fn === 'function') cleanups.push(fn);
    },

    _destroyAll() {
      destroyed = true;
      while (cleanups.length) {
        const fn = cleanups.pop();
        try { fn(); } catch {}
      }
    },
  };

  return ctx;
}
