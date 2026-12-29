// g054 - 版画幸存者 (Woodcut Horde Survivor)
// Style: 哥特蚀刻木版画 (Gothic Etching Woodcut Print)
// Palette: ['#1a1715', '#e7dec8', '#c1121f']

const INK = '#1a1715';
const PAPER = '#e7dec8';
const RED = '#c1121f';
const PAPER_DARK = '#d5c8ad';
const INK_MID = '#423932';
const INK_LIGHT = '#7d705e';

const WEAPONS = [
  { id: 'scythe', name: '断头镰', desc: '横扫面前的蚀刻镰刃', maxLv: 5 },
  { id: 'bolt', name: '银弩箭', desc: '锁定最近魔物发射穿透矢', maxLv: 5 },
  { id: 'halo', name: '圣环锯', desc: '环绕周身旋转的木刻齿轮', maxLv: 5 },
  { id: 'thunder', name: '天谴雷', desc: '随机降下蚀刻雷柱轰击', maxLv: 5 },
  { id: 'flask', name: '炼金火', desc: '投掷朱红焦油瓶灼烧地面', maxLv: 5 },
  { id: 'nova', name: '血契波', desc: '释放震退怪潮的赤印环波', maxLv: 5 },
];

const RELICS = [
  { id: 'boots', name: '疾行革靴', desc: '移动速度 +14%' },
  { id: 'magnet', name: '吸魂印章', desc: '经验拾取范围 +45%' },
  { id: 'wine', name: '圣杯赤酒', desc: '立即回复 35 点生命并+10上限' },
];

export default {
  id: 'g054',
  mount(container, ctx) {
    const { clamp, dist } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    // Pre-build woodcut paper & crosshatch texture
    const paperPat = (() => {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const p = c.getContext('2d');
      p.fillStyle = PAPER;
      p.fillRect(0, 0, 96, 96);
      p.fillStyle = 'rgba(26,23,21,0.045)';
      for (let i = 0; i < 420; i++) {
        p.fillRect((i * 37) % 96, (i * 53) % 96, 1, 1);
      }
      p.strokeStyle = 'rgba(26,23,21,0.06)';
      p.lineWidth = 1;
      for (let i = -96; i < 192; i += 12) {
        p.beginPath();
        p.moveTo(i, 0);
        p.lineTo(i + 96, 96);
        p.stroke();
      }
      return g.createPattern(c, 'repeat');
    })();

    const keys = new Set();
    let state = null;
    let cardRects = [];

    function initState() {
      state = {
        phase: 'playing', // playing | levelup | won | gameover
        time: 0,
        targetTime: 180,
        kills: 0,
        score: 0,
        shake: 0,
        hitFlash: 0,
        nextBossAt: 45,
        spawnAcc: 0,
        player: {
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          faceX: 1,
          faceY: 0,
          hp: 100,
          maxHp: 100,
          speed: 148,
          pickup: 78,
          xp: 0,
          xpNext: 12,
          lv: 1,
          invuln: 0,
          step: 0,
          weapons: { scythe: 1 },
          cd: { scythe: 0.3, bolt: 0.5, thunder: 1.2, flask: 1.5, nova: 2.2 },
          haloAngle: 0,
          haloHits: new Map(),
        },
        enemies: [],
        projs: [],
        slashes: [],
        pools: [],
        bolts: [],
        novas: [],
        gems: [],
        particles: [],
        popups: [],
        choices: [],
        props: [],
      };
      // Deterministic world landmarks (engraved gravestones / arches)
      for (let i = 0; i < 60; i++) {
        const a = i * 2.39996;
        const r = 180 + (i % 15) * 145;
        state.props.push({
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          kind: i % 3,
        });
      }
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const p = state.player;
      const left = Math.max(0, Math.ceil(state.targetTime - state.time));
      const mm = Math.floor(left / 60);
      const ss = String(left % 60).padStart(2, '0');
      const wCount = Object.keys(p.weapons).length;
      ctx.setHudInfo(`Lv.${p.lv} | 生命 ${Math.ceil(p.hp)}/${p.maxHp} | 击杀 ${state.kills} | 武器 ${wCount}/6 | 剩余 ${mm}:${ss}`);
    }

    function addParticles(x, y, color, count = 7, spd = 95) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = spd * (0.4 + Math.random() * 0.8);
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0.25 + Math.random() * 0.28,
          maxLife: 0.53,
          size: 2 + Math.random() * 3.5,
          color,
        });
      }
    }

    function addPopup(x, y, text, color = INK) {
      if (state.popups.length > 26) state.popups.shift();
      state.popups.push({ x, y, text, color, life: 0.65, maxLife: 0.65 });
    }

    function spawnEnemy(isBoss = false) {
      const p = state.player;
      const a = Math.random() * Math.PI * 2;
      const rad = Math.max(W, H) * 0.58 + 55;
      const x = p.x + Math.cos(a) * rad;
      const y = p.y + Math.sin(a) * rad;
      const mins = state.time / 60;

      if (isBoss) {
        const hp = Math.round(280 + mins * 220);
        state.enemies.push({
          x, y, vx: 0, vy: 0, kind: 'boss', r: 24,
          hp, maxHp: hp, spd: 68 + mins * 8, dmg: 22, xp: 24, flash: 0, phase: Math.random() * 6,
        });
        addPopup(p.x, p.y - 44, '绯红死神降临！', RED);
        ctx.audio.sfx('bell', 'ink');
        return;
      }

      const roll = Math.random();
      let kind = 'skel';
      if (state.time > 20 && roll < 0.34) kind = 'bat';
      else if (state.time > 40 && roll > 0.78) kind = 'golem';

      const scale = 1 + mins * 0.58;
      if (kind === 'bat') {
        state.enemies.push({
          x, y, vx: 0, vy: 0, kind, r: 10,
          hp: Math.round(14 * scale), maxHp: Math.round(14 * scale),
          spd: 106 + mins * 10, dmg: 9, xp: 2, flash: 0, phase: Math.random() * 6,
        });
      } else if (kind === 'golem') {
        state.enemies.push({
          x, y, vx: 0, vy: 0, kind, r: 18,
          hp: Math.round(72 * scale), maxHp: Math.round(72 * scale),
          spd: 54 + mins * 5, dmg: 18, xp: 6, flash: 0, phase: Math.random() * 6,
        });
      } else {
        state.enemies.push({
          x, y, vx: 0, vy: 0, kind, r: 13,
          hp: Math.round(26 * scale), maxHp: Math.round(26 * scale),
          spd: 74 + mins * 7, dmg: 12, xp: 3, flash: 0, phase: Math.random() * 6,
        });
      }
    }

    function damageEnemy(e, dmg, kbX = 0, kbY = 0) {
      if (e.hp <= 0) return;
      e.hp -= dmg;
      e.flash = 0.12;
      const resist = e.kind === 'boss' ? 0.15 : e.kind === 'golem' ? 0.35 : 1;
      e.vx += kbX * resist;
      e.vy += kbY * resist;
      addPopup(e.x + (Math.random() - 0.5) * 10, e.y - e.r, String(Math.round(dmg)), dmg >= 35 ? RED : INK);
      if (e.hp <= 0) {
        state.kills++;
        state.score = state.kills * 10 + Math.floor(state.time) * 5 + (state.player.lv - 1) * 50;
        ctx.reportScore(state.score);
        addParticles(e.x, e.y, e.kind === 'boss' ? RED : INK, e.kind === 'boss' ? 18 : 7, e.kind === 'boss' ? 140 : 85);
        if (e.kind === 'boss') {
          state.shake = Math.max(state.shake, 9);
          ctx.audio.sfx('explosion', 'wood');
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            state.gems.push({ x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18, val: 5, big: true });
          }
        } else {
          state.gems.push({ x: e.x, y: e.y, val: e.xp, big: e.xp >= 5 });
        }
      }
    }

    function openLevelUp() {
      const p = state.player;
      const pool = [];
      for (const w of WEAPONS) {
        const cur = p.weapons[w.id] || 0;
        if (cur < w.maxLv) {
          pool.push({
            type: 'weapon',
            id: w.id,
            name: w.name,
            nextLv: cur + 1,
            tag: cur === 0 ? '新武器' : cur === w.maxLv - 1 ? '终极进化' : `Lv.${cur} → Lv.${cur + 1}`,
            desc: w.desc,
          });
        }
      }
      for (const r of RELICS) {
        pool.push({ type: 'relic', id: r.id, name: r.name, tag: '圣物加持', desc: r.desc });
      }
      // Shuffle & pick 3 (prefer weapons first)
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const wPicks = pool.filter((x) => x.type === 'weapon').slice(0, 2);
      const rest = pool.filter((x) => !wPicks.includes(x));
      state.choices = [...wPicks, ...rest].slice(0, 3);
      state.phase = 'levelup';
      ctx.audio.sfx('bell', 'paper');
      updateHud();
    }

    function applyChoice(idx) {
      if (state.phase !== 'levelup' || !state.choices[idx]) return;
      const c = state.choices[idx];
      const p = state.player;
      if (c.type === 'weapon') {
        p.weapons[c.id] = (p.weapons[c.id] || 0) + 1;
        if (p.cd[c.id] === undefined) p.cd[c.id] = 0.25;
      } else if (c.id === 'boots') {
        p.speed = Math.round(p.speed * 1.14);
      } else if (c.id === 'magnet') {
        p.pickup = Math.round(p.pickup * 1.45);
      } else if (c.id === 'wine') {
        p.maxHp += 10;
        p.hp = Math.min(p.maxHp, p.hp + 35);
      }
      state.phase = 'playing';
      ctx.audio.sfx('score', 'wood');
      addPopup(p.x, p.y - 30, `习得·${c.name}`, RED);
      updateHud();
    }

    function fireWeapons(dt) {
      const p = state.player;
      const ws = p.weapons;

      // 1. Scythe cleave
      if (ws.scythe) {
        p.cd.scythe -= dt;
        if (p.cd.scythe <= 0) {
          const lv = ws.scythe;
          p.cd.scythe = Math.max(0.55, 1.22 - lv * 0.12);
          const baseAng = Math.atan2(p.faceY, p.faceX);
          const arcs = lv >= 5 ? [baseAng, baseAng + Math.PI] : [baseAng];
          const range = 74 + lv * 14;
          const dmg = 20 + lv * 9;
          for (const ang of arcs) {
            state.slashes.push({ x: p.x, y: p.y, ang, range, life: 0.2, maxLife: 0.2, evolved: lv >= 5 });
            for (const e of state.enemies) {
              const d = dist(p.x, p.y, e.x, e.y);
              if (d <= range + e.r) {
                let da = Math.atan2(e.y - p.y, e.x - p.x) - ang;
                while (da > Math.PI) da -= Math.PI * 2;
                while (da < -Math.PI) da += Math.PI * 2;
                if (Math.abs(da) <= 1.08) {
                  const nx = (e.x - p.x) / (d || 1);
                  const ny = (e.y - p.y) / (d || 1);
                  damageEnemy(e, dmg, nx * 160, ny * 160);
                }
              }
            }
          }
          ctx.audio.sfx('slash', 'wood');
        }
      }

      // 2. Silver Crossbow bolts
      if (ws.bolt) {
        p.cd.bolt -= dt;
        if (p.cd.bolt <= 0 && state.enemies.length > 0) {
          const lv = ws.bolt;
          p.cd.bolt = Math.max(0.45, 1.15 - lv * 0.13);
          const sorted = [...state.enemies].sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y));
          const count = lv >= 5 ? 4 : lv >= 3 ? 3 : lv >= 2 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const target = sorted[i % sorted.length];
            const ang = Math.atan2(target.y - p.y, target.x - p.x) + (i > 0 && sorted.length === 1 ? (i - 0.5) * 0.18 : 0);
            state.projs.push({
              x: p.x, y: p.y, vx: Math.cos(ang) * 390, vy: Math.sin(ang) * 390,
              dmg: 18 + lv * 7, pierce: lv >= 4 ? 3 : lv >= 2 ? 2 : 1,
              hit: new Set(), life: 1.4, evolved: lv >= 5,
            });
          }
          ctx.audio.sfx('click', 'wood');
        }
      }

      // 3. Halo Blades (continuous orbit)
      if (ws.halo) {
        const lv = ws.halo;
        p.haloAngle += dt * (2.6 + lv * 0.55);
        const count = lv >= 5 ? 5 : lv + 1;
        const rad = 64 + lv * 8;
        const dmg = 14 + lv * 6;
        for (const [eid, t] of p.haloHits) {
          if (t - dt <= 0) p.haloHits.delete(eid);
          else p.haloHits.set(eid, t - dt);
        }
        for (let i = 0; i < count; i++) {
          const a = p.haloAngle + (i / count) * Math.PI * 2;
          const bx = p.x + Math.cos(a) * rad;
          const by = p.y + Math.sin(a) * rad;
          for (const e of state.enemies) {
            if (e.hp > 0 && !p.haloHits.has(e) && dist(bx, by, e.x, e.y) < 15 + e.r) {
              p.haloHits.set(e, 0.35);
              damageEnemy(e, dmg, Math.cos(a) * 100, Math.sin(a) * 100);
            }
          }
        }
      }

      // 4. Inquisition Thunder
      if (ws.thunder) {
        p.cd.thunder -= dt;
        if (p.cd.thunder <= 0 && state.enemies.length > 0) {
          const lv = ws.thunder;
          p.cd.thunder = Math.max(0.85, 2.2 - lv * 0.24);
          const strikes = lv >= 5 ? 4 : lv >= 3 ? 3 : lv >= 2 ? 2 : 1;
          const rad = 46 + lv * 8;
          const dmg = 34 + lv * 13;
          const visible = state.enemies.filter((e) => dist(p.x, p.y, e.x, e.y) < Math.max(W, H) * 0.52);
          const pool = visible.length ? visible : state.enemies;
          for (let i = 0; i < strikes; i++) {
            const target = pool[Math.floor(Math.random() * pool.length)];
            if (!target) continue;
            state.bolts.push({ x: target.x, y: target.y, r: rad, life: 0.34, maxLife: 0.34 });
            for (const e of state.enemies) {
              if (dist(target.x, target.y, e.x, e.y) <= rad + e.r) {
                damageEnemy(e, dmg, 0, 0);
              }
            }
          }
          state.shake = Math.max(state.shake, 4);
          ctx.audio.sfx('rim', 'paper');
        }
      }

      // 5. Alchemist Fire Flask
      if (ws.flask) {
        p.cd.flask -= dt;
        if (p.cd.flask <= 0) {
          const lv = ws.flask;
          p.cd.flask = Math.max(1.3, 2.7 - lv * 0.24);
          const cnt = lv >= 4 ? 2 : 1;
          for (let i = 0; i < cnt; i++) {
            const a = Math.random() * Math.PI * 2;
            const d = 75 + Math.random() * 90;
            state.pools.push({
              x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d,
              r: 44 + lv * 9, dmg: 9 + lv * 5, tick: 0.1, life: 3.4 + lv * 0.4, maxLife: 3.4 + lv * 0.4,
            });
          }
          ctx.audio.sfx('drum', 'paper');
        }
      }

      // 6. Blood Nova
      if (ws.nova) {
        p.cd.nova -= dt;
        if (p.cd.nova <= 0) {
          const lv = ws.nova;
          p.cd.nova = Math.max(1.8, 3.6 - lv * 0.32);
          const maxR = 115 + lv * 22;
          const dmg = 22 + lv * 10;
          state.novas.push({ x: p.x, y: p.y, r: 16, maxR, life: 0.35, maxLife: 0.35 });
          for (const e of state.enemies) {
            const d = dist(p.x, p.y, e.x, e.y);
            if (d <= maxR + e.r) {
              const nx = (e.x - p.x) / (d || 1);
              const ny = (e.y - p.y) / (d || 1);
              damageEnemy(e, dmg, nx * 240, ny * 240);
            }
          }
          state.shake = Math.max(state.shake, 5);
          ctx.audio.sfx('explosion', 'ink');
        }
      }
    }

    function update(dt) {
      if (!state || state.phase !== 'playing') return;
      const p = state.player;
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 22);
      state.hitFlash = Math.max(0, state.hitFlash - dt * 3);
      p.invuln = Math.max(0, p.invuln - dt);

      // Movement
      let ix = 0, iy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) ix -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) ix += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) iy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) iy += 1;
      if (ix || iy) {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
        p.faceX = ix;
        p.faceY = iy;
        p.step += dt * 11;
      }
      p.x += ix * p.speed * dt;
      p.y += iy * p.speed * dt;

      // Spawner
      const spawnRate = 1.15 + state.time * 0.032;
      state.spawnAcc += dt * spawnRate;
      while (state.spawnAcc >= 1) {
        state.spawnAcc -= 1;
        if (state.enemies.length < 95) spawnEnemy(false);
      }
      if (state.time >= state.nextBossAt) {
        state.nextBossAt += 45;
        spawnEnemy(true);
      }

      fireWeapons(dt);

      // Update projectiles
      for (let i = state.projs.length - 1; i >= 0; i--) {
        const b = state.projs[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        for (const e of state.enemies) {
          if (e.hp > 0 && !b.hit.has(e) && dist(b.x, b.y, e.x, e.y) < e.r + 7) {
            b.hit.add(e);
            damageEnemy(e, b.dmg, b.vx * 0.22, b.vy * 0.22);
            b.pierce--;
            if (b.pierce <= 0) { b.life = 0; break; }
          }
        }
        if (b.life <= 0) state.projs.splice(i, 1);
      }

      // Fire pools
      for (let i = state.pools.length - 1; i >= 0; i--) {
        const pl = state.pools[i];
        pl.life -= dt;
        pl.tick -= dt;
        if (pl.tick <= 0) {
          pl.tick = 0.35;
          for (const e of state.enemies) {
            if (e.hp > 0 && dist(pl.x, pl.y, e.x, e.y) <= pl.r + e.r) {
              damageEnemy(e, pl.dmg, 0, 0);
            }
          }
        }
        if (pl.life <= 0) state.pools.splice(i, 1);
      }

      // Slashes, bolts, novas
      for (let i = state.slashes.length - 1; i >= 0; i--) {
        state.slashes[i].life -= dt;
        if (state.slashes[i].life <= 0) state.slashes.splice(i, 1);
      }
      for (let i = state.bolts.length - 1; i >= 0; i--) {
        state.bolts[i].life -= dt;
        if (state.bolts[i].life <= 0) state.bolts.splice(i, 1);
      }
      for (let i = state.novas.length - 1; i >= 0; i--) {
        const n = state.novas[i];
        n.life -= dt;
        n.r = n.maxR * (1 - n.life / n.maxLife);
        if (n.life <= 0) state.novas.splice(i, 1);
      }

      // Enemies AI + separation + player collision
      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const e = state.enemies[i];
        if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
        e.flash = Math.max(0, e.flash - dt);
        e.phase += dt * 6;
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const wobble = e.kind === 'bat' ? Math.sin(e.phase) * 0.45 : 0;
        const tx = (dx / d) * e.spd - (dy / d) * wobble * e.spd;
        const ty = (dy / d) * e.spd + (dx / d) * wobble * e.spd;
        e.vx *= Math.pow(0.08, dt);
        e.vy *= Math.pow(0.08, dt);
        e.x += (tx + e.vx) * dt;
        e.y += (ty + e.vy) * dt;

        // Soft separation with a few neighbors
        for (let j = Math.max(0, i - 6); j < i; j++) {
          const o = state.enemies[j];
          const sx = e.x - o.x;
          const sy = e.y - o.y;
          const sd = Math.hypot(sx, sy);
          const minD = e.r + o.r - 2;
          if (sd > 0.1 && sd < minD) {
            const push = (minD - sd) * 0.35;
            e.x += (sx / sd) * push;
            e.y += (sy / sd) * push;
          }
        }

        if (d < e.r + 12 && p.invuln <= 0) {
          p.hp -= e.dmg;
          p.invuln = 0.48;
          state.hitFlash = 1;
          state.shake = Math.max(state.shake, 7);
          ctx.audio.sfx('hit', 'wood');
          addParticles(p.x, p.y, RED, 10, 110);
          if (p.hp <= 0) {
            p.hp = 0;
            state.phase = 'gameover';
            ctx.audio.sfx('lose', 'ink');
            ctx.reportState('gameover');
            updateHud();
            return;
          }
        }
      }

      // XP Gems
      for (let i = state.gems.length - 1; i >= 0; i--) {
        const gm = state.gems[i];
        const d = dist(p.x, p.y, gm.x, gm.y);
        if (d < p.pickup) {
          const pull = 360 * (1 - d / (p.pickup * 1.35)) + 160;
          gm.x += ((p.x - gm.x) / (d || 1)) * pull * dt;
          gm.y += ((p.y - gm.y) / (d || 1)) * pull * dt;
        }
        if (d < 18) {
          p.xp += gm.val;
          state.gems.splice(i, 1);
          ctx.audio.sfx('coin', 'paper');
          if (p.xp >= p.xpNext) {
            p.xp -= p.xpNext;
            p.lv++;
            p.xpNext = Math.round(12 + p.lv * 9 + p.lv * p.lv * 1.4);
            openLevelUp();
            return;
          }
        }
      }

      // Particles & popups
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pp = state.popups[i];
        pp.y -= 26 * dt;
        pp.life -= dt;
        if (pp.life <= 0) state.popups.splice(i, 1);
      }

      // Win condition: survive 3:00
      if (state.time >= state.targetTime) {
        state.score = state.kills * 10 + 900 + p.lv * 50 + Math.round(p.hp) * 5;
        ctx.reportScore(state.score);
        state.phase = 'won';
        ctx.audio.sfx('win', 'ink');
        ctx.reportState('won');
      }
      updateHud();
    }

    function drawWoodcutHatch(x, y, r) {
      g.strokeStyle = 'rgba(26,23,21,0.28)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = -r; i <= r; i += 5) {
        g.moveTo(x + i, y - r * 0.5);
        g.lineTo(x + i - 5, y + r * 0.5);
      }
      g.stroke();
    }

    function drawEnemy(e) {
      g.save();
      g.translate(e.x, e.y);
      const col = e.flash > 0 ? RED : INK;
      // Ground ink shadow
      g.fillStyle = 'rgba(26,23,21,0.22)';
      g.beginPath();
      g.ellipse(0, e.r * 0.8, e.r * 0.85, e.r * 0.35, 0, 0, Math.PI * 2);
      g.fill();

      if (e.kind === 'bat') {
        const flap = Math.sin(e.phase * 2.2) * 5;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, -4);
        g.lineTo(-14, -7 + flap);
        g.lineTo(-7, 4);
        g.lineTo(0, 1);
        g.lineTo(7, 4);
        g.lineTo(14, -7 + flap);
        g.closePath();
        g.fill();
        g.fillStyle = RED;
        g.fillRect(-3, -2, 2, 2);
        g.fillRect(1, -2, 2, 2);
      } else if (e.kind === 'golem') {
        g.fillStyle = col;
        g.fillRect(-14, -16, 28, 30);
        g.strokeStyle = PAPER;
        g.lineWidth = 1.5;
        g.strokeRect(-11, -13, 22, 24);
        g.beginPath();
        g.moveTo(-11, -2); g.lineTo(11, -2);
        g.moveTo(0, -13); g.lineTo(0, 11);
        g.stroke();
        g.fillStyle = RED;
        g.fillRect(-6, -9, 4, 3);
        g.fillRect(2, -9, 4, 3);
      } else if (e.kind === 'boss') {
        // Crimson Arch-Reaper with etched halo
        g.strokeStyle = RED;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, -4, 28, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, -24);
        g.lineTo(18, 20);
        g.lineTo(0, 13);
        g.lineTo(-18, 20);
        g.closePath();
        g.fill();
        g.fillStyle = PAPER;
        g.beginPath();
        g.arc(0, -10, 8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = RED;
        g.fillRect(-4, -12, 3, 3);
        g.fillRect(1, -12, 3, 3);
        // Boss HP bar
        g.fillStyle = INK;
        g.fillRect(-24, -36, 48, 5);
        g.fillStyle = RED;
        g.fillRect(-23, -35, 46 * clamp(e.hp / e.maxHp, 0, 1), 3);
      } else {
        // Woodcut skeleton
        const bob = Math.sin(e.phase) * 2;
        g.fillStyle = col;
        g.beginPath();
        g.arc(0, -6 + bob, 7, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = col;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(0, 1 + bob); g.lineTo(0, 11 + bob);
        g.moveTo(-6, 4 + bob); g.lineTo(6, 4 + bob);
        g.moveTo(-5, 8 + bob); g.lineTo(5, 8 + bob);
        g.stroke();
        g.fillStyle = PAPER;
        g.fillRect(-3, -8 + bob, 2, 2);
        g.fillRect(1, -8 + bob, 2, 2);
      }
      g.restore();
    }

    function drawPlayer(p) {
      g.save();
      g.translate(p.x, p.y);
      const bob = Math.sin(p.step) * 2;
      // Etched ground halo
      g.strokeStyle = 'rgba(26,23,21,0.35)';
      g.lineWidth = 1;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(0, 4, 18, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);

      // Cloak silhouette
      g.fillStyle = p.invuln > 0 && Math.floor(state.time * 24) % 2 === 0 ? RED : INK;
      g.beginPath();
      g.moveTo(0, -16 + bob);
      g.lineTo(13, 13 + bob * 0.4);
      g.lineTo(0, 9 + bob * 0.4);
      g.lineTo(-13, 13 + bob * 0.4);
      g.closePath();
      g.fill();

      // Woodcut collar & hat (witch hunter brim)
      g.fillStyle = RED;
      g.fillRect(-8, -5 + bob, 16, 4);
      g.fillStyle = PAPER;
      g.beginPath();
      g.arc(0, -10 + bob, 5.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = INK;
      g.fillRect(-12, -14 + bob, 24, 3);
      g.beginPath();
      g.moveTo(-6, -14 + bob);
      g.lineTo(0, -25 + bob);
      g.lineTo(6, -14 + bob);
      g.closePath();
      g.fill();

      // Facing indicator
      g.fillStyle = RED;
      g.beginPath();
      g.arc(p.faceX * 15, p.faceY * 15, 2.5, 0, Math.PI * 2);
      g.fill();

      // Overhead HP micro-bar
      g.fillStyle = PAPER;
      g.fillRect(-18, 17, 36, 5);
      g.strokeStyle = INK;
      g.lineWidth = 1;
      g.strokeRect(-18, 17, 36, 5);
      g.fillStyle = RED;
      g.fillRect(-17, 18, 34 * clamp(p.hp / p.maxHp, 0, 1), 3);
      g.restore();
    }

    function drawFrameBorder() {
      g.save();
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.strokeRect(8, 8, W - 16, H - 16);
      g.lineWidth = 1.2;
      g.strokeRect(14, 14, W - 28, H - 28);
      // Corner gothic diamonds
      const corners = [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]];
      g.fillStyle = RED;
      for (const [cx, cy] of corners) {
        g.beginPath();
        g.moveTo(cx, cy - 5); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 5, cy);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    function drawHudOverlay() {
      const p = state.player;
      // Top XP bar (woodcut engraved ruler)
      const barW = Math.min(460, W - 64);
      const bx = (W - barW) / 2;
      const by = 22;
      g.fillStyle = PAPER;
      g.fillRect(bx, by, barW, 12);
      g.fillStyle = RED;
      g.fillRect(bx + 2, by + 2, (barW - 4) * clamp(p.xp / p.xpNext, 0, 1), 8);
      g.strokeStyle = INK;
      g.lineWidth = 1.5;
      g.strokeRect(bx, by, barW, 12);

      // Weapon strip bottom-left
      const owned = WEAPONS.filter((w) => p.weapons[w.id]);
      let wx = 26;
      const wy = H - 44;
      g.font = 'bold 12px Georgia, "Songti SC", serif';
      for (const w of owned) {
        const lv = p.weapons[w.id];
        g.fillStyle = PAPER;
        g.fillRect(wx, wy, 74, 22);
        g.strokeStyle = lv >= 5 ? RED : INK;
        g.lineWidth = lv >= 5 ? 2 : 1.2;
        g.strokeRect(wx, wy, 74, 22);
        g.fillStyle = lv >= 5 ? RED : INK;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`${w.name} ${lv}`, wx + 37, wy + 11);
        wx += 80;
      }

      // Level-up woodblock tarot modal
      if (state.phase === 'levelup') {
        g.fillStyle = 'rgba(26,23,21,0.68)';
        g.fillRect(0, 0, W, H);
        g.fillStyle = PAPER;
        g.font = 'bold 24px Georgia, "Songti SC", serif';
        g.textAlign = 'center';
        g.fillText(`第 ${p.lv} 阶 · 刻录圣印（点击或按 1 / 2 / 3）`, W / 2, H * 0.22);

        const cw = Math.min(185, (W - 96) / 3);
        const ch = 205;
        const gap = 18;
        const total = cw * state.choices.length + gap * (state.choices.length - 1);
        const startX = (W - total) / 2;
        const cy = H * 0.3;
        cardRects = [];

        state.choices.forEach((c, idx) => {
          const x = startX + idx * (cw + gap);
          cardRects.push({ x, y: cy, w: cw, h: ch, idx });
          g.fillStyle = PAPER;
          g.fillRect(x, cy, cw, ch);
          g.strokeStyle = INK;
          g.lineWidth = 3;
          g.strokeRect(x, cy, cw, ch);
          g.strokeStyle = RED;
          g.lineWidth = 1.2;
          g.strokeRect(x + 6, cy + 6, cw - 12, ch - 12);

          // Number seal
          g.fillStyle = RED;
          g.beginPath();
          g.arc(x + cw / 2, cy + 36, 16, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = PAPER;
          g.font = 'bold 16px Georgia, serif';
          g.fillText(String(idx + 1), x + cw / 2, cy + 37);

          g.fillStyle = INK;
          g.font = 'bold 18px Georgia, "Songti SC", serif';
          g.fillText(c.name, x + cw / 2, cy + 82);

          g.fillStyle = RED;
          g.font = 'bold 12px Georgia, "Songti SC", serif';
          g.fillText(c.tag, x + cw / 2, cy + 108);

          // Wrap description cleanly
          g.fillStyle = INK_MID;
          g.font = '13px Georgia, "Songti SC", serif';
          const chars = c.desc;
          const mid = Math.ceil(chars.length / 2);
          if (chars.length > 9) {
            g.fillText(chars.slice(0, mid), x + cw / 2, cy + 142);
            g.fillText(chars.slice(mid), x + cw / 2, cy + 162);
          } else {
            g.fillText(chars, x + cw / 2, cy + 148);
          }
        });
      }

      if (state.phase === 'gameover' || state.phase === 'won') {
        g.fillStyle = 'rgba(26,23,21,0.74)';
        g.fillRect(0, 0, W, H);
        const bw = Math.min(360, W - 48);
        const bh = 195;
        const bx2 = (W - bw) / 2;
        const by2 = (H - bh) / 2;
        g.fillStyle = PAPER;
        g.fillRect(bx2, by2, bw, bh);
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.strokeRect(bx2, by2, bw, bh);
        g.strokeStyle = RED;
        g.lineWidth = 1.5;
        g.strokeRect(bx2 + 7, by2 + 7, bw - 14, bh - 14);

        g.textAlign = 'center';
        g.fillStyle = state.phase === 'won' ? RED : INK;
        g.font = 'bold 26px Georgia, "Songti SC", serif';
        g.fillText(state.phase === 'won' ? '黎明破晓 · 幸存胜利' : '蚀刻终章 · 阵亡', W / 2, by2 + 52);

        g.fillStyle = INK_MID;
        g.font = '15px Georgia, "Songti SC", serif';
        g.fillText(`得分 ${state.score}  ·  击杀 ${state.kills}  ·  等级 Lv.${p.lv}`, W / 2, by2 + 98);
        g.fillText(`最高分 ${ctx.getBestScore() ?? state.score}`, W / 2, by2 + 124);

        g.fillStyle = RED;
        g.font = 'bold 14px Georgia, "Songti SC", serif';
        g.fillText('按 Enter / R 或点击画面重开', W / 2, by2 + 162);
      }
    }

    function render() {
      const p = state.player;
      g.fillStyle = paperPat || PAPER;
      g.fillRect(0, 0, W, H);

      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;

      g.save();
      g.translate(W / 2 - p.x + sx, H / 2 - p.y + sy);

      // Engraved stone paving grid
      const cell = 120;
      const x0 = Math.floor((p.x - W / 2) / cell) * cell;
      const y0 = Math.floor((p.y - H / 2) / cell) * cell;
      g.strokeStyle = 'rgba(26,23,21,0.09)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = x0; x <= p.x + W / 2 + cell; x += cell) {
        g.moveTo(x, p.y - H / 2 - cell);
        g.lineTo(x, p.y + H / 2 + cell);
      }
      for (let y = y0; y <= p.y + H / 2 + cell; y += cell) {
        g.moveTo(p.x - W / 2 - cell, y);
        g.lineTo(p.x + W / 2 + cell, y);
      }
      g.stroke();

      // World engraved props (gravestones & crosses)
      for (const pr of state.props) {
        if (Math.abs(pr.x - p.x) > W * 0.65 || Math.abs(pr.y - p.y) > H * 0.65) continue;
        g.save();
        g.translate(pr.x, pr.y);
        g.strokeStyle = INK_LIGHT;
        g.fillStyle = PAPER_DARK;
        g.lineWidth = 1.5;
        if (pr.kind === 0) {
          g.beginPath();
          g.arc(0, -10, 12, Math.PI, 0);
          g.lineTo(12, 12);
          g.lineTo(-12, 12);
          g.closePath();
          g.fill();
          g.stroke();
          drawWoodcutHatch(0, 2, 8);
        } else if (pr.kind === 1) {
          g.beginPath();
          g.moveTo(0, -16); g.lineTo(0, 12);
          g.moveTo(-9, -6); g.lineTo(9, -6);
          g.stroke();
        } else {
          g.strokeRect(-14, -6, 28, 12);
          drawWoodcutHatch(0, 0, 10);
        }
        g.restore();
      }

      // Alchemist fire pools
      for (const pl of state.pools) {
        const a = clamp(pl.life / 0.8, 0, 1);
        g.save();
        g.globalAlpha = a * 0.85;
        g.fillStyle = 'rgba(193,18,31,0.18)';
        g.beginPath();
        g.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = RED;
        g.lineWidth = 2;
        g.setLineDash([6, 4]);
        g.stroke();
        g.setLineDash([]);
        drawWoodcutHatch(pl.x, pl.y, pl.r * 0.7);
        g.restore();
      }

      // XP Gems (vermilion wax seals)
      for (const gm of state.gems) {
        const sz = gm.big ? 7 : 5;
        g.fillStyle = gm.big ? RED : INK;
        g.beginPath();
        g.moveTo(gm.x, gm.y - sz);
        g.lineTo(gm.x + sz, gm.y);
        g.lineTo(gm.x, gm.y + sz);
        g.lineTo(gm.x - sz, gm.y);
        g.closePath();
        g.fill();
        g.fillStyle = PAPER;
        g.fillRect(gm.x - 1, gm.y - 1, 2, 2);
      }

      // Blood novas
      for (const n of state.novas) {
        g.strokeStyle = RED;
        g.lineWidth = 4 * (n.life / n.maxLife);
        g.beginPath();
        g.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        g.stroke();
      }

      // Enemies
      for (const e of state.enemies) drawEnemy(e);

      // Player
      drawPlayer(p);

      // Orbiting Halo Blades
      if (p.weapons.halo) {
        const lv = p.weapons.halo;
        const count = lv >= 5 ? 5 : lv + 1;
        const rad = 64 + lv * 8;
        for (let i = 0; i < count; i++) {
          const a = p.haloAngle + (i / count) * Math.PI * 2;
          const bx = p.x + Math.cos(a) * rad;
          const by = p.y + Math.sin(a) * rad;
          g.save();
          g.translate(bx, by);
          g.rotate(p.haloAngle * 3);
          g.fillStyle = lv >= 5 ? RED : INK;
          for (let k = 0; k < 4; k++) {
            g.rotate(Math.PI / 4);
            g.fillRect(-10, -2.5, 20, 5);
          }
          g.fillStyle = PAPER;
          g.beginPath();
          g.arc(0, 0, 4, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }

      // Scythe slashes
      for (const sl of state.slashes) {
        const t = sl.life / sl.maxLife;
        g.save();
        g.translate(sl.x, sl.y);
        g.strokeStyle = sl.evolved ? RED : INK;
        g.lineWidth = 8 * t;
        g.beginPath();
        g.arc(0, 0, sl.range, sl.ang - 1.0, sl.ang + 1.0);
        g.stroke();
        g.strokeStyle = RED;
        g.lineWidth = 2.5 * t;
        g.beginPath();
        g.arc(0, 0, sl.range - 8, sl.ang - 0.85, sl.ang + 0.85);
        g.stroke();
        g.restore();
      }

      // Crossbow bolts
      for (const b of state.projs) {
        const ang = Math.atan2(b.vy, b.vx);
        g.save();
        g.translate(b.x, b.y);
        g.rotate(ang);
        g.strokeStyle = b.evolved ? RED : INK;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(-10, 0); g.lineTo(8, 0);
        g.stroke();
        g.fillStyle = RED;
        g.beginPath();
        g.moveTo(11, 0); g.lineTo(5, -4); g.lineTo(5, 4);
        g.closePath();
        g.fill();
        g.restore();
      }

      // Thunder pillars
      for (const bt of state.bolts) {
        const t = bt.life / bt.maxLife;
        g.save();
        g.strokeStyle = INK;
        g.lineWidth = 5 * t;
        g.beginPath();
        g.moveTo(bt.x, bt.y - 260);
        g.lineTo(bt.x - 10, bt.y - 140);
        g.lineTo(bt.x + 12, bt.y - 70);
        g.lineTo(bt.x, bt.y);
        g.stroke();
        g.strokeStyle = RED;
        g.lineWidth = 2.5 * t;
        g.beginPath();
        g.arc(bt.x, bt.y, bt.r * (1.1 - t * 0.4), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Particles & damage numbers
      for (const pt of state.particles) {
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      g.globalAlpha = 1;
      g.font = 'bold 13px Georgia, serif';
      g.textAlign = 'center';
      for (const pp of state.popups) {
        g.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
        g.fillStyle = pp.color;
        g.fillText(pp.text, pp.x, pp.y);
      }
      g.globalAlpha = 1;
      g.restore();

      // Hit vignette
      if (state.hitFlash > 0) {
        g.fillStyle = `rgba(193,18,31,${state.hitFlash * 0.24})`;
        g.fillRect(0, 0, W, H);
      }

      drawFrameBorder();
      drawHudOverlay();
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (state.phase === 'levelup') {
        if (e.key === '1') applyChoice(0);
        else if (e.key === '2') applyChoice(1);
        else if (e.key === '3') applyChoice(2);
      } else if (state.phase === 'gameover' || state.phase === 'won') {
        if (e.code === 'Enter' || e.code === 'KeyR' || e.code === 'Space') initState();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (state.phase === 'levelup') {
        for (const r of cardRects) {
          if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
            applyChoice(r.idx);
            return;
          }
        }
      } else if (state.phase === 'gameover' || state.phase === 'won') {
        initState();
      }
    };
    canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    initState();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        keys.clear();
        initState();
      },
      destroy() {
        canvas.remove();
      },
    };
  },
};
