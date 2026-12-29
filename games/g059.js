// g059 - 极光冰窟滑行 (Aurora Ice Slide Cave)
// Visual Style: 极光冰晶几何 (自然与水彩) | Palette: #0c192c, #5eead4, #a78bfa

export default {
  id: 'g059',
  mount(container, ctx) {
    const { clamp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    // 12 BFS-verified Aurora Ice Caves with exact optimal par counts
    const CAVES = [
      {
        name: '冰窟 01 · 初涉冰镜',
        hint: '滑向岩柱借力停步，抵达极光出口',
        par: 5,
        map: [
          '###########',
          '#..#...#..#',
          '#........##',
          '#........E#',
          '#.###..#..#',
          '#.P#......#',
          '#.#.....#.#',
          '###########',
        ],
      },
      {
        name: '冰窟 02 · 霜柱回廊',
        hint: '利用角落岩柱折返，寻找最短滑行路径',
        par: 6,
        map: [
          '###########',
          '##.#..#...#',
          '#....#....#',
          '#..#...#..#',
          '#.........#',
          '#P...#.#..#',
          '###..#.#.E#',
          '###########',
        ],
      },
      {
        name: '冰窟 03 · 寒晶迷谷',
        hint: '贴壁滑行后再向腹地切入',
        par: 7,
        map: [
          '############',
          '###..#...#.#',
          '##.......#.#',
          '#.......#..#',
          '##.........#',
          '#.#.#....E.#',
          '##P...#....#',
          '#...#...#..#',
          '############',
        ],
      },
      {
        name: '冰窟 04 · 棱石交错',
        hint: '连续折线滑行穿过冰柱阵',
        par: 8,
        map: [
          '############',
          '#..#...#...#',
          '#.....#....#',
          '#P#......###',
          '##........##',
          '#..#....#..#',
          '#....#...E##',
          '#.....##.#.#',
          '############',
        ],
      },
      {
        name: '冰窟 05 · 软雪驻足',
        hint: '白色雪堆可让你在冰面中央稳稳停下',
        par: 7,
        map: [
          '############',
          '#P......#..#',
          '##.........#',
          '#........#.#',
          '#......#S.##',
          '#..##..#...#',
          '###.S.....E#',
          '#...##...#.#',
          '############',
        ],
      },
      {
        name: '冰窟 06 · 雪原双枢',
        hint: '善用两处雪堆作为转向支点',
        par: 10,
        map: [
          '############',
          '#..##.....E#',
          '#....###..##',
          '#..S.......#',
          '#.........##',
          '#P....#....#',
          '#..#.#.#S.##',
          '#..#.....#.#',
          '############',
        ],
      },
      {
        name: '冰窟 07 · 雾雪深渊',
        hint: '三座雪堆串联起隐秘通道',
        par: 9,
        map: [
          '############',
          '#..#.......#',
          '#.S..S#....#',
          '#P.###...E.#',
          '##..##.....#',
          '##.#.....###',
          '#...#..S...#',
          '#.....##...#',
          '############',
        ],
      },
      {
        name: '冰窟 08 · 晶钮解封',
        hint: '滑过紫色晶钮，开启通往出口的封印冰门',
        par: 9,
        map: [
          '############',
          '#..........#',
          '#P......#..#',
          '#.#.....####',
          '#...####.GE#',
          '#.....B...##',
          '#......#...#',
          '#..#.#.#..##',
          '############',
        ],
      },
      {
        name: '冰窟 09 · 霜门雪径',
        hint: '借助雪堆触碰高处晶钮再折返冰门',
        par: 12,
        map: [
          '############',
          '#.#.#...S#.#',
          '#..S......B#',
          '#.#.#.##..##',
          '#...#....GE#',
          '#..#.....###',
          '##...#.....#',
          '#.P.....#.##',
          '############',
        ],
      },
      {
        name: '冰窟 10 · 极光双镜',
        hint: '滑入极光传送镜后会保持方向从另一侧穿出',
        par: 9,
        map: [
          '############',
          '#..#.#.....#',
          '#........#.#',
          '#...#.#..E1#',
          '#.P.#......#',
          '#........###',
          '#....#..##.#',
          '#....#...2##',
          '############',
        ],
      },
      {
        name: '冰窟 11 · 镜雪回环',
        hint: '双镜跃迁与雪堆停驻配合突破冰墙',
        par: 9,
        map: [
          '############',
          '#.#.1#..#..#',
          '##...S#..#.#',
          '#.#...##..E#',
          '#S........##',
          '#..........#',
          '###...2....#',
          '##P.#......#',
          '############',
        ],
      },
      {
        name: '冰窟 12 · 极光圣殿',
        hint: '终极冰窟：统筹晶钮、双镜与雪堆抵达圣光出口',
        par: 14,
        map: [
          '############',
          '#P.....#..##',
          '#..#.#.#2..#',
          '###B...#..##',
          '#....#.1.GE#',
          '#.#....#.###',
          '#.......S..#',
          '##.#..#..S.#',
          '############',
        ],
      },
    ];

    const completed = new Array(CAVES.length).fill(0); // stars 0..3 per cave
    let caveIdx = 0;
    let grid = [];
    let rows = 8;
    let cols = 11;
    let portal1 = null;
    let portal2 = null;

    let pr = 0;
    let pc = 0;
    let vx = 0;
    let vy = 0;
    let gateOpen = false;
    let moves = 0;
    let undoStack = [];
    let animQueue = [];
    let currentSeg = null;
    let wonCave = false;
    let allWon = false;
    let clearTimer = 0;
    let shake = 0;

    let particles = [];
    let trail = [];
    const snowMotes = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.2,
      sp: 0.015 + Math.random() * 0.03,
      sway: Math.random() * Math.PI * 2,
    }));

    function computeScore() {
      let s = 0;
      for (const st of completed) {
        if (st > 0) s += 200 + st * 100;
      }
      return s;
    }

    function loadCave(idx) {
      caveIdx = clamp(idx, 0, CAVES.length - 1);
      const def = CAVES[caveIdx];
      grid = def.map.map((r) => r.split(''));
      rows = grid.length;
      cols = grid[0].length;
      portal1 = null;
      portal2 = null;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ch = grid[r][c];
          if (ch === 'P') { pr = r; pc = c; }
          else if (ch === '1') portal1 = [r, c];
          else if (ch === '2') portal2 = [r, c];
        }
      }
      vx = pc + 0.5;
      vy = pr + 0.5;
      gateOpen = false;
      moves = 0;
      undoStack = [];
      animQueue = [];
      currentSeg = null;
      wonCave = false;
      clearTimer = 0;
      trail = [];
      updateHud();
    }

    function updateHud() {
      const cleared = completed.filter((s) => s > 0).length;
      const par = CAVES[caveIdx].par;
      ctx.setHudInfo(`冰窟 ${caveIdx + 1}/12 · 步数 ${moves} (三星 ≤${par}) · 已通关 ${cleared}/12`);
    }

    function spawnIceBurst(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.4 + Math.random() * 4.2;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.55, max: 0.55, color, size: 2 + Math.random() * 3 });
      }
    }

    function attemptSlide(dr, dc) {
      if (wonCave || currentSeg || animQueue.length > 0) return;

      let cr = pr;
      let cc = pc;
      let open = gateOpen;
      let moved = false;
      const segments = [];
      let segStartR = cr;
      let segStartC = cc;
      let stepGuard = 0;

      while (stepGuard++ < 60) {
        const nr = cr + dr;
        const nc = cc + dc;
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) break;
        const ch = grid[nr][nc];
        if (ch === '#' || (ch === 'G' && !open)) break;

        cr = nr;
        cc = nc;
        moved = true;

        if (ch === 'B' && !open) {
          open = true;
          segments.push({ x0: segStartC + 0.5, y0: segStartR + 0.5, x1: cc + 0.5, y1: cr + 0.5, onReach: 'button' });
          segStartR = cr;
          segStartC = cc;
        }
        if (ch === 'E') {
          segments.push({ x0: segStartC + 0.5, y0: segStartR + 0.5, x1: cc + 0.5, y1: cr + 0.5, onReach: 'exit' });
          segStartR = cr;
          segStartC = cc;
          break;
        }
        if (ch === 'S') {
          segments.push({ x0: segStartC + 0.5, y0: segStartR + 0.5, x1: cc + 0.5, y1: cr + 0.5, onReach: 'snow' });
          segStartR = cr;
          segStartC = cc;
          break;
        }
        if (ch === '1' && portal2) {
          segments.push({ x0: segStartC + 0.5, y0: segStartR + 0.5, x1: cc + 0.5, y1: cr + 0.5, onReach: 'warp', warpTo: [portal2[1] + 0.5, portal2[0] + 0.5] });
          cr = portal2[0];
          cc = portal2[1];
          segStartR = cr;
          segStartC = cc;
        } else if (ch === '2' && portal1) {
          segments.push({ x0: segStartC + 0.5, y0: segStartR + 0.5, x1: cc + 0.5, y1: cr + 0.5, onReach: 'warp', warpTo: [portal1[1] + 0.5, portal1[0] + 0.5] });
          cr = portal1[0];
          cc = portal1[1];
          segStartR = cr;
          segStartC = cc;
        }
      }

      if (!moved) {
        shake = 0.08;
        ctx.audio.playTone(180, 0.06, 'sine', 0.12, 130);
        return;
      }

      if (segStartR !== cr || segStartC !== cc) {
        segments.push({ x0: segStartC + 0.5, y0: segStartR + 0.5, x1: cc + 0.5, y1: cr + 0.5, onReach: 'wall' });
      }

      undoStack.push({ r: pr, c: pc, gateOpen, moves });
      pr = cr;
      pc = cc;
      moves++;
      animQueue = segments;
      ctx.audio.playTone(460, 0.09, 'sine', 0.14, 620);
      updateHud();
    }

    function undoMove() {
      if (wonCave || currentSeg || animQueue.length > 0 || undoStack.length === 0) return;
      const snap = undoStack.pop();
      pr = snap.r;
      pc = snap.c;
      vx = pc + 0.5;
      vy = pr + 0.5;
      gateOpen = snap.gateOpen;
      moves = snap.moves;
      trail = [];
      ctx.audio.sfx('click', 'ink');
      updateHud();
    }

    function finishCave() {
      wonCave = true;
      clearTimer = 1.65;
      const par = CAVES[caveIdx].par;
      const stars = moves <= par ? 3 : moves <= par + 2 ? 2 : 1;
      if (stars > completed[caveIdx]) completed[caveIdx] = stars;
      ctx.reportScore(computeScore());
      spawnIceBurst(vx, vy, '#5eead4', 24);
      spawnIceBurst(vx, vy, '#a78bfa', 18);
      ctx.audio.sfx('win', 'default');

      if (completed.every((s) => s > 0) && !allWon) {
        allWon = true;
        ctx.reportState('won');
      }
      updateHud();
    }

    function update(dt) {
      shake = Math.max(0, shake - dt * 1.4);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt * 2.4;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      if (wonCave) {
        clearTimer -= dt;
        if (clearTimer <= 0 && caveIdx + 1 < CAVES.length) {
          loadCave(caveIdx + 1);
        }
        return;
      }

      if (!currentSeg && animQueue.length > 0) {
        currentSeg = animQueue.shift();
        const segLen = Math.hypot(currentSeg.x1 - currentSeg.x0, currentSeg.y1 - currentSeg.y0);
        currentSeg.t = 0;
        currentSeg.dur = Math.max(0.04, segLen / 17.5);
      }

      if (currentSeg) {
        currentSeg.t += dt / currentSeg.dur;
        const k = clamp(currentSeg.t, 0, 1);
        vx = currentSeg.x0 + (currentSeg.x1 - currentSeg.x0) * k;
        vy = currentSeg.y0 + (currentSeg.y1 - currentSeg.y0) * k;
        trail.push({ x: vx, y: vy, life: 1 });

        if (currentSeg.t >= 1) {
          const ev = currentSeg.onReach;
          if (ev === 'button') {
            gateOpen = true;
            spawnIceBurst(vx, vy, '#a78bfa', 16);
            ctx.audio.sfx('bell', 'default');
          } else if (ev === 'warp') {
            spawnIceBurst(vx, vy, '#a78bfa', 14);
            vx = currentSeg.warpTo[0];
            vy = currentSeg.warpTo[1];
            spawnIceBurst(vx, vy, '#5eead4', 14);
            ctx.audio.playTone(620, 0.14, 'sine', 0.18, 980);
          } else if (ev === 'snow') {
            spawnIceBurst(vx, vy, '#e0f2fe', 10);
            ctx.audio.playNoise(0.06, 0.14, 1200, 4500);
          } else if (ev === 'wall') {
            shake = 0.12;
            spawnIceBurst(vx, vy, '#5eead4', 9);
            ctx.audio.playTone(760, 0.06, 'triangle', 0.15, 420);
          } else if (ev === 'exit') {
            finishCave();
          }
          currentSeg = null;
        }
      }
    }

    function drawAuroraBackdrop(t) {
      // Deep arctic twilight gradient
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#071020');
      sky.addColorStop(0.5, '#0c192c');
      sky.addColorStop(1, '#122640');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);

      // Swaying translucent watercolor aurora curtains
      const ribbons = [
        { yBase: H * 0.2, amp: 28, freq: 0.0055, speed: 0.7, col1: 'rgba(94, 234, 212, 0.17)', col2: 'rgba(94, 234, 212, 0)' },
        { yBase: H * 0.34, amp: 36, freq: 0.0042, speed: -0.55, col1: 'rgba(167, 139, 250, 0.15)', col2: 'rgba(167, 139, 250, 0)' },
        { yBase: H * 0.14, amp: 20, freq: 0.007, speed: 0.95, col1: 'rgba(56, 189, 248, 0.11)', col2: 'rgba(56, 189, 248, 0)' },
      ];
      for (const rb of ribbons) {
        const grad = g.createLinearGradient(0, rb.yBase - 40, 0, rb.yBase + 135);
        grad.addColorStop(0, rb.col2);
        grad.addColorStop(0.38, rb.col1);
        grad.addColorStop(1, rb.col2);
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(0, rb.yBase + 140);
        for (let x = 0; x <= W; x += 28) {
          const y = rb.yBase + Math.sin(x * rb.freq + t * rb.speed) * rb.amp + Math.cos(x * rb.freq * 1.9 - t * 0.4) * 12;
          g.lineTo(x, y);
        }
        g.lineTo(W, rb.yBase + 140);
        g.closePath();
        g.fill();
      }

      // Drifting arctic snow motes
      g.fillStyle = 'rgba(224, 247, 250, 0.45)';
      for (const m of snowMotes) {
        const sx = ((m.x + Math.sin(t * 0.6 + m.sway) * 0.02 + 1) % 1) * W;
        const sy = ((m.y + t * m.sp) % 1) * H;
        g.beginPath();
        g.arc(sx, sy, m.r, 0, Math.PI * 2);
        g.fill();
      }
    }

    function drawCrystalPillar(px, py, tile) {
      const m = 2;
      const x0 = px + m;
      const y0 = py + m;
      const s = tile - m * 2;
      const cx = px + tile * 0.46;
      const cy = py + tile * 0.44;

      // Four low-poly faceted crystal faces
      const faces = [
        { pts: [[x0, y0], [x0 + s, y0], [cx, cy]], fill: '#355c82' },
        { pts: [[x0, y0], [cx, cy], [x0, y0 + s]], fill: '#274769' },
        { pts: [[x0 + s, y0], [x0 + s, y0 + s], [cx, cy]], fill: '#1a324d' },
        { pts: [[x0, y0 + s], [cx, cy], [x0 + s, y0 + s]], fill: '#13263d' },
      ];
      for (const f of faces) {
        g.fillStyle = f.fill;
        g.beginPath();
        g.moveTo(f.pts[0][0], f.pts[0][1]);
        g.lineTo(f.pts[1][0], f.pts[1][1]);
        g.lineTo(f.pts[2][0], f.pts[2][1]);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = 'rgba(94, 234, 212, 0.32)';
      g.lineWidth = 1;
      g.strokeRect(x0 + 0.5, y0 + 0.5, s - 1, s - 1);
    }

    let pillRects = [];

    function draw(t) {
      drawAuroraBackdrop(t);

      const padTop = 58;
      const padBot = 48;
      const tile = Math.floor(Math.min((W - 40) / cols, (H - padTop - padBot) / rows));
      const bw = tile * cols;
      const bh = tile * rows;
      const jx = shake > 0 ? (Math.random() - 0.5) * 6 * shake * 8 : 0;
      const jy = shake > 0 ? (Math.random() - 0.5) * 6 * shake * 8 : 0;
      const ox = Math.floor((W - bw) / 2 + jx);
      const oy = Math.floor(padTop + (H - padTop - padBot - bh) / 2 + jy);

      // Frozen cave floor glow frame
      g.save();
      g.shadowColor = 'rgba(94, 234, 212, 0.35)';
      g.shadowBlur = 18;
      g.fillStyle = 'rgba(14, 34, 58, 0.85)';
      g.fillRect(ox - 4, oy - 4, bw + 8, bh + 8);
      g.restore();

      // Render tiles
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ch = grid[r][c];
          const px = ox + c * tile;
          const py = oy + r * tile;
          const cx = px + tile / 2;
          const cy = py + tile / 2;

          // Glacial ice mirror tile
          g.fillStyle = (r + c) % 2 === 0 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(147, 197, 253, 0.10)';
          g.fillRect(px, py, tile, tile);
          g.strokeStyle = 'rgba(94, 234, 212, 0.12)';
          g.lineWidth = 1;
          g.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);

          // Specular diagonal ice glint
          g.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          g.beginPath();
          g.moveTo(px + tile * 0.2, py + tile * 0.78);
          g.lineTo(px + tile * 0.75, py + tile * 0.22);
          g.stroke();

          if (ch === '#') {
            drawCrystalPillar(px, py, tile);
          } else if (ch === 'S') {
            // Soft snowdrift stop pad
            g.fillStyle = 'rgba(224, 242, 254, 0.82)';
            g.beginPath();
            g.arc(cx, cy, tile * 0.36, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#5eead4';
            g.lineWidth = 1.5;
            g.stroke();
            // Snowflake cross
            g.strokeStyle = '#0c192c';
            g.lineWidth = 1.4;
            for (let k = 0; k < 3; k++) {
              const a = (k * Math.PI) / 3;
              g.beginPath();
              g.moveTo(cx - Math.cos(a) * tile * 0.17, cy - Math.sin(a) * tile * 0.17);
              g.lineTo(cx + Math.cos(a) * tile * 0.17, cy + Math.sin(a) * tile * 0.17);
              g.stroke();
            }
          } else if (ch === 'B') {
            // Crystal switch
            g.save();
            g.fillStyle = gateOpen ? 'rgba(94, 234, 212, 0.35)' : 'rgba(167, 139, 250, 0.32)';
            g.beginPath();
            g.arc(cx, cy, tile * 0.36, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = gateOpen ? '#5eead4' : '#a78bfa';
            g.beginPath();
            g.moveTo(cx, cy - tile * 0.24);
            g.lineTo(cx + tile * 0.24, cy);
            g.lineTo(cx, cy + tile * 0.24);
            g.lineTo(cx - tile * 0.24, cy);
            g.closePath();
            g.fill();
            g.restore();
          } else if (ch === 'G') {
            if (!gateOpen) {
              g.fillStyle = 'rgba(167, 139, 250, 0.26)';
              g.fillRect(px + 2, py + 2, tile - 4, tile - 4);
              g.strokeStyle = '#a78bfa';
              g.lineWidth = 2;
              g.strokeRect(px + 4, py + 4, tile - 8, tile - 8);
              // Crystal bars
              for (let b = 1; b <= 3; b++) {
                g.beginPath();
                g.moveTo(px + (tile * b) / 4, py + 4);
                g.lineTo(px + (tile * b) / 4, py + tile - 4);
                g.stroke();
              }
            } else {
              g.strokeStyle = 'rgba(94, 234, 212, 0.35)';
              g.setLineDash([4, 4]);
              g.strokeRect(px + 5, py + 5, tile - 10, tile - 10);
              g.setLineDash([]);
            }
          } else if (ch === '1' || ch === '2') {
            // Aurora Twin Mirror Portal
            g.save();
            g.translate(cx, cy);
            g.rotate(t * (ch === '1' ? 1.8 : -1.8));
            g.strokeStyle = '#a78bfa';
            g.lineWidth = 2.2;
            g.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3;
              const rx = Math.cos(a) * tile * 0.34;
              const ry = Math.sin(a) * tile * 0.34;
              if (k === 0) g.moveTo(rx, ry);
              else g.lineTo(rx, ry);
            }
            g.closePath();
            g.stroke();
            g.fillStyle = 'rgba(94, 234, 212, 0.25)';
            g.fill();
            g.restore();
            g.fillStyle = '#e0f7fa';
            g.beginPath();
            g.arc(cx, cy, tile * 0.11, 0, Math.PI * 2);
            g.fill();
          } else if (ch === 'E') {
            // Swirling Aurora Exit Portal
            const pulse = 0.85 + 0.15 * Math.sin(t * 4.5);
            g.save();
            const radGrad = g.createRadialGradient(cx, cy, 2, cx, cy, tile * 0.45);
            radGrad.addColorStop(0, '#ffffff');
            radGrad.addColorStop(0.45, '#5eead4');
            radGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
            g.fillStyle = radGrad;
            g.beginPath();
            g.arc(cx, cy, tile * 0.45 * pulse, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#5eead4';
            g.lineWidth = 2;
            g.beginPath();
            g.arc(cx, cy, tile * 0.32, t * 2.5, t * 2.5 + Math.PI * 1.45);
            g.stroke();
            g.strokeStyle = '#a78bfa';
            g.beginPath();
            g.arc(cx, cy, tile * 0.22, -t * 3, -t * 3 + Math.PI * 1.3);
            g.stroke();
            g.restore();
          }
        }
      }

      // Ice skating aurora ribbon trail
      for (const tr of trail) {
        g.fillStyle = `rgba(94, 234, 212, ${tr.life * 0.45})`;
        g.beginPath();
        g.arc(ox + tr.x * tile, oy + tr.y * tile, tile * 0.18 * tr.life, 0, Math.PI * 2);
        g.fill();
      }

      // Player Crystal Skater
      const px = ox + vx * tile;
      const py = oy + vy * tile;
      g.save();
      g.shadowColor = '#5eead4';
      g.shadowBlur = 14;
      // Outer diamond cloak
      g.fillStyle = '#5eead4';
      g.beginPath();
      g.moveTo(px, py - tile * 0.34);
      g.lineTo(px + tile * 0.28, py);
      g.lineTo(px, py + tile * 0.34);
      g.lineTo(px - tile * 0.28, py);
      g.closePath();
      g.fill();
      // Inner aurora violet core
      g.fillStyle = '#f0fdfa';
      g.beginPath();
      g.moveTo(px, py - tile * 0.18);
      g.lineTo(px + tile * 0.15, py);
      g.lineTo(px, py + tile * 0.18);
      g.lineTo(px - tile * 0.15, py);
      g.closePath();
      g.fill();
      g.restore();

      // Ice shard particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.moveTo(ox + p.x * tile, oy + p.y * tile - p.size);
        g.lineTo(ox + p.x * tile + p.size, oy + p.y * tile);
        g.lineTo(ox + p.x * tile, oy + p.y * tile + p.size);
        g.lineTo(ox + p.x * tile - p.size, oy + p.y * tile);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;

      // Top Header & Level Pills
      const def = CAVES[caveIdx];
      g.fillStyle = '#5eead4';
      g.font = '700 15px system-ui, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(def.name, ox, 20);

      g.fillStyle = '#cbd5e1';
      g.font = '12px system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillText(`步数 ${moves} / 最佳 ${def.par} · 得分 ${computeScore()}`, ox + bw, 20);

      // 12 clickable cave indicator pills along top sub-bar
      pillRects = [];
      const pillW = Math.min(28, Math.floor((bw - 11 * 4) / 12));
      const totalPillW = pillW * 12 + 11 * 4;
      const pillStartX = Math.floor(W / 2 - totalPillW / 2);
      const pillY = 34;
      for (let i = 0; i < CAVES.length; i++) {
        const rx = pillStartX + i * (pillW + 4);
        const st = completed[i];
        const active = i === caveIdx;
        g.fillStyle = active
          ? '#5eead4'
          : st === 3
            ? 'rgba(167, 139, 250, 0.55)'
            : st > 0
              ? 'rgba(94, 234, 212, 0.28)'
              : 'rgba(255, 255, 255, 0.09)';
        g.fillRect(rx, pillY, pillW, 16);
        g.strokeStyle = active ? '#f0fdfa' : 'rgba(94, 234, 212, 0.32)';
        g.lineWidth = 1;
        g.strokeRect(rx + 0.5, pillY + 0.5, pillW - 1, 15);
        g.fillStyle = active ? '#0c192c' : '#e2e8f0';
        g.font = '700 10px monospace';
        g.textAlign = 'center';
        g.fillText(String(i + 1), rx + pillW / 2, pillY + 8.5);
        pillRects.push({ x: rx, y: pillY, w: pillW, h: 16, idx: i });
      }

      // Bottom hint & controls bar
      const botY = Math.min(H - 16, oy + bh + 22);
      g.fillStyle = 'rgba(203, 213, 225, 0.85)';
      g.font = '12px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(`${def.hint}  |  WASD/方向键滑动 · Z撤销 · R重置`, W / 2, botY);

      // Cave Clear / All-12 Clear Celebration Card
      if (wonCave) {
        const stars = completed[caveIdx];
        const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        g.save();
        g.fillStyle = 'rgba(12, 25, 44, 0.88)';
        const cw = Math.min(360, W - 40);
        const ch = 96;
        g.fillRect(W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);
        g.strokeStyle = '#5eead4';
        g.lineWidth = 2;
        g.strokeRect(W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);

        g.textAlign = 'center';
        g.fillStyle = '#5eead4';
        g.font = '700 20px system-ui, sans-serif';
        g.fillText(allWon && caveIdx === CAVES.length - 1 ? '十二座极光冰窟全破！' : `冰窟通关！ ${starStr}`, W / 2, H / 2 - 14);
        g.fillStyle = '#e0f2fe';
        g.font = '13px system-ui, sans-serif';
        g.fillText(
          caveIdx + 1 < CAVES.length
            ? `步数 ${moves}（最佳 ${def.par}）· 即将滑入下一座冰窟`
            : `总分 ${computeScore()} · 点击上方编号可重刷三星记录`,
          W / 2,
          H / 2 + 18
        );
        g.restore();
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') attemptSlide(-1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') attemptSlide(1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') attemptSlide(0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') attemptSlide(0, 1);
      else if (e.code === 'KeyZ' || e.code === 'Backspace') undoMove();
      else if (e.code === 'KeyR') loadCave(caveIdx);
      else if (e.code === 'BracketLeft') loadCave(caveIdx - 1);
      else if (e.code === 'BracketRight') loadCave(caveIdx + 1);
    }, 'keydown');

    // Click level pills & pointer swipe support
    let dragStart = null;
    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      for (const p of pillRects) {
        if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
          ctx.audio.sfx('click', 'default');
          loadCave(p.idx);
          return;
        }
      }
      dragStart = { x, y };
    };
    const onPointerUp = (e) => {
      if (!dragStart) return;
      const rect = canvas.getBoundingClientRect();
      const dx = e.clientX - rect.left - dragStart.x;
      const dy = e.clientY - rect.top - dragStart.y;
      dragStart = null;
      if (Math.hypot(dx, dy) > 24) {
        if (Math.abs(dx) > Math.abs(dy)) attemptSlide(0, dx > 0 ? 1 : -1);
        else attemptSlide(dy > 0 ? 1 : -1, 0);
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    loadCave(0);
    ctx.reportState('playing');

    ctx.raf((dt, t) => {
      update(dt);
      draw(t);
    });

    return {
      restart() {
        completed.fill(0);
        allWon = false;
        loadCave(0);
        ctx.reportState('playing');
      },
      destroy() {},
    };
  },
};
