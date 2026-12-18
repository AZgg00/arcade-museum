// g051.js — ASCII终端肉鸽 (UNIX ASCII Roguelike)
// 经典绿黑UNIX终端风格：真回合制程序地牢、阴影视野、怪物生态、装备药水卷轴、5层终极古龙首领

export default {
  id: 'g051',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;
    const MAP_W = 44;
    const MAP_H = 22;
    const FOV_RADIUS = 7;

    const COLORS = {
      bg: '#070b07',
      green: '#4ade80',
      greenBright: '#86efac',
      greenDim: '#1b4d2b',
      greenFaint: '#0f2918',
      amber: '#facc15',
      red: '#f87171',
      cyan: '#38bdf8',
      purple: '#c084fc',
      white: '#ecfdf5',
    };

    const MONSTER_TYPES = [
      { ch: 'r', name: '地牢巨鼠', color: '#a3e635', minF: 1, hp: 7, atk: 2, def: 0, xp: 6, gold: 4, ai: 'chase' },
      { ch: 'g', name: '绿皮哥布林', color: '#4ade80', minF: 1, hp: 11, atk: 4, def: 1, xp: 10, gold: 7, ai: 'chase' },
      { ch: 's', name: '毒牙盲蛇', color: '#facc15', minF: 2, hp: 13, atk: 6, def: 1, xp: 15, gold: 10, ai: 'stalk' },
      { ch: 'o', name: '铁甲兽人', color: '#fb923c', minF: 2, hp: 22, atk: 7, def: 2, xp: 24, gold: 16, ai: 'chase' },
      { ch: 'W', name: '幽影终端灵', color: '#c084fc', minF: 3, hp: 20, atk: 9, def: 2, xp: 32, gold: 22, ai: 'ranged' },
      { ch: 'G', name: '石像傀儡', color: '#94a3b8', minF: 4, hp: 34, atk: 10, def: 4, xp: 45, gold: 30, ai: 'chase' },
    ];

    const WEAPONS = [
      { name: '生锈匕首', atk: 3 },
      { name: '精钢短剑', atk: 5 },
      { name: '终端光刃', atk: 8 },
      { name: '符文斩马刀', atk: 11 },
      { name: '根权限圣剑', atk: 15 },
    ];

    const ARMORS = [
      { name: '布衣', def: 0 },
      { name: '硬皮甲', def: 2 },
      { name: '锁子护甲', def: 4 },
      { name: '黑曜板甲', def: 6 },
      { name: '内核屏障', def: 8 },
    ];

    container.style.background = COLORS.bg;
    container.style.position = 'relative';
    container.style.overflow = 'hidden';

    const view = createHiDPICanvas(container);
    const c = view.ctx;

    let state = null;
    let flashTimer = 0;
    let flashColor = COLORS.green;
    let shakeTimer = 0;
    let floaters = [];
    let cursorBlink = 0;
    let gridMetrics = { ox: 0, oy: 0, cw: 14, ch: 20, fontSize: 16 };

    function randInt(a, b) {
      return a + Math.floor(Math.random() * (b - a + 1));
    }

    function addLog(msg, color = COLORS.green) {
      state.logs.unshift({ msg, color, turn: state.turn });
      if (state.logs.length > 4) state.logs.length = 4;
    }

    function addFloater(gx, gy, text, color) {
      floaters.push({ gx, gy, text, color, life: 0.75, maxLife: 0.75 });
    }

    function generateFloor(floor) {
      const tiles = Array.from({ length: MAP_H }, () => new Uint8Array(MAP_W)); // 0=wall, 1=floor, 2=stairs
      const seen = Array.from({ length: MAP_H }, () => new Uint8Array(MAP_W));
      const vis = Array.from({ length: MAP_H }, () => new Uint8Array(MAP_W));
      const rooms = [];

      const targetRooms = 9 + Math.min(3, floor);
      for (let attempt = 0; attempt < 90 && rooms.length < targetRooms; attempt++) {
        const rw = randInt(5, 10);
        const rh = randInt(4, 7);
        const rx = randInt(1, MAP_W - rw - 2);
        const ry = randInt(1, MAP_H - rh - 2);
        const overlaps = rooms.some(
          (r) => rx <= r.x + r.w + 1 && rx + rw + 1 >= r.x && ry <= r.y + r.h + 1 && ry + rh + 1 >= r.y
        );
        if (overlaps) continue;
        for (let y = ry; y < ry + rh; y++) {
          for (let x = rx; x < rx + rw; x++) tiles[y][x] = 1;
        }
        const room = { x: rx, y: ry, w: rw, h: rh, cx: Math.floor(rx + rw / 2), cy: Math.floor(ry + rh / 2) };
        if (rooms.length > 0) {
          const prev = rooms[rooms.length - 1];
          carveCorridor(tiles, prev.cx, prev.cy, room.cx, room.cy);
        }
        rooms.push(room);
      }

      // Extra loop corridor for tactical flanking
      if (rooms.length >= 4) {
        const a = rooms[0];
        const b = rooms[Math.floor(rooms.length / 2)];
        carveCorridor(tiles, a.cx, a.cy, b.cx, b.cy);
      }

      const startRoom = rooms[0];
      const endRoom = rooms[rooms.length - 1];
      tiles[endRoom.cy][endRoom.cx] = 2; // '>' stairs

      const monsters = [];
      const items = [];
      const occupied = new Set([`${startRoom.cx},${startRoom.cy}`, `${endRoom.cx},${endRoom.cy}`]);

      const pickOpenInRoom = (r) => {
        for (let k = 0; k < 25; k++) {
          const x = randInt(r.x, r.x + r.w - 1);
          const y = randInt(r.y, r.y + r.h - 1);
          const key = `${x},${y}`;
          if (tiles[y][x] === 1 && !occupied.has(key)) {
            occupied.add(key);
            return { x, y };
          }
        }
        return null;
      };

      // Spawn monsters
      const pool = MONSTER_TYPES.filter((m) => m.minF <= floor);
      for (let i = 1; i < rooms.length; i++) {
        const count = randInt(1, i === rooms.length - 1 ? 2 : 2 + Math.floor(floor / 3));
        for (let c0 = 0; c0 < count; c0++) {
          const pos = pickOpenInRoom(rooms[i]);
          if (!pos) continue;
          const tmpl = pool[randInt(0, pool.length - 1)];
          const scale = 1 + (floor - 1) * 0.16;
          monsters.push({
            x: pos.x,
            y: pos.y,
            ch: tmpl.ch,
            name: tmpl.name,
            color: tmpl.color,
            hp: Math.round(tmpl.hp * scale),
            maxHp: Math.round(tmpl.hp * scale),
            atk: Math.round(tmpl.atk * scale),
            def: tmpl.def + Math.floor((floor - 1) / 2),
            xp: tmpl.xp + floor * 3,
            gold: tmpl.gold + floor * 2,
            ai: tmpl.ai,
            alert: false,
            boss: false,
          });
        }
      }

      // Floor 5 Boss: ASCII Ancient Dragon
      if (floor === 5) {
        const pos = pickOpenInRoom(endRoom) || { x: endRoom.cx - 1, y: endRoom.cy };
        monsters.push({
          x: pos.x,
          y: pos.y,
          ch: 'D',
          name: '古龙·内核吞噬者',
          color: COLORS.red,
          hp: 95,
          maxHp: 95,
          atk: 15,
          def: 5,
          xp: 150,
          gold: 250,
          ai: 'boss',
          alert: false,
          boss: true,
        });
      }

      // Spawn items (potions, scrolls, gold, weapon/armor upgrade)
      for (let i = 0; i < rooms.length; i++) {
        if (i > 0 && Math.random() < 0.72) {
          const pos = pickOpenInRoom(rooms[i]);
          if (pos) {
            const r = Math.random();
            if (r < 0.42) items.push({ x: pos.x, y: pos.y, ch: '$', kind: 'gold', val: randInt(10, 22) * floor, color: COLORS.amber, name: '金币堆' });
            else if (r < 0.76) items.push({ x: pos.x, y: pos.y, ch: '!', kind: 'potion', color: COLORS.red, name: '生命药水' });
            else items.push({ x: pos.x, y: pos.y, ch: '?', kind: 'scroll', color: COLORS.cyan, name: '雷电清屏卷轴' });
          }
        }
      }
      // Guaranteed 1 weapon or armor upgrade per floor
      const gearRoom = rooms[Math.min(rooms.length - 1, randInt(1, Math.max(1, rooms.length - 1)))];
      const gearPos = pickOpenInRoom(gearRoom);
      if (gearPos) {
        const isWeapon = floor % 2 === 1;
        const tier = clamp(floor, 1, isWeapon ? WEAPONS.length - 1 : ARMORS.length - 1);
        items.push({
          x: gearPos.x,
          y: gearPos.y,
          ch: isWeapon ? '/' : '[',
          kind: isWeapon ? 'weapon' : 'armor',
          tier,
          color: COLORS.amber,
          name: isWeapon ? WEAPONS[tier].name : ARMORS[tier].name,
        });
      }

      return {
        tiles,
        seen,
        vis,
        monsters,
        items,
        start: { x: startRoom.cx, y: startRoom.cy },
        stairs: { x: endRoom.cx, y: endRoom.cy },
      };
    }

    function carveCorridor(tiles, x1, y1, x2, y2) {
      let x = x1;
      let y = y1;
      const horizFirst = Math.random() < 0.5;
      const stepX = () => {
        while (x !== x2) {
          tiles[y][x] = 1;
          x += x2 > x ? 1 : -1;
        }
        tiles[y][x] = 1;
      };
      const stepY = () => {
        while (y !== y2) {
          tiles[y][x] = 1;
          y += y2 > y ? 1 : -1;
        }
        tiles[y][x] = 1;
      };
      if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
    }

    function computeFOV() {
      const { vis, seen, tiles } = state.map;
      for (let y = 0; y < MAP_H; y++) vis[y].fill(0);
      const px = state.player.x;
      const py = state.player.y;
      vis[py][px] = 1;
      seen[py][px] = 1;

      const rays = 120;
      for (let i = 0; i < rays; i++) {
        const ang = (i / rays) * Math.PI * 2;
        const dx = Math.cos(ang) * 0.45;
        const dy = Math.sin(ang) * 0.45;
        let rx = px + 0.5;
        let ry = py + 0.5;
        for (let step = 0; step < FOV_RADIUS * 2.3; step++) {
          rx += dx;
          ry += dy;
          const tx = Math.floor(rx);
          const ty = Math.floor(ry);
          if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H) break;
          vis[ty][tx] = 1;
          seen[ty][tx] = 1;
          if (tiles[ty][tx] === 0) break;
        }
      }
    }

    function updateHud() {
      const p = state.player;
      const score = calcScore();
      ctx.setHudInfo(`B${state.floor}F · LV.${p.lvl} · HP ${p.hp}/${p.maxHp} · 攻击 ${p.atk + WEAPONS[p.weapon].atk} · 防御 ${p.def + ARMORS[p.armor].def} · 金币 ${p.gold}`);
      ctx.reportScore(score);
    }

    function calcScore() {
      const p = state.player;
      return p.gold + p.kills * 25 + (state.floor - 1) * 120 + (state.victory ? 500 : 0);
    }

    function initGame() {
      floaters = [];
      flashTimer = 0;
      shakeTimer = 0;
      state = {
        floor: 1,
        turn: 0,
        status: 'playing', // 'playing' | 'dead' | 'won'
        victory: false,
        endless: false,
        peacefulTurns: 0,
        logs: [],
        player: {
          x: 0,
          y: 0,
          hp: 32,
          maxHp: 32,
          atk: 3,
          def: 1,
          lvl: 1,
          xp: 0,
          nextXp: 20,
          gold: 0,
          kills: 0,
          potions: 2,
          scrolls: 1,
          weapon: 0,
          armor: 0,
        },
        map: null,
      };
      enterFloor(1, true);
      ctx.reportState('playing');
    }

    function enterFloor(floor, first = false) {
      state.floor = floor;
      state.map = generateFloor(floor);
      state.player.x = state.map.start.x;
      state.player.y = state.map.start.y;
      computeFOV();
      if (first) {
        addLog('UNIX ROGUE v5.1 已挂载：探入第5层击败古龙 [D]！', COLORS.amber);
        addLog('WASD/方向键移动攻击 · 空格等待 · H喝药水 · F放卷轴', COLORS.greenBright);
      } else {
        addLog(`你踏入地下第 ${floor} 层。${floor === 5 ? '警告：前方侦测到古龙 [D] 信号！' : '空气愈发阴冷……'}`, floor === 5 ? COLORS.red : COLORS.amber);
        ctx.audio.sfx('bell', 'retro');
      }
      updateHud();
    }

    function gainXp(amount) {
      const p = state.player;
      p.xp += amount;
      while (p.xp >= p.nextXp) {
        p.xp -= p.nextXp;
        p.lvl++;
        p.nextXp = Math.round(p.nextXp * 1.55);
        p.maxHp += 7;
        p.hp = Math.min(p.maxHp, p.hp + 12);
        p.atk += 2;
        if (p.lvl % 2 === 0) p.def += 1;
        addLog(`升级！达到 LV.${p.lvl} (生命上限+7 攻击+2)`, COLORS.amber);
        addFloater(p.x, p.y, 'LEVEL UP!', COLORS.amber);
        flashTimer = 0.22;
        flashColor = COLORS.amber;
        ctx.audio.sfx('win', 'retro');
      }
    }

    function attackMonster(m) {
      const p = state.player;
      const baseAtk = p.atk + WEAPONS[p.weapon].atk;
      const crit = Math.random() < 0.18;
      let dmg = Math.max(1, baseAtk + randInt(-1, 2) - m.def);
      if (crit) dmg = Math.round(dmg * 1.6);
      m.hp -= dmg;
      m.alert = true;
      addFloater(m.x, m.y, crit ? `-${dmg}!` : `-${dmg}`, crit ? COLORS.amber : COLORS.white);
      ctx.audio.sfx(crit ? 'slash' : 'hit', 'retro');

      if (m.hp <= 0) {
        state.map.monsters = state.map.monsters.filter((x) => x !== m);
        p.kills++;
        p.gold += m.gold;
        addLog(`击杀 ${m.name}！获得 ${m.xp} 经验、${m.gold} 金币。`, m.boss ? COLORS.amber : COLORS.greenBright);
        gainXp(m.xp);
        if (m.boss && !state.victory) {
          state.victory = true;
          state.status = 'won';
          addLog('系统公告：古龙已清除！按 [Enter] 继续无尽层，或 [R] 重开。', COLORS.amber);
          ctx.audio.sfx('win', 'retro');
          ctx.reportScore(calcScore());
          ctx.reportState('won');
        }
      } else {
        addLog(`${crit ? '暴击！' : ''}你用${WEAPONS[p.weapon].name}命中 ${m.name} (-${dmg} HP)`, crit ? COLORS.amber : COLORS.green);
      }
    }

    function pickupAt(x, y) {
      const idx = state.map.items.findIndex((it) => it.x === x && it.y === y);
      if (idx === -1) return;
      const it = state.map.items.splice(idx, 1)[0];
      const p = state.player;
      if (it.kind === 'gold') {
        p.gold += it.val;
        addLog(`拾取 ${it.val} 枚金币。`, COLORS.amber);
        addFloater(x, y, `+$${it.val}`, COLORS.amber);
        ctx.audio.sfx('coin', 'retro');
      } else if (it.kind === 'potion') {
        p.potions++;
        addLog(`获得 生命药水！(现有 ${p.potions} 瓶，按 H 饮用)`, COLORS.red);
        addFloater(x, y, '+药水', COLORS.red);
        ctx.audio.sfx('score', 'retro');
      } else if (it.kind === 'scroll') {
        p.scrolls++;
        addLog(`获得 雷电清屏卷轴！(现有 ${p.scrolls} 张，按 F 施放)`, COLORS.cyan);
        addFloater(x, y, '+卷轴', COLORS.cyan);
        ctx.audio.sfx('score', 'retro');
      } else if (it.kind === 'weapon') {
        if (it.tier > p.weapon) {
          p.weapon = it.tier;
          addLog(`装备新武器：${it.name} (攻击 +${WEAPONS[it.tier].atk})！`, COLORS.amber);
          addFloater(x, y, it.name, COLORS.amber);
          ctx.audio.sfx('bell', 'retro');
        } else {
          p.gold += 25;
          addLog(`分解多余武器，获得 25 金币。`, COLORS.amber);
        }
      } else if (it.kind === 'armor') {
        if (it.tier > p.armor) {
          p.armor = it.tier;
          addLog(`换上新防具：${it.name} (防御 +${ARMORS[it.tier].def})！`, COLORS.amber);
          addFloater(x, y, it.name, COLORS.amber);
          ctx.audio.sfx('bell', 'retro');
        } else {
          p.gold += 25;
          addLog(`分解多余防具，获得 25 金币。`, COLORS.amber);
        }
      }
    }

    function usePotion() {
      if (state.status !== 'playing') return;
      const p = state.player;
      if (p.potions <= 0) {
        addLog('背包中没有生命药水。', COLORS.red);
        ctx.audio.sfx('error', 'retro');
        return;
      }
      if (p.hp >= p.maxHp) {
        addLog('生命值已满，无需饮用药水。', COLORS.green);
        return;
      }
      p.potions--;
      const heal = Math.max(12, Math.round(p.maxHp * 0.48));
      p.hp = Math.min(p.maxHp, p.hp + heal);
      addLog(`饮下生命药水，恢复 ${heal} 点生命！`, COLORS.greenBright);
      addFloater(p.x, p.y, `+${heal}`, COLORS.greenBright);
      flashTimer = 0.16;
      flashColor = COLORS.green;
      ctx.audio.sfx('score', 'retro');
      endPlayerTurn();
    }

    function useScroll() {
      if (state.status !== 'playing') return;
      const p = state.player;
      if (p.scrolls <= 0) {
        addLog('没有可用的雷电卷轴。', COLORS.red);
        ctx.audio.sfx('error', 'retro');
        return;
      }
      p.scrolls--;
      const dmg = 14 + p.lvl * 4;
      let hitCount = 0;
      const targets = state.map.monsters.filter((m) => state.map.vis[m.y][m.x] === 1);
      for (const m of targets) {
        hitCount++;
        m.hp -= dmg;
        m.alert = true;
        addFloater(m.x, m.y, `⚡-${dmg}`, COLORS.cyan);
        if (m.hp <= 0) {
          state.map.monsters = state.map.monsters.filter((x) => x !== m);
          p.kills++;
          p.gold += m.gold;
          gainXp(m.xp);
          if (m.boss && !state.victory) {
            state.victory = true;
            state.status = 'won';
            ctx.reportState('won');
          }
        }
      }
      flashTimer = 0.25;
      flashColor = COLORS.cyan;
      shakeTimer = 0.2;
      ctx.audio.sfx('laser', 'retro');
      addLog(hitCount > 0 ? `念动雷电卷轴！电弧重创视野内 ${hitCount} 个敌人 (-${dmg})！` : '电弧闪耀，但视野内没有敌人。', COLORS.cyan);
      endPlayerTurn();
    }

    function stepPlayer(dx, dy) {
      if (state.status !== 'playing') return;
      const p = state.player;
      if (dx === 0 && dy === 0) {
        addLog('你屏息静候了一回合……', COLORS.greenDim);
        ctx.audio.sfx('click', 'retro');
        endPlayerTurn();
        return;
      }
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) return;

      const target = state.map.monsters.find((m) => m.x === nx && m.y === ny);
      if (target) {
        attackMonster(target);
        if (state.status === 'playing') endPlayerTurn();
        else updateHud();
        return;
      }

      if (state.map.tiles[ny][nx] === 0) {
        ctx.audio.sfx('click', 'retro');
        return;
      }

      p.x = nx;
      p.y = ny;
      ctx.audio.playTone(170, 0.03, 'triangle', 0.08, 120);
      pickupAt(nx, ny);

      if (state.map.tiles[ny][nx] === 2) {
        const bossAlive = state.map.monsters.some((m) => m.boss);
        if (bossAlive) {
          addLog('阶梯被古龙的根权限锁住！必须先击败 [D]！', COLORS.red);
        } else {
          enterFloor(state.floor + 1);
          return;
        }
      }
      endPlayerTurn();
    }

    function endPlayerTurn() {
      state.turn++;
      computeFOV();

      const p = state.player;
      const visibleMonsters = state.map.monsters.filter((m) => state.map.vis[m.y][m.x] === 1);
      if (visibleMonsters.length === 0) {
        state.peacefulTurns++;
        if (state.peacefulTurns >= 7 && p.hp < p.maxHp) {
          p.hp++;
          state.peacefulTurns = 0;
        }
      } else {
        state.peacefulTurns = 0;
      }

      // Monster turns
      for (const m of state.map.monsters) {
        const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
        if (state.map.vis[m.y][m.x] === 1 && d <= 8) m.alert = true;
        if (!m.alert) continue;

        if (d === 1) {
          const totalDef = p.def + ARMORS[p.armor].def;
          const dmg = Math.max(1, m.atk + randInt(-1, 1) - totalDef);
          p.hp = Math.max(0, p.hp - dmg);
          addLog(`${m.name} 攻击了你 (-${dmg} HP)！`, COLORS.red);
          addFloater(p.x, p.y, `-${dmg}`, COLORS.red);
          flashTimer = 0.14;
          flashColor = COLORS.red;
          shakeTimer = 0.14;
          ctx.audio.sfx('hit', 'retro');
          if (p.hp <= 0) {
            state.status = 'dead';
            addLog(`SEGMENTATION FAULT：你在地下第 ${state.floor} 层阵亡。按 R 重启终端。`, COLORS.red);
            ctx.audio.sfx('lose', 'retro');
            ctx.reportScore(calcScore());
            ctx.reportState('gameover');
            break;
          }
          continue;
        }

        // Ranged Wraith / Boss fire breath every few turns when in line
        if ((m.ai === 'ranged' || m.ai === 'boss') && state.map.vis[m.y][m.x] === 1 && d <= 4 && Math.random() < 0.35) {
          const totalDef = p.def + ARMORS[p.armor].def;
          const dmg = Math.max(1, Math.round(m.atk * 0.85) - Math.floor(totalDef * 0.5));
          p.hp = Math.max(0, p.hp - dmg);
          addLog(`${m.name} 释放能量射线 (-${dmg} HP)！`, COLORS.purple);
          addFloater(p.x, p.y, `-${dmg}`, COLORS.purple);
          flashTimer = 0.14;
          flashColor = COLORS.purple;
          ctx.audio.sfx('laser', 'retro');
          if (p.hp <= 0) {
            state.status = 'dead';
            addLog(`内核崩溃：你倒在了第 ${state.floor} 层。按 R 重启。`, COLORS.red);
            ctx.audio.sfx('lose', 'retro');
            ctx.reportScore(calcScore());
            ctx.reportState('gameover');
            break;
          }
          continue;
        }

        // Greedy step towards player with fallback axis
        const stepOpts = [];
        const sx = Math.sign(p.x - m.x);
        const sy = Math.sign(p.y - m.y);
        if (Math.abs(p.x - m.x) >= Math.abs(p.y - m.y)) {
          if (sx) stepOpts.push([sx, 0]);
          if (sy) stepOpts.push([0, sy]);
        } else {
          if (sy) stepOpts.push([0, sy]);
          if (sx) stepOpts.push([sx, 0]);
        }
        for (const [ox, oy] of stepOpts) {
          const tx = m.x + ox;
          const ty = m.y + oy;
          if (
            tx > 0 && tx < MAP_W - 1 && ty > 0 && ty < MAP_H - 1 &&
            state.map.tiles[ty][tx] !== 0 &&
            !(tx === p.x && ty === p.y) &&
            !state.map.monsters.some((other) => other !== m && other.x === tx && other.y === ty)
          ) {
            m.x = tx;
            m.y = ty;
            break;
          }
        }
      }
      computeFOV();
      updateHud();
    }

    function render(dt, t) {
      const w = view.w;
      const h = view.h;
      cursorBlink = t;
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].life -= dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }

      ctx.styles.drawCRT(c, w, h, '#08180c', 'rgba(74, 222, 128, 0.045)');

      c.save();
      if (shakeTimer > 0) {
        c.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      }

      const topH = 44;
      const botH = 82;
      const padX = 16;
      const availW = w - padX * 2;
      const availH = h - topH - botH;
      const cw = Math.max(8, Math.floor(Math.min(availW / MAP_W, availH / MAP_H * 0.64)));
      const ch = Math.max(12, Math.floor(Math.min(availH / MAP_H, cw * 1.55)));
      const fontSize = clamp(Math.floor(ch * 0.9), 11, 22);
      const ox = Math.floor((w - cw * MAP_W) / 2);
      const oy = Math.floor(topH + (availH - ch * MAP_H) / 2);
      gridMetrics = { ox, oy, cw, ch, fontSize };

      // Terminal outer bezel border
      c.strokeStyle = 'rgba(74, 222, 128, 0.35)';
      c.lineWidth = 1.5;
      c.strokeRect(ox - 8, oy - 6, cw * MAP_W + 16, ch * MAP_H + 12);

      // Top UNIX header bar
      const p = state.player;
      c.fillStyle = 'rgba(7, 18, 9, 0.9)';
      c.fillRect(0, 0, w, topH - 4);
      c.strokeStyle = 'rgba(74, 222, 128, 0.25)';
      c.beginPath();
      c.moveTo(0, topH - 4);
      c.lineTo(w, topH - 4);
      c.stroke();

      c.font = `bold ${clamp(Math.floor(w / 58), 11, 14)}px ui-monospace, Menlo, Consolas, monospace`;
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = COLORS.green;
      c.fillText(`root@dungeon:~/B${state.floor}F$`, 14, 15);

      // HP bar in ASCII blocks
      const hpRatio = clamp(p.hp / p.maxHp, 0, 1);
      const bars = Math.round(hpRatio * 10);
      const hpStr = `[${'█'.repeat(bars)}${'·'.repeat(10 - bars)}] ${p.hp}/${p.maxHp}`;
      c.fillStyle = hpRatio <= 0.3 ? COLORS.red : COLORS.greenBright;
      c.fillText(`HP ${hpStr}`, 14, 31);

      c.textAlign = 'right';
      c.fillStyle = COLORS.amber;
      c.fillText(`LV.${p.lvl} (${p.xp}/${p.nextXp})  攻:${p.atk + WEAPONS[p.weapon].atk} 防:${p.def + ARMORS[p.armor].def}  $:${p.gold}`, w - 14, 15);
      c.fillStyle = COLORS.cyan;
      c.fillText(`[H]药水:${p.potions}  [F]雷电卷:${p.scrolls}  [空格]等待  [${WEAPONS[p.weapon].name}/${ARMORS[p.armor].name}]`, w - 14, 31);

      // Map ASCII rendering
      c.font = `bold ${fontSize}px ui-monospace, Menlo, Consolas, monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      const { tiles, seen, vis, monsters, items } = state.map;
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          if (!seen[y][x]) continue;
          const isVis = vis[y][x] === 1;
          const tile = tiles[y][x];
          const px = ox + x * cw + cw * 0.5;
          const py = oy + y * ch + ch * 0.5;

          if (tile === 0) {
            c.fillStyle = isVis ? '#2d7a46' : COLORS.greenFaint;
            c.fillText('#', px, py);
          } else if (tile === 2) {
            c.fillStyle = isVis ? COLORS.amber : '#6b5b1a';
            if (isVis) {
              c.shadowColor = COLORS.amber;
              c.shadowBlur = 8;
            }
            c.fillText('>', px, py);
            c.shadowBlur = 0;
          } else {
            c.fillStyle = isVis ? '#1e5c31' : '#0b1e11';
            c.fillText('·', px, py);
          }
        }
      }

      // Items
      for (const it of items) {
        if (!seen[it.y][it.x]) continue;
        const isVis = vis[it.y][it.x] === 1;
        const px = ox + it.x * cw + cw * 0.5;
        const py = oy + it.y * ch + ch * 0.5;
        c.fillStyle = isVis ? it.color : COLORS.greenDim;
        if (isVis) {
          c.shadowColor = it.color;
          c.shadowBlur = 6;
        }
        c.fillText(it.ch, px, py);
        c.shadowBlur = 0;
      }

      // Monsters (only when currently visible)
      for (const m of monsters) {
        if (!vis[m.y][m.x]) continue;
        const px = ox + m.x * cw + cw * 0.5;
        const py = oy + m.y * ch + ch * 0.5;
        c.fillStyle = m.color;
        c.shadowColor = m.color;
        c.shadowBlur = m.boss ? 12 : 6;
        c.fillText(m.ch, px, py);
        c.shadowBlur = 0;
        // Tiny HP bar for damaged monsters or boss
        if (m.hp < m.maxHp || m.boss) {
          const bw = cw * 0.9;
          c.fillStyle = 'rgba(0,0,0,0.7)';
          c.fillRect(px - bw / 2, py - ch * 0.55, bw, 3);
          c.fillStyle = m.boss ? COLORS.red : COLORS.amber;
          c.fillRect(px - bw / 2, py - ch * 0.55, bw * clamp(m.hp / m.maxHp, 0, 1), 3);
        }
      }

      // Player '@'
      const ppx = ox + p.x * cw + cw * 0.5;
      const ppy = oy + p.y * ch + ch * 0.5;
      c.fillStyle = COLORS.amber;
      c.shadowColor = COLORS.amber;
      c.shadowBlur = 12;
      c.fillText('@', ppx, ppy);
      c.shadowBlur = 0;

      // Floating combat texts
      c.font = `bold ${Math.max(11, fontSize - 2)}px ui-monospace, monospace`;
      for (const fl of floaters) {
        const alpha = clamp(fl.life / fl.maxLife, 0, 1);
        const rise = (1 - alpha) * 18;
        c.globalAlpha = alpha;
        c.fillStyle = fl.color;
        c.fillText(fl.text, ox + fl.gx * cw + cw * 0.5, oy + fl.gy * ch - rise);
      }
      c.globalAlpha = 1;

      // Bottom UNIX terminal log console
      const logY = h - botH + 4;
      c.fillStyle = 'rgba(5, 13, 7, 0.92)';
      c.fillRect(0, logY, w, botH);
      c.strokeStyle = 'rgba(74, 222, 128, 0.25)';
      c.beginPath();
      c.moveTo(0, logY);
      c.lineTo(w, logY);
      c.stroke();

      c.textAlign = 'left';
      c.font = `${clamp(Math.floor(w / 62), 11, 13)}px ui-monospace, Menlo, monospace`;
      state.logs.forEach((entry, idx) => {
        c.globalAlpha = 1 - idx * 0.2;
        c.fillStyle = entry.color;
        const prefix = idx === 0 ? '> ' : '  ';
        c.fillText(`${prefix}${entry.msg}`, 14, logY + 15 + idx * 16);
      });
      c.globalAlpha = 1;

      // Blinking UNIX cursor prompt at bottom right
      if (Math.floor(cursorBlink * 2.2) % 2 === 0) {
        c.fillStyle = COLORS.green;
        c.fillRect(w - 22, h - 18, 8, 12);
      }

      // Flash tint
      if (flashTimer > 0) {
        c.fillStyle = flashColor;
        c.globalAlpha = flashTimer * 0.35;
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 1;
      }

      // Modal overlay on Death or Victory
      if (state.status !== 'playing') {
        c.fillStyle = 'rgba(4, 10, 5, 0.82)';
        c.fillRect(w * 0.18, h * 0.3, w * 0.64, h * 0.36);
        c.strokeStyle = state.status === 'won' ? COLORS.amber : COLORS.red;
        c.lineWidth = 2;
        c.strokeRect(w * 0.18, h * 0.3, w * 0.64, h * 0.36);

        c.textAlign = 'center';
        c.font = 'bold 22px ui-monospace, monospace';
        c.fillStyle = state.status === 'won' ? COLORS.amber : COLORS.red;
        c.fillText(state.status === 'won' ? '=== 地牢通关：古龙已伏诛 ===' : '=== KERNEL PANIC · 冒险终止 ===', w / 2, h * 0.39);

        c.font = '14px ui-monospace, monospace';
        c.fillStyle = COLORS.greenBright;
        c.fillText(`抵达深度: B${state.floor}F   等级: LV.${p.lvl}   击杀: ${p.kills}   得分: ${calcScore()}`, w / 2, h * 0.48);

        c.fillStyle = COLORS.amber;
        c.fillText(
          state.status === 'won' ? '[Enter] 继续挑战无尽深渊   |   [R] 重新开始' : '按 [R] 或 [Enter] 重新生成地牢',
          w / 2,
          h * 0.58
        );
      }

      c.restore();
    }

    const onKey = (e) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) {
        e.preventDefault();
      }
      if (state.status === 'dead') {
        if (k === 'r' || k === 'R' || k === 'Enter') initGame();
        return;
      }
      if (state.status === 'won') {
        if (k === 'Enter') {
          state.status = 'playing';
          state.endless = true;
          addLog('已解锁无尽终端深渊！踏上 [>] 前往 B6F。', COLORS.amber);
          return;
        }
        if (k === 'r' || k === 'R') {
          initGame();
          return;
        }
        return;
      }

      if (k === 'ArrowUp' || k === 'w' || k === 'W') stepPlayer(0, -1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') stepPlayer(0, 1);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') stepPlayer(-1, 0);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') stepPlayer(1, 0);
      else if (k === ' ' || k === '.') stepPlayer(0, 0);
      else if (k === 'h' || k === 'H') usePotion();
      else if (k === 'f' || k === 'F') useScroll();
      else if (k === 'r' || k === 'R') initGame();
    };

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (state.status !== 'playing') {
        initGame();
        return;
      }
      const gx = Math.floor((mx - gridMetrics.ox) / gridMetrics.cw);
      const gy = Math.floor((my - gridMetrics.oy) / gridMetrics.ch);
      const dx = gx - state.player.x;
      const dy = gy - state.player.y;
      if (dx === 0 && dy === 0) {
        stepPlayer(0, 0);
      } else if (Math.abs(dx) >= Math.abs(dy)) {
        stepPlayer(Math.sign(dx), 0);
      } else {
        stepPlayer(0, Math.sign(dy));
      }
    };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));
    ctx.onKey(onKey);
    ctx.onResize(() => {
      const s = view.resize();
      view.w = s.w;
      view.h = s.h;
    });

    initGame();
    ctx.raf(render);

    return {
      restart() {
        initGame();
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
