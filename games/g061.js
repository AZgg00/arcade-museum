// g061 - 战术矢量塔防 (Tactical Vector TD)
// 战术雷达矢量图 | Palette: ['#0a1622', '#22c55e', '#f59e0b']

export default {
  id: 'g061',
  mount(container, ctx) {
    const { clamp, dist } = ctx.utils;
    const { canvas, ctx: g, resize } = ctx.utils.createHiDPICanvas(container);
    let W = canvas.clientWidth || 800;
    let H = canvas.clientHeight || 600;

    const COLS = 14;
    const ROWS = 8;
    const WAYPOINTS = [
      [0, 1], [4, 1], [4, 6], [8, 6], [8, 2], [11, 2], [11, 5], [13, 5],
    ];

    // Precompute path cells
    const pathCells = new Set();
    for (let i = 0; i < WAYPOINTS.length - 1; i++) {
      const [x1, y1] = WAYPOINTS[i];
      const [x2, y2] = WAYPOINTS[i + 1];
      const sx = Math.sign(x2 - x1), sy = Math.sign(y2 - y1);
      let cx = x1, cy = y1;
      pathCells.add(`${cx},${cy}`);
      while (cx !== x2 || cy !== y2) {
        cx += sx; cy += sy;
        pathCells.add(`${cx},${cy}`);
      }
    }

    const TOWER_DEFS = {
      pulse: {
        id: 'pulse', key: '1', name: '脉冲塔', cost: 50, color: '#22c55e',
        dmg: 14, range: 2.55, rate: 2.7, projSpeed: 11, splash: 0, slow: 0,
        desc: '高速能量连射',
      },
      frost: {
        id: 'frost', key: '2', name: '冰霜塔', cost: 70, color: '#38bdf8',
        dmg: 10, range: 2.35, rate: 1.35, projSpeed: 8.5, splash: 1.15, slow: 0.48,
        desc: '区域减速冷冻',
      },
      mortar: {
        id: 'mortar', key: '3', name: '迫击炮', cost: 100, color: '#f59e0b',
        dmg: 36, range: 3.25, rate: 0.72, projSpeed: 6.2, splash: 1.45, slow: 0,
        desc: '重型范围溅射',
      },
      laser: {
        id: 'laser', key: '4', name: '激光狙击', cost: 125, color: '#ef4444',
        dmg: 68, range: 4.15, rate: 0.68, projSpeed: 0, splash: 0, slow: 0,
        desc: '超远穿甲光束',
      },
    };
    const TOWER_LIST = [TOWER_DEFS.pulse, TOWER_DEFS.frost, TOWER_DEFS.mortar, TOWER_DEFS.laser];

    const ENEMY_TYPES = {
      scout:  { name: '侦察机', hp: 36,  speed: 2.15, reward: 10, color: '#facc15', r: 0.23, dmg: 1 },
      raider: { name: '突击艇', hp: 68,  speed: 1.55, reward: 14, color: '#f59e0b', r: 0.27, dmg: 1 },
      drone:  { name: '蜂群',   hp: 26,  speed: 2.45, reward: 8,  color: '#fb923c', r: 0.18, dmg: 1 },
      tank:   { name: '重装舰', hp: 185, speed: 0.92, reward: 24, color: '#ef4444', r: 0.34, dmg: 2 },
      boss:   { name: '母舰',   hp: 620, speed: 0.68, reward: 80, color: '#f43f5e', r: 0.44, dmg: 5 },
    };

    // 15 escalating tactical waves
    const WAVES = [
      [{ t: 'scout', n: 7, gap: 0.78 }],
      [{ t: 'raider', n: 8, gap: 0.82 }],
      [{ t: 'drone', n: 14, gap: 0.42 }, { t: 'raider', n: 4, gap: 0.8 }],
      [{ t: 'tank', n: 4, gap: 1.45 }, { t: 'scout', n: 8, gap: 0.6 }],
      [{ t: 'raider', n: 6, gap: 0.75 }, { t: 'boss', n: 1, gap: 1.8 }, { t: 'drone', n: 8, gap: 0.4 }],
      [{ t: 'drone', n: 18, gap: 0.34 }, { t: 'tank', n: 5, gap: 1.25 }],
      [{ t: 'scout', n: 12, gap: 0.45 }, { t: 'tank', n: 7, gap: 1.15 }],
      [{ t: 'raider', n: 14, gap: 0.55 }, { t: 'tank', n: 6, gap: 1.0 }],
      [{ t: 'drone', n: 22, gap: 0.28 }, { t: 'tank', n: 8, gap: 0.95 }],
      [{ t: 'tank', n: 6, gap: 1.0 }, { t: 'boss', n: 2, gap: 2.6 }, { t: 'scout', n: 10, gap: 0.4 }],
      [{ t: 'raider', n: 16, gap: 0.45 }, { t: 'tank', n: 10, gap: 0.9 }],
      [{ t: 'drone', n: 28, gap: 0.24 }, { t: 'tank', n: 10, gap: 0.85 }],
      [{ t: 'scout', n: 18, gap: 0.34 }, { t: 'tank', n: 12, gap: 0.8 }, { t: 'boss', n: 1, gap: 2.0 }],
      [{ t: 'raider', n: 18, gap: 0.38 }, { t: 'tank', n: 14, gap: 0.72 }, { t: 'boss', n: 2, gap: 2.4 }],
      [{ t: 'drone', n: 24, gap: 0.22 }, { t: 'tank', n: 12, gap: 0.7 }, { t: 'boss', n: 3, gap: 2.3 }],
    ];

    // Layout metrics
    let cell = 44, ox = 40, oy = 60, topBarH = 48, botBarH = 82;

    function updateLayout() {
      const sz = resize();
      W = sz.w; H = sz.h;
      topBarH = 46;
      botBarH = 84;
      const availW = W - 28;
      const availH = H - topBarH - botBarH - 18;
      cell = Math.max(24, Math.floor(Math.min(availW / COLS, availH / ROWS)));
      ox = Math.floor((W - cell * COLS) * 0.5);
      oy = Math.floor(topBarH + (availH - cell * ROWS) * 0.5 + 8);
    }

    function gridToPx(gx, gy) {
      return { x: ox + (gx + 0.5) * cell, y: oy + (gy + 0.5) * cell };
    }

    // Game State
    let credits = 165;
    let lives = 20;
    let score = 0;
    let waveIdx = 0; // 0..14 (current wave index; waveActive indicates spawning/in progress)
    let waveActive = false;
    let waveCountdown = 5.0;
    let speedMult = 1;
    let gameState = 'playing'; // playing | won | gameover
    let radarAngle = 0;

    let selectedBuild = 'pulse';
    let selectedTower = null;
    let hoverCell = null;

    let towers = [];
    let enemies = [];
    let projectiles = [];
    let beams = [];
    let effects = [];
    let spawnQueue = [];
    let spawnTimer = 0;
    let hitRects = {};

    function updateHud() {
      const waveLabel = `${Math.min(waveIdx + (waveActive ? 1 : 0), WAVES.length)}/${WAVES.length}`;
      ctx.setHudInfo(`波次 ${waveLabel} | 资金 ${credits} | 基地HP ${lives} | 得分 ${score}`);
    }

    function towerStats(t) {
      const d = TOWER_DEFS[t.type];
      const lv = t.level;
      return {
        dmg: Math.round(d.dmg * (1 + (lv - 1) * 0.62)),
        range: d.range + (lv - 1) * 0.35,
        rate: d.rate * (1 + (lv - 1) * 0.16),
        splash: d.splash ? d.splash + (lv - 1) * 0.2 : 0,
        slow: d.slow ? Math.max(0.32, d.slow - (lv - 1) * 0.07) : 0,
        upgradeCost: lv < 3 ? Math.round(d.cost * (0.85 + lv * 0.45)) : 0,
        sellValue: Math.round(t.invested * 0.75),
      };
    }

    function startNextWave(earlyBonus = false) {
      if (waveActive || waveIdx >= WAVES.length || gameState !== 'playing') return;
      if (earlyBonus && waveCountdown > 0.5) {
        const bonus = Math.ceil(waveCountdown * 3);
        credits += bonus;
        score += bonus;
        ctx.reportScore(score);
      }
      const wDef = WAVES[waveIdx];
      spawnQueue = [];
      const hpScale = 1 + waveIdx * 0.18 + Math.max(0, waveIdx - 7) * 0.12;
      for (const grp of wDef) {
        for (let i = 0; i < grp.n; i++) {
          spawnQueue.push({ type: grp.t, gap: grp.gap, hpScale });
        }
      }
      waveActive = true;
      spawnTimer = 0.05;
      ctx.audio.sfx('bell', 'retro');
      updateHud();
    }

    function spawnEnemy(item) {
      const base = ENEMY_TYPES[item.type];
      const maxHp = Math.round(base.hp * item.hpScale);
      enemies.push({
        type: item.type,
        gx: WAYPOINTS[0][0],
        gy: WAYPOINTS[0][1],
        wpIdx: 1,
        hp: maxHp,
        maxHp,
        speed: base.speed,
        reward: base.reward,
        color: base.color,
        r: base.r,
        dmg: base.dmg,
        slowTimer: 0,
        slowFactor: 1,
        angle: 0,
        progress: 0,
        hitFlash: 0,
      });
    }

    function damageEnemy(e, amount, color) {
      e.hp -= amount;
      e.hitFlash = 0.12;
      if (e.hp <= 0 && !e.dead) {
        e.dead = true;
        credits += e.reward;
        score += e.reward * 5;
        ctx.reportScore(score);
        const p = gridToPx(e.gx, e.gy);
        effects.push({ kind: 'ring', x: p.x, y: p.y, r: 4, maxR: cell * (e.type === 'boss' ? 1.4 : 0.7), life: 0.35, maxLife: 0.35, color: color || e.color });
        ctx.audio.sfx(e.type === 'boss' ? 'explosion' : 'hit', 'retro');
        updateHud();
      }
    }

    function buildTower(gx, gy) {
      if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) return;
      if (pathCells.has(`${gx},${gy}`)) return;
      if (towers.some((t) => t.gx === gx && t.gy === gy)) return;
      const def = TOWER_DEFS[selectedBuild];
      if (!def || credits < def.cost) {
        ctx.audio.sfx('error', 'retro');
        return;
      }
      credits -= def.cost;
      const t = {
        gx, gy, type: def.id, level: 1, invested: def.cost,
        cooldown: 0, angle: 0, recoil: 0,
      };
      towers.push(t);
      selectedTower = t;
      const p = gridToPx(gx, gy);
      effects.push({ kind: 'ring', x: p.x, y: p.y, r: 4, maxR: cell * 0.9, life: 0.32, maxLife: 0.32, color: def.color });
      ctx.audio.sfx('click', 'retro');
      updateHud();
    }

    function upgradeSelected() {
      if (!selectedTower || selectedTower.level >= 3 || gameState !== 'playing') return;
      const st = towerStats(selectedTower);
      if (credits < st.upgradeCost) {
        ctx.audio.sfx('error', 'retro');
        return;
      }
      credits -= st.upgradeCost;
      selectedTower.invested += st.upgradeCost;
      selectedTower.level++;
      const p = gridToPx(selectedTower.gx, selectedTower.gy);
      effects.push({ kind: 'ring', x: p.x, y: p.y, r: 6, maxR: cell * 1.15, life: 0.4, maxLife: 0.4, color: '#f59e0b' });
      ctx.audio.sfx('score', 'retro');
      updateHud();
    }

    function sellSelected() {
      if (!selectedTower || gameState !== 'playing') return;
      const st = towerStats(selectedTower);
      credits += st.sellValue;
      towers = towers.filter((t) => t !== selectedTower);
      selectedTower = null;
      ctx.audio.sfx('coin', 'retro');
      updateHud();
    }

    function updateSim(rawDt) {
      radarAngle = (radarAngle + rawDt * 0.72) % (Math.PI * 2);
      if (gameState !== 'playing') return;
      const dt = rawDt * speedMult;

      // Wave scheduling
      if (waveActive) {
        if (spawnQueue.length > 0) {
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            const next = spawnQueue.shift();
            spawnEnemy(next);
            spawnTimer = next.gap;
          }
        } else if (enemies.length === 0) {
          waveActive = false;
          waveIdx++;
          const clearBonus = 25 + waveIdx * 6;
          credits += clearBonus;
          score += clearBonus * 4;
          ctx.reportScore(score);
          if (waveIdx >= WAVES.length) {
            gameState = 'won';
            score += lives * 40;
            ctx.reportScore(score);
            ctx.reportState('won');
            ctx.audio.sfx('win', 'retro');
          } else {
            waveCountdown = 6.5;
            ctx.audio.sfx('score', 'retro');
          }
          updateHud();
        }
      } else if (waveIdx < WAVES.length) {
        waveCountdown -= dt;
        if (waveCountdown <= 0) startNextWave(false);
      }

      // Update enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.dead) { enemies.splice(i, 1); continue; }
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.slowTimer > 0) {
          e.slowTimer -= dt;
          if (e.slowTimer <= 0) e.slowFactor = 1;
        }
        const [tx, ty] = WAYPOINTS[e.wpIdx];
        const dx = tx - e.gx, dy = ty - e.gy;
        const d = Math.hypot(dx, dy);
        const step = e.speed * e.slowFactor * dt;
        if (d <= step) {
          e.gx = tx; e.gy = ty;
          e.progress += d;
          e.wpIdx++;
          if (e.wpIdx >= WAYPOINTS.length) {
            lives = Math.max(0, lives - e.dmg);
            enemies.splice(i, 1);
            ctx.audio.sfx('explosion', 'retro');
            const p = gridToPx(tx, ty);
            effects.push({ kind: 'ring', x: p.x, y: p.y, r: 6, maxR: cell * 1.4, life: 0.45, maxLife: 0.45, color: '#ef4444' });
            if (lives <= 0) {
              gameState = 'gameover';
              ctx.reportState('gameover');
              ctx.audio.sfx('lose', 'retro');
            }
            updateHud();
            continue;
          }
        } else {
          e.gx += (dx / d) * step;
          e.gy += (dy / d) * step;
          e.progress += step;
          e.angle = Math.atan2(dy, dx);
        }
      }

      // Update towers & acquire furthest-along target in range
      for (const t of towers) {
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5);
        t.cooldown -= dt;
        const st = towerStats(t);
        const def = TOWER_DEFS[t.type];
        let best = null;
        for (const e of enemies) {
          if (e.dead) continue;
          if (dist(t.gx, t.gy, e.gx, e.gy) <= st.range) {
            if (!best || e.progress > best.progress) best = e;
          }
        }
        if (best) {
          t.angle = Math.atan2(best.gy - t.gy, best.gx - t.gx);
          if (t.cooldown <= 0) {
            t.cooldown = 1 / st.rate;
            t.recoil = 1;
            if (t.type === 'laser') {
              damageEnemy(best, st.dmg, def.color);
              const p1 = gridToPx(t.gx, t.gy);
              const p2 = gridToPx(best.gx, best.gy);
              beams.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, life: 0.16, maxLife: 0.16, color: def.color, lv: t.level });
              ctx.audio.sfx('laser', 'retro');
            } else {
              projectiles.push({
                type: t.type,
                gx: t.gx, gy: t.gy,
                tx: best.gx, ty: best.gy,
                target: best,
                speed: def.projSpeed,
                dmg: st.dmg,
                splash: st.splash,
                slow: st.slow,
                color: def.color,
              });
              if (t.type === 'mortar') ctx.audio.playTone(170, 0.11, 'triangle', 0.15, 75);
              else if (t.type === 'frost') ctx.audio.playTone(760, 0.08, 'sine', 0.12, 520);
              else ctx.audio.playTone(540, 0.05, 'square', 0.08, 380);
            }
          }
        }
      }

      // Update projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        if (pr.target && !pr.target.dead && pr.type !== 'mortar') {
          pr.tx = pr.target.gx; pr.ty = pr.target.gy;
        }
        const dx = pr.tx - pr.gx, dy = pr.ty - pr.gy;
        const d = Math.hypot(dx, dy);
        const step = pr.speed * dt;
        if (d <= step + 0.08) {
          if (pr.splash > 0) {
            const p = gridToPx(pr.tx, pr.ty);
            effects.push({ kind: 'ring', x: p.x, y: p.y, r: 4, maxR: pr.splash * cell, life: 0.28, maxLife: 0.28, color: pr.color });
            for (const e of enemies) {
              if (!e.dead && dist(pr.tx, pr.ty, e.gx, e.gy) <= pr.splash) {
                damageEnemy(e, pr.dmg, pr.color);
                if (pr.slow > 0) {
                  e.slowFactor = Math.min(e.slowFactor, pr.slow);
                  e.slowTimer = Math.max(e.slowTimer, 2.2);
                }
              }
            }
            if (pr.type === 'mortar') ctx.audio.sfx('explosion', 'retro');
          } else if (pr.target && !pr.target.dead) {
            damageEnemy(pr.target, pr.dmg, pr.color);
          }
          projectiles.splice(i, 1);
        } else {
          pr.gx += (dx / d) * step;
          pr.gy += (dy / d) * step;
        }
      }

      // Visual beams & rings
      for (let i = beams.length - 1; i >= 0; i--) {
        beams[i].life -= rawDt;
        if (beams[i].life <= 0) beams.splice(i, 1);
      }
      for (let i = effects.length - 1; i >= 0; i--) {
        effects[i].life -= rawDt;
        if (effects[i].life <= 0) effects.splice(i, 1);
      }
    }

    function drawTowerGlyph(t, px, py) {
      const def = TOWER_DEFS[t.type];
      const r = cell * 0.36;
      g.save();
      g.translate(px, py);

      // Base octagonal housing
      g.fillStyle = '#0d2133';
      g.strokeStyle = def.color;
      g.lineWidth = t === selectedTower ? 2.4 : 1.5;
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
      g.stroke();

      // Rotating turret assembly
      g.rotate(t.angle);
      const rec = t.recoil * 3;
      g.fillStyle = def.color;
      g.strokeStyle = def.color;
      if (t.type === 'pulse') {
        g.fillRect(-r * 0.25 - rec, -r * 0.32, r * 1.15, r * 0.2);
        g.fillRect(-r * 0.25 - rec, r * 0.12, r * 1.15, r * 0.2);
        g.beginPath(); g.arc(0, 0, r * 0.38, 0, Math.PI * 2); g.fill();
      } else if (t.type === 'frost') {
        g.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
          g.stroke();
        }
        g.beginPath(); g.arc(0, 0, r * 0.28, 0, Math.PI * 2); g.fill();
      } else if (t.type === 'mortar') {
        g.lineWidth = 2;
        g.fillRect(-r * 0.35 - rec, -r * 0.26, r * 1.1, r * 0.52);
        g.strokeStyle = '#0a1622';
        g.strokeRect(-r * 0.35 - rec, -r * 0.26, r * 1.1, r * 0.52);
      } else {
        // Laser railgun
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-r * 0.3 - rec, -r * 0.28);
        g.lineTo(r * 1.05 - rec, -r * 0.08);
        g.lineTo(r * 1.05 - rec, r * 0.08);
        g.lineTo(-r * 0.3 - rec, r * 0.28);
        g.closePath();
        g.stroke();
        g.beginPath(); g.arc(0, 0, r * 0.25, 0, Math.PI * 2); g.fill();
      }
      g.restore();

      // Level chevrons (1-3 dots)
      for (let i = 0; i < t.level; i++) {
        g.fillStyle = '#f59e0b';
        g.fillRect(px - (t.level * 5) * 0.5 + i * 5 + 1, py + r - 1, 3, 3);
      }
    }

    function drawEnemyGlyph(e) {
      const p = gridToPx(e.gx, e.gy);
      const r = e.r * cell;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(e.angle);

      const col = e.hitFlash > 0 ? '#ffffff' : (e.slowTimer > 0 ? '#7dd3fc' : e.color);
      g.strokeStyle = col;
      g.fillStyle = e.hitFlash > 0 ? 'rgba(255,255,255,0.65)' : 'rgba(10, 22, 34, 0.85)';
      g.lineWidth = e.type === 'boss' ? 2.5 : 1.8;

      if (e.type === 'scout' || e.type === 'drone') {
        g.beginPath();
        g.moveTo(r, 0);
        g.lineTo(-r * 0.85, -r * 0.72);
        g.lineTo(-r * 0.35, 0);
        g.lineTo(-r * 0.85, r * 0.72);
        g.closePath();
        g.fill(); g.stroke();
      } else if (e.type === 'raider') {
        g.beginPath();
        g.moveTo(r, 0); g.lineTo(0, -r * 0.75); g.lineTo(-r, 0); g.lineTo(0, r * 0.75);
        g.closePath();
        g.fill(); g.stroke();
      } else if (e.type === 'tank') {
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          if (k === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath();
        g.fill(); g.stroke();
        g.beginPath(); g.arc(0, 0, r * 0.42, 0, Math.PI * 2); g.stroke();
      } else {
        // Boss command carrier
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const rad = k % 2 === 0 ? r : r * 0.72;
          if (k === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        g.closePath();
        g.fill(); g.stroke();
        g.strokeStyle = 'rgba(245, 158, 11, 0.7)';
        g.beginPath(); g.arc(0, 0, r * 0.45, 0, Math.PI * 2); g.stroke();
      }
      g.restore();

      // HP bar above enemy
      const bw = Math.max(18, r * 2.1);
      const bh = e.type === 'boss' ? 5 : 3;
      const bx = p.x - bw * 0.5, by = p.y - r - 8;
      g.fillStyle = 'rgba(10, 22, 34, 0.85)';
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = e.hp / e.maxHp > 0.4 ? '#22c55e' : '#ef4444';
      g.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh);
    }

    function render(dt, t) {
      updateSim(dt);

      // Tactical radar backdrop
      g.fillStyle = '#0a1622';
      g.fillRect(0, 0, W, H);

      const mapW = COLS * cell, mapH = ROWS * cell;
      const cx = ox + mapW * 0.5, cy = oy + mapH * 0.5;

      // Subtle radar sweep + concentric range rings clipped to map
      g.save();
      g.beginPath();
      g.rect(ox, oy, mapW, mapH);
      g.clip();

      g.fillStyle = '#0d1d2d';
      g.fillRect(ox, oy, mapW, mapH);

      // Sweeping phosphor wedge
      const sweepR = Math.hypot(mapW, mapH) * 0.55;
      const sg = g.createRadialGradient(cx, cy, 4, cx, cy, sweepR);
      sg.addColorStop(0, 'rgba(34, 197, 94, 0.14)');
      sg.addColorStop(1, 'rgba(34, 197, 94, 0.01)');
      g.fillStyle = sg;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, sweepR, radarAngle - 0.42, radarAngle);
      g.closePath();
      g.fill();

      // Sweep leading vector
      g.strokeStyle = 'rgba(34, 197, 94, 0.35)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(radarAngle) * sweepR, cy + Math.sin(radarAngle) * sweepR);
      g.stroke();

      // Concentric radar rings
      g.strokeStyle = 'rgba(34, 197, 94, 0.11)';
      g.lineWidth = 1;
      for (let k = 1; k <= 4; k++) {
        g.beginPath();
        g.arc(cx, cy, k * cell * 1.9, 0, Math.PI * 2);
        g.stroke();
      }

      // Tactical Grid
      g.strokeStyle = 'rgba(34, 197, 94, 0.12)';
      g.beginPath();
      for (let c = 0; c <= COLS; c++) { g.moveTo(ox + c * cell, oy); g.lineTo(ox + c * cell, oy + mapH); }
      for (let r = 0; r <= ROWS; r++) { g.moveTo(ox, oy + r * cell); g.lineTo(ox + mapW, oy + r * cell); }
      g.stroke();

      // Corridor lane background
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      WAYPOINTS.forEach(([wx, wy], i) => {
        const p = gridToPx(wx, wy);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      });
      g.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      g.lineWidth = cell * 0.72;
      g.stroke();

      // Vector corridor centerline & animated tactical flow dashes
      g.setLineDash([8, 10]);
      g.lineDashOffset = -t * 34;
      g.strokeStyle = 'rgba(245, 158, 11, 0.52)';
      g.lineWidth = 2;
      g.stroke();
      g.setLineDash([]);

      // Spawn & Base Portals
      const startP = gridToPx(WAYPOINTS[0][0], WAYPOINTS[0][1]);
      const endP = gridToPx(WAYPOINTS[WAYPOINTS.length - 1][0], WAYPOINTS[WAYPOINTS.length - 1][1]);
      g.fillStyle = 'rgba(239, 68, 68, 0.25)';
      g.strokeStyle = '#ef4444';
      g.lineWidth = 2;
      g.beginPath(); g.arc(startP.x, startP.y, cell * 0.34, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ef4444'; g.font = '700 10px ui-monospace, monospace'; g.textAlign = 'center';
      g.fillText('IN', startP.x, startP.y + 3.5);

      g.fillStyle = 'rgba(34, 197, 94, 0.22)';
      g.strokeStyle = '#22c55e';
      g.beginPath(); g.arc(endP.x, endP.y, cell * 0.38, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#22c55e';
      g.fillText('HQ', endP.x, endP.y + 3.5);

      // Hover preview & range ring
      if (hoverCell && gameState === 'playing') {
        const { gx, gy } = hoverCell;
        const p = gridToPx(gx, gy);
        const occupied = pathCells.has(`${gx},${gy}`) || towers.some((tw) => tw.gx === gx && tw.gy === gy);
        const def = TOWER_DEFS[selectedBuild];
        if (!occupied && def) {
          const canAfford = credits >= def.cost;
          g.fillStyle = canAfford ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.14)';
          g.fillRect(ox + gx * cell + 1, oy + gy * cell + 1, cell - 2, cell - 2);
          g.strokeStyle = canAfford ? def.color : '#ef4444';
          g.setLineDash([4, 4]);
          g.beginPath(); g.arc(p.x, p.y, def.range * cell, 0, Math.PI * 2); g.stroke();
          g.setLineDash([]);
        }
      }

      // Selected tower range ring
      if (selectedTower) {
        const p = gridToPx(selectedTower.gx, selectedTower.gy);
        const st = towerStats(selectedTower);
        g.strokeStyle = TOWER_DEFS[selectedTower.type].color;
        g.fillStyle = 'rgba(34, 197, 94, 0.06)';
        g.lineWidth = 1.4;
        g.setLineDash([5, 4]);
        g.beginPath(); g.arc(p.x, p.y, st.range * cell, 0, Math.PI * 2); g.fill(); g.stroke();
        g.setLineDash([]);
      }

      // Towers
      for (const tw of towers) {
        const p = gridToPx(tw.gx, tw.gy);
        drawTowerGlyph(tw, p.x, p.y);
      }

      // Enemies
      for (const e of enemies) drawEnemyGlyph(e);

      // Projectiles
      for (const pr of projectiles) {
        const p = gridToPx(pr.gx, pr.gy);
        g.fillStyle = pr.color;
        g.beginPath();
        g.arc(p.x, p.y, pr.type === 'mortar' ? 4.5 : 3, 0, Math.PI * 2);
        g.fill();
      }

      // Laser beams
      for (const b of beams) {
        const a = clamp(b.life / b.maxLife, 0, 1);
        g.save();
        g.strokeStyle = b.color;
        g.globalAlpha = a * 0.45;
        g.lineWidth = 5 + b.lv * 1.5;
        g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
        g.globalAlpha = a;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.8;
        g.stroke();
        g.restore();
      }

      // Shockwave rings
      for (const ef of effects) {
        const p = 1 - ef.life / ef.maxLife;
        g.save();
        g.strokeStyle = ef.color;
        g.globalAlpha = (1 - p) * 0.85;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(ef.x, ef.y, ef.r + (ef.maxR - ef.r) * p, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      g.restore(); // end map clip

      // Map tactical border frame
      g.strokeStyle = 'rgba(34, 197, 94, 0.5)';
      g.lineWidth = 1.5;
      g.strokeRect(ox, oy, mapW, mapH);

      // UI Overlays (Top Bar & Bottom Command Dock)
      hitRects = {};
      drawTopBar();
      drawBottomBar();

      if (gameState !== 'playing') {
        const bw = 310, bh = 136;
        const bx = (W - bw) * 0.5, by = (H - bh) * 0.5;
        g.fillStyle = 'rgba(10, 22, 34, 0.94)';
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = gameState === 'won' ? '#22c55e' : '#ef4444';
        g.lineWidth = 2;
        g.strokeRect(bx, by, bw, bh);
        g.textAlign = 'center';
        g.fillStyle = gameState === 'won' ? '#22c55e' : '#ef4444';
        g.font = '700 22px ui-monospace, "PingFang SC", monospace';
        g.fillText(gameState === 'won' ? '防线全面胜利!' : '指挥核心失守', W * 0.5, by + 42);
        g.fillStyle = '#cbd5e1';
        g.font = '13px ui-monospace, "PingFang SC", monospace';
        g.fillText(`击退波次 ${waveIdx}/${WAVES.length} · 总分 ${score}`, W * 0.5, by + 72);

        const rBtn = { x: W * 0.5 - 64, y: by + 88, w: 128, h: 32 };
        hitRects.replay = rBtn;
        g.fillStyle = '#22c55e';
        g.fillRect(rBtn.x, rBtn.y, rBtn.w, rBtn.h);
        g.fillStyle = '#0a1622';
        g.font = '700 13px "PingFang SC", sans-serif';
        g.fillText('重新部署', W * 0.5, rBtn.y + 21);
      }
    }

    function drawBtn(id, x, y, w, h, label, accent, filled = false) {
      hitRects[id] = { x, y, w, h };
      g.fillStyle = filled ? accent : 'rgba(15, 34, 52, 0.9)';
      g.fillRect(x, y, w, h);
      g.strokeStyle = accent;
      g.lineWidth = 1.4;
      g.strokeRect(x, y, w, h);
      g.fillStyle = filled ? '#0a1622' : accent;
      g.font = '700 12px ui-monospace, "PingFang SC", monospace';
      g.textAlign = 'center';
      g.fillText(label, x + w * 0.5, y + h * 0.63);
    }

    function drawTopBar() {
      g.fillStyle = '#07101a';
      g.fillRect(0, 0, W, topBarH);
      g.strokeStyle = 'rgba(34, 197, 94, 0.35)';
      g.beginPath(); g.moveTo(0, topBarH); g.lineTo(W, topBarH); g.stroke();

      g.textAlign = 'left';
      g.font = '700 13px ui-monospace, "PingFang SC", monospace';
      const wTxt = waveActive ? `WAVE ${waveIdx + 1}/${WAVES.length}` : (waveIdx < WAVES.length ? `下波 ${Math.ceil(waveCountdown)}s` : 'CLEAR');
      g.fillStyle = '#22c55e';
      g.fillText(`◈ ${wTxt}`, 16, 28);
      g.fillStyle = '#f59e0b';
      g.fillText(`CR ${credits}`, 138, 28);
      g.fillStyle = lives > 6 ? '#38bdf8' : '#ef4444';
      g.fillText(`HQ ${lives}/20`, 226, 28);
      g.fillStyle = '#94a3b8';
      if (W > 520) g.fillText(`SCORE ${score}`, 318, 28);

      // Right controls
      drawBtn('speed', W - 216, 10, 56, 26, `${speedMult}x`, '#38bdf8', speedMult === 2);
      const canCall = !waveActive && waveIdx < WAVES.length && gameState === 'playing';
      drawBtn('wave', W - 152, 10, 78, 26, canCall ? '提前出波' : '交战中', canCall ? '#f59e0b' : '#475569', canCall);
      drawBtn('reset', W - 66, 10, 52, 26, '重开', '#94a3b8', false);
    }

    function drawBottomBar() {
      const y = H - botBarH;
      g.fillStyle = '#07101a';
      g.fillRect(0, y, W, botBarH);
      g.strokeStyle = 'rgba(34, 197, 94, 0.35)';
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();

      const cardW = Math.min(118, Math.floor((W - 210) / 4));
      for (let i = 0; i < TOWER_LIST.length; i++) {
        const d = TOWER_LIST[i];
        const x = 14 + i * (cardW + 8);
        const cy = y + 10;
        const ch = botBarH - 20;
        hitRects['build_' + d.id] = { x, y: cy, w: cardW, h: ch };
        const isSel = selectedBuild === d.id && !selectedTower;
        const affordable = credits >= d.cost;

        g.fillStyle = isSel ? 'rgba(34, 197, 94, 0.16)' : '#0d1d2d';
        g.fillRect(x, cy, cardW, ch);
        g.strokeStyle = isSel ? d.color : (affordable ? 'rgba(148,163,184,0.35)' : 'rgba(239,68,68,0.35)');
        g.lineWidth = isSel ? 2 : 1;
        g.strokeRect(x, cy, cardW, ch);

        g.textAlign = 'left';
        g.fillStyle = d.color;
        g.font = '700 12px "PingFang SC", sans-serif';
        g.fillText(`[${d.key}] ${d.name}`, x + 7, cy + 19);
        g.fillStyle = affordable ? '#f59e0b' : '#ef4444';
        g.font = '700 11px ui-monospace, monospace';
        g.fillText(`¥${d.cost}`, x + 7, cy + 37);
        g.fillStyle = '#94a3b8';
        g.font = '10px "PingFang SC", sans-serif';
        g.fillText(d.desc, x + 7, cy + 54);
      }

      // Right inspection / upgrade box
      const panelX = Math.max(14 + 4 * (cardW + 8) + 4, W - 196);
      const panelW = W - panelX - 12;
      if (selectedTower && panelW >= 120) {
        const def = TOWER_DEFS[selectedTower.type];
        const st = towerStats(selectedTower);
        g.textAlign = 'left';
        g.fillStyle = def.color;
        g.font = '700 12px "PingFang SC", sans-serif';
        g.fillText(`${def.name} Lv.${selectedTower.level} · 伤${st.dmg}`, panelX, y + 24);
        const bw = Math.floor((panelW - 8) * 0.52);
        if (selectedTower.level < 3) {
          const ok = credits >= st.upgradeCost;
          drawBtn('upgrade', panelX, y + 36, bw, 32, `升级 ¥${st.upgradeCost}`, ok ? '#22c55e' : '#64748b', ok);
        } else {
          drawBtn('upgrade', panelX, y + 36, bw, 32, '已满级', '#f59e0b', false);
        }
        drawBtn('sell', panelX + bw + 6, y + 36, panelW - bw - 6, 32, `拆 +${st.sellValue}`, '#ef4444', false);
      } else if (panelW >= 120) {
        g.textAlign = 'left';
        g.fillStyle = '#64748b';
        g.font = '11px "PingFang SC", sans-serif';
        g.fillText('点击网格空地建造', panelX, y + 34);
        g.fillText('点击已建塔可升级/拆除', panelX, y + 54);
      }
    }

    function ptIn(p, r) {
      return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    }

    function onPointerMove(ev) {
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      const gx = Math.floor((x - ox) / cell);
      const gy = Math.floor((y - oy) / cell);
      hoverCell = (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) ? { gx, gy } : null;
    }

    function onPointerDown(ev) {
      const rect = canvas.getBoundingClientRect();
      const pt = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };

      if (ptIn(pt, hitRects.replay) || ptIn(pt, hitRects.reset)) { restart(); return; }
      if (ptIn(pt, hitRects.speed)) { speedMult = speedMult === 1 ? 2 : 1; ctx.audio.sfx('click', 'retro'); return; }
      if (ptIn(pt, hitRects.wave)) { startNextWave(true); return; }
      if (ptIn(pt, hitRects.upgrade)) { upgradeSelected(); return; }
      if (ptIn(pt, hitRects.sell)) { sellSelected(); return; }

      for (const d of TOWER_LIST) {
        if (ptIn(pt, hitRects['build_' + d.id])) {
          selectedBuild = d.id;
          selectedTower = null;
          ctx.audio.sfx('click', 'retro');
          return;
        }
      }

      if (gameState !== 'playing') return;
      const gx = Math.floor((pt.x - ox) / cell);
      const gy = Math.floor((pt.y - oy) / cell);
      if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) {
        const existing = towers.find((t) => t.gx === gx && t.gy === gy);
        if (existing) {
          selectedTower = existing === selectedTower ? null : existing;
          ctx.audio.sfx('click', 'retro');
        } else {
          selectedTower = null;
          buildTower(gx, gy);
        }
      }
    }

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === '1') { selectedBuild = 'pulse'; selectedTower = null; }
      if (e.key === '2') { selectedBuild = 'frost'; selectedTower = null; }
      if (e.key === '3') { selectedBuild = 'mortar'; selectedTower = null; }
      if (e.key === '4') { selectedBuild = 'laser'; selectedTower = null; }
      if (e.key === 'u' || e.key === 'U') upgradeSelected();
      if (e.key === 's' || e.key === 'S') sellSelected();
      if (e.key === 'Escape') selectedTower = null;
      if (e.key === ' ') {
        if (gameState !== 'playing') restart();
        else if (!waveActive) startNextWave(true);
        else speedMult = speedMult === 1 ? 2 : 1;
      }
    });

    ctx.onResize(updateLayout);

    function restart() {
      credits = 165;
      lives = 20;
      score = 0;
      waveIdx = 0;
      waveActive = false;
      waveCountdown = 5.0;
      speedMult = 1;
      gameState = 'playing';
      selectedBuild = 'pulse';
      selectedTower = null;
      towers = [];
      enemies = [];
      projectiles = [];
      beams = [];
      effects = [];
      spawnQueue = [];
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateLayout();
      updateHud();
    }

    restart();
    ctx.raf(render);

    return {
      restart,
      destroy() {},
    };
  },
};
