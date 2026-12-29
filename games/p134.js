// p134 - 汉字偏旁拼字战 (Radical Kanji Clash)
// Visual Style: Song-Dynasty Movable-Type Woodblock & Xuan Rice Paper (carved timber type blocks, cinnabar red & mineral indigo seals)

export default {
  id: 'p134',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#f4edd9',
      paperDark: '#e6dbc0',
      trayBg: '#d8c59e',
      trayBorder: '#7c5530',
      woodFace: '#efe0be',
      woodEdge: '#9a7144',
      ink: '#221a13',
      inkSoft: 'rgba(34, 26, 19, 0.56)',
      p1: '#c9382b',
      p1Soft: 'rgba(201, 56, 43, 0.2)',
      p2: '#1d5c7a',
      p2Soft: 'rgba(29, 92, 122, 0.2)',
      gold: '#b8860b',
      goldBright: '#f59e0b',
      cream: '#fffaf0',
    };

    const FONT = '"Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
    const UI_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    // 96 authentic Chinese radical-to-character pairs!
    const PAIRS = [
      // 氵水部 (14)
      ['氵', '青', '清', 'qīng'], ['氵', '也', '池', 'chí'], ['氵', '可', '河', 'hé'], ['氵', '工', '江', 'jiāng'],
      ['氵', '舌', '活', 'huó'], ['氵', '每', '海', 'hǎi'], ['氵', '去', '法', 'fǎ'], ['氵', '羊', '洋', 'yáng'],
      ['氵', '胡', '湖', 'hú'], ['氵', '主', '注', 'zhù'], ['氵', '包', '泡', 'pào'], ['氵', '皮', '波', 'bō'],
      ['氵', '少', '沙', 'shā'], ['氵', '目', '泪', 'lèi'],
      // 木部 (12)
      ['木', '木', '林', 'lín'], ['木', '交', '校', 'xiào'], ['木', '目', '相', 'xiāng'], ['木', '子', '李', 'lǐ'],
      ['木', '寸', '村', 'cūn'], ['木', '公', '松', 'sōng'], ['木', '风', '枫', 'fēng'], ['木', '每', '梅', 'méi'],
      ['木', '及', '极', 'jí'], ['木', '白', '柏', 'bǎi'], ['木', '反', '板', 'bǎn'], ['木', '乔', '桥', 'qiáo'],
      // 火部 (8)
      ['火', '丁', '灯', 'dēng'], ['火', '少', '炒', 'chǎo'], ['火', '尧', '烧', 'shāo'], ['火', '考', '烤', 'kǎo'],
      ['火', '包', '炮', 'pào'], ['火', '因', '烟', 'yān'], ['火', '山', '灿', 'càn'], ['火', '虫', '烛', 'zhú'],
      // 日部 (8)
      ['日', '月', '明', 'míng'], ['日', '青', '晴', 'qíng'], ['日', '生', '星', 'xīng'], ['日', '寸', '时', 'shí'],
      ['日', '免', '晚', 'wǎn'], ['日', '央', '映', 'yìng'], ['日', '音', '暗', 'àn'], ['日', '十', '早', 'zǎo'],
      // 口部 (10)
      ['口', '马', '吗', 'ma'], ['口', '巴', '吧', 'ba'], ['口', '乞', '吃', 'chī'], ['口', '十', '叶', 'yè'],
      ['口', '鸟', '鸣', 'míng'], ['口', '欠', '吹', 'chuī'], ['口', '斤', '听', 'tīng'], ['口', '昌', '唱', 'chàng'],
      ['口', '未', '味', 'wèi'], ['口', '合', '哈', 'hā'],
      // 亻人部 (9)
      ['亻', '门', '们', 'men'], ['亻', '尔', '你', 'nǐ'], ['亻', '也', '他', 'tā'], ['亻', '本', '体', 'tǐ'],
      ['亻', '木', '休', 'xiū'], ['亻', '主', '住', 'zhù'], ['亻', '乍', '作', 'zuò'], ['亻', '言', '信', 'xìn'],
      ['亻', '山', '仙', 'xiān'],
      // 女部 (7)
      ['女', '子', '好', 'hǎo'], ['女', '马', '妈', 'mā'], ['女', '也', '她', 'tā'], ['女', '且', '姐', 'jiě'],
      ['女', '未', '妹', 'mèi'], ['女', '生', '姓', 'xìng'], ['女', '少', '妙', 'miào'],
      // 讠言部 (7)
      ['讠', '青', '请', 'qǐng'], ['讠', '舌', '话', 'huà'], ['讠', '吾', '语', 'yǔ'], ['讠', '寸', '讨', 'tǎo'],
      ['讠', '兑', '说', 'shuō'], ['讠', '十', '计', 'jì'], ['讠', '午', '许', 'xǔ'],
      // 忄心部 (5)
      ['忄', '青', '情', 'qíng'], ['忄', '夬', '快', 'kuài'], ['忄', '亡', '忙', 'máng'], ['忄', '生', '性', 'xìng'],
      ['忄', '白', '怕', 'pà'],
      // 扌手部 (5)
      ['扌', '丁', '打', 'dǎ'], ['扌', '巴', '把', 'bǎ'], ['扌', '立', '拉', 'lā'], ['扌', '包', '抱', 'bào'],
      ['扌', '白', '拍', 'pāi'],
      // 经典会意与形声 (15)
      ['田', '力', '男', 'nán'], ['小', '大', '尖', 'jiān'], ['不', '正', '歪', 'wāi'], ['门', '口', '问', 'wèn'],
      ['门', '耳', '闻', 'wén'], ['门', '日', '间', 'jiān'], ['目', '青', '睛', 'jīng'], ['米', '青', '精', 'jīng'],
      ['虫', '青', '蜻', 'qīng'], ['艹', '化', '花', 'huā'], ['艹', '早', '草', 'cǎo'], ['艹', '田', '苗', 'miáo'],
      ['宀', '女', '安', 'ān'], ['宀', '子', '字', 'zì'], ['鱼', '羊', '鲜', 'xiān'],
    ];

    const PAIR_MAP = new Map();
    const COMPAT_MAP = new Map();
    for (const [a, b, ch, py] of PAIRS) {
      const rec = { a, b, ch, py };
      PAIR_MAP.set(`${a}|${b}`, rec);
      PAIR_MAP.set(`${b}|${a}`, rec);
      if (!COMPAT_MAP.has(a)) COMPAT_MAP.set(a, new Set());
      if (!COMPAT_MAP.has(b)) COMPAT_MAP.set(b, new Set());
      COMPAT_MAP.get(a).add(b);
      COMPAT_MAP.get(b).add(a);
    }

    const DEFAULT_TARGET = 15;
    const MATCH_DURATION = 90;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const TRAY_W = 920;
    const TRAY_H = 500;
    const BLOCK_R = 26;
    const CALIPER_R = 22;

    const layout = { tx: 0, ty: 0, scale: 1, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 68;
      const availW = Math.max(300, W - 36);
      const availH = Math.max(220, H - topH - layout.footerH - 18);
      layout.scale = Math.min(availW / TRAY_W, availH / TRAY_H);
      layout.tx = (W - TRAY_W * layout.scale) * 0.5;
      layout.ty = topH + (availH - TRAY_H * layout.scale) * 0.5;
    }

    function toSX(lx) { return layout.tx + lx * layout.scale; }
    function toSY(ly) { return layout.ty + ly * layout.scale; }

    // ---- Audio (Guzheng & Woodblock Clack) ----
    const PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
    function playWoodGrab() {
      ctx.audio.playTone(540, 0.05, 'triangle', 0.22, 340);
      ctx.audio.playNoise(0.03, 0.14, 1200, 4200);
    }

    function playSealStamp(combo) {
      const f = PENTA[Math.min(combo, PENTA.length - 1)];
      ctx.audio.playTone(140, 0.1, 'sine', 0.32, 65);
      ctx.audio.playTone(f, 0.26, 'triangle', 0.28);
      ctx.setTimeout(() => ctx.audio.playTone(f * 1.5, 0.22, 'sine', 0.22), 65);
    }

    function playInvalidClack() {
      ctx.audio.playTone(230, 0.09, 'sawtooth', 0.18, 150);
      ctx.audio.playNoise(0.04, 0.18, 800, 2600);
    }

    // ---- State ----
    const held = new Set();
    let state = null;
    let stamps = []; // Bursting calligraphy stamps on fusion
    let particles = [];

    function spawnInkBurst(lx, ly, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 45 + Math.random() * 145;
        particles.push({
          x: lx, y: ly,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 3,
          color,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
        });
      }
    }

    function pickBonusPair() {
      return PAIRS[Math.floor(Math.random() * PAIRS.length)];
    }

    function spawnBlock(glyph, preferX = null, preferY = null) {
      const margin = 46;
      let bx = preferX !== null ? preferX : margin + Math.random() * (TRAY_W - margin * 2);
      let by = preferY !== null ? preferY : margin + Math.random() * (TRAY_H - margin * 2);
      const ang = Math.random() * Math.PI * 2;
      const spd = 22 + Math.random() * 24;
      state.blocks.push({
        id: state.blockSeq++,
        glyph,
        x: bx, y: by,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        rot: (Math.random() - 0.5) * 0.16,
        spawnPop: 1.0,
      });
    }

    function ensureRichTray() {
      // Keep 16 blocks on tray, always spawning complete matching pairs so players never stall
      while (state.blocks.length < 15) {
        const pair = PAIRS[Math.floor(Math.random() * PAIRS.length)];
        spawnBlock(pair[0]);
        if (state.blocks.length < 16) spawnBlock(pair[1]);
      }
      // Also ensure bonus pair radicals exist on tray
      if (state.bonusPair) {
        const hasA = state.blocks.some((b) => b.glyph === state.bonusPair[0]);
        const hasB = state.blocks.some((b) => b.glyph === state.bonusPair[1]);
        if (!hasA) spawnBlock(state.bonusPair[0]);
        if (!hasB) spawnBlock(state.bonusPair[1]);
      }
    }

    function makePlayer(id, x, y, color) {
      return {
        id, x, y, vx: 0, vy: 0,
        color,
        heldGlyph: null,
        combo: 0,
        comboTimer: 0,
        recoil: 0,
        clampAnim: 0,
        wordsForged: [],
      };
    }

    function updateHud() {
      if (!state) return;
      const secs = Math.ceil(Math.max(0, state.timeLeft));
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 汉字拼字战 · ${secs}s (目标${getTargetScore()}分)`);
    }

    function resetMatch() {
      held.clear();
      stamps = [];
      particles = [];
      state = {
        time: 0,
        timeLeft: MATCH_DURATION,
        phase: 'play', // 'play' | 'matchover'
        scores: { 1: 0, 2: 0 },
        winner: 0,
        players: [
          makePlayer(1, TRAY_W * 0.28, TRAY_H * 0.5, PAL.p1),
          makePlayer(2, TRAY_W * 0.72, TRAY_H * 0.5, PAL.p2),
        ],
        blocks: [],
        blockSeq: 1,
        bonusPair: pickBonusPair(),
        shake: 0,
        lastAnnounce: '夹取两个偏旁拼合成真实汉字！金榜赏字额外 +2 分！',
      };
      ensureRichTray();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'ink');
    }

    function checkMatchEnd() {
      const target = getTargetScore();
      if (state.scores[1] >= target || state.scores[2] >= target) {
        state.phase = 'matchover';
        state.winner = state.scores[1] >= state.scores[2] ? 1 : 2;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'ink');
      }
    }

    function handleClampAction(pl) {
      if (!state || state.phase !== 'play' || pl.recoil > 0) return;
      pl.clampAnim = 1.0;

      // Find nearest drifting block within grab reach
      let bestIdx = -1;
      let bestD = 58;
      for (let i = 0; i < state.blocks.length; i++) {
        const b = state.blocks[i];
        const d = Math.hypot(b.x - pl.x, b.y - pl.y);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }

      if (bestIdx < 0) {
        // Release currently held block back into the tray if empty grab
        if (pl.heldGlyph) {
          spawnBlock(pl.heldGlyph, pl.x, pl.y);
          pl.heldGlyph = null;
          playWoodGrab();
        }
        return;
      }

      const blk = state.blocks[bestIdx];
      if (!pl.heldGlyph) {
        // Pick up first radical
        pl.heldGlyph = blk.glyph;
        state.blocks.splice(bestIdx, 1);
        playWoodGrab();
        spawnInkBurst(blk.x, blk.y, pl.color, 8);
        return;
      }

      // Attempt fusion: heldGlyph + blk.glyph
      const key = `${pl.heldGlyph}|${blk.glyph}`;
      const match = PAIR_MAP.get(key);
      if (match) {
        state.blocks.splice(bestIdx, 1);
        pl.heldGlyph = null;
        pl.combo += 1;
        pl.comboTimer = 8.0;

        let pts = 1;
        let isBonus = false;
        if (state.bonusPair && match.ch === state.bonusPair[2]) {
          pts += 2;
          isBonus = true;
          state.bonusPair = pickBonusPair();
        } else if (pl.combo >= 3) {
          pts += 1;
        }

        state.scores[pl.id] += pts;
        pl.wordsForged.push(match.ch);
        state.shake = isBonus ? 7 : 3.5;
        state.lastAnnounce = `P${pl.id} 拼成【${match.ch}】(${match.a}+${match.b} · ${match.py}) +${pts}分${isBonus ? ' ★金榜赏字!' : ''}`;

        stamps.push({
          ch: match.ch,
          sub: `${match.a}+${match.b}  ${match.py}  +${pts}`,
          x: pl.x,
          y: pl.y - 16,
          color: isBonus ? PAL.goldBright : pl.color,
          life: 1.5,
          maxLife: 1.5,
          isBonus,
        });

        playSealStamp(pl.combo - 1);
        spawnInkBurst(pl.x, pl.y, isBonus ? PAL.goldBright : pl.color, isBonus ? 24 : 15);
        ensureRichTray();
        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
        updateHud();
        checkMatchEnd();
      } else {
        // Invalid combination: bounce & drop held glyph cleanly
        playInvalidClack();
        pl.recoil = 0.38;
        pl.combo = 0;
        spawnBlock(pl.heldGlyph, clamp(pl.x + 24, 46, TRAY_W - 46), clamp(pl.y, 46, TRAY_H - 46));
        pl.heldGlyph = null;
        stamps.push({
          ch: '✕',
          sub: '无法成字',
          x: pl.x,
          y: pl.y - 12,
          color: '#7f1d1d',
          life: 0.75,
          maxLife: 0.75,
          isBonus: false,
        });
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.92; p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = stamps.length - 1; i >= 0; i--) {
        const st = stamps[i];
        st.life -= dt;
        st.y -= dt * 18;
        if (st.life <= 0) stamps.splice(i, 1);
      }

      if (state.phase !== 'play') return;

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      if (state.timeLeft <= 0) {
        state.phase = 'matchover';
        state.winner = state.scores[1] === state.scores[2] ? 0 : (state.scores[1] > state.scores[2] ? 1 : 2);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'ink');
        return;
      }

      // Move players (calipers)
      for (const pl of state.players) {
        if (pl.recoil > 0) pl.recoil = Math.max(0, pl.recoil - dt);
        if (pl.clampAnim > 0) pl.clampAnim = Math.max(0, pl.clampAnim - dt * 4.5);
        if (pl.comboTimer > 0) {
          pl.comboTimer -= dt;
          if (pl.comboTimer <= 0) pl.combo = 0;
        }

        let ix = 0; let iy = 0;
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
        }

        const speed = pl.recoil > 0 ? 150 : 340;
        pl.vx = lerp(pl.vx, ix * speed, Math.min(1, dt * 14));
        pl.vy = lerp(pl.vy, iy * speed, Math.min(1, dt * 14));
        pl.x = clamp(pl.x + pl.vx * dt, 26, TRAY_W - 26);
        pl.y = clamp(pl.y + pl.vy * dt, 26, TRAY_H - 26);
      }

      // Caliper-to-caliper bump: an empty caliper bumping a loaded one jolts them slightly
      const p1 = state.players[0];
      const p2 = state.players[1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const d = Math.hypot(dx, dy);
      if (d < CALIPER_R * 2 && d > 1e-3) {
        const nx = dx / d; const ny = dy / d;
        const sep = (CALIPER_R * 2 - d) * 0.52;
        p1.x -= nx * sep; p1.y -= ny * sep;
        p2.x += nx * sep; p2.y += ny * sep;
      }

      // Drift movable-type blocks gently and keep them spaced apart
      for (let i = 0; i < state.blocks.length; i++) {
        const b = state.blocks[i];
        if (b.spawnPop > 0) b.spawnPop = Math.max(0, b.spawnPop - dt * 3.5);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < BLOCK_R + 10) { b.x = BLOCK_R + 10; b.vx = Math.abs(b.vx); }
        if (b.x > TRAY_W - BLOCK_R - 10) { b.x = TRAY_W - BLOCK_R - 10; b.vx = -Math.abs(b.vx); }
        if (b.y < BLOCK_R + 10) { b.y = BLOCK_R + 10; b.vy = Math.abs(b.vy); }
        if (b.y > TRAY_H - BLOCK_R - 10) { b.y = TRAY_H - BLOCK_R - 10; b.vy = -Math.abs(b.vy); }

        for (let j = i + 1; j < state.blocks.length; j++) {
          const o = state.blocks[j];
          const bdx = o.x - b.x;
          const bdy = o.y - b.y;
          const bd = Math.hypot(bdx, bdy);
          const minD = BLOCK_R * 2.15;
          if (bd < minD && bd > 1e-3) {
            const nx = bdx / bd; const ny = bdy / bd;
            const push = (minD - bd) * 0.5;
            b.x -= nx * push; b.y -= ny * push;
            o.x += nx * push; o.y += ny * push;
            const bvx = b.vx; const bvy = b.vy;
            b.vx = o.vx; b.vy = o.vy;
            o.vx = bvx; o.vy = bvy;
          }
        }
      }
    }

    // ---- Rendering (Movable-Type Woodblock & Rice Paper) ----
    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Xuan rice paper backdrop
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);

      // Subtle paper vertical ruling (ancient Chinese book grid lines)
      c.strokeStyle = 'rgba(154, 113, 68, 0.11)';
      c.lineWidth = 1;
      for (let x = 28; x < W; x += 48) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
      }

      // Top HUD (leaving top-right clean)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.ink;
      c.font = `900 20px ${FONT}`;
      c.fillText('汉字偏旁拼字战', 18, 24);
      c.fillStyle = PAL.inkSoft;
      c.font = `700 11px ${UI_FONT}`;
      c.fillText(state.lastAnnounce, 18, 47);

      // Center Score & Gold Bonus Target Plaque
      const midX = W * 0.5;
      c.fillStyle = PAL.cream;
      c.strokeStyle = PAL.trayBorder;
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(midX - 210, 8, 420, 48, 8); c.fill(); c.stroke();

      // P1 score
      c.fillStyle = PAL.p1;
      c.font = `900 20px ${MONO}`;
      c.textAlign = 'left';
      c.fillText(`P1 ${state.scores[1]}`, midX - 196, 32);

      // Gold Bonus Character Target in center
      if (state.bonusPair) {
        c.textAlign = 'center';
        c.fillStyle = PAL.gold;
        c.font = `900 12px ${UI_FONT}`;
        c.fillText(`★ 金榜赏字 (+3)`, midX, 20);
        c.fillStyle = PAL.ink;
        c.font = `900 17px ${FONT}`;
        c.fillText(`${state.bonusPair[0]} + ${state.bonusPair[1]} = ${state.bonusPair[2]}`, midX, 41);
      }

      // P2 score & clock
      c.fillStyle = PAL.p2;
      c.font = `900 20px ${MONO}`;
      c.textAlign = 'right';
      c.fillText(`${state.scores[2]} P2`, midX + 196, 25);
      c.fillStyle = state.timeLeft < 15 ? PAL.p1 : PAL.inkSoft;
      c.font = `800 12px ${MONO}`;
      c.fillText(`⏱ ${Math.ceil(state.timeLeft)}s`, midX + 196, 44);

      // Wooden Typesetting Print Tray
      const tw = TRAY_W * layout.scale;
      const th = TRAY_H * layout.scale;
      c.save();
      c.shadowColor = 'rgba(34, 26, 19, 0.25)';
      c.shadowBlur = 18;
      c.fillStyle = PAL.trayBg;
      c.strokeStyle = PAL.trayBorder;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(layout.tx, layout.ty, tw, th, 10);
      c.fill();
      c.shadowBlur = 0;
      c.stroke();

      // Inner carved border rule
      c.strokeStyle = 'rgba(124, 85, 48, 0.4)';
      c.lineWidth = 1.5;
      c.strokeRect(layout.tx + 9, layout.ty + 9, tw - 18, th - 18);
      c.restore();

      // Determine which glyphs are compatible with each player's held radical (soft ink-halo hint!)
      const p1Compat = state.players[0].heldGlyph ? COMPAT_MAP.get(state.players[0].heldGlyph) : null;
      const p2Compat = state.players[1].heldGlyph ? COMPAT_MAP.get(state.players[1].heldGlyph) : null;

      // Draw Drifting Woodblock Type Pieces
      for (const b of state.blocks) {
        const bx = ctx.smoothNet ? ctx.smoothNet(`b${b.id}x`, b.x, 12, 160) : b.x;
        const by = ctx.smoothNet ? ctx.smoothNet(`b${b.id}y`, b.y, 12, 160) : b.y;
        const sx = toSX(bx);
        const sy = toSY(by);
        const sz = BLOCK_R * 1.82 * layout.scale * (1 - b.spawnPop * 0.35);

        const matchP1 = p1Compat && p1Compat.has(b.glyph);
        const matchP2 = p2Compat && p2Compat.has(b.glyph);
        const isBonusGlyph = state.bonusPair && (b.glyph === state.bonusPair[0] || b.glyph === state.bonusPair[1]);

        c.save();
        c.translate(sx, sy);
        c.rotate(b.rot);

        // Compatibility halo for players holding a radical
        if (matchP1 || matchP2) {
          c.strokeStyle = matchP1 && matchP2 ? PAL.goldBright : (matchP1 ? PAL.p1 : PAL.p2);
          c.lineWidth = 3;
          c.beginPath();
          c.roundRect(-sz * 0.56, -sz * 0.56, sz * 1.12, sz * 1.12, 8);
          c.stroke();
        }

        // Woodblock depth shadow
        c.fillStyle = PAL.woodEdge;
        c.beginPath();
        c.roundRect(-sz * 0.5, -sz * 0.5 + 4 * layout.scale, sz, sz, 6);
        c.fill();

        // Woodblock face
        c.fillStyle = isBonusGlyph ? '#fae8b6' : PAL.woodFace;
        c.strokeStyle = isBonusGlyph ? PAL.gold : PAL.woodEdge;
        c.lineWidth = isBonusGlyph ? 2.2 : 1.5;
        c.beginPath();
        c.roundRect(-sz * 0.5, -sz * 0.5, sz, sz, 6);
        c.fill();
        c.stroke();

        // Carved Songti glyph
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(sz * 0.62)}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.glyph, 0, 1);
        c.restore();
      }

      // Draw Player Magnetic Calipers
      for (const pl of state.players) {
        const px = ctx.smoothNet ? ctx.smoothNet(`p${pl.id}x`, pl.x, 15, 180) : pl.x;
        const py = ctx.smoothNet ? ctx.smoothNet(`p${pl.id}y`, pl.y, 15, 180) : pl.y;
        const sx = toSX(px);
        const sy = toSY(py);
        const rad = CALIPER_R * layout.scale * (1 - pl.clampAnim * 0.18);

        c.save();
        c.translate(sx, sy);

        // Outer grab reach indicator
        c.strokeStyle = pl.color;
        c.globalAlpha = 0.28;
        c.lineWidth = 1.5;
        c.setLineDash([5, 4]);
        c.beginPath();
        c.arc(0, 0, 54 * layout.scale, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 1;

        // Brass caliper jaws
        c.fillStyle = pl.recoil > 0 ? '#7f1d1d' : pl.color;
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(0, 0, rad, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        // Held radical inside caliper OR player seal label
        c.fillStyle = PAL.cream;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (pl.heldGlyph) {
          c.font = `900 ${Math.round(rad * 1.15)}px ${FONT}`;
          c.fillText(pl.heldGlyph, 0, 1);
        } else {
          c.font = `900 ${Math.round(rad * 0.72)}px ${MONO}`;
          c.fillText(`P${pl.id}`, 0, 1);
        }

        // Combo seal tag beneath caliper
        if (pl.combo >= 2) {
          c.fillStyle = PAL.gold;
          c.font = `900 11px ${UI_FONT}`;
          c.fillText(`连印 ×${pl.combo}`, 0, rad + 13);
        }
        c.restore();
      }

      // Ink particles
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(toSX(p.x), toSY(p.y), p.r * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Bursting Seal Stamps (Fused Kanji!)
      for (const st of stamps) {
        const a = clamp(st.life / st.maxLife, 0, 1);
        const pop = 1 + (1 - a) * 0.25;
        const sx = toSX(st.x);
        const sy = toSY(st.y);

        c.save();
        c.globalAlpha = Math.min(1, a * 1.5);
        c.translate(sx, sy);
        c.scale(pop, pop);

        c.fillStyle = PAL.cream;
        c.strokeStyle = st.color;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(-34, -36, 68, 66, 8);
        c.fill();
        c.stroke();

        c.fillStyle = st.color;
        c.font = `900 34px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(st.ch, 0, -9);

        c.fillStyle = PAL.ink;
        c.font = `800 10px ${UI_FONT}`;
        c.fillText(st.sub, 0, 19);
        c.restore();
      }

      // Footer
      c.fillStyle = 'rgba(34, 26, 19, 0.9)';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.paper;
      c.font = `700 12px ${UI_FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1(朱砂): WASD移动 + F/空格夹字 ｜ P2(黛蓝): IJKL/方向键移动 + O/回车夹字 ｜ 夹1字后高亮可配偏旁，空地按夹键可放下!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(34, 26, 19, 0.72)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(440, W - 36);
        const ch = 278;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1 : (state.winner === 2 ? PAL.p2 : PAL.gold);

        c.fillStyle = PAL.paper;
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.gold;
        c.font = `900 13px ${UI_FONT}`;
        c.fillText('活字雕版 · 翰林拼字榜', W * 0.5, cy + 32);

        c.fillStyle = winCol;
        c.font = `900 26px ${FONT}`;
        c.fillText(state.winner === 0 ? '势均力敌 · 平分秋色!' : `P${state.winner} 荣登状元印坊!`, W * 0.5, cy + 74);

        c.fillStyle = PAL.ink;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 120);

        c.fillStyle = PAL.p1;
        c.font = `700 12px ${FONT}`;
        c.fillText(`P1 成字: ${state.players[0].wordsForged.slice(-10).join(' ') || '无'}`, W * 0.5, cy + 160);
        c.fillStyle = PAL.p2;
        c.fillText(`P2 成字: ${state.players[1].wordsForged.slice(-10).join(' ') || '无'}`, W * 0.5, cy + 184);

        const bw = 210;
        const bh = 44;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + ch - 58;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = winCol;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.cream;
        c.font = `900 15px ${UI_FONT}`;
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

      if (e.code === 'KeyF' || e.code === 'Space') handleClampAction(state.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handleClampAction(state.players[1]);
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
