// g083: 冷战密码破译 (Spy Dossier Mastermind) — 冷战间谍档案夹
const PEGS = [
  { id: 0, name: '朱红', sym: '▲', bg: '#b91c1c', border: '#7f1d1d', fg: '#fef2f2' },
  { id: 1, name: '普蓝', sym: '●', bg: '#1d4ed8', border: '#1e3a8a', fg: '#eff6ff' },
  { id: 2, name: '军绿', sym: '■', bg: '#15803d', border: '#14532d', fg: '#f0fdf4' },
  { id: 3, name: '琥珀', sym: '◆', bg: '#ca8a04', border: '#854d0e', fg: '#fefce8' },
  { id: 4, name: '暗紫', sym: '★', bg: '#6d28d9', border: '#4c1d95', fg: '#f5f3ff' },
  { id: 5, name: '象牙', sym: '✚', bg: '#f8fafc', border: '#475569', fg: '#1f2937' },
];

const MODES = {
  standard: { key: 'standard', label: '标准机密', slots: 4, maxSteps: 8, allowDup: true, bonus: 100, desc: '4位·可重色·8步' },
  recruit:  { key: 'recruit',  label: '新兵演练', slots: 4, maxSteps: 8, allowDup: false, bonus: 0,   desc: '4位·不重色·8步' },
  duplex:   { key: 'duplex',   label: '绝密双工', slots: 5, maxSteps: 10, allowDup: true, bonus: 220, desc: '5位·可重色·10步' },
};

const RANKS = ['见习译电员', '外勤破译官', '秘密档案官', '密码科主管', '王牌情报局长'];

function evaluateMastermind(guess, secret) {
  let exact = 0;
  const sRem = {};
  const gRem = {};
  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) {
      exact++;
    } else {
      sRem[secret[i]] = (sRem[secret[i]] || 0) + 1;
      gRem[guess[i]] = (gRem[guess[i]] || 0) + 1;
    }
  }
  let misplaced = 0;
  for (const k of Object.keys(gRem)) {
    misplaced += Math.min(gRem[k], sRem[k] || 0);
  }
  return { exact, misplaced };
}

function generateSecret(mode) {
  const pool = PEGS.map(p => p.id);
  const res = [];
  if (mode.allowDup) {
    for (let i = 0; i < mode.slots; i++) {
      res.push(pool[Math.floor(Math.random() * pool.length)]);
    }
  } else {
    const sh = pool.slice();
    for (let i = sh.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [sh[i], sh[j]] = [sh[j], sh[i]];
    }
    for (let i = 0; i < mode.slots; i++) res.push(sh[i]);
  }
  return res;
}

export default {
  id: 'g083',
  mount(container, ctx) {
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g083-root {
        position: relative; width: 100%; height: 100%; overflow: hidden;
        background: #b5a587;
        background-image:
          radial-gradient(rgba(31,41,55,0.06) 1px, transparent 0),
          linear-gradient(135deg, #c6b697 0%, #a99777 100%);
        background-size: 16px 16px, 100% 100%;
        color: #1f2937;
        font-family: "Courier New", "SF Mono", "PingFang SC", "Songti SC", monospace;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: clamp(6px, 1.3vh, 14px); box-sizing: border-box; user-select: none;
      }
      .g083-folder {
        width: 100%; max-width: 900px; height: 100%; max-height: 640px;
        display: flex; flex-direction: column; position: relative;
      }
      .g083-tabs-bar {
        display: flex; align-items: flex-end; justify-content: space-between;
        padding: 0 12px; gap: 6px; flex-shrink: 0;
      }
      .g083-folder-tab {
        background: #dfd3b8; border: 1.5px solid #8a7b5e; border-bottom: none;
        border-radius: 6px 6px 0 0; padding: 4px 12px 3px;
        font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: #1f2937;
        display: flex; align-items: center; gap: 8px;
      }
      .g083-red-dot {
        width: 8px; height: 8px; border-radius: 50%; background: #991b1b;
        display: inline-block;
      }
      .g083-mode-tabs { display: flex; gap: 4px; }
      .g083-mtab {
        font-family: inherit; font-size: 11px; font-weight: 700;
        padding: 3px 9px; border: 1px solid #8a7b5e; border-bottom: none;
        border-radius: 4px 4px 0 0; background: #cabca0; color: #374151;
        cursor: pointer; transition: all 0.14s;
      }
      .g083-mtab.active { background: #dfd3b8; color: #991b1b; border-color: #1f2937; }
      .g083-spread {
        flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr;
        background: #dfd3b8; border: 1.5px solid #6b5f47; border-radius: 0 6px 6px 6px;
        box-shadow: 0 10px 28px rgba(31,41,55,0.28), inset 0 1px 0 rgba(255,255,255,0.4);
        position: relative; overflow: hidden;
      }
      .g083-spread::after {
        content: ""; position: absolute; top: 0; bottom: 0; left: 50%; width: 16px;
        transform: translateX(-50%); pointer-events: none;
        background: linear-gradient(90deg, transparent, rgba(31,41,55,0.12) 48%, rgba(255,255,255,0.18) 52%, transparent);
      }
      .g083-page {
        padding: clamp(8px, 1.4vh, 14px) clamp(10px, 1.6vw, 18px);
        display: flex; flex-direction: column; gap: clamp(6px, 1vh, 10px);
        min-height: 0; overflow: hidden; position: relative;
      }
      .g083-sheet-head {
        display: flex; justify-content: space-between; align-items: flex-start;
        border-bottom: 2px solid #1f2937; padding-bottom: 5px; gap: 6px; flex-shrink: 0;
      }
      .g083-title { margin: 0; font-size: clamp(14px, 2.2vh, 18px); font-weight: 900; letter-spacing: 0.08em; }
      .g083-sub { font-size: 10px; color: #4b5563; letter-spacing: 0.06em; }
      .g083-stamp {
        border: 2px solid #991b1b; color: #991b1b; font-size: 10px; font-weight: 900;
        padding: 2px 7px; letter-spacing: 0.14em; transform: rotate(-4deg);
        white-space: nowrap; background: rgba(153,27,27,0.05);
      }
      .g083-stamp.clear { border-color: #15803d; color: #15803d; background: rgba(21,128,61,0.08); }
      .g083-secret-box {
        background: #ece2cc; border: 1.5px dashed #991b1b; padding: 6px 10px;
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        flex-shrink: 0; position: relative;
      }
      .g083-secret-label {
        font-size: 11px; font-weight: 900; color: #991b1b; letter-spacing: 0.08em;
      }
      .g083-secret-pegs { display: flex; gap: 7px; align-items: center; }
      .g083-rows {
        flex: 1; min-height: 0; display: flex; flex-direction: column;
        justify-content: space-evenly; gap: 4px;
      }
      .g083-row {
        display: flex; align-items: center; justify-content: space-between;
        padding: clamp(4px, 0.7vh, 7px) 8px;
        background: rgba(247, 241, 227, 0.72);
        border: 1px solid rgba(31,41,55,0.2); border-radius: 3px;
        transition: all 0.15s;
      }
      .g083-row.active {
        background: #faf5e8; border: 1.5px solid #991b1b;
        box-shadow: 0 2px 8px rgba(153,27,27,0.16);
      }
      .g083-row.past { background: rgba(235, 226, 204, 0.75); }
      .g083-row.shake { animation: g083-shake 0.34s ease; }
      @keyframes g083-shake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-5px); }
        75% { transform: translateX(5px); }
      }
      .g083-step-no {
        font-size: 11px; font-weight: 900; color: #4b5563; width: 22px; flex-shrink: 0;
      }
      .g083-row.active .g083-step-no { color: #991b1b; }
      .g083-slots { display: flex; gap: clamp(5px, 0.9vw, 9px); align-items: center; }
      .g083-slot {
        width: clamp(28px, 4.4vh, 36px); height: clamp(28px, 4.4vh, 36px);
        border-radius: 50%; border: 1.5px dashed #6b7280; background: #e5dac1;
        display: flex; align-items: center; justify-content: center;
        font-size: clamp(12px, 1.8vh, 15px); font-weight: 900;
        position: relative; box-sizing: border-box; transition: transform 0.12s, box-shadow 0.12s;
      }
      .g083-row.active .g083-slot { cursor: pointer; border-style: solid; border-color: #9ca3af; }
      .g083-slot.cursor { box-shadow: 0 0 0 2.5px #991b1b; transform: scale(1.06); }
      .g083-slot.peg {
        border-style: solid; border-width: 2px;
        box-shadow: inset 0 2px 3px rgba(255,255,255,0.38), 0 2px 4px rgba(31,41,55,0.28);
      }
      .g083-slot.secret-hidden {
        background: #1f2937; border: 1.5px solid #991b1b; color: #dfd3b8; font-size: 14px;
      }
      .g083-fb {
        display: flex; align-items: center; gap: 6px; min-width: 78px; justify-content: flex-end;
      }
      .g083-pins {
        display: grid; grid-template-columns: repeat(2, 10px); gap: 3px;
        padding: 3px 5px; background: #d5c7a7; border: 1px solid #9c8d6f; border-radius: 3px;
      }
      .g083-pins.five { grid-template-columns: repeat(3, 9px); }
      .g083-pin {
        width: 9px; height: 9px; border-radius: 50%;
        background: rgba(31,41,55,0.14); border: 1px solid rgba(31,41,55,0.22);
      }
      .g083-pin.exact { background: #1f2937; border-color: #991b1b; box-shadow: 0 0 0 1px rgba(153,27,27,0.35); }
      .g083-pin.misplaced { background: #fffdf7; border-color: #374151; }
      .g083-fb-txt { font-size: 10.5px; font-weight: 800; color: #374151; white-space: nowrap; }
      .g083-intel-slip {
        background: #f5eedb; border: 1px solid #a8997a; border-left: 3px solid #991b1b;
        padding: 5px 8px; font-size: 11px; line-height: 1.4; color: #1f2937;
        flex-shrink: 0; min-height: 32px; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .g083-control-panel {
        background: #ece2cc; border: 1px solid #8a7b5e; border-radius: 3px;
        padding: clamp(7px, 1.2vh, 10px); display: flex; flex-direction: column;
        gap: 7px; flex-shrink: 0;
      }
      .g083-tray-head {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 10.5px; color: #4b5563; font-weight: 700;
      }
      .g083-tray {
        display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px;
      }
      .g083-peg-wrap {
        display: flex; flex-direction: column; align-items: center; gap: 2px; position: relative;
      }
      .g083-peg-btn {
        width: clamp(32px, 4.8vh, 42px); height: clamp(32px, 4.8vh, 42px);
        border-radius: 50%; border: 2px solid #1f2937; cursor: pointer;
        font-family: inherit; font-size: clamp(13px, 2vh, 16px); font-weight: 900;
        display: flex; align-items: center; justify-content: center;
        box-shadow: inset 0 2px 4px rgba(255,255,255,0.4), 0 2px 5px rgba(31,41,55,0.28);
        transition: transform 0.1s, opacity 0.15s; position: relative;
      }
      .g083-peg-btn:hover { transform: translateY(-2px) scale(1.05); }
      .g083-peg-btn.elim { opacity: 0.34; }
      .g083-peg-btn.elim::after {
        content: ""; position: absolute; left: -3px; right: -3px; top: 50%;
        height: 2.5px; background: #991b1b; transform: rotate(-32deg);
      }
      .g083-peg-tag { font-size: 10px; color: #374151; font-weight: 700; }
      .g083-actions {
        display: flex; gap: 6px; align-items: center; justify-content: space-between;
      }
      .g083-btn {
        font-family: inherit; font-size: 12px; font-weight: 800; letter-spacing: 0.05em;
        padding: 6px 10px; border: 1.5px solid #1f2937; background: #dfd3b8;
        color: #1f2937; cursor: pointer; border-radius: 2px; transition: all 0.13s;
      }
      .g083-btn:hover:not(:disabled) { background: #1f2937; color: #dfd3b8; }
      .g083-btn.submit {
        flex: 1; background: #991b1b; border-color: #7f1d1d; color: #fef2f2;
        letter-spacing: 0.12em;
      }
      .g083-btn.submit:hover:not(:disabled) { background: #7f1d1d; }
      .g083-btn:disabled { opacity: 0.42; cursor: not-allowed; }
      .g083-legend {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 10.5px; color: #4b5563; border-top: 1px dashed #9c8d6f; padding-top: 5px;
      }
      .g083-banner {
        position: absolute; inset: 0; background: rgba(31,41,55,0.52);
        display: flex; align-items: center; justify-content: center; z-index: 20; padding: 14px;
      }
      .g083-card {
        background: #dfd3b8; border: 2px solid #1f2937; outline: 4px solid #dfd3b8;
        padding: 18px 22px; max-width: 370px; width: 100%; text-align: center;
        box-shadow: 0 14px 36px rgba(0,0,0,0.42);
      }
      .g083-card-stamp {
        display: inline-block; border: 2.5px solid #991b1b; color: #991b1b;
        padding: 2px 12px; font-size: 12px; font-weight: 900; letter-spacing: 0.18em;
        transform: rotate(-3deg); margin-bottom: 8px;
      }
      .g083-card-stamp.win { border-color: #15803d; color: #15803d; }
      @media (max-width: 680px) {
        .g083-spread { grid-template-columns: 1fr; overflow-y: auto; }
        .g083-spread::after { display: none; }
      }
    `;
    document.head.appendChild(styleEl);
    ctx.addCleanup(() => styleEl.remove());

    const root = document.createElement('div');
    root.className = 'g083-root';
    container.appendChild(root);
    ctx.addCleanup(() => root.remove());

    let modeKey = 'standard';
    let missionNo = 1;
    let totalScore = 0;
    let streak = 0;
    let solvedCount = 0;

    let secret = [];
    let history = []; // [{ guess: [], fb: { exact, misplaced } }]
    let draft = [];
    let cursor = 0;
    let eliminated = new Set();
    let hintUsed = false;
    let intelMsg = '提示：右键点击色钉可划红线排除；支持键盘 1-6 输入。';
    let status = 'playing'; // playing | won | lost

    const el = {};

    function mode() {
      return MODES[modeKey];
    }

    function getRank() {
      return RANKS[Math.min(RANKS.length - 1, Math.floor(solvedCount / 2))];
    }

    function buildUI() {
      root.innerHTML = `
        <div class="g083-folder">
          <div class="g083-tabs-bar">
            <div class="g083-folder-tab">
              <span class="g083-red-dot"></span>
              <span data-ref="fileTab">FILE #083-01 · CIPHER DIVISION</span>
            </div>
            <div class="g083-mode-tabs">
              ${Object.values(MODES).map(m =>
                `<button type="button" class="g083-mtab ${m.key === modeKey ? 'active' : ''}" data-mode="${m.key}">${m.label}</button>`
              ).join('')}
            </div>
          </div>
          <div class="g083-spread">
            <div class="g083-page">
              <div class="g083-sheet-head">
                <div>
                  <h1 class="g083-title">冷战密码破译</h1>
                  <div class="g083-sub" data-ref="subLeft">绝密案卷 #01 · 4位·可重色·8步</div>
                </div>
                <div class="g083-stamp" data-ref="stamp">TOP SECRET</div>
              </div>
              <div class="g083-secret-box">
                <div class="g083-secret-label">机密密文</div>
                <div class="g083-secret-pegs" data-ref="secretPegs"></div>
              </div>
              <div class="g083-rows" data-ref="leftRows"></div>
              <div class="g083-intel-slip">
                <span data-ref="intelText"></span>
                <button type="button" class="g083-btn" data-ref="hintBtn" style="padding:3px 8px;font-size:11px;white-space:nowrap;">截获情报</button>
              </div>
            </div>
            <div class="g083-page">
              <div class="g083-sheet-head">
                <div>
                  <div style="font-size:13px;font-weight:900;letter-spacing:0.06em;">审验记录 · 续页</div>
                  <div class="g083-sub" data-ref="rankInfo">职级：见习译电员 · 连胜 0</div>
                </div>
                <div style="font-size:11px;font-weight:800;color:#991b1b;" data-ref="stepCounter">步数 0/8</div>
              </div>
              <div class="g083-rows" data-ref="rightRows"></div>
              <div class="g083-control-panel">
                <div class="g083-tray-head">
                  <span>色钉供应盘 (点击填入 · 右键划除)</span>
                  <span style="color:#991b1b;" data-ref="dupFlag">允许重复色</span>
                </div>
                <div class="g083-tray" data-ref="tray"></div>
                <div class="g083-actions">
                  <button type="button" class="g083-btn" data-ref="backBtn">退格 ⌫</button>
                  <button type="button" class="g083-btn" data-ref="clearBtn">清空</button>
                  <button type="button" class="g083-btn submit" data-ref="submitBtn">提交审验 (Enter)</button>
                </div>
                <div class="g083-legend">
                  <span>● 黑钉 = 色位皆准</span>
                  <span>○ 白钉 = 色对位错</span>
                  <span>键 1-6 / ←→</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      el.fileTab = root.querySelector('[data-ref="fileTab"]');
      el.subLeft = root.querySelector('[data-ref="subLeft"]');
      el.stamp = root.querySelector('[data-ref="stamp"]');
      el.secretPegs = root.querySelector('[data-ref="secretPegs"]');
      el.leftRows = root.querySelector('[data-ref="leftRows"]');
      el.rightRows = root.querySelector('[data-ref="rightRows"]');
      el.intelText = root.querySelector('[data-ref="intelText"]');
      el.hintBtn = root.querySelector('[data-ref="hintBtn"]');
      el.rankInfo = root.querySelector('[data-ref="rankInfo"]');
      el.stepCounter = root.querySelector('[data-ref="stepCounter"]');
      el.dupFlag = root.querySelector('[data-ref="dupFlag"]');
      el.tray = root.querySelector('[data-ref="tray"]');
      el.backBtn = root.querySelector('[data-ref="backBtn"]');
      el.clearBtn = root.querySelector('[data-ref="clearBtn"]');
      el.submitBtn = root.querySelector('[data-ref="submitBtn"]');

      root.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          const mk = btn.getAttribute('data-mode');
          if (mk === modeKey) return;
          modeKey = mk;
          root.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
          ctx.audio.sfx('click', 'paper');
          startMission(false);
        });
      });

      el.hintBtn.addEventListener('click', useIntelHint);
      el.backBtn.addEventListener('click', deletePeg);
      el.clearBtn.addEventListener('click', () => {
        if (status !== 'playing') return;
        draft = Array(mode().slots).fill(null);
        cursor = 0;
        ctx.audio.sfx('click', 'paper');
        render();
      });
      el.submitBtn.addEventListener('click', submitDraft);
    }

    function pegStyle(pegId) {
      const p = PEGS[pegId];
      return `background:${p.bg};border-color:${p.border};color:${p.fg};`;
    }

    function renderRowEl(rowIdx) {
      const m = mode();
      const isPast = rowIdx < history.length;
      const isActive = rowIdx === history.length && status === 'playing';
      const row = document.createElement('div');
      row.className = 'g083-row' + (isActive ? ' active' : isPast ? ' past' : '');
      row.dataset.row = String(rowIdx);

      const num = document.createElement('div');
      num.className = 'g083-step-no';
      num.textContent = String(rowIdx + 1).padStart(2, '0');
      row.appendChild(num);

      const slotsDiv = document.createElement('div');
      slotsDiv.className = 'g083-slots';
      for (let c = 0; c < m.slots; c++) {
        const s = document.createElement('div');
        s.className = 'g083-slot';
        const val = isPast ? history[rowIdx].guess[c] : isActive ? draft[c] : null;
        if (val !== null && val !== undefined) {
          s.classList.add('peg');
          s.setAttribute('style', pegStyle(val));
          s.textContent = PEGS[val].sym;
        }
        if (isActive) {
          if (c === cursor) s.classList.add('cursor');
          s.addEventListener('click', () => {
            if (c === cursor && draft[c] !== null) {
              draft[c] = null;
            } else {
              cursor = c;
            }
            ctx.audio.sfx('click', 'paper');
            render();
          });
        }
        slotsDiv.appendChild(s);
      }
      row.appendChild(slotsDiv);

      const fbDiv = document.createElement('div');
      fbDiv.className = 'g083-fb';
      const pins = document.createElement('div');
      pins.className = 'g083-pins' + (m.slots === 5 ? ' five' : '');
      const fb = isPast ? history[rowIdx].fb : null;
      for (let i = 0; i < m.slots; i++) {
        const pin = document.createElement('div');
        pin.className = 'g083-pin';
        if (fb) {
          if (i < fb.exact) pin.classList.add('exact');
          else if (i < fb.exact + fb.misplaced) pin.classList.add('misplaced');
        }
        pins.appendChild(pin);
      }
      const txt = document.createElement('span');
      txt.className = 'g083-fb-txt';
      txt.textContent = fb ? `${fb.exact}黑${fb.misplaced}白` : isActive ? '待审' : '--';
      fbDiv.appendChild(pins);
      fbDiv.appendChild(txt);
      row.appendChild(fbDiv);

      return row;
    }

    function render() {
      const m = mode();
      const half = Math.ceil(m.maxSteps / 2);

      el.fileTab.textContent = `FILE #083-${String(missionNo).padStart(2, '0')} · CIPHER DIVISION`;
      el.subLeft.textContent = `绝密案卷 #${String(missionNo).padStart(2, '0')} · ${m.desc}`;
      el.rankInfo.textContent = `职级：${getRank()} · 连胜 ${streak}`;
      el.stepCounter.textContent = `步数 ${history.length}/${m.maxSteps}`;
      el.dupFlag.textContent = m.allowDup ? '允许重复色' : '无重复色';
      el.intelText.textContent = intelMsg;
      el.hintBtn.disabled = hintUsed || status !== 'playing';
      el.hintBtn.textContent = hintUsed ? '情报已用' : '截获情报 (-120)';

      el.stamp.className = 'g083-stamp' + (status === 'won' ? ' clear' : '');
      el.stamp.textContent = status === 'won' ? 'DECLASSIFIED' : status === 'lost' ? 'COMPROMISED' : 'TOP SECRET';

      // Secret strip
      el.secretPegs.innerHTML = '';
      for (let i = 0; i < m.slots; i++) {
        const s = document.createElement('div');
        if (status === 'playing') {
          s.className = 'g083-slot secret-hidden';
          s.textContent = '?';
        } else {
          s.className = 'g083-slot peg';
          s.setAttribute('style', pegStyle(secret[i]));
          s.textContent = PEGS[secret[i]].sym;
        }
        el.secretPegs.appendChild(s);
      }

      // Rows split across left & right dossier pages
      el.leftRows.innerHTML = '';
      el.rightRows.innerHTML = '';
      for (let r = 0; r < m.maxSteps; r++) {
        (r < half ? el.leftRows : el.rightRows).appendChild(renderRowEl(r));
      }

      // Tray
      el.tray.innerHTML = '';
      PEGS.forEach((p, idx) => {
        const wrap = document.createElement('div');
        wrap.className = 'g083-peg-wrap';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'g083-peg-btn' + (eliminated.has(p.id) ? ' elim' : '');
        btn.setAttribute('style', pegStyle(p.id));
        btn.textContent = p.sym;
        btn.title = `${idx + 1}号 ${p.name}（右键排除标记）`;
        btn.addEventListener('click', () => pickPeg(p.id));
        btn.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          if (eliminated.has(p.id)) eliminated.delete(p.id);
          else eliminated.add(p.id);
          ctx.audio.sfx('click', 'paper');
          render();
        });
        const tag = document.createElement('span');
        tag.className = 'g083-peg-tag';
        tag.textContent = `${idx + 1}.${p.name}`;
        wrap.appendChild(btn);
        wrap.appendChild(tag);
        el.tray.appendChild(wrap);
      });

      const canSubmit = status === 'playing' && draft.every(v => v !== null);
      el.submitBtn.disabled = !canSubmit;
      el.backBtn.disabled = status !== 'playing';
      el.clearBtn.disabled = status !== 'playing';

      ctx.setHudInfo(`案卷 #${missionNo} · ${m.label} · 步数 ${history.length}/${m.maxSteps} · 连胜 ${streak}`);
    }

    function pickPeg(pegId) {
      if (status !== 'playing') return;
      const m = mode();
      if (!m.allowDup && draft.includes(pegId) && draft[cursor] !== pegId) {
        intelMsg = `【演练规则】不可重复使用「${PEGS[pegId].name}」！`;
        ctx.audio.sfx('error', 'paper');
        render();
        return;
      }
      draft[cursor] = pegId;
      ctx.audio.sfx('rim', 'wood');
      const nextEmpty = draft.findIndex((v, i) => i > cursor && v === null);
      if (nextEmpty !== -1) cursor = nextEmpty;
      else {
        const anyEmpty = draft.findIndex(v => v === null);
        if (anyEmpty !== -1) cursor = anyEmpty;
        else cursor = Math.min(m.slots - 1, cursor + 1);
      }
      render();
    }

    function deletePeg() {
      if (status !== 'playing') return;
      if (draft[cursor] !== null) {
        draft[cursor] = null;
      } else {
        for (let i = cursor - 1; i >= 0; i--) {
          if (draft[i] !== null) {
            draft[i] = null;
            cursor = i;
            break;
          }
        }
      }
      ctx.audio.sfx('click', 'paper');
      render();
    }

    function useIntelHint() {
      if (hintUsed || status !== 'playing') return;
      hintUsed = true;
      // Pick a slot not yet confirmed exact in latest guess, or random slot
      const m = mode();
      const candidates = [];
      const last = history[history.length - 1]?.guess;
      for (let i = 0; i < m.slots; i++) {
        if (!last || last[i] !== secret[i]) candidates.push(i);
      }
      const slot = candidates.length
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : Math.floor(Math.random() * m.slots);
      const peg = PEGS[secret[slot]];
      intelMsg = `【截获密电】第 ${slot + 1} 位确认为「${slot + 1}→${peg.id + 1}.${peg.name}${peg.sym}」`;
      if (draft[slot] === null) draft[slot] = peg.id;
      ctx.audio.sfx('bell', 'paper');
      render();
    }

    function shakeActiveRow() {
      const rEl = root.querySelector(`.g083-row[data-row="${history.length}"]`);
      if (!rEl) return;
      rEl.classList.remove('shake');
      void rEl.offsetWidth;
      rEl.classList.add('shake');
    }

    function showMissionModal(won) {
      const prev = root.querySelector('.g083-banner');
      if (prev) prev.remove();
      const m = mode();
      const b = document.createElement('div');
      b.className = 'g083-banner';
      b.innerHTML = `
        <div class="g083-card">
          <div class="g083-card-stamp ${won ? 'win' : ''}">${won ? 'DECLASSIFIED · 破译成功' : 'COMPROMISED · 破译失败'}</div>
          <h3 style="margin:4px 0 6px;font-size:19px;">${won ? `第 ${history.length} 步击破机密！` : '8步耗尽，敌方已更换密码'}</h3>
          <div style="display:flex;justify-content:center;gap:8px;margin:10px 0;">
            ${secret.map(id => `<div class="g083-slot peg" style="${pegStyle(id)}">${PEGS[id].sym}</div>`).join('')}
          </div>
          <div style="font-size:12px;color:#374151;margin-bottom:14px;">
            职级：<b>${getRank()}</b> · 累计总分：<b>${totalScore}</b> · 连胜：<b>${streak}</b>
          </div>
          <div style="display:flex;justify-content:center;gap:8px;">
            <button type="button" class="g083-btn submit" data-act="next" style="flex:0 1 auto;padding:7px 20px;">下一份案卷 (Enter)</button>
            <button type="button" class="g083-btn" data-act="close">检视档案</button>
          </div>
        </div>
      `;
      b.querySelector('[data-act="next"]').addEventListener('click', () => {
        b.remove();
        missionNo++;
        startMission(false);
      });
      b.querySelector('[data-act="close"]').addEventListener('click', () => b.remove());
      root.appendChild(b);
    }

    function submitDraft() {
      if (status !== 'playing') return;
      const m = mode();
      if (draft.some(v => v === null)) {
        shakeActiveRow();
        ctx.audio.sfx('error', 'paper');
        intelMsg = `请先填满全部 ${m.slots} 个密码槽位再提交审验。`;
        render();
        return;
      }

      const guess = draft.slice();
      const fb = evaluateMastermind(guess, secret);
      history.push({ guess, fb });
      draft = Array(m.slots).fill(null);
      cursor = 0;

      if (fb.exact === m.slots) {
        status = 'won';
        solvedCount++;
        streak++;
        const pts = Math.max(100, (m.maxSteps - history.length + 1) * 180 + streak * 80 + m.bonus - (hintUsed ? 120 : 0));
        totalScore += pts;
        intelMsg = `破译成功！本案卷获评 +${pts} 分。`;
        ctx.reportScore(totalScore);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'paper');
        render();
        ctx.setTimeout(() => showMissionModal(true), 380);
      } else if (history.length >= m.maxSteps) {
        status = 'lost';
        streak = 0;
        intelMsg = '审验次数用尽，绝密密码已公开。';
        ctx.reportScore(totalScore);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'paper');
        render();
        ctx.setTimeout(() => showMissionModal(false), 380);
      } else {
        ctx.audio.sfx('drum', 'paper');
        intelMsg = `第 ${history.length} 步审验：${fb.exact} 颗黑钉精准命中，${fb.misplaced} 颗白钉色对位错。`;
        render();
      }
    }

    function startMission(fullReset) {
      const prev = root.querySelector('.g083-banner');
      if (prev) prev.remove();
      if (fullReset) {
        missionNo = 1;
        totalScore = 0;
        streak = 0;
        solvedCount = 0;
      }
      const m = mode();
      secret = generateSecret(m);
      history = [];
      draft = Array(m.slots).fill(null);
      cursor = 0;
      eliminated.clear();
      hintUsed = false;
      status = 'playing';
      intelMsg = `案卷 #${String(missionNo).padStart(2, '0')} 就绪：${m.maxSteps}步内破译${m.slots}位密码（右键色钉可标记排除）。`;
      ctx.reportState('playing');
      render();
    }

    buildUI();
    startMission(true);

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
        if (status !== 'playing') return;
        const m = mode();
        if (e.key === 'ArrowLeft') {
          cursor = (cursor - 1 + m.slots) % m.slots;
          render();
        } else if (e.key === 'ArrowRight') {
          cursor = (cursor + 1) % m.slots;
          render();
        } else if (e.key === ' ') {
          submitDraft();
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const nextBtn = root.querySelector('[data-act="next"]');
        if (nextBtn) { nextBtn.click(); return; }
        submitDraft();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        deletePeg();
      } else if (/^[1-6]$/.test(e.key)) {
        pickPeg(Number(e.key) - 1);
      } else if (e.key === 'h' || e.key === 'H') {
        useIntelHint();
      }
    });

    return {
      restart() {
        startMission(true);
      },
      destroy() {},
    };
  },
};
