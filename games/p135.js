// p135 - 色彩三原色混战 (CMYK Color Alchemy)
// Visual Style: Risograph CMYK Print Studio Poster (textured art paper, registration crop marks, pure C/M/Y droplets & halftone swatches)

export default {
  id: 'p135',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#f6f2e8',
      paperPanel: '#ebe4d5',
      key: '#1c1b22',
      keySoft: 'rgba(28, 27, 34, 0.56)',
      C: '#00b7eb',
      M: '#ec008c',
      Y: '#ffe600',
      p1Ring: '#0f766e',
      p2Ring: '#be185d',
      white: '#ffffff',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const RECIPES = [
      { key: 'MY',  name: '炽橙', en: 'ORANGE', color: '#ff6b1a', pts: 1, drops: ['M', 'Y'] },
      { key: 'CM',  name: '紫罗兰', en: 'PURPLE', color: '#7c3aed', pts: 1, drops: ['C', 'M'] },
      { key: 'CY',  name: '翠绿', en: 'GREEN',  color: '#10b981', pts: 1, drops: ['C', 'Y'] },
      { key: 'CCY', name: '深青', en: 'TEAL',   color: '#0d9488', pts: 2, drops: ['C', 'C', 'Y'] },
      { key: 'MMY', name: '朱红', en: 'CORAL',  color: '#f43f5e', pts: 2, drops: ['M', 'M', 'Y'] },
      { key: 'CCM', name: '靛蓝', en: 'INDIGO', color: '#3b5bdb', pts: 2, drops: ['C', 'C', 'M'] },
      { key: 'CMM', name: '梅紫', en: 'PLUM',   color: '#a21caf', pts: 2, drops: ['C', 'M', 'M'] },
      { key: 'CYY', name: '青柠', en: 'LIME',   color: '#84cc16', pts: 2, drops: ['C', 'Y', 'Y'] },
      { key: 'MYY', name: '琥珀', en: 'AMBER',  color: '#f59e0b', pts: 2, drops: ['M', 'Y', 'Y'] },
      { key: 'CMY', name: '玄墨', en: 'SLATE',  color: '#334155', pts: 2, drops: ['C', 'M', 'Y'] },
    ];

    const RECIPE_BY_KEY = new Map(RECIPES.map((r) => [r.key, r]));

    function canonicalKey(drops) {
      return drops.slice().sort().join('');
    }

    function mixBowlColor(drops) {
      if (!drops.length) return '#e5ded0';
      const exact = RECIPE_BY_KEY.get(canonicalKey(drops));
      if (exact) return exact.color;
      if (drops.length === 1) return PAL[drops[0]];
      // Subtractive CMY blend for arbitrary duplicates (e.g. CC, MM, YY, CCC)
      let cAmt = 0, mAmt = 0, yAmt = 0;
      for (const d of drops) {
        if (d === 'C') cAmt += 1;
        else if (d === 'M') mAmt += 1;
        else if (d === 'Y') yAmt += 1;
      }
      const n = drops.length;
      const r = Math.round(255 * clamp(1 - (cAmt / n) * 0.92 - (mAmt / n) * 0.08, 0.08, 1));
      const g = Math.round(255 * clamp(1 - (mAmt / n) * 0.92 - (cAmt / n) * 0.14, 0.08, 1));
      const b = Math.round(255 * clamp(1 - (yAmt / n) * 0.92 - (mAmt / n) * 0.16, 0.08, 1));
      return `rgb(${r},${g},${b})`;
    }

    const DEFAULT_TARGET = 10;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const STAGE_W = 920;
    const STAGE_H = 470;
    const BOWL_R = 25;
    const DROP_R = 13;

    const layout = { sx: 0, sy: 0, scale: 1, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 98;
      const availW = Math.max(300, W - 32);
      const availH = Math.max(210, H - topH - layout.footerH - 14);
      layout.scale = Math.min(availW / STAGE_W, availH / STAGE_H);
      layout.sx = (W - STAGE_W * layout.scale) * 0.5;
      layout.sy = topH + (availH - STAGE_H * layout.scale) * 0.5;
    }

    function toSX(lx) { return layout.sx + lx * layout.scale; }
    function toSY(ly) { return layout.sy + ly * layout.scale; }

    // ---- Audio (Squishy Ink & Risograph Stamp) ----
    function playDropScoop(inkType) {
      const f = inkType === 'C' ? 523 : inkType === 'M' ? 659 : 784;
      ctx.audio.playTone(f, 0.08, 'sine', 0.2, f * 1.25);
    }

    function playStampScore(pts) {
      ctx.audio.playTone(170, 0.09, 'triangle', 0.3, 85);
      const notes = pts >= 2 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
      notes.forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.16, 'triangle', 0.24), i * 55);
      });
    }

    function playSplashShot() {
      ctx.audio.playNoise(0.08, 0.22, 600, 3400);
      ctx.audio.playTone(360, 0.09, 'sawtooth', 0.16, 180);
    }

    function playSabotageHit() {
      ctx.audio.playNoise(0.11, 0.28, 300, 2200);
      ctx.audio.playTone(210, 0.14, 'square', 0.2, 95);
    }

    // ---- State ----
    const held = new Set();
    let state = null;
    let splatters = [];
    let callouts = [];

    function spawnSplatter(lx, ly, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 55 + Math.random() * 175;
        splatters.push({
          x: lx, y: ly,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2.5 + Math.random() * 4,
          color,
          life: 0.32 + Math.random() * 0.32,
          maxLife: 0.64,
        });
      }
    }

    function addCallout(text, lx, ly, color = PAL.key, dur = 1.1) {
      callouts.push({ text, x: lx, y: ly, color, life: dur, maxLife: dur });
    }

    function pickRecipe(tier, avoidKeys) {
      const pool = RECIPES.filter((r) => r.pts === tier && !avoidKeys.has(r.key));
      if (pool.length === 0) return RECIPES[Math.floor(Math.random() * RECIPES.length)];
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function spawnDroplet(forcedType = null) {
      const types = ['C', 'M', 'Y'];
      const kind = forcedType || types[Math.floor(Math.random() * 3)];
      const corners = [
        [36, 36], [STAGE_W - 36, 36], [36, STAGE_H - 36], [STAGE_W - 36, STAGE_H - 36],
      ];
      const [nx, ny] = corners[Math.floor(Math.random() * 4)];
      const tx = 140 + Math.random() * (STAGE_W - 280);
      const ty = 80 + Math.random() * (STAGE_H - 160);
      const ang = Math.atan2(ty - ny, tx - nx);
      const spd = 70 + Math.random() * 65;
      state.droplets.push({
        id: state.seq++,
        kind,
        x: nx, y: ny,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        wobble: Math.random() * Math.PI * 2,
      });
    }

    function ensureDroplets() {
      const counts = { C: 0, M: 0, Y: 0 };
      for (const d of state.droplets) counts[d.kind] += 1;
      for (const k of ['C', 'M', 'Y']) {
        if (counts[k] < 3) spawnDroplet(k);
      }
      while (state.droplets.length < 13) spawnDroplet();
    }

    function makePlayer(id, x, y, ringColor) {
      return {
        id, x, y, vx: 0, vy: 0,
        facing: id === 1 ? 0 : Math.PI,
        ringColor,
        drops: [],
        actionCd: 0,
        hitFlash: 0,
        stamps: 0,
        sabotages: 0,
      };
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · CMYK 混色印坊 (先得${getTargetScore()}分)`);
    }

    function resetMatch() {
      held.clear();
      splatters = [];
      callouts = [];
      const used = new Set();
      const s0 = pickRecipe(1, used); used.add(s0.key);
      const s1 = pickRecipe(1, used); used.add(s1.key);
      const s2 = pickRecipe(2, used); used.add(s2.key);

      state = {
        time: 0,
        phase: 'play',
        scores: { 1: 0, 2: 0 },
        winner: 0,
        swatches: [s0, s1, s2],
        players: [
          makePlayer(1, STAGE_W * 0.25, STAGE_H * 0.5, PAL.p1Ring),
          makePlayer(2, STAGE_W * 0.75, STAGE_H * 0.5, PAL.p2Ring),
        ],
        droplets: [],
        globs: [],
        stampsOnPaper: [], // persistent subtle decorative ink prints on the art table!
        seq: 1,
        spawnTimer: 0,
        shake: 0,
      };
      for (let i = 0; i < 4; i++) {
        spawnDroplet('C'); spawnDroplet('M'); spawnDroplet('Y');
      }
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'paper');
    }

    function handleAction(pl) {
      if (!state || state.phase !== 'play' || pl.actionCd > 0) return;

      // 1. Check if bowl matches ANY active target swatch!
      const bKey = canonicalKey(pl.drops);
      const matchIdx = state.swatches.findIndex((sw) => sw.key === bKey);
      if (matchIdx >= 0) {
        const sw = state.swatches[matchIdx];
        pl.drops = [];
        pl.actionCd = 0.28;
        pl.stamps += 1;
        state.scores[pl.id] += sw.pts;
        state.shake = Math.max(state.shake, sw.pts >= 2 ? 7 : 4);

        // Leave a permanent translucent Risograph ink print mark on the poster!
        state.stampsOnPaper.push({ x: pl.x, y: pl.y, r: 28 + sw.pts * 8, color: sw.color });
        if (state.stampsOnPaper.length > 18) state.stampsOnPaper.shift();

        playStampScore(sw.pts);
        spawnSplatter(pl.x, pl.y, sw.color, 20);
        addCallout(`${sw.name} 印成! +${sw.pts}`, pl.x, pl.y - 26, sw.color, 1.25);

        // Replace completed swatch keeping 2 secondary + 1 tertiary mix
        const used = new Set(state.swatches.map((x) => x.key));
        state.swatches[matchIdx] = pickRecipe(sw.pts, used);

        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
        updateHud();

        if (state.scores[pl.id] >= getTargetScore()) {
          state.phase = 'matchover';
          state.winner = pl.id;
          ctx.reportState('won');
          ctx.audio.sfx('win', 'paper');
        }
        return;
      }

      // 2. Otherwise splash last ink drop as a sabotage ink projectile (also lets player purge unwanted ink!)
      if (pl.drops.length > 0) {
        const ink = pl.drops.pop();
        pl.actionCd = 0.25;
        const speed = 520;
        state.globs.push({
          id: state.seq++,
          owner: pl.id,
          ink,
          x: pl.x + Math.cos(pl.facing) * (BOWL_R + 10),
          y: pl.y + Math.sin(pl.facing) * (BOWL_R + 10),
          vx: Math.cos(pl.facing) * speed,
          vy: Math.sin(pl.facing) * speed,
          life: 1.15,
        });
        playSplashShot();
        spawnSplatter(pl.x + Math.cos(pl.facing) * BOWL_R, pl.y + Math.sin(pl.facing) * BOWL_R, PAL[ink], 8);
      } else {
        ctx.audio.playTone(210, 0.05, 'triangle', 0.12, 160);
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);

      for (let i = splatters.length - 1; i >= 0; i--) {
        const s = splatters[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.9; s.vy *= 0.9;
        s.life -= dt;
        if (s.life <= 0) splatters.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt; co.y -= dt * 20;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.phase !== 'play') return;

      state.spawnTimer += dt;
      if (state.spawnTimer >= 1.1) {
        state.spawnTimer = 0;
        ensureDroplets();
      }

      // Move players
      for (const pl of state.players) {
        if (pl.actionCd > 0) pl.actionCd = Math.max(0, pl.actionCd - dt);
        if (pl.hitFlash > 0) pl.hitFlash = Math.max(0, pl.hitFlash - dt * 3.5);

        let ix = 0, iy = 0;
        if (pl.id === 1) {
          if (held.has('KeyA')) ix -= 1;
          if (held.has('KeyD')) ix += 1;
          if (held.has('KeyW')) iy -= 1;
          if (held.has('KeyS')) iy += 1;
        } else {
          if (held.has('ArrowLeft') || held.has('KeyJ')) ix -= 1;
          if (held.has('ArrowRight') || held.has('KeyL')) ix += 1;
          if (held.has('ArrowUp') || held.has('KeyI')) iy -= 1;
          if (held.has('ArrowDown') || held.has('KeyK')) iy += 1;
        }
        if (ix !== 0 || iy !== 0) {
          const m = Math.hypot(ix, iy);
          ix /= m; iy /= m;
          pl.facing = Math.atan2(iy, ix);
        }

        pl.vx = lerp(pl.vx, ix * 335, Math.min(1, dt * 11));
        pl.vy = lerp(pl.vy, iy * 335, Math.min(1, dt * 11));
        pl.x = clamp(pl.x + pl.vx * dt, BOWL_R + 12, STAGE_W - BOWL_R - 12);
        pl.y = clamp(pl.y + pl.vy * dt, BOWL_R + 12, STAGE_H - BOWL_R - 12);
      }

      // Player-player bump
      const p1 = state.players[0];
      const p2 = state.players[1];
      const pdx = p2.x - p1.x;
      const pdy = p2.y - p1.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < BOWL_R * 2 && pd > 1e-3) {
        const nx = pdx / pd, ny = pdy / pd;
        const push = (BOWL_R * 2 - pd) * 0.55;
        p1.x -= nx * push; p1.y -= ny * push;
        p2.x += nx * push; p2.y += ny * push;
        p1.vx -= nx * 120; p1.vy -= ny * 120;
        p2.vx += nx * 120; p2.vy += ny * 120;
      }

      // Droplets drift & scoop
      for (let i = state.droplets.length - 1; i >= 0; i--) {
        const d = state.droplets[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= Math.pow(0.86, dt);
        d.vy *= Math.pow(0.86, dt);
        if (Math.hypot(d.vx, d.vy) < 28) {
          d.vx += Math.cos(state.time + d.wobble) * 18 * dt;
          d.vy += Math.sin(state.time * 1.2 + d.wobble) * 18 * dt;
        }
        if (d.x < DROP_R + 10) { d.x = DROP_R + 10; d.vx = Math.abs(d.vx); }
        if (d.x > STAGE_W - DROP_R - 10) { d.x = STAGE_W - DROP_R - 10; d.vx = -Math.abs(d.vx); }
        if (d.y < DROP_R + 10) { d.y = DROP_R + 10; d.vy = Math.abs(d.vy); }
        if (d.y > STAGE_H - DROP_R - 10) { d.y = STAGE_H - DROP_R - 10; d.vy = -Math.abs(d.vy); }

        for (const pl of state.players) {
          if (pl.drops.length >= 3) continue;
          if (Math.hypot(pl.x - d.x, pl.y - d.y) < BOWL_R + DROP_R) {
            pl.drops.push(d.kind);
            playDropScoop(d.kind);
            spawnSplatter(d.x, d.y, PAL[d.kind], 7);
            state.droplets.splice(i, 1);
            break;
          }
        }
      }

      // Sabotage splash globs
      for (let i = state.globs.length - 1; i >= 0; i--) {
        const g = state.globs[i];
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.life -= dt;
        if (g.life <= 0 || g.x < 8 || g.x > STAGE_W - 8 || g.y < 8 || g.y > STAGE_H - 8) {
          spawnSplatter(clamp(g.x, 12, STAGE_W - 12), clamp(g.y, 12, STAGE_H - 12), PAL[g.ink], 7);
          state.globs.splice(i, 1);
          continue;
        }

        const target = state.players[g.owner === 1 ? 1 : 0];
        if (Math.hypot(target.x - g.x, target.y - g.y) < BOWL_R + 11) {
          if (target.drops.length >= 3) target.drops.shift();
          target.drops.push(g.ink);
          target.hitFlash = 1.0;
          target.vx += g.vx * 0.35;
          target.vy += g.vy * 0.35;
          const shooter = state.players[g.owner - 1];
          shooter.sabotages += 1;
          state.shake = Math.max(state.shake, 5);
          playSabotageHit();
          spawnSplatter(target.x, target.y, PAL[g.ink], 16);
          addCallout(`泼墨捣乱! +${g.ink}`, target.x, target.y - 26, PAL[g.ink], 0.95);
          state.globs.splice(i, 1);
        }
      }
    }

    // ---- Rendering (Risograph CMYK Studio Poster) ----
    function drawCropMark(x, y, s = 10) {
      c.strokeStyle = 'rgba(28, 27, 34, 0.35)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - s, y); c.lineTo(x + s, y);
      c.moveTo(x, y - s); c.lineTo(x, y + s);
      c.stroke();
      c.beginPath();
      c.arc(x, y, 4.5, 0, Math.PI * 2);
      c.stroke();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Risograph paper background
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);

      // Left title + Scores (top-right kept clear!)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.key;
      c.font = `900 19px ${FONT}`;
      c.fillText('色彩三原色混战', 18, 22);
      c.font = `800 11px ${MONO}`;
      c.fillStyle = PAL.C; c.fillText('C', 18, 42);
      c.fillStyle = PAL.M; c.fillText('M', 28, 42);
      c.fillStyle = '#ca8a04'; c.fillText('Y', 40, 42);
      c.fillStyle = PAL.keySoft; c.fillText(`K RISOGRAPH ALCHEMY · 目标 ${getTargetScore()} 分`, 50, 42);

      // Score pill on left-mid
      c.fillStyle = PAL.key;
      c.beginPath(); c.roundRect(18, 55, 168, 32, 7); c.fill();
      c.font = `900 15px ${MONO}`;
      c.fillStyle = PAL.C; c.textAlign = 'left'; c.fillText(`P1 ${state.scores[1]}`, 30, 71);
      c.fillStyle = PAL.white; c.textAlign = 'center'; c.fillText(':', 102, 71);
      c.fillStyle = PAL.M; c.textAlign = 'right'; c.fillText(`${state.scores[2]} P2`, 174, 71);

      // Target Swatch Cards across top center
      const swW = 148;
      const swH = 74;
      const swGap = 12;
      const totalSwW = swW * 3 + swGap * 2;
      const swStartX = Math.max(200, (W - totalSwW) * 0.5 - 30);

      for (let i = 0; i < state.swatches.length; i++) {
        const sw = state.swatches[i];
        const x = swStartX + i * (swW + swGap);
        const y = 12;

        // Check if either player's bowl currently matches this swatch!
        const p1Ready = canonicalKey(state.players[0].drops) === sw.key;
        const p2Ready = canonicalKey(state.players[1].drops) === sw.key;

        c.save();
        c.fillStyle = PAL.white;
        c.strokeStyle = p1Ready || p2Ready ? PAL.key : 'rgba(28, 27, 34, 0.25)';
        c.lineWidth = p1Ready || p2Ready ? 3 : 1.5;
        c.beginPath(); c.roundRect(x, y, swW, swH, 8); c.fill(); c.stroke();

        // Color block
        c.fillStyle = sw.color;
        c.beginPath(); c.roundRect(x + 6, y + 6, swW - 12, 34, 5); c.fill();

        // Points badge
        c.fillStyle = 'rgba(28, 27, 34, 0.8)';
        c.beginPath(); c.roundRect(x + swW - 38, y + 10, 28, 18, 4); c.fill();
        c.fillStyle = PAL.white;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center';
        c.fillText(`+${sw.pts}`, x + swW - 24, y + 19);

        // Name & formula dots
        c.fillStyle = PAL.key;
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'left';
        c.fillText(sw.name, x + 10, y + 57);

        for (let k = 0; k < sw.drops.length; k++) {
          const dk = sw.drops[k];
          const dx = x + swW - 18 - (sw.drops.length - 1 - k) * 20;
          const dy = y + 57;
          c.fillStyle = PAL[dk];
          c.strokeStyle = PAL.key;
          c.lineWidth = 1.4;
          c.beginPath(); c.arc(dx, dy, 8, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = dk === 'Y' ? PAL.key : PAL.white;
          c.font = `900 10px ${MONO}`;
          c.textAlign = 'center';
          c.fillText(dk, dx, dy + 0.5);
        }
        c.restore();
      }

      // Studio Print Table Canvas
      const stW = STAGE_W * layout.scale;
      const stH = STAGE_H * layout.scale;
      c.fillStyle = '#fcfaf4';
      c.strokeStyle = PAL.key;
      c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(layout.sx, layout.sy, stW, stH, 10); c.fill(); c.stroke();

      // Registration crop marks in corners
      drawCropMark(layout.sx + 18, layout.sy + 18, 7);
      drawCropMark(layout.sx + stW - 18, layout.sy + 18, 7);
      drawCropMark(layout.sx + 18, layout.sy + stH - 18, 7);
      drawCropMark(layout.sx + stW - 18, layout.sy + stH - 18, 7);

      // Decorative persistent Risograph prints left from previous completed swatches
      c.save();
      c.beginPath(); c.roundRect(layout.sx + 2, layout.sy + 2, stW - 4, stH - 4, 8); c.clip();
      for (const sp of state.stampsOnPaper) {
        c.globalAlpha = 0.14;
        c.fillStyle = sp.color;
        c.beginPath();
        c.arc(toSX(sp.x), toSY(sp.y), sp.r * layout.scale, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // 4 Corner Ink Nozzles
      const nozzles = [[26, 26], [STAGE_W - 26, 26], [26, STAGE_H - 26], [STAGE_W - 26, STAGE_H - 26]];
      for (const [nx, ny] of nozzles) {
        c.fillStyle = PAL.key;
        c.beginPath(); c.arc(toSX(nx), toSY(ny), 11 * layout.scale, 0, Math.PI * 2); c.fill();
        c.fillStyle = PAL.paper;
        c.beginPath(); c.arc(toSX(nx), toSY(ny), 4 * layout.scale, 0, Math.PI * 2); c.fill();
      }

      // Primary Ink Droplets (C, M, Y)
      for (const d of state.droplets) {
        const dx = ctx.smoothNet ? ctx.smoothNet(`d${d.id}x`, d.x, 12, 160) : d.x;
        const dy = ctx.smoothNet ? ctx.smoothNet(`d${d.id}y`, d.y, 12, 160) : d.y;
        const sx = toSX(dx);
        const sy = toSY(dy);
        const r = DROP_R * layout.scale;

        c.save();
        c.fillStyle = PAL[d.kind];
        c.strokeStyle = PAL.key;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sx, sy, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        c.fillStyle = d.kind === 'Y' ? PAL.key : PAL.white;
        c.font = `900 ${Math.round(12 * layout.scale)}px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(d.kind, sx, sy + 0.5);
        c.restore();
      }

      // Sabotage Ink Globs
      for (const g of state.globs) {
        const gx = ctx.smoothNet ? ctx.smoothNet(`g${g.id}x`, g.x, 18, 220) : g.x;
        const gy = ctx.smoothNet ? ctx.smoothNet(`g${g.id}y`, g.y, 18, 220) : g.y;
        c.fillStyle = PAL[g.ink];
        c.strokeStyle = PAL.key;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(toSX(gx), toSY(gy), 10 * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Player Mixing Bowls
      for (const pl of state.players) {
        const px = ctx.smoothNet ? ctx.smoothNet(`p${pl.id}x`, pl.x, 15, 190) : pl.x;
        const py = ctx.smoothNet ? ctx.smoothNet(`p${pl.id}y`, pl.y, 15, 190) : pl.y;
        const sx = toSX(px);
        const sy = toSY(py);
        const r = BOWL_R * layout.scale;
        const bKey = canonicalKey(pl.drops);
        const matchSw = state.swatches.find((sw) => sw.key === bKey);
        const fillCol = mixBowlColor(pl.drops);

        c.save();
        // Ready-to-stamp glowing halo!
        if (matchSw) {
          c.strokeStyle = matchSw.color;
          c.lineWidth = 4;
          c.beginPath();
          c.arc(sx, sy, r + (6 + Math.sin(state.time * 12) * 3) * layout.scale, 0, Math.PI * 2);
          c.stroke();
        }

        // Aim direction spout
        const ax = sx + Math.cos(pl.facing) * (r + 8 * layout.scale);
        const ay = sy + Math.sin(pl.facing) * (r + 8 * layout.scale);
        c.fillStyle = PAL.key;
        c.beginPath();
        c.arc(ax, ay, 4.5 * layout.scale, 0, Math.PI * 2);
        c.fill();

        // Outer ceramic bowl rim
        c.fillStyle = pl.hitFlash > 0.2 ? PAL.M : PAL.white;
        c.strokeStyle = pl.id === 1 ? PAL.C : PAL.M;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(sx, sy, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        // Mixed ink liquid inside bowl
        c.fillStyle = fillCol;
        c.beginPath();
        c.arc(sx, sy, r * 0.78, 0, Math.PI * 2);
        c.fill();

        // Bowl label & drop indicators
        c.fillStyle = pl.drops.length === 0 || bKey === 'Y' || bKey === 'YY' ? PAL.key : PAL.white;
        c.font = `900 ${Math.round(12 * layout.scale)}px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(matchSw ? '印!' : `P${pl.id}`, sx, sy);

        // Mini ingredient pips below bowl
        for (let k = 0; k < 3; k++) {
          const dk = pl.drops[k];
          const mx = sx + (k - 1) * 13 * layout.scale;
          const my = sy + r + 10 * layout.scale;
          c.fillStyle = dk ? PAL[dk] : 'rgba(28, 27, 34, 0.14)';
          c.strokeStyle = PAL.key;
          c.lineWidth = 1.2;
          c.beginPath(); c.arc(mx, my, 4.8 * layout.scale, 0, Math.PI * 2); c.fill(); c.stroke();
        }
        c.restore();
      }

      // Splatters & Callouts
      for (const s of splatters) {
        c.save();
        c.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        c.fillStyle = s.color;
        c.beginPath();
        c.arc(toSX(s.x), toSY(s.y), s.r * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const co of callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.maxLife, 0, 1);
        c.fillStyle = co.color;
        c.font = `900 16px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(co.text, toSX(co.x), toSY(co.y));
        c.restore();
      }
      c.restore();

      // Footer
      c.fillStyle = PAL.key;
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.paper;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1(青框): WASD移动 + F/空格交色或泼墨 ｜ P2(红框): IJKL/方向键移动 + O/回车交色或泼墨 ｜ 配方匹配按F/O盖章得分，不匹配则泼墨捣乱对手!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(28, 27, 34, 0.72)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36);
        const ch = 260;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.C : PAL.M;

        c.fillStyle = PAL.paper;
        c.strokeStyle = PAL.key;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.fillStyle = winCol;
        c.fillRect(cx + 2, cy + 2, cw - 4, 44);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.white;
        c.font = `900 14px ${MONO}`;
        c.fillText('RISOGRAPH COLOR ALCHEMIST', W * 0.5, cy + 24);

        c.fillStyle = PAL.key;
        c.font = `900 26px ${FONT}`;
        c.fillText(`P${state.winner} 荣获首席调色大师!`, W * 0.5, cy + 82);

        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 128);

        c.fillStyle = PAL.keySoft;
        c.font = `700 12px ${FONT}`;
        c.fillText(`盖章印成: P1 ${state.players[0].stamps} / P2 ${state.players[1].stamps} · 泼墨捣乱命中: P1 ${state.players[0].sabotages} / P2 ${state.players[1].sabotages}`, W * 0.5, cy + 166);

        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5, by = cy + ch - 58;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = PAL.key;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.paper;
        c.font = `900 15px ${FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }

      c.restore();
    }

    // ---- Inputs ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (e.code === 'KeyF' || e.code === 'Space') handleAction(state.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handleAction(state.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => { held.clear(); };
    cleanup.destroy = cleanup;
    cleanup.restart = () => { held.clear(); resetMatch(); };
    return cleanup;
  },
};
