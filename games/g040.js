// g040: 枯山水流沙炼金 (Zen Falling Sand) — 日式枯山水庭院
export default {
  id: 'g040',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const g = view.ctx;
    let W = view.w, H = view.h;

    // Cellular automata grid dimensions
    const GW = 180, GH = 112;
    const SIZE = GW * GH;
    // Element IDs
    const E_EMPTY = 0, E_SAND = 1, E_WATER = 2, E_STONE = 3, E_VINE = 4, E_FIRE = 5, E_WOOD = 6, E_STEAM = 7, E_ASH = 8;

    const grid = new Uint8Array(SIZE);
    const life = new Uint8Array(SIZE);
    const tone = new Uint8Array(SIZE);
    const stepStamp = new Uint8Array(SIZE);
    let tickNum = 1;

    // Offscreen ImageData buffer for blazing-fast CA rendering
    const bufCanvas = document.createElement('canvas');
    bufCanvas.width = GW;
    bufCanvas.height = GH;
    const bufCtx = bufCanvas.getContext('2d');
    const imgData = bufCtx.createImageData(GW, GH);
    const pix = imgData.data;

    // Karesansui base color lookup (r, g, b)
    const BASE_RGB = {
      [E_SAND]:  [194, 155, 97],
      [E_WATER]: [59, 130, 246],
      [E_STONE]: [96, 91, 84],
      [E_VINE]:  [62, 126, 74],
      [E_FIRE]:  [244, 106, 26],
      [E_WOOD]:  [138, 92, 52],
      [E_STEAM]: [216, 224, 232],
      [E_ASH]:   [148, 144, 138],
    };

    const TOOLS = [
      { id: E_SAND,  name: '流沙', key: '1', col: '#c29b61' },
      { id: E_WATER, name: '清泉', key: '2', col: '#3b82f6' },
      { id: E_STONE, name: '庭石', key: '3', col: '#645e56' },
      { id: E_VINE,  name: '青藤', key: '4', col: '#3e7e4a' },
      { id: E_FIRE,  name: '禅火', key: '5', col: '#ea580c' },
      { id: E_WOOD,  name: '枯木', key: '6', col: '#8a5c34' },
      { id: E_EMPTY, name: '挖掘', key: '7', col: '#b91c1c' },
    ];

    const LEVELS = [
      {
        name: '一 · 引泉入池',
        hint: '用「庭石」架桥或「挖掘」沙堤，将清泉引入右下莲池',
        allowed: [E_STONE, E_SAND, E_EMPTY],
        emitters: [{ x: 24, y: 12, el: E_WATER, rate: 3 }],
        goals: [{ x: 146, y: 88, r: 13, el: E_WATER, target: 110, label: '莲池' }],
        build(setRect, setCircle) {
          setRect(8, 22, 46, 5, E_STONE);
          setRect(50, 22, 10, 24, E_SAND);
          setRect(42, 46, 42, 6, E_STONE);
          setRect(116, 62, 54, 5, E_STONE);
          setRect(128, 86, 4, 18, E_STONE);
          setRect(160, 86, 4, 18, E_STONE);
          setRect(128, 102, 36, 5, E_STONE);
          setCircle(98, 92, 11, E_STONE);
        },
      },
      {
        name: '二 · 焚木通沙',
        hint: '先用「禅火」烧开枯木闸门，再筑石坡将流沙引入金钵',
        allowed: [E_STONE, E_FIRE, E_EMPTY],
        emitters: [{ x: 40, y: 10, el: E_SAND, rate: 3 }],
        goals: [{ x: 136, y: 92, r: 13, el: E_SAND, target: 120, label: '金钵' }],
        build(setRect) {
          setRect(18, 28, 20, 5, E_STONE);
          setRect(38, 28, 26, 6, E_WOOD);
          setRect(64, 28, 22, 5, E_STONE);
          setRect(18, 12, 4, 20, E_STONE);
          setRect(82, 12, 4, 20, E_STONE);
          setRect(34, 58, 52, 5, E_STONE);
          setRect(118, 88, 4, 17, E_STONE);
          setRect(152, 88, 4, 17, E_STONE);
          setRect(118, 103, 38, 5, E_STONE);
        },
      },
      {
        name: '三 · 润藤生花',
        hint: '引导清泉浇灌右侧青藤，令藤蔓繁茂生长并覆盖禅石区',
        allowed: [E_STONE, E_SAND, E_EMPTY],
        emitters: [{ x: 26, y: 12, el: E_WATER, rate: 3 }],
        goals: [{ x: 142, y: 66, r: 14, el: E_VINE, target: 65, label: '苔藓龛' }],
        build(setRect) {
          setRect(10, 26, 40, 5, E_STONE);
          setRect(78, 44, 6, 48, E_STONE);
          setRect(118, 82, 48, 6, E_STONE);
          setRect(126, 76, 30, 6, E_VINE);
          setRect(158, 50, 5, 36, E_STONE);
        },
      },
      {
        name: '四 · 越焰渡水',
        hint: '下方炭火会蒸发清泉！可用流沙掩埋或用「庭石」搭拱桥引水入池',
        allowed: [E_STONE, E_SAND, E_EMPTY],
        emitters: [{ x: 22, y: 12, el: E_WATER, rate: 4 }],
        goals: [{ x: 152, y: 90, r: 13, el: E_WATER, target: 115, label: '净池' }],
        build(setRect) {
          setRect(8, 24, 34, 5, E_STONE);
          setRect(54, 72, 64, 5, E_STONE);
          setRect(58, 66, 56, 6, E_WOOD);
          setRect(80, 62, 12, 4, E_FIRE);
          setRect(134, 88, 4, 17, E_STONE);
          setRect(166, 88, 4, 17, E_STONE);
          setRect(134, 103, 36, 5, E_STONE);
        },
      },
      {
        name: '五 · 阴阳合流',
        hint: '左沙入右钵、右水入左池！巧筑立体「庭石/枯木」立交桥分流',
        allowed: [E_STONE, E_WOOD, E_EMPTY],
        emitters: [
          { x: 26, y: 10, el: E_SAND, rate: 3 },
          { x: 154, y: 10, el: E_WATER, rate: 3 },
        ],
        goals: [
          { x: 146, y: 92, r: 13, el: E_SAND, target: 95, label: '沙钵' },
          { x: 34, y: 92, r: 13, el: E_WATER, target: 95, label: '水池' },
        ],
        build(setRect) {
          setRect(12, 24, 30, 4, E_STONE);
          setRect(138, 24, 30, 4, E_STONE);
          setRect(16, 88, 4, 17, E_STONE);
          setRect(50, 88, 4, 17, E_STONE);
          setRect(16, 103, 38, 5, E_STONE);
          setRect(128, 88, 4, 17, E_STONE);
          setRect(162, 88, 4, 17, E_STONE);
          setRect(128, 103, 38, 5, E_STONE);
        },
      },
    ];

    let mode = 'puzzle'; // 'puzzle' | 'sandbox'
    let levelIdx = 0;
    let clearedCount = 0;
    let totalScore = 0;
    let levelCleared = false;
    let selectedTool = E_STONE;
    let brushSize = 4;
    let drawing = false;
    let erasing = false;
    let pointerGX = -1, pointerGY = -1;
    let prevGX = -1, prevGY = -1;
    let strokeAudioTimer = 0;

    // Layout metrics (board area inside canvas)
    const TOP_BAR = 52;
    const PAD = 14;
    let bx = PAD, by = TOP_BAR + PAD, bw = 100, bh = 100;

    function computeBoardRect() {
      const availW = W - PAD * 2;
      const availH = H - TOP_BAR - PAD * 2 - 22;
      const aspect = GW / GH;
      if (availW / availH > aspect) {
        bh = Math.max(120, Math.floor(availH));
        bw = Math.floor(bh * aspect);
      } else {
        bw = Math.max(160, Math.floor(availW));
        bh = Math.floor(bw / aspect);
      }
      bx = Math.floor((W - bw) / 2);
      by = TOP_BAR + Math.floor((availH - bh) / 2) + 8;
    }

    function idx(x, y) { return y * GW + x; }
    function inB(x, y) { return x >= 0 && x < GW && y >= 0 && y < GH; }

    function setCell(x, y, el) {
      if (!inB(x, y)) return;
      const i = idx(x, y);
      grid[i] = el;
      tone[i] = Math.floor(Math.random() * 256);
      life[i] = el === E_FIRE ? 28 + Math.floor(Math.random() * 26) : el === E_STEAM ? 75 + Math.floor(Math.random() * 45) : 0;
      stepStamp[i] = tickNum;
    }

    function swapCell(i, j) {
      const te = grid[i], tl = life[i], tt = tone[i];
      grid[i] = grid[j]; life[i] = life[j]; tone[i] = tone[j];
      grid[j] = te; life[j] = tl; tone[j] = tt;
      stepStamp[i] = tickNum;
      stepStamp[j] = tickNum;
    }

    function clearGrid() {
      grid.fill(E_EMPTY);
      life.fill(0);
      tone.fill(0);
    }

    function setRect(x, y, w, h, el) {
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) setCell(xx, yy, el);
      }
    }

    function setCircle(cx, cy, r, el) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r) setCell(cx + dx, cy + dy, el);
        }
      }
    }

    function loadLevel(n) {
      mode = 'puzzle';
      levelIdx = clamp(n, 0, LEVELS.length - 1);
      levelCleared = false;
      clearGrid();
      LEVELS[levelIdx].build(setRect, setCircle);
      selectedTool = levelIdx === 1 ? E_FIRE : E_STONE;
      syncToolbar();
      ctx.setHudInfo(`枯山水禅谜 ${levelIdx + 1}/${LEVELS.length} · ${LEVELS[levelIdx].name}`);
      ctx.reportState('playing');
    }

    function loadSandbox() {
      mode = 'sandbox';
      levelCleared = false;
      clearGrid();
      // Scenic Zen rocks + small moss island
      setCircle(48, 92, 14, E_STONE);
      setCircle(132, 88, 17, E_STONE);
      setRect(118, 70, 26, 4, E_VINE);
      setRect(0, GH - 5, GW, 5, E_STONE);
      selectedTool = E_SAND;
      syncToolbar();
      ctx.setHudInfo('自由造景 · 随意泼洒流沙、清泉、青藤与禅火');
    }

    function paintBrush(gx, gy, el) {
      const r = brushSize;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = gx + dx, y = gy + dy;
          if (!inB(x, y)) continue;
          if (el === E_EMPTY) {
            setCell(x, y, E_EMPTY);
          } else {
            const cur = grid[idx(x, y)];
            const scatter = (el === E_SAND || el === E_WATER || el === E_FIRE) ? Math.random() < 0.65 : true;
            if (scatter && (cur === E_EMPTY || cur === E_STEAM || (el === E_FIRE && cur === E_VINE))) {
              setCell(x, y, el);
            }
          }
        }
      }
    }

    function paintLine(x0, y0, x1, y1, el) {
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let s = 0; s <= steps; s++) {
        const px = Math.round(x0 + ((x1 - x0) * s) / steps);
        const py = Math.round(y0 + ((y1 - y0) * s) / steps);
        paintBrush(px, py, el);
      }
    }

    function stepSimulation() {
      tickNum = (tickNum + 1) & 255 || 1;

      // Emitters in puzzle mode
      if (mode === 'puzzle') {
        for (const em of LEVELS[levelIdx].emitters) {
          for (let k = 0; k < em.rate; k++) {
            const ex = em.x + Math.floor(Math.random() * 5) - 2;
            const ey = em.y + Math.floor(Math.random() * 2);
            if (inB(ex, ey) && grid[idx(ex, ey)] === E_EMPTY) setCell(ex, ey, em.el);
          }
        }
      }

      // Bottom-to-top scan, alternating horizontal scan direction to prevent bias
      for (let y = GH - 1; y >= 0; y--) {
        const leftToRight = ((y + tickNum) & 1) === 0;
        for (let xi = 0; xi < GW; xi++) {
          const x = leftToRight ? xi : GW - 1 - xi;
          const i = idx(x, y);
          if (stepStamp[i] === tickNum) continue;
          const el = grid[i];
          if (el === E_EMPTY || el === E_STONE || el === E_WOOD) continue;

          const dir = Math.random() < 0.5 ? -1 : 1;

          if (el === E_SAND || el === E_ASH) {
            if (y < GH - 1) {
              const below = idx(x, y + 1);
              const be = grid[below];
              if (be === E_EMPTY || be === E_WATER || be === E_STEAM) {
                if (el === E_ASH && Math.random() < 0.45) continue;
                swapCell(i, below);
                continue;
              }
              for (const d of [dir, -dir]) {
                const nx = x + d;
                if (nx >= 0 && nx < GW) {
                  const diag = idx(nx, y + 1);
                  const de = grid[diag];
                  if (de === E_EMPTY || de === E_WATER) {
                    swapCell(i, diag);
                    break;
                  }
                }
              }
            }
          } else if (el === E_WATER) {
            if (y < GH - 1) {
              const below = idx(x, y + 1);
              if (grid[below] === E_EMPTY || grid[below] === E_STEAM) { swapCell(i, below); continue; }
              let moved = false;
              for (const d of [dir, -dir]) {
                const nx = x + d;
                if (nx >= 0 && nx < GW && grid[idx(nx, y + 1)] === E_EMPTY) {
                  swapCell(i, idx(nx, y + 1)); moved = true; break;
                }
              }
              if (moved) continue;
            }
            // Horizontal flow (up to 3 cells lookahead for responsive fluid feel)
            for (let dist = 1; dist <= 3; dist++) {
              const nx = x + dir * dist;
              if (!inB(nx, y)) break;
              const ti = idx(nx, y);
              if (grid[ti] === E_EMPTY) { swapCell(i, ti); break; }
              if (grid[ti] !== E_WATER) break;
            }
          } else if (el === E_VINE) {
            // Vine absorbs adjacent water to sprout new lush cells
            if (Math.random() < 0.14) {
              const dirs = [[0, -1], [1, 0], [-1, 0], [0, 1]];
              for (const [dx, dy] of dirs) {
                const nx = x + dx, ny = y + dy;
                if (inB(nx, ny) && grid[idx(nx, ny)] === E_WATER) {
                  setCell(nx, ny, E_VINE);
                  // Also occasionally sprout upwards into air
                  if (inB(x, y - 1) && grid[idx(x, y - 1)] === E_EMPTY && Math.random() < 0.65) {
                    setCell(x, y - 1, E_VINE);
                  }
                  break;
                }
              }
            }
          } else if (el === E_FIRE) {
            if (life[i] <= 1) {
              setCell(x, y, Math.random() < 0.15 ? E_ASH : E_EMPTY);
              continue;
            }
            life[i]--;
            // Interact with neighbors
            for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
              const nx = x + dx, ny = y + dy;
              if (!inB(nx, ny)) continue;
              const ni = idx(nx, ny);
              const ne = grid[ni];
              if (ne === E_WATER) {
                setCell(nx, ny, E_STEAM);
                setCell(x, y, E_STEAM);
                break;
              } else if ((ne === E_WOOD && Math.random() < 0.08) || (ne === E_VINE && Math.random() < 0.28)) {
                setCell(nx, ny, E_FIRE);
              }
            }
            // Flicker upward
            if (grid[i] === E_FIRE && y > 0 && Math.random() < 0.55) {
              const nx = clamp(x + (Math.random() < 0.5 ? dir : 0), 0, GW - 1);
              const up = idx(nx, y - 1);
              if (grid[up] === E_EMPTY) swapCell(i, up);
            }
          } else if (el === E_STEAM) {
            if (life[i] <= 1) {
              setCell(x, y, y < 16 && Math.random() < 0.35 ? E_WATER : E_EMPTY);
              continue;
            }
            life[i]--;
            if (y > 0) {
              const nx = clamp(x + (Math.random() < 0.65 ? dir : 0), 0, GW - 1);
              const up = idx(nx, y - 1);
              if (grid[up] === E_EMPTY) swapCell(i, up);
            }
          }
        }
      }
    }

    function evaluateGoals() {
      if (mode !== 'puzzle' || levelCleared) return;
      const lvl = LEVELS[levelIdx];
      let allMet = true;
      for (const goal of lvl.goals) {
        let count = 0;
        for (let dy = -goal.r; dy <= goal.r; dy++) {
          for (let dx = -goal.r; dx <= goal.r; dx++) {
            if (dx * dx + dy * dy > goal.r * goal.r) continue;
            const gx = goal.x + dx, gy = goal.y + dy;
            if (inB(gx, gy) && grid[idx(gx, gy)] === goal.el) count++;
          }
        }
        goal.progress = clamp(count / goal.target, 0, 1);
        if (goal.progress < 1) allMet = false;
      }
      if (allMet) {
        levelCleared = true;
        clearedCount = Math.max(clearedCount, levelIdx + 1);
        totalScore += 200 * (levelIdx + 1);
        ctx.reportScore(totalScore);
        ctx.audio.sfx('score', 'guzheng');
        ctx.audio.sfx('bell');
        if (levelIdx + 1 >= LEVELS.length) {
          ctx.reportState('won');
          ctx.setHudInfo('枯山水五境皆通！可继续挑战或进入自由造景');
        } else {
          ctx.setHudInfo(`${lvl.name} 圆满达成！点击「下一禅境」继续`);
        }
      }
    }

    function renderGridToBuffer(t) {
      const shimmer = Math.floor(t * 24);
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const i = y * GW + x;
          const p = i * 4;
          const el = grid[i];
          if (el === E_EMPTY) {
            // Subtle Japanese Karesansui raked gravel wave pattern
            const rake = Math.sin(y * 1.15 + Math.sin(x * 0.08) * 1.8) * 5;
            pix[p]     = clamp(233 + rake, 0, 255);
            pix[p + 1] = clamp(226 + rake, 0, 255);
            pix[p + 2] = clamp(208 + rake * 0.8, 0, 255);
            pix[p + 3] = 255;
            continue;
          }
          const rgb = BASE_RGB[el];
          const v = (tone[i] - 128) * 0.14;
          let r = rgb[0] + v, gr = rgb[1] + v, b = rgb[2] + v;
          if (el === E_WATER) {
            const wave = Math.sin((x + shimmer) * 0.28 + y * 0.4) * 14;
            r += wave * 0.4; gr += wave * 0.8; b += wave;
          } else if (el === E_FIRE) {
            const heat = life[i] / 52;
            r = 250; gr = clamp(90 + heat * 150, 0, 255); b = clamp(heat * 80, 0, 255);
          } else if (el === E_VINE && tone[i] > 236) {
            // Tiny pink cherry/moss blossom specks on thriving vines
            r = 228; gr = 148; b = 166;
          }
          pix[p] = clamp(r, 0, 255);
          pix[p + 1] = clamp(gr, 0, 255);
          pix[p + 2] = clamp(b, 0, 255);
          pix[p + 3] = 255;
        }
      }
      bufCtx.putImageData(imgData, 0, 0);
    }

    function render(t) {
      // Warm Washi courtyard backdrop
      g.fillStyle = '#ddd3be';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#c9bda4';
      g.fillRect(0, 0, W, TOP_BAR);
      g.strokeStyle = '#9e8f76';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, TOP_BAR + 0.5); g.lineTo(W, TOP_BAR + 0.5); g.stroke();

      // Hinoki wooden zen garden frame
      g.fillStyle = '#4f3e2e';
      g.fillRect(bx - 6, by - 6, bw + 12, bh + 12);
      g.strokeStyle = '#8b7355';
      g.lineWidth = 1.5;
      g.strokeRect(bx - 6, by - 6, bw + 12, bh + 12);

      renderGridToBuffer(t);
      g.save();
      g.imageSmoothingEnabled = false;
      g.drawImage(bufCanvas, bx, by, bw, bh);
      g.restore();

      const sx = bw / GW, sy = bh / GH;

      // Puzzle Emitters & Goals overlay
      if (mode === 'puzzle') {
        const lvl = LEVELS[levelIdx];
        for (const em of lvl.emitters) {
          const ex = bx + em.x * sx, ey = by + em.y * sy;
          g.fillStyle = em.el === E_WATER ? '#2563eb' : '#b4833e';
          g.beginPath(); g.arc(ex, ey, 7, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#fefce8'; g.lineWidth = 1.8; g.stroke();
          g.fillStyle = '#292524';
          g.font = '700 11px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText(em.el === E_WATER ? '泉源' : '沙源', ex, ey - 10);
        }
        for (const goal of lvl.goals) {
          const gx = bx + goal.x * sx, gy = by + goal.y * sy;
          const gr = goal.r * sx;
          const prog = goal.progress || 0;
          g.save();
          g.strokeStyle = 'rgba(41, 37, 36, 0.35)';
          g.setLineDash([4, 4]);
          g.lineWidth = 2;
          g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.stroke();
          g.setLineDash([]);
          g.strokeStyle = prog >= 1 ? '#15803d' : (goal.el === E_WATER ? '#2563eb' : goal.el === E_VINE ? '#2f7a44' : '#b45309');
          g.lineWidth = 3.2;
          g.beginPath();
          g.arc(gx, gy, gr + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
          g.stroke();
          g.fillStyle = '#1c1917';
          g.font = '700 11px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText(`${goal.label} ${Math.round(prog * 100)}%`, gx, gy - gr - 6);
          g.restore();
        }
      }

      // Brush preview ring
      if (pointerGX >= 0 && pointerGY >= 0) {
        g.strokeStyle = selectedTool === E_EMPTY ? '#b91c1c' : '#292524';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(bx + pointerGX * sx, by + pointerGY * sy, Math.max(4, brushSize * sx), 0, Math.PI * 2);
        g.stroke();
      }

      // Bottom Zen hint bar
      g.fillStyle = '#44403c';
      g.font = '12px system-ui, sans-serif';
      g.textAlign = 'center';
      const tip = mode === 'puzzle'
        ? `${LEVELS[levelIdx].name}：${LEVELS[levelIdx].hint}（左键绘制 · 右键挖掘）`
        : '自由枯山水造景模式：左键绘制所选元素，右键挖掘，探索沙/水/火/藤/木的相生相克';
      g.fillText(tip, W / 2, H - 9);

      // Level Clear Stamp Banner
      if (levelCleared && mode === 'puzzle') {
        const mw = Math.min(360, W - 40), mh = 114;
        const mx = (W - mw) / 2, my = by + (bh - mh) / 2;
        g.fillStyle = 'rgba(244, 238, 224, 0.94)';
        g.fillRect(mx, my, mw, mh);
        g.strokeStyle = '#8b5a2b';
        g.lineWidth = 2.5;
        g.strokeRect(mx, my, mw, mh);
        // Red hanko seal accent
        g.fillStyle = '#b91c1c';
        g.fillRect(mx + 14, my + 16, 26, 26);
        g.fillStyle = '#fef2f2';
        g.font = '700 13px serif';
        g.textAlign = 'center';
        g.fillText('禅', mx + 27, my + 34);

        g.fillStyle = '#292524';
        g.font = '700 18px serif';
        g.fillText(levelIdx + 1 >= LEVELS.length ? '五境圆满 · 枯山水大成' : `${LEVELS[levelIdx].name} · 达境`, W / 2 + 8, my + 38);
        g.fillStyle = '#57534e';
        g.font = '13px system-ui, sans-serif';
        g.fillText(levelIdx + 1 >= LEVELS.length ? '点击上方「自由造景」或按空格重温禅境' : '按 [空格] 或点击右上「下一禅境」继续', W / 2, my + 78);
      }
    }

    // === Top Zen Toolbar UI ===
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;left:8px;right:8px;top:6px;height:40px;display:flex;align-items:center;gap:5px;flex-wrap:nowrap;overflow-x:auto;z-index:6;user-select:none;';
    const toolBtns = new Map();

    function isToolAllowed(id) {
      return mode === 'sandbox' || LEVELS[levelIdx].allowed.includes(id);
    }

    for (const t of TOOLS) {
      const btn = document.createElement('button');
      btn.innerHTML = `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${t.col};margin-right:4px;vertical-align:middle;"></span>${t.name}`;
      btn.style.cssText = 'padding:4px 9px;border-radius:6px;border:1.5px solid #8c7b65;background:#f4eee0;color:#292524;font:600 12px system-ui,sans-serif;cursor:pointer;white-space:nowrap;';
      btn.addEventListener('click', () => {
        if (!isToolAllowed(t.id)) {
          ctx.audio.sfx('error');
          return;
        }
        selectedTool = t.id;
        ctx.audio.sfx('click', 'wood');
        syncToolbar();
      });
      bar.appendChild(btn);
      toolBtns.set(t.id, btn);
    }

    const spacer = document.createElement('div');
    spacer.style.flex = '1';
    bar.appendChild(spacer);

    const mkAction = (txt, fn, accent = false) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = `padding:4px 9px;border-radius:6px;border:1.5px solid ${accent ? '#b91c1c' : '#786954'};background:${accent ? '#b91c1c' : '#e9e2d0'};color:${accent ? '#fef2f2' : '#292524'};font:600 12px system-ui,sans-serif;cursor:pointer;white-space:nowrap;`;
      b.addEventListener('click', fn);
      bar.appendChild(b);
      return b;
    };

    const btnBrush = mkAction('笔刷:中', () => {
      brushSize = brushSize === 2 ? 4 : brushSize === 4 ? 7 : 2;
      btnBrush.textContent = `笔刷:${brushSize === 2 ? '小' : brushSize === 4 ? '中' : '大'}`;
      ctx.audio.sfx('click', 'wood');
    });
    const btnMode = mkAction('自由造景', () => {
      ctx.audio.sfx('click', 'ink');
      if (mode === 'puzzle') loadSandbox();
      else loadLevel(levelIdx);
    });
    const btnReset = mkAction('重置本境', () => {
      ctx.audio.sfx('click', 'paper');
      if (mode === 'puzzle') loadLevel(levelIdx);
      else loadSandbox();
    });
    const btnNext = mkAction('下一禅境', () => {
      ctx.audio.sfx('click', 'guzheng');
      loadLevel((levelIdx + 1) % LEVELS.length);
    }, true);

    container.appendChild(bar);
    ctx.addCleanup(() => bar.remove());

    function syncToolbar() {
      for (const [id, btn] of toolBtns) {
        const allowed = isToolAllowed(id);
        const active = id === selectedTool && allowed;
        btn.style.opacity = allowed ? '1' : '0.35';
        btn.style.cursor = allowed ? 'pointer' : 'not-allowed';
        btn.title = allowed ? '' : '本禅谜禁用此元素（进入「自由造景」可全解锁）';
        btn.style.background = active ? '#292524' : '#f4eee0';
        btn.style.color = active ? '#f5efe2' : '#292524';
        btn.style.borderColor = active ? '#b91c1c' : '#8c7b65';
      }
      btnMode.textContent = mode === 'puzzle' ? '自由造景' : '返回禅谜';
      btnNext.style.display = mode === 'puzzle' ? 'inline-block' : 'none';
    }

    function clientToGrid(e) {
      const rect = view.canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      if (cx < bx || cx > bx + bw || cy < by || cy > by + bh) return [-1, -1];
      return [
        clamp(Math.floor(((cx - bx) / bw) * GW), 0, GW - 1),
        clamp(Math.floor(((cy - by) / bh) * GH), 0, GH - 1),
      ];
    }

    const onDown = (e) => {
      const [gx, gy] = clientToGrid(e);
      if (gx < 0) return;
      drawing = true;
      erasing = e.button === 2;
      pointerGX = prevGX = gx;
      pointerGY = prevGY = gy;
      paintBrush(gx, gy, erasing ? E_EMPTY : selectedTool);
      ctx.audio.sfx('click', selectedTool === E_WATER ? 'ink' : 'wood');
    };
    const onMove = (e) => {
      const [gx, gy] = clientToGrid(e);
      pointerGX = gx; pointerGY = gy;
      if (!drawing || gx < 0) return;
      const el = erasing ? E_EMPTY : selectedTool;
      paintLine(prevGX < 0 ? gx : prevGX, prevGY < 0 ? gy : prevGY, gx, gy, el);
      prevGX = gx; prevGY = gy;
    };
    const onUp = () => { drawing = false; prevGX = -1; prevGY = -1; };
    const onCtxMenu = (e) => e.preventDefault();

    view.canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    view.canvas.addEventListener('contextmenu', onCtxMenu);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      view.canvas.removeEventListener('contextmenu', onCtxMenu);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (levelCleared && mode === 'puzzle') loadLevel((levelIdx + 1) % LEVELS.length);
      }
      const match = TOOLS.find((t) => t.key === e.key);
      if (match && isToolAllowed(match.id)) {
        selectedTool = match.id;
        ctx.audio.sfx('click', 'wood');
        syncToolbar();
      }
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
      computeBoardRect();
    });

    computeBoardRect();
    loadLevel(0);

    let simAccum = 0;
    let evalCounter = 0;
    ctx.raf((dt, t) => {
      simAccum += dt;
      let steps = 0;
      while (simAccum >= 1 / 60 && steps < 2) {
        stepSimulation();
        simAccum -= 1 / 60;
        steps++;
      }
      if (++evalCounter % 6 === 0) evaluateGoals();
      if (drawing) {
        strokeAudioTimer -= dt;
        if (strokeAudioTimer <= 0) {
          strokeAudioTimer = 0.14;
          if (selectedTool === E_SAND || selectedTool === E_EMPTY) ctx.audio.playNoise(0.035, 0.05, 1600, 4800);
          else if (selectedTool === E_WATER) ctx.audio.playTone(420 + Math.random() * 140, 0.04, 'sine', 0.06);
        }
      }
      render(t);
    });

    return {
      restart() {
        totalScore = 0;
        ctx.reportScore(0);
        loadLevel(0);
      },
      destroy() {},
    };
  },
};
