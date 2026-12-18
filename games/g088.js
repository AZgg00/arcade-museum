// g088 — 面包板逻辑门 (Logic Gate Breadboard)
// Visual Style: 电子实验面包板 | Palette: #e5e7eb, #ef4444, #1d4ed8

const PROG_GATES = ['AND', 'OR', 'XOR', 'NAND'];

function evalGate(type, a, b = 0) {
  switch (type) {
    case 'AND': return (a & b) ? 1 : 0;
    case 'OR': return (a | b) ? 1 : 0;
    case 'XOR': return (a ^ b) ? 1 : 0;
    case 'NAND': return (a & b) ? 0 : 1;
    case 'NOT': return a ? 0 : 1;
    default: return 0;
  }
}

const LEVELS = [
  {
    id: 1, title: '门控启动电路', mode: 'switch',
    desc: '拨动左侧红色输入开关，使右侧目标 LED 灯全部按要求点亮！',
    inputs: [
      { id: 'A', label: 'IN A', init: 0, nx: 0.10, ny: 0.28 },
      { id: 'B', label: 'IN B', init: 0, nx: 0.10, ny: 0.50 },
      { id: 'C', label: 'IN C', init: 1, nx: 0.10, ny: 0.72 },
    ],
    gates: [
      { id: 'G1', type: 'AND', in: ['A', 'B'], nx: 0.38, ny: 0.38 },
      { id: 'G2', type: 'NOT', in: ['C'], nx: 0.38, ny: 0.72 },
      { id: 'G3', type: 'AND', in: ['G1', 'G2'], nx: 0.65, ny: 0.52 },
    ],
    outputs: [{ id: 'O1', label: 'OUT', src: 'G3', target: 1, nx: 0.89, ny: 0.52 }],
    solution: { A: 1, B: 1, C: 0 },
  },
  {
    id: 2, title: '异或检错芯片', mode: 'truth',
    desc: '点击虚线蓝框的可编程芯片切换逻辑门，使右侧真值表全部通过！',
    inputs: [
      { id: 'A', label: 'IN A', init: 0, nx: 0.12, ny: 0.36 },
      { id: 'B', label: 'IN B', init: 1, nx: 0.12, ny: 0.64 },
    ],
    gates: [
      { id: 'G1', type: 'AND', prog: true, sol: 'XOR', in: ['A', 'B'], nx: 0.50, ny: 0.50 },
    ],
    outputs: [{ id: 'O1', label: 'OUT', src: 'G1', nx: 0.86, ny: 0.50 }],
    truthFn: ([a, b]) => [a ^ b],
  },
  {
    id: 3, title: '双路信号分流', mode: 'switch',
    desc: '同时满足 OUT1=1 与 OUT2=1，分析反相器 NOT 与异或门 XOR 的条件。',
    inputs: [
      { id: 'A', label: 'IN A', init: 1, nx: 0.10, ny: 0.26 },
      { id: 'B', label: 'IN B', init: 0, nx: 0.10, ny: 0.50 },
      { id: 'C', label: 'IN C', init: 1, nx: 0.10, ny: 0.74 },
    ],
    gates: [
      { id: 'G1', type: 'NOT', in: ['A'], nx: 0.36, ny: 0.26 },
      { id: 'G2', type: 'AND', in: ['G1', 'B'], nx: 0.64, ny: 0.36 },
      { id: 'G3', type: 'XOR', in: ['B', 'C'], nx: 0.64, ny: 0.68 },
    ],
    outputs: [
      { id: 'O1', label: 'OUT1', src: 'G2', target: 1, nx: 0.89, ny: 0.36 },
      { id: 'O2', label: 'OUT2', src: 'G3', target: 1, nx: 0.89, ny: 0.68 },
    ],
    solution: { A: 0, B: 1, C: 0 },
  },
  {
    id: 4, title: '与非重构与门', mode: 'truth',
    desc: '后级固定为 NOT 反相器，前级选用何种逻辑门可合成标准 AND 与门？',
    inputs: [
      { id: 'A', label: 'IN A', init: 1, nx: 0.10, ny: 0.36 },
      { id: 'B', label: 'IN B', init: 1, nx: 0.10, ny: 0.64 },
    ],
    gates: [
      { id: 'G1', type: 'OR', prog: true, sol: 'NAND', in: ['A', 'B'], nx: 0.39, ny: 0.50 },
      { id: 'G2', type: 'NOT', in: ['G1'], nx: 0.67, ny: 0.50 },
    ],
    outputs: [{ id: 'O1', label: 'AND', src: 'G2', nx: 0.89, ny: 0.50 }],
    truthFn: ([a, b]) => [a & b],
  },
  {
    id: 5, title: '经典半加器', mode: 'truth',
    desc: '二进制加法基础！配置两枚芯片分别输出本位和 (SUM) 与进位 (CRY)。',
    inputs: [
      { id: 'A', label: 'BIT A', init: 1, nx: 0.10, ny: 0.34 },
      { id: 'B', label: 'BIT B', init: 1, nx: 0.10, ny: 0.66 },
    ],
    gates: [
      { id: 'G1', type: 'OR', prog: true, sol: 'XOR', in: ['A', 'B'], nx: 0.50, ny: 0.34 },
      { id: 'G2', type: 'NAND', prog: true, sol: 'AND', in: ['A', 'B'], nx: 0.50, ny: 0.66 },
    ],
    outputs: [
      { id: 'O1', label: 'SUM', src: 'G1', nx: 0.88, ny: 0.34 },
      { id: 'O2', label: 'CRY', src: 'G2', nx: 0.88, ny: 0.66 },
    ],
    truthFn: ([a, b]) => [a ^ b, a & b],
  },
  {
    id: 6, title: '四通道加密锁', mode: 'switch',
    desc: '逆向推理四路输入开关 A/B/C/D，使三枚安全输出 LED 全部点亮为 1！',
    inputs: [
      { id: 'A', label: 'IN A', init: 0, nx: 0.09, ny: 0.20 },
      { id: 'B', label: 'IN B', init: 1, nx: 0.09, ny: 0.40 },
      { id: 'C', label: 'IN C', init: 0, nx: 0.09, ny: 0.60 },
      { id: 'D', label: 'IN D', init: 1, nx: 0.09, ny: 0.80 },
    ],
    gates: [
      { id: 'G1', type: 'XOR', in: ['A', 'B'], nx: 0.34, ny: 0.24 },
      { id: 'G2', type: 'NOT', in: ['B'], nx: 0.34, ny: 0.44 },
      { id: 'G4', type: 'AND', in: ['C', 'D'], nx: 0.34, ny: 0.68 },
      { id: 'G3', type: 'AND', in: ['G1', 'G2'], nx: 0.64, ny: 0.26 },
      { id: 'G5', type: 'XOR', in: ['G4', 'C'], nx: 0.64, ny: 0.54 },
      { id: 'G6', type: 'NAND', in: ['A', 'D'], nx: 0.64, ny: 0.80 },
    ],
    outputs: [
      { id: 'O1', label: 'OUT1', src: 'G3', target: 1, nx: 0.89, ny: 0.26 },
      { id: 'O2', label: 'OUT2', src: 'G5', target: 1, nx: 0.89, ny: 0.54 },
      { id: 'O3', label: 'OUT3', src: 'G6', target: 1, nx: 0.89, ny: 0.80 },
    ],
    solution: { A: 1, B: 0, C: 1, D: 0 },
  },
  {
    id: 7, title: '德摩根等效门', mode: 'truth',
    desc: '两路输入均经 NOT 反相后接入芯片 G3，用德摩根定律拼出 OR 或门！',
    inputs: [
      { id: 'A', label: 'IN A', init: 0, nx: 0.10, ny: 0.33 },
      { id: 'B', label: 'IN B', init: 1, nx: 0.10, ny: 0.67 },
    ],
    gates: [
      { id: 'G1', type: 'NOT', in: ['A'], nx: 0.37, ny: 0.33 },
      { id: 'G2', type: 'NOT', in: ['B'], nx: 0.37, ny: 0.67 },
      { id: 'G3', type: 'AND', prog: true, sol: 'NAND', in: ['G1', 'G2'], nx: 0.66, ny: 0.50 },
    ],
    outputs: [{ id: 'O1', label: 'OR', src: 'G3', nx: 0.89, ny: 0.50 }],
    truthFn: ([a, b]) => [a | b],
  },
  {
    id: 8, title: '三位奇偶校验', mode: 'truth',
    desc: '当输入中 1 的个数为奇数时输出 1，配置两级级联逻辑芯片！',
    inputs: [
      { id: 'A', label: 'BIT A', init: 1, nx: 0.10, ny: 0.26 },
      { id: 'B', label: 'BIT B', init: 0, nx: 0.10, ny: 0.50 },
      { id: 'C', label: 'BIT C', init: 1, nx: 0.10, ny: 0.74 },
    ],
    gates: [
      { id: 'G1', type: 'AND', prog: true, sol: 'XOR', in: ['A', 'B'], nx: 0.40, ny: 0.38 },
      { id: 'G2', type: 'OR', prog: true, sol: 'XOR', in: ['G1', 'C'], nx: 0.67, ny: 0.56 },
    ],
    outputs: [{ id: 'O1', label: 'ODD', src: 'G2', nx: 0.89, ny: 0.56 }],
    truthFn: ([a, b, c]) => [a ^ b ^ c],
  },
  {
    id: 9, title: '使能选通总线', mode: 'truth',
    desc: '只有使能端 EN=1 且 A、B 至少有一路为 1 时，总线才输出高电平！',
    inputs: [
      { id: 'A', label: 'SIG A', init: 1, nx: 0.10, ny: 0.26 },
      { id: 'B', label: 'SIG B', init: 0, nx: 0.10, ny: 0.50 },
      { id: 'C', label: 'EN', init: 1, nx: 0.10, ny: 0.74 },
    ],
    gates: [
      { id: 'G1', type: 'XOR', prog: true, sol: 'OR', in: ['A', 'B'], nx: 0.40, ny: 0.38 },
      { id: 'G2', type: 'NAND', prog: true, sol: 'AND', in: ['G1', 'C'], nx: 0.67, ny: 0.56 },
    ],
    outputs: [{ id: 'O1', label: 'BUS', src: 'G2', nx: 0.89, ny: 0.56 }],
    truthFn: ([a, b, c]) => [(a | b) & c],
  },
  {
    id: 10, title: '终极全加器', mode: 'truth',
    desc: '终极挑战！配置 5 枚逻辑芯片完成三位全加器 (A + B + Cin → SUM, COUT)。',
    inputs: [
      { id: 'A', label: 'A', init: 1, nx: 0.08, ny: 0.24 },
      { id: 'B', label: 'B', init: 1, nx: 0.08, ny: 0.50 },
      { id: 'C', label: 'Cin', init: 0, nx: 0.08, ny: 0.76 },
    ],
    gates: [
      { id: 'G1', type: 'AND', prog: true, sol: 'XOR', in: ['A', 'B'], nx: 0.32, ny: 0.28 },
      { id: 'G2', type: 'OR', prog: true, sol: 'AND', in: ['A', 'B'], nx: 0.32, ny: 0.68 },
      { id: 'G3', type: 'OR', prog: true, sol: 'XOR', in: ['G1', 'C'], nx: 0.58, ny: 0.24 },
      { id: 'G4', type: 'NAND', prog: true, sol: 'AND', in: ['G1', 'C'], nx: 0.58, ny: 0.52 },
      { id: 'G5', type: 'AND', prog: true, sol: 'OR', in: ['G2', 'G4'], nx: 0.74, ny: 0.68 },
    ],
    outputs: [
      { id: 'O1', label: 'SUM', src: 'G3', nx: 0.90, ny: 0.24 },
      { id: 'O2', label: 'COUT', src: 'G5', nx: 0.90, ny: 0.68 },
    ],
    truthFn: ([a, b, c]) => [a ^ b ^ c, (a & b) | ((a ^ b) & c)],
  },
];

function evaluateCircuit(lv, inputVals, gateTypes) {
  const vals = { ...inputVals };
  for (const g of lv.gates) {
    const t = gateTypes[g.id] || g.type;
    const a = vals[g.in[0]] || 0;
    const b = g.in.length > 1 ? (vals[g.in[1]] || 0) : 0;
    vals[g.id] = evalGate(t, a, b);
  }
  return vals;
}

function buildTruthRows(lv, gateTypes) {
  const n = lv.inputs.length;
  const rows = [];
  for (let mask = 0; mask < (1 << n); mask++) {
    const bits = [];
    const inMap = {};
    for (let i = 0; i < n; i++) {
      const bit = (mask >> (n - 1 - i)) & 1;
      bits.push(bit);
      inMap[lv.inputs[i].id] = bit;
    }
    const vals = evaluateCircuit(lv, inMap, gateTypes);
    const actual = lv.outputs.map((o) => vals[o.src]);
    const expected = lv.truthFn(bits);
    const ok = actual.every((v, idx) => v === expected[idx]);
    rows.push({ bits, actual, expected, ok });
  }
  return rows;
}

function drawRoundedRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

export default {
  id: 'g088',
  mount(container, ctx) {
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g088-root {
        width: 100%; height: 100%; display: flex; flex-direction: column;
        background: #d1d5db; color: #111827; font-family: system-ui, -apple-system, sans-serif;
        user-select: none; overflow: hidden;
      }
      .g088-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        padding: 6px 12px; background: #1f2937; color: #f3f4f6; border-bottom: 2px solid #ef4444;
        font-size: 12px;
      }
      .g088-lvls { display: flex; gap: 4px; flex-wrap: wrap; }
      .g088-lv {
        border: 1px solid #4b5563; background: #374151; color: #e5e7eb;
        font: inherit; font-size: 11px; padding: 2px 7px; border-radius: 3px; cursor: pointer;
      }
      .g088-lv:hover { border-color: #93c5fd; }
      .g088-lv.active { background: #1d4ed8; border-color: #93c5fd; color: #fff; font-weight: 700; }
      .g088-lv.done { border-color: #22c55e; color: #86efac; }
      .g088-btn {
        border: 1px solid #6b7280; background: #374151; color: #f9fafb;
        font: inherit; font-size: 12px; padding: 3px 10px; border-radius: 3px; cursor: pointer;
      }
      .g088-btn:hover { background: #4b5563; }
      .g088-btn.go { background: #ef4444; border-color: #fca5a5; font-weight: 700; }
      .g088-btn.go:hover { background: #dc2626; }
      .g088-info {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 5px 12px; background: #e5e7eb; border-bottom: 1px solid #cbd5e1;
        font-size: 12px; color: #1e293b;
      }
      .g088-stage { flex: 1; min-height: 0; position: relative; }
    `;
    document.head.appendChild(styleEl);

    const root = document.createElement('div');
    root.className = 'g088-root';
    container.innerHTML = '';
    container.appendChild(root);

    root.innerHTML = `
      <div class="g088-bar">
        <div style="display:flex;align-items:center;gap:8px;font-weight:700;">
          <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#ef4444;box-shadow:0 0 6px #ef4444;"></span>
          <span>数字逻辑实验台 // 74HC-LAB</span>
        </div>
        <div class="g088-lvls" id="g088-lvls"></div>
        <div style="display:flex;gap:6px;">
          <button class="g088-btn" id="g088-hint">提示 (-15分)</button>
          <button class="g088-btn" id="g088-rst">重置</button>
          <button class="g088-btn go" id="g088-next" style="display:none;">下一电路 →</button>
        </div>
      </div>
      <div class="g088-info">
        <span id="g088-desc"></span>
        <span id="g088-status" style="font-weight:700;color:#1d4ed8;"></span>
      </div>
      <div class="g088-stage" id="g088-stage"></div>
    `;

    const lvlsEl = root.querySelector('#g088-lvls');
    const descEl = root.querySelector('#g088-desc');
    const statusEl = root.querySelector('#g088-status');
    const hintBtn = root.querySelector('#g088-hint');
    const rstBtn = root.querySelector('#g088-rst');
    const nextBtn = root.querySelector('#g088-next');
    const stageEl = root.querySelector('#g088-stage');

    const { canvas, ctx: c, resize } = ctx.utils.createHiDPICanvas(stageEl);
    let W = stageEl.clientWidth || 720;
    let H = stageEl.clientHeight || 420;

    let curIdx = 0;
    let score = 0;
    let hintsUsed = 0;
    let solved = new Set();
    let inputVals = {};
    let gateTypes = {};
    let hoverHit = null;
    let flashTimer = 0;
    let pulseT = 0;
    let hitBoxes = [];

    function loadLevel(idx) {
      curIdx = idx;
      const lv = LEVELS[curIdx];
      inputVals = {};
      for (const inp of lv.inputs) inputVals[inp.id] = inp.init;
      gateTypes = {};
      for (const g of lv.gates) gateTypes[g.id] = g.type;
      flashTimer = 0;
      syncUI();
    }

    function isCurrentSolved() {
      const lv = LEVELS[curIdx];
      if (lv.mode === 'switch') {
        const vals = evaluateCircuit(lv, inputVals, gateTypes);
        return lv.outputs.every((o) => vals[o.src] === o.target);
      }
      const rows = buildTruthRows(lv, gateTypes);
      return rows.every((r) => r.ok);
    }

    function checkWin() {
      if (solved.has(curIdx)) return;
      if (isCurrentSolved()) {
        solved.add(curIdx);
        flashTimer = 1.2;
        const pts = Math.max(50, 110 + curIdx * 20 - hintsUsed * 15);
        score += pts;
        ctx.audio.sfx('win', 'default');
        ctx.reportScore(score);
        if (solved.size === LEVELS.length) ctx.reportState('won');
        syncUI();
      }
    }

    function syncUI() {
      const lv = LEVELS[curIdx];
      lvlsEl.innerHTML = '';
      LEVELS.forEach((l, i) => {
        const b = document.createElement('button');
        b.className = 'g088-lv' + (i === curIdx ? ' active' : '') + (solved.has(i) ? ' done' : '');
        b.textContent = `L${l.id}${solved.has(i) ? '✓' : ''}`;
        b.onclick = () => {
          ctx.audio.sfx('click', 'default');
          loadLevel(i);
        };
        lvlsEl.appendChild(b);
      });

      const modeTag = lv.mode === 'switch' ? '[开关调试]' : '[真值表选型]';
      descEl.textContent = `L${lv.id} ${lv.title} ${modeTag} — ${lv.desc}`;
      const ok = isCurrentSolved();
      statusEl.textContent = ok ? '✓ 电路验真通过！' : (lv.mode === 'switch' ? '点击输入开关 A-D 切换 0/1' : '点击蓝框芯片切换 AND/OR/XOR/NAND');
      statusEl.style.color = ok ? '#15803d' : '#1d4ed8';
      nextBtn.style.display = ok && solved.size < LEVELS.length ? 'inline-block' : 'none';
      ctx.setHudInfo(`电路 L${lv.id}/10 · ${lv.title} · 已通电 ${solved.size}/10 · 积分 ${score}`);
    }

    hintBtn.onclick = () => {
      const lv = LEVELS[curIdx];
      if (isCurrentSolved()) return;
      hintsUsed++;
      if (lv.mode === 'switch') {
        const wrong = lv.inputs.find((inp) => inputVals[inp.id] !== lv.solution[inp.id]);
        if (wrong) inputVals[wrong.id] = lv.solution[wrong.id];
      } else {
        const wrong = lv.gates.find((g) => g.prog && gateTypes[g.id] !== g.sol);
        if (wrong) gateTypes[wrong.id] = wrong.sol;
      }
      ctx.audio.sfx('bell', 'default');
      checkWin();
      syncUI();
    };

    rstBtn.onclick = () => {
      ctx.audio.sfx('click', 'default');
      loadLevel(curIdx);
    };

    nextBtn.onclick = () => {
      const nxt = LEVELS.findIndex((_, i) => i > curIdx && !solved.has(i));
      const any = LEVELS.findIndex((_, i) => !solved.has(i));
      loadLevel(nxt >= 0 ? nxt : (any >= 0 ? any : 0));
      ctx.audio.sfx('score', 'default');
    };

    function getBoardLayout() {
      const lv = LEVELS[curIdx];
      const hasTable = lv.mode === 'truth';
      const pad = 14;
      const tableW = hasTable ? Math.min(245, Math.max(175, W * 0.30)) : 0;
      const bx = pad;
      const by = pad;
      const bw = Math.max(220, W - pad * 2 - (hasTable ? tableW + 12 : 0));
      const bh = Math.max(180, H - pad * 2);
      const tx = bx + bw + 12;
      return { bx, by, bw, bh, tx, ty: by, tw: tableW, th: bh, hasTable };
    }

    function drawBreadboardSurface(bx, by, bw, bh) {
      // Matte ABS breadboard body
      c.save();
      c.shadowColor = 'rgba(15,23,42,0.22)';
      c.shadowBlur = 12;
      c.shadowOffsetY = 4;
      c.fillStyle = '#f3f4f6';
      drawRoundedRect(c, bx, by, bw, bh, 10);
      c.fill();
      c.restore();

      c.strokeStyle = '#9ca3af';
      c.lineWidth = 2;
      drawRoundedRect(c, bx, by, bw, bh, 10);
      c.stroke();

      // Top +5V red rail & Bottom GND blue rail
      const railY1 = by + 22;
      const railY2 = by + bh - 22;
      c.strokeStyle = '#ef4444';
      c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(bx + 26, railY1); c.lineTo(bx + bw - 26, railY1); c.stroke();
      c.strokeStyle = '#1d4ed8';
      c.beginPath(); c.moveTo(bx + 26, railY2); c.lineTo(bx + bw - 26, railY2); c.stroke();

      c.font = 'bold 10px monospace';
      c.fillStyle = '#ef4444';
      c.textAlign = 'left';
      c.fillText('+5V', bx + 8, railY1 + 3);
      c.fillStyle = '#1d4ed8';
      c.fillText('GND', bx + 6, railY2 + 3);

      // Center DIP trench
      const midY = by + bh / 2;
      c.fillStyle = '#e5e7eb';
      c.fillRect(bx + 18, midY - 6, bw - 36, 12);
      c.strokeStyle = '#d1d5db';
      c.lineWidth = 1;
      c.strokeRect(bx + 18, midY - 6, bw - 36, 12);

      // Pin hole matrix
      const step = 16;
      c.fillStyle = '#cbd5e1';
      for (let x = bx + 28; x < bx + bw - 22; x += step) {
        for (let y = by + 34; y < by + bh - 30; y += step) {
          if (Math.abs(y - midY) < 10) continue;
          c.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
      }

      // Corner mounting screws
      const screws = [
        [bx + 12, by + 12], [bx + bw - 12, by + 12],
        [bx + 12, by + bh - 12], [bx + bw - 12, by + bh - 12],
      ];
      for (const [sx, sy] of screws) {
        c.fillStyle = '#94a3b8';
        c.beginPath(); c.arc(sx, sy, 4.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#475569';
        c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(sx - 3, sy - 2); c.lineTo(sx + 3, sy + 2); c.stroke();
      }
    }

    function drawWire(x1, y1, x2, y2, high) {
      const dx = Math.max(24, (x2 - x1) * 0.45);
      // Shadow
      c.save();
      c.beginPath();
      c.moveTo(x1, y1 + 3);
      c.bezierCurveTo(x1 + dx, y1 + 3, x2 - dx, y2 + 3, x2, y2 + 3);
      c.strokeStyle = 'rgba(15,23,42,0.14)';
      c.lineWidth = 5;
      c.stroke();

      // Insulated wire core
      c.beginPath();
      c.moveTo(x1, y1);
      c.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
      c.strokeStyle = high ? '#ef4444' : '#1d4ed8';
      c.lineWidth = high ? 4 : 3.2;
      c.lineCap = 'round';
      c.stroke();

      // Animated high-voltage current pulse
      if (high) {
        c.strokeStyle = '#fef08a';
        c.lineWidth = 2;
        c.setLineDash([6, 16]);
        c.lineDashOffset = -pulseT * 42;
        c.stroke();
        c.setLineDash([]);
      }

      // Pin terminals
      c.fillStyle = '#475569';
      c.beginPath(); c.arc(x1, y1, 3.2, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x2, y2, 3.2, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawSwitch(x, y, label, val, isHover) {
      const w = 52, h = 32;
      const rx = x - w / 2, ry = y - h / 2;
      c.save();
      // DIP switch housing
      c.fillStyle = val ? '#dc2626' : '#334155';
      drawRoundedRect(c, rx, ry, w, h, 5);
      c.fill();
      c.strokeStyle = isHover ? '#f59e0b' : '#1e293b';
      c.lineWidth = isHover ? 2.5 : 1.5;
      c.stroke();

      // Sliding white toggle nub
      const nubX = val ? rx + w - 22 : rx + 4;
      c.fillStyle = '#f8fafc';
      drawRoundedRect(c, nubX, ry + 5, 18, h - 10, 3);
      c.fill();

      c.fillStyle = '#ffffff';
      c.font = 'bold 11px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(val ? '1' : '0', val ? rx + 14 : rx + w - 14, y);

      c.fillStyle = '#1e293b';
      c.font = 'bold 11px monospace';
      c.fillText(label, x, ry - 10);
      c.restore();
      return { rx, ry, rw: w, rh: h };
    }

    function drawGateChip(x, y, type, outVal, prog, isHover) {
      const w = 74, h = 44;
      const rx = x - w / 2, ry = y - h / 2;
      c.save();
      // Metallic DIP legs top & bottom
      c.fillStyle = '#94a3b8';
      for (let i = 0; i < 4; i++) {
        const px = rx + 10 + i * 16;
        c.fillRect(px, ry - 5, 5, 5);
        c.fillRect(px, ry + h, 5, 5);
      }

      // Programmable socket highlight
      if (prog) {
        c.strokeStyle = isHover ? '#ef4444' : '#1d4ed8';
        c.lineWidth = isHover ? 2.5 : 1.8;
        c.setLineDash([4, 3]);
        drawRoundedRect(c, rx - 5, ry - 8, w + 10, h + 16, 7);
        c.stroke();
        c.setLineDash([]);
      }

      // IC black epoxy body
      c.fillStyle = prog ? '#1e3a8a' : '#1f2937';
      drawRoundedRect(c, rx, ry, w, h, 4);
      c.fill();
      c.strokeStyle = outVal ? '#ef4444' : '#64748b';
      c.lineWidth = 2;
      c.stroke();

      // IC notch on left
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(rx, y, 5, -Math.PI / 2, Math.PI / 2);
      c.fill();

      // Engraved gate name
      c.fillStyle = '#f8fafc';
      c.font = 'bold 13px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(type, x + 2, y - 5);

      // Live output bit pill + click hint
      c.font = '10px monospace';
      c.fillStyle = outVal ? '#fca5a5' : '#93c5fd';
      c.fillText(prog ? `OUT:${outVal} ↻` : `OUT:${outVal}`, x + 2, y + 11);
      c.restore();
      return { rx: rx - 5, ry: ry - 8, rw: w + 10, rh: h + 16 };
    }

    function drawLED(x, y, label, val, target) {
      c.save();
      const matched = target === undefined ? val === 1 : val === target;
      // Glow halo when lit
      if (val) {
        const g = c.createRadialGradient(x, y, 2, x, y, 28);
        g.addColorStop(0, 'rgba(239,68,68,0.65)');
        g.addColorStop(1, 'rgba(239,68,68,0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(x, y, 28, 0, Math.PI * 2); c.fill();
      }
      // Chrome bezel
      c.fillStyle = '#64748b';
      c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.fill();
      // LED dome
      const dome = c.createRadialGradient(x - 4, y - 4, 2, x, y, 13);
      if (val) {
        dome.addColorStop(0, '#fecaca');
        dome.addColorStop(0.55, '#ef4444');
        dome.addColorStop(1, '#991b1b');
      } else {
        dome.addColorStop(0, '#64748b');
        dome.addColorStop(1, '#1e293b');
      }
      c.fillStyle = dome;
      c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill();

      c.fillStyle = '#ffffff';
      c.font = 'bold 11px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(val), x, y);

      c.fillStyle = '#111827';
      c.font = 'bold 11px monospace';
      c.fillText(label, x, y - 24);
      if (target !== undefined) {
        c.fillStyle = matched ? '#15803d' : '#b91c1c';
        c.font = 'bold 10px monospace';
        c.fillText(`目标:${target} ${matched ? '✓' : '✗'}`, x, y + 25);
      }
      c.restore();
    }

    function drawTruthPanel(tx, ty, tw, th, lv) {
      const rows = buildTruthRows(lv, gateTypes);
      const passed = rows.filter((r) => r.ok).length;

      c.save();
      c.fillStyle = '#111827';
      drawRoundedRect(c, tx, ty, tw, th, 8);
      c.fill();
      c.strokeStyle = passed === rows.length ? '#22c55e' : '#1d4ed8';
      c.lineWidth = 2;
      c.stroke();

      // Header
      c.fillStyle = '#f8fafc';
      c.font = 'bold 12px monospace';
      c.textAlign = 'left';
      c.fillText(`真值表验证 (${passed}/${rows.length})`, tx + 10, ty + 20);

      // Column header
      const inHdr = lv.inputs.map((i) => i.id).join(' ');
      const outHdr = lv.outputs.map((o) => o.label.slice(0, 3)).join(' ');
      c.fillStyle = '#93c5fd';
      c.font = 'bold 10px monospace';
      c.fillText(`${inHdr}`, tx + 10, ty + 38);
      c.fillText(`目标`, tx + tw * 0.44, ty + 38);
      c.fillText(`实测`, tx + tw * 0.67, ty + 38);
      c.fillText(`态`, tx + tw - 22, ty + 38);

      c.strokeStyle = 'rgba(148,163,184,0.3)';
      c.beginPath(); c.moveTo(tx + 8, ty + 44); c.lineTo(tx + tw - 8, ty + 44); c.stroke();

      const rowH = Math.min(28, (th - 62) / Math.max(4, rows.length));
      const curBits = lv.inputs.map((i) => inputVals[i.id]);

      rows.forEach((r, idx) => {
        const ry = ty + 50 + idx * rowH;
        const isLive = r.bits.every((b, bi) => b === curBits[bi]);
        if (isLive) {
          c.fillStyle = 'rgba(29,78,216,0.35)';
          c.fillRect(tx + 6, ry - 2, tw - 12, rowH - 2);
        }
        c.font = '11px monospace';
        c.fillStyle = '#e5e7eb';
        c.fillText(r.bits.join(' '), tx + 10, ry + rowH * 0.52);
        c.fillStyle = '#fde68a';
        c.fillText(r.expected.join(' '), tx + tw * 0.46, ry + rowH * 0.52);
        c.fillStyle = r.ok ? '#86efac' : '#fca5a5';
        c.fillText(r.actual.join(' '), tx + tw * 0.69, ry + rowH * 0.52);

        // Status mini-LED
        c.fillStyle = r.ok ? '#22c55e' : '#ef4444';
        c.beginPath();
        c.arc(tx + tw - 16, ry + rowH * 0.45, 4.5, 0, Math.PI * 2);
        c.fill();
      });

      // Output legend at bottom
      c.fillStyle = '#94a3b8';
      c.font = '10px monospace';
      c.fillText(`输出: ${outHdr}`, tx + 10, ty + th - 10);
      c.restore();
    }

    function render(dt) {
      pulseT += dt;
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

      c.clearRect(0, 0, W, H);
      c.fillStyle = '#d1d5db';
      c.fillRect(0, 0, W, H);

      const lv = LEVELS[curIdx];
      const layout = getBoardLayout();
      const { bx, by, bw, bh, tx, ty, tw, th, hasTable } = layout;

      drawBreadboardSurface(bx, by, bw, bh);

      const vals = evaluateCircuit(lv, inputVals, gateTypes);
      const pos = {};
      for (const inp of lv.inputs) {
        pos[inp.id] = { x: bx + inp.nx * bw, y: by + inp.ny * bh };
      }
      for (const g of lv.gates) {
        pos[g.id] = { x: bx + g.nx * bw, y: by + g.ny * bh };
      }
      for (const o of lv.outputs) {
        pos[o.id] = { x: bx + o.nx * bw, y: by + o.ny * bh };
      }

      // Draw wires first (inputs/gates -> gates, gates -> outputs)
      for (const g of lv.gates) {
        const gp = pos[g.id];
        g.in.forEach((srcId, i) => {
          const sp = pos[srcId];
          const sx = sp.x + (lv.inputs.some((x) => x.id === srcId) ? 26 : 37);
          const sy = sp.y;
          const dy = g.in.length === 1 ? 0 : (i === 0 ? -10 : 10);
          drawWire(sx, sy, gp.x - 37, gp.y + dy, vals[srcId] === 1);
        });
      }
      for (const o of lv.outputs) {
        const sp = pos[o.src];
        const op = pos[o.id];
        drawWire(sp.x + 37, sp.y, op.x - 16, op.y, vals[o.src] === 1);
      }

      // Draw interactive switches & gates and record hitboxes
      hitBoxes = [];
      for (const inp of lv.inputs) {
        const p = pos[inp.id];
        const isH = hoverHit && hoverHit.kind === 'switch' && hoverHit.id === inp.id;
        const box = drawSwitch(p.x, p.y, inp.label, inputVals[inp.id], isH);
        hitBoxes.push({ kind: 'switch', id: inp.id, ...box });
      }
      for (const g of lv.gates) {
        const p = pos[g.id];
        const isH = hoverHit && hoverHit.kind === 'gate' && hoverHit.id === g.id;
        const box = drawGateChip(p.x, p.y, gateTypes[g.id], vals[g.id], !!g.prog, isH);
        if (g.prog) hitBoxes.push({ kind: 'gate', id: g.id, ...box });
      }
      for (const o of lv.outputs) {
        const p = pos[o.id];
        drawLED(p.x, p.y, o.label, vals[o.src], o.target);
      }

      if (hasTable) {
        drawTruthPanel(tx, ty, tw, th, lv);
      }

      // Victory flash ring
      if (flashTimer > 0) {
        c.save();
        c.strokeStyle = `rgba(34, 197, 94, ${Math.min(0.85, flashTimer)})`;
        c.lineWidth = 6;
        drawRoundedRect(c, bx + 2, by + 2, bw - 4, bh - 4, 10);
        c.stroke();
        c.restore();
      }
    }

    function findHit(mx, my) {
      for (const h of hitBoxes) {
        if (mx >= h.rx && mx <= h.rx + h.rw && my >= h.ry && my <= h.ry + h.rh) return h;
      }
      return null;
    }

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      hoverHit = findHit(mx, my);
      canvas.style.cursor = hoverHit ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = findHit(mx, my);
      if (!hit) return;
      if (hit.kind === 'switch') {
        inputVals[hit.id] = inputVals[hit.id] ? 0 : 1;
        ctx.audio.playTone(inputVals[hit.id] ? 660 : 420, 0.045, 'triangle', 0.25);
        checkWin();
        syncUI();
      } else if (hit.kind === 'gate') {
        const cur = gateTypes[hit.id];
        const next = PROG_GATES[(PROG_GATES.indexOf(cur) + 1) % PROG_GATES.length];
        gateTypes[hit.id] = next;
        ctx.audio.sfx('click', 'retro');
        checkWin();
        syncUI();
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      const lv = LEVELS[curIdx];
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= lv.inputs.length) {
        const id = lv.inputs[num - 1].id;
        inputVals[id] = inputVals[id] ? 0 : 1;
        ctx.audio.playTone(inputVals[id] ? 660 : 420, 0.045, 'triangle', 0.25);
        checkWin();
        syncUI();
      } else if (e.key === ' ' && isCurrentSolved() && solved.size < LEVELS.length) {
        nextBtn.click();
      } else if (e.key.toLowerCase() === 'r') {
        loadLevel(curIdx);
      } else if (e.key.toLowerCase() === 'h') {
        hintBtn.click();
      }
    });

    ctx.onResize(() => {
      const s = resize();
      W = s.w;
      H = s.h;
    });

    ctx.raf(render);

    function restart() {
      score = 0;
      hintsUsed = 0;
      solved = new Set();
      ctx.reportState('playing');
      loadLevel(0);
      ctx.setTimeout(() => {
        const s = resize();
        W = s.w;
        H = s.h;
      }, 30);
    }

    ctx.addCleanup(() => {
      styleEl.remove();
      container.innerHTML = '';
    });

    restart();
    return {
      restart,
      destroy() {
        styleEl.remove();
        container.innerHTML = '';
      },
    };
  },
};
