// g087 — 绿屏密文破译 (Enigma Cipher Cracker)
// Visual Style: 复古绿字密码终端 | Palette: #06130b, #22c55e, #86efac

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ENG_FREQ = {
  A: 8.17, B: 1.49, C: 2.78, D: 4.25, E: 12.70, F: 2.23, G: 2.02, H: 6.09,
  I: 6.97, J: 0.15, K: 0.77, L: 4.03, M: 2.41, N: 6.75, O: 7.51, P: 1.93,
  Q: 0.10, R: 5.99, S: 6.33, T: 9.06, U: 2.76, V: 0.98, W: 2.36, X: 0.15,
  Y: 1.97, Z: 0.07,
};

const TELEGRAMS = [
  {
    code: 'TG-01', name: '北港黎明电报', mode: 'caesar', shift: 7,
    plain: 'DAWN STRIKE AT NORTH HARBOR SEND THE FLEET AT ONCE',
    cn: '黎明突袭北港，即刻派遣全部舰队出发。',
    tip: '观察频谱：将最高绿柱对准基准红/浅绿线 E、T、A 的位置。',
  },
  {
    code: 'TG-02', name: '绿色电波密信', mode: 'caesar', shift: 13,
    plain: 'THE SECRET CODE HIDES INSIDE THE GREEN RADIO SIGNAL',
    cn: '秘密代码正隐藏在这段绿色无线电信号之中。',
    tip: '经典的 ROT13 半周移位，左右微调滑块匹配高频字母 E 和 T。',
  },
  {
    code: 'TG-03', name: '午夜钟楼接头', mode: 'caesar', shift: 19,
    plain: 'MEET AGENT ZERO NEAR THE OLD CLOCK TOWER AT MIDNIGHT',
    cn: '午夜在旧钟楼附近与零号特工秘密接头。',
    tip: '反向或正向滑动均可，观察 2-3 字母短词 THE、AT 浮现。',
  },
  {
    code: 'TG-04', name: '营地黄金调拨', mode: 'columnar', cols: 4, perm: [2, 0, 3, 1], shift: 0,
    plain: 'SEND MORE GOLD TO BASE CAMP FAST',
    cn: '火速向大本营调运更多黄金储备。',
    tip: '点击两列标题交换列序，使每行拼出完整英文单词。',
  },
  {
    code: 'TG-05', name: '东桥守卫急电', mode: 'columnar', cols: 4, perm: [3, 1, 0, 2], shift: 0,
    plain: 'HOLD EAST BRIDGE UNTIL SUN RISES',
    cn: '死守东侧大桥，直至朝阳升起。',
    tip: '列换位不改变字母本身，寻找首字母和空格对齐的列顺序。',
  },
  {
    code: 'TG-06', name: '北矿金库秘钥', mode: 'columnar', cols: 5, perm: [3, 0, 4, 1, 2], shift: 5,
    plain: 'STEEL VAULT KEY HIDES IN NORTH MINE',
    cn: '精钢金库钥匙隐藏在北部矿井深处。',
    tip: '双重加密！先调移位滑块让频谱吻合，再交换 5 列恢复语序。',
  },
  {
    code: 'TG-07', name: '恩尼格玛初阶', mode: 'sub', seed: 107, reveal: 6,
    plain: 'THE ENIGMA MACHINE TURNS EVERY MESSAGE INTO A PUZZLE',
    cn: '恩尼格玛密码机将每一份电报都化作精巧谜题。',
    tip: '点击密文字母再按键盘或下方字母表替换；注意三字母高频词 THE。',
  },
  {
    code: 'TG-08', name: '频率分析原理', mode: 'sub', seed: 218, reveal: 4,
    plain: 'FREQUENCY ANALYSIS REVEALS THE HIDDEN LETTERS OF ANY CIPHER',
    cn: '频率分析能揭示任何替换密码中隐藏的字母规律。',
    tip: '先替换出现次数最多的密文字母为 E、T、A、S、N，逐步推导。',
  },
  {
    code: 'TG-09', name: '月夜港口潜行', mode: 'sub', seed: 339, reveal: 3,
    plain: 'SILENT SHADOWS WATCH THE HARBOR WHILE SHIPS SAIL UNDER MOONLIGHT',
    cn: '寂静暗影凝视着港口，船队在月色下悄然起航。',
    tip: '双写字母（如 OO、LL）与常见后缀 -ING / -ED 是极佳突破口。',
  },
  {
    code: 'TG-10', name: '终极密码电报', mode: 'sub', seed: 499, reveal: 2,
    plain: 'KNOWLEDGE IS THE GREATEST KEY THAT UNLOCKS EVERY SECRET VAULT',
    cn: '知识是最伟大的钥匙，能开启世间一切秘密金库。',
    tip: '终极单表替换挑战！善用频谱直方图与短词结构（IS、THE、KEY）。',
  },
];

function shiftText(str, delta) {
  const d = ((delta % 26) + 26) % 26;
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c >= 65 && c <= 90) out += String.fromCharCode(((c - 65 + d) % 26) + 65);
    else out += str[i];
  }
  return out;
}

function applyColumnPerm(plain, cols, perm) {
  const rows = Math.ceil(plain.length / cols);
  const padded = plain.padEnd(rows * cols, ' ');
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) row.push(padded[r * cols + perm[c]]);
    grid.push(row);
  }
  return grid;
}

function makeSubCipher(seed, createSeededRng) {
  const rng = createSeededRng(seed);
  const arr = ALPHABET.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Ensure no fixed points
  for (let i = 0; i < 26; i++) {
    if (arr[i] === ALPHABET[i]) {
      const j = (i + 1) % 26;
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  const enc = {};
  const dec = {};
  for (let i = 0; i < 26; i++) {
    enc[ALPHABET[i]] = arr[i];
    dec[arr[i]] = ALPHABET[i];
  }
  return { enc, dec };
}

function letterFrequencies(text) {
  const counts = {};
  let total = 0;
  for (const ch of ALPHABET) counts[ch] = 0;
  for (const ch of text) {
    if (counts[ch] !== undefined) {
      counts[ch]++;
      total++;
    }
  }
  const pct = {};
  for (const ch of ALPHABET) pct[ch] = total > 0 ? (counts[ch] / total) * 100 : 0;
  return { counts, pct, total };
}

function frequencyMatchScore(text) {
  const { pct, total } = letterFrequencies(text);
  if (!total) return 0;
  let chi = 0;
  for (const ch of ALPHABET) {
    const diff = pct[ch] - ENG_FREQ[ch];
    chi += (diff * diff) / (ENG_FREQ[ch] + 0.8);
  }
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-chi / 95))));
}

export default {
  id: 'g087',
  mount(container, ctx) {
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g087-root {
        position: relative; width: 100%; height: 100%; overflow: hidden;
        background: radial-gradient(ellipse at 50% 35%, #0c2615 0%, #06130b 65%, #020804 100%);
        color: #86efac; font-family: 'JetBrains Mono', 'Fira Code', 'SFMono-Regular', Menlo, Consolas, monospace;
        display: flex; flex-direction: column; padding: 10px 14px; box-sizing: border-box; gap: 8px;
        user-select: none;
      }
      .g087-root::before {
        content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 5;
        background: repeating-linear-gradient(0deg, rgba(34,197,94,0.055) 0px, rgba(34,197,94,0.055) 1px, transparent 1px, transparent 3px);
      }
      .g087-root::after {
        content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 6;
        box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.75);
      }
      .g087-top {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        border: 1px solid rgba(34,197,94,0.4); background: rgba(6,19,11,0.82);
        padding: 6px 10px; border-radius: 4px; z-index: 2;
      }
      .g087-brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 13px; color: #86efac; text-shadow: 0 0 8px rgba(34,197,94,0.65); }
      .g087-dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 8px #22c55e; animation: g087-blink 1.4s infinite; }
      @keyframes g087-blink { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
      .g087-channels { display: flex; gap: 4px; flex-wrap: wrap; }
      .g087-ch {
        border: 1px solid rgba(34,197,94,0.35); background: rgba(6,19,11,0.9); color: #4ade80;
        font: inherit; font-size: 11px; padding: 2px 6px; border-radius: 3px; cursor: pointer;
        transition: all 0.12s;
      }
      .g087-ch:hover { border-color: #86efac; background: rgba(34,197,94,0.18); }
      .g087-ch.active { background: #22c55e; color: #041108; font-weight: 700; border-color: #86efac; box-shadow: 0 0 8px rgba(34,197,94,0.7); }
      .g087-ch.solved { border-color: #86efac; color: #bbf7d0; }
      .g087-ch.solved::after { content: '✓'; margin-left: 2px; font-size: 10px; }
      .g087-main {
        flex: 1; min-height: 0; display: grid; grid-template-rows: auto minmax(92px, 0.95fr) minmax(0, 1.35fr);
        gap: 8px; z-index: 2;
      }
      .g087-panel {
        border: 1px solid rgba(34,197,94,0.38); background: rgba(4,16,9,0.85);
        border-radius: 4px; padding: 8px 12px; display: flex; flex-direction: column; gap: 6px;
        box-shadow: inset 0 0 18px rgba(34,197,94,0.07);
      }
      .g087-panel-hd {
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        font-size: 11px; color: #4ade80; border-bottom: 1px dashed rgba(34,197,94,0.28); padding-bottom: 4px;
      }
      .g087-badge {
        padding: 1px 6px; border-radius: 2px; border: 1px solid rgba(134,239,172,0.45);
        background: rgba(34,197,94,0.14); color: #86efac; font-size: 11px;
      }
      .g087-msg-box {
        display: flex; flex-wrap: wrap; gap: 3px 2px; align-items: flex-end; line-height: 1.25;
        padding: 4px 2px; overflow-y: auto; max-height: 115px;
      }
      .g087-word { display: inline-flex; gap: 2px; margin-right: 10px; margin-bottom: 4px; }
      .g087-cell {
        display: inline-flex; flex-direction: column; align-items: center; min-width: 17px;
        padding: 2px 2px; border-radius: 2px; transition: background 0.1s;
      }
      .g087-cell.clickable { cursor: pointer; }
      .g087-cell.clickable:hover { background: rgba(34,197,94,0.18); }
      .g087-cell.sel { background: rgba(34,197,94,0.34); outline: 1px solid #86efac; }
      .g087-c-cip { font-size: 10px; color: rgba(134,239,172,0.52); }
      .g087-c-dec { font-size: 16px; font-weight: 700; color: #86efac; text-shadow: 0 0 7px rgba(34,197,94,0.55); }
      .g087-c-dec.unmapped { color: rgba(34,197,94,0.45); text-shadow: none; }
      .g087-c-dec.locked { color: #dcfce7; text-shadow: 0 0 10px #22c55e; }
      .g087-hist-wrap { position: relative; flex: 1; min-height: 70px; width: 100%; }
      .g087-controls { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; min-height: 0; }
      .g087-slider-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .g087-slider {
        flex: 1; min-width: 140px; accent-color: #22c55e; cursor: pointer; height: 6px;
      }
      .g087-btn {
        border: 1px solid rgba(34,197,94,0.55); background: rgba(34,197,94,0.12); color: #86efac;
        font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 3px; cursor: pointer;
        transition: all 0.12s;
      }
      .g087-btn:hover { background: rgba(34,197,94,0.28); border-color: #86efac; }
      .g087-btn.primary { background: #22c55e; color: #031108; font-weight: 700; border-color: #86efac; }
      .g087-btn.primary:hover { background: #4ade80; }
      .g087-col-grid { display: inline-grid; gap: 4px; align-self: center; }
      .g087-col-hd {
        border: 1px solid #22c55e; background: rgba(34,197,94,0.15); color: #86efac;
        padding: 4px 10px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; border-radius: 3px;
      }
      .g087-col-hd.sel { background: #22c55e; color: #041209; box-shadow: 0 0 10px #22c55e; }
      .g087-col-cell {
        text-align: center; padding: 2px 8px; border: 1px solid rgba(34,197,94,0.2);
        background: rgba(6,19,11,0.7); font-size: 14px; font-weight: 700; color: #86efac;
      }
      .g087-col-cell.hl { background: rgba(34,197,94,0.2); border-color: rgba(134,239,172,0.5); }
      .g087-kbd { display: grid; grid-template-columns: repeat(13, minmax(0, 1fr)); gap: 4px; }
      .g087-key {
        border: 1px solid rgba(34,197,94,0.4); background: rgba(6,19,11,0.9); color: #86efac;
        font: inherit; font-size: 12px; font-weight: 700; padding: 5px 0; text-align: center;
        border-radius: 3px; cursor: pointer;
      }
      .g087-key:hover { background: rgba(34,197,94,0.26); border-color: #86efac; }
      .g087-key.used { opacity: 0.45; border-style: dashed; }
      .g087-key.active { background: #22c55e; color: #041108; }
      .g087-banner {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        padding: 7px 10px; border: 1px solid #22c55e; background: rgba(34,197,94,0.16);
        border-radius: 4px; color: #dcfce7; font-size: 12px;
        box-shadow: 0 0 16px rgba(34,197,94,0.28);
      }
      .g087-tip { font-size: 11px; color: rgba(134,239,172,0.75); }
    `;
    document.head.appendChild(styleEl);

    const root = document.createElement('div');
    root.className = 'g087-root';
    container.innerHTML = '';
    container.appendChild(root);

    // Build static layout skeleton
    root.innerHTML = `
      <div class="g087-top">
        <div class="g087-brand"><span class="g087-dot"></span><span>ENIGMA-CRT // 绿屏密文终端</span></div>
        <div class="g087-channels" id="g087-ch"></div>
      </div>
      <div class="g087-main">
        <div class="g087-panel">
          <div class="g087-panel-hd">
            <span id="g087-meta"></span>
            <span id="g087-match" class="g087-badge"></span>
          </div>
          <div class="g087-msg-box" id="g087-msg"></div>
          <div id="g087-solved-slot"></div>
        </div>
        <div class="g087-panel" style="padding:6px 10px;">
          <div class="g087-panel-hd">
            <span>实时字母频率直方图 (绿柱=当前译文 · 浅框=英文标准 ETAOIN)</span>
            <span id="g087-topfreq"></span>
          </div>
          <div class="g087-hist-wrap" id="g087-hist"></div>
        </div>
        <div class="g087-panel g087-controls" id="g087-ctrl"></div>
      </div>
    `;

    const chBar = root.querySelector('#g087-ch');
    const metaEl = root.querySelector('#g087-meta');
    const matchEl = root.querySelector('#g087-match');
    const msgEl = root.querySelector('#g087-msg');
    const solvedSlot = root.querySelector('#g087-solved-slot');
    const topFreqEl = root.querySelector('#g087-topfreq');
    const histWrap = root.querySelector('#g087-hist');
    const ctrlEl = root.querySelector('#g087-ctrl');

    const histCanvasObj = ctx.utils.createHiDPICanvas(histWrap);
    let hw = histCanvasObj.w;
    let hh = histCanvasObj.h;
    const hctx = histCanvasObj.ctx;

    // Precompute cipher data for all 10 telegrams
    const levels = TELEGRAMS.map((t) => {
      if (t.mode === 'caesar') {
        return { ...t, cipher: shiftText(t.plain, t.shift) };
      }
      if (t.mode === 'columnar') {
        const shifted = t.shift ? shiftText(t.plain, t.shift) : t.plain;
        const grid = applyColumnPerm(shifted, t.cols, t.perm);
        return { ...t, cipherGrid: grid };
      }
      const { enc, dec } = makeSubCipher(t.seed, ctx.utils.createSeededRng);
      let cipher = '';
      for (const ch of t.plain) cipher += enc[ch] || ch;
      const distinct = [...new Set(cipher.replace(/[^A-Z]/g, '').split(''))];
      const rng = ctx.utils.createSeededRng(t.seed + 77);
      const shuffled = [...distinct].sort(() => rng() - 0.5);
      const locked = {};
      for (let i = 0; i < Math.min(t.reveal, shuffled.length); i++) {
        locked[shuffled[i]] = dec[shuffled[i]];
      }
      return { ...t, cipher, enc, dec, locked };
    });

    let curIdx = 0;
    let score = 0;
    let solved = new Set();
    let scoredLevels = new Set();
    let hintsUsed = 0;
    let levelStates = [];
    let barHeights = new Array(26).fill(0);
    let targetHeights = new Array(26).fill(0);
    let pulsePhase = 0;

    function initLevelState(i) {
      const lv = levels[i];
      if (lv.mode === 'caesar') {
        return { shift: 0, solved: false };
      }
      if (lv.mode === 'columnar') {
        return {
          order: Array.from({ length: lv.cols }, (_, k) => k),
          selCol: -1,
          shift: 0,
          solved: false,
        };
      }
      const map = { ...lv.locked };
      const firstUnmapped = lv.cipher.split('').find((c) => /[A-Z]/.test(c) && !map[c]) || 'A';
      return { map, selCipher: firstUnmapped, solved: false };
    }

    function getDecodedText(i) {
      const lv = levels[i];
      const st = levelStates[i];
      if (lv.mode === 'caesar') {
        return shiftText(lv.cipher, -st.shift);
      }
      if (lv.mode === 'columnar') {
        let raw = '';
        for (let r = 0; r < lv.cipherGrid.length; r++) {
          for (let c = 0; c < lv.cols; c++) {
            raw += lv.cipherGrid[r][st.order[c]];
          }
        }
        raw = raw.trimEnd();
        return lv.shift ? shiftText(raw, -st.shift) : raw;
      }
      let out = '';
      for (const ch of lv.cipher) {
        if (/[A-Z]/.test(ch)) out += st.map[ch] || '_';
        else out += ch;
      }
      return out;
    }

    function checkSolved(i) {
      const lv = levels[i];
      const st = levelStates[i];
      if (st.solved) return;
      const dec = getDecodedText(i);
      if (dec === lv.plain) {
        st.solved = true;
        solved.add(i);
        if (!scoredLevels.has(i)) {
          scoredLevels.add(i);
          const pts = Math.max(40, (100 + i * 25) - hintsUsed * 15);
          score += pts;
          ctx.reportScore(score);
        }
        ctx.audio.sfx('win', 'retro');
        if (solved.size === levels.length) {
          ctx.reportState('won');
        }
        renderAll();
      }
    }

    function updateHud() {
      const lv = levels[curIdx];
      ctx.setHudInfo(`电报 ${curIdx + 1}/10 · ${lv.name} · 已破译 ${solved.size}/10 · 积分 ${score}`);
    }

    function renderChannels() {
      chBar.innerHTML = '';
      levels.forEach((lv, i) => {
        const b = document.createElement('button');
        b.className = 'g087-ch' + (i === curIdx ? ' active' : '') + (solved.has(i) ? ' solved' : '');
        b.textContent = String(i + 1).padStart(2, '0');
        b.title = `${lv.code} ${lv.name}`;
        b.onclick = () => {
          curIdx = i;
          ctx.audio.sfx('click', 'retro');
          renderAll();
        };
        chBar.appendChild(b);
      });
    }

    function renderMessage() {
      const lv = levels[curIdx];
      const st = levelStates[curIdx];
      const dec = getDecodedText(curIdx);
      const modeLabel = lv.mode === 'caesar' ? '凯撒移位' : lv.mode === 'columnar' ? (lv.shift ? '列换位+凯撒' : '列换位矩阵') : '单表替换插板';
      metaEl.textContent = `[${lv.code}] ${lv.name} · 模式: ${modeLabel}`;

      const matchPct = lv.mode === 'sub'
        ? Math.round((Object.keys(st.map).length / new Set(lv.cipher.replace(/[^A-Z]/g, '')).size) * 100)
        : frequencyMatchScore(dec);
      matchEl.textContent = lv.mode === 'sub' ? `字母映射 ${matchPct}%` : `频谱吻合 ${matchPct}%`;

      msgEl.innerHTML = '';
      if (lv.mode === 'sub') {
        const wordsC = lv.cipher.split(' ');
        const wordsD = dec.split(' ');
        wordsC.forEach((wc, wi) => {
          const wd = wordsD[wi] || '';
          const wEl = document.createElement('span');
          wEl.className = 'g087-word';
          for (let k = 0; k < wc.length; k++) {
            const cc = wc[k];
            const dc = wd[k] || '_';
            const cell = document.createElement('span');
            const isLocked = !!lv.locked[cc];
            cell.className = 'g087-cell clickable' + (st.selCipher === cc ? ' sel' : '');
            cell.innerHTML = `<span class="g087-c-cip">${cc}</span><span class="g087-c-dec ${dc === '_' ? 'unmapped' : ''} ${isLocked ? 'locked' : ''}">${dc}</span>`;
            cell.onclick = () => {
              st.selCipher = cc;
              ctx.audio.sfx('click', 'retro');
              renderAll();
            };
            wEl.appendChild(cell);
          }
          msgEl.appendChild(wEl);
        });
      } else {
        const src = lv.mode === 'caesar' ? lv.cipher : dec;
        const wordsD = dec.split(' ');
        const wordsC = src.split(' ');
        wordsD.forEach((wd, wi) => {
          const wEl = document.createElement('span');
          wEl.className = 'g087-word';
          const wc = wordsC[wi] || '';
          for (let k = 0; k < wd.length; k++) {
            const cell = document.createElement('span');
            cell.className = 'g087-cell';
            const topCh = lv.mode === 'caesar' ? (wc[k] || '') : '';
            cell.innerHTML = `${topCh ? `<span class="g087-c-cip">${topCh}</span>` : ''}<span class="g087-c-dec ${st.solved ? 'locked' : ''}">${wd[k]}</span>`;
            wEl.appendChild(cell);
          }
          msgEl.appendChild(wEl);
        });
      }

      // Solved banner
      if (st.solved) {
        const nextBtn = curIdx < levels.length - 1
          ? `<button class="g087-btn primary" id="g087-next">破译下一份电报 →</button>`
          : (solved.size === levels.length
            ? `<span class="g087-badge">全部10份密电破译完成！</span>`
            : `<button class="g087-btn primary" id="g087-next">前往未破译电报 →</button>`);
        solvedSlot.innerHTML = `
          <div class="g087-banner">
            <div><strong>[DECRYPTED]</strong> 译文：${lv.cn}</div>
            ${nextBtn}
          </div>`;
        const nb = solvedSlot.querySelector('#g087-next');
        if (nb) {
          nb.onclick = () => {
            const nxt = levels.findIndex((_, idx) => idx > curIdx && !solved.has(idx));
            const fallback = levels.findIndex((_, idx) => !solved.has(idx));
            curIdx = nxt >= 0 ? nxt : (fallback >= 0 ? fallback : (curIdx + 1) % levels.length);
            ctx.audio.sfx('score', 'retro');
            renderAll();
          };
        }
      } else {
        solvedSlot.innerHTML = '';
      }

      // Update histogram targets
      const freqSrc = lv.mode === 'sub' ? lv.cipher : dec;
      const { pct, counts } = letterFrequencies(freqSrc);
      for (let k = 0; k < 26; k++) targetHeights[k] = pct[ALPHABET[k]];
      const top3 = Object.entries(counts)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k, v]) => `${k}:${v}`)
        .join(' ');
      topFreqEl.textContent = lv.mode === 'sub' ? `密文高频: ${top3}` : `译文高频: ${top3}`;
    }

    function applySubMapping(plainCh) {
      const lv = levels[curIdx];
      const st = levelStates[curIdx];
      if (lv.mode !== 'sub' || st.solved || !st.selCipher) return;
      if (lv.locked[st.selCipher]) {
        ctx.audio.sfx('error', 'retro');
        return;
      }
      // Remove duplicate plainCh from any unlocked cipher letter
      for (const [cKey, pVal] of Object.entries(st.map)) {
        if (pVal === plainCh && !lv.locked[cKey]) delete st.map[cKey];
      }
      st.map[st.selCipher] = plainCh;
      ctx.audio.sfx('click', 'retro');
      // Advance selection to next unmapped cipher letter
      const nextUn = lv.cipher.split('').find((c) => /[A-Z]/.test(c) && !st.map[c]);
      if (nextUn) st.selCipher = nextUn;
      checkSolved(curIdx);
      renderAll();
    }

    function giveHint() {
      const lv = levels[curIdx];
      const st = levelStates[curIdx];
      if (st.solved) return;
      hintsUsed++;
      if (lv.mode === 'caesar') {
        st.shift = lv.shift;
      } else if (lv.mode === 'columnar') {
        if (lv.shift && st.shift !== lv.shift) {
          st.shift = lv.shift;
        } else {
          // Place first misplaced column into its exact slot
          for (let pos = 0; pos < lv.cols; pos++) {
            const wantSrc = lv.perm.indexOf(pos);
            if (st.order[pos] !== wantSrc) {
              const curPos = st.order.indexOf(wantSrc);
              [st.order[pos], st.order[curPos]] = [st.order[curPos], st.order[pos]];
              break;
            }
          }
        }
      } else {
        const distinct = [...new Set(lv.cipher.replace(/[^A-Z]/g, '').split(''))];
        const target = distinct.find((c) => st.map[c] !== lv.dec[c]);
        if (target) {
          const correctP = lv.dec[target];
          for (const [k, v] of Object.entries(st.map)) {
            if (v === correctP && !lv.locked[k]) delete st.map[k];
          }
          st.map[target] = correctP;
          st.selCipher = target;
        }
      }
      ctx.audio.sfx('bell', 'retro');
      checkSolved(curIdx);
      renderAll();
    }

    function renderControls() {
      const lv = levels[curIdx];
      const st = levelStates[curIdx];
      ctrlEl.innerHTML = '';

      const head = document.createElement('div');
      head.className = 'g087-panel-hd';
      head.innerHTML = `<span class="g087-tip">情报提示：${lv.tip}</span>`;
      const actionWrap = document.createElement('div');
      actionWrap.style.display = 'flex';
      actionWrap.style.gap = '6px';
      const hintBtn = document.createElement('button');
      hintBtn.className = 'g087-btn';
      hintBtn.textContent = '破译提示 (-15分)';
      hintBtn.disabled = st.solved;
      hintBtn.onclick = giveHint;
      const rstBtn = document.createElement('button');
      rstBtn.className = 'g087-btn';
      rstBtn.textContent = '重置本关';
      rstBtn.onclick = () => {
        levelStates[curIdx] = initLevelState(curIdx);
        solved.delete(curIdx);
        ctx.audio.sfx('click', 'retro');
        renderAll();
      };
      actionWrap.append(hintBtn, rstBtn);
      head.appendChild(actionWrap);
      ctrlEl.appendChild(head);

      // Caesar slider (for caesar mode or columnar+shift mode)
      if (lv.mode === 'caesar' || (lv.mode === 'columnar' && lv.shift > 0)) {
        const row = document.createElement('div');
        row.className = 'g087-slider-row';
        row.innerHTML = `
          <span style="font-size:12px;">移位量 KEY = <strong id="g087-sval">${String(st.shift).padStart(2, '0')}</strong> (A→${ALPHABET[st.shift]})</span>
          <button class="g087-btn" id="g087-dec">-1</button>
          <input class="g087-slider" id="g087-rng" type="range" min="0" max="25" value="${st.shift}" />
          <button class="g087-btn" id="g087-inc">+1</button>
        `;
        ctrlEl.appendChild(row);
        const setShift = (val) => {
          st.shift = ((val % 26) + 26) % 26;
          ctx.audio.playTone(300 + st.shift * 18, 0.035, 'square', 0.12);
          checkSolved(curIdx);
          renderAll();
        };
        row.querySelector('#g087-dec').onclick = () => setShift(st.shift - 1);
        row.querySelector('#g087-inc').onclick = () => setShift(st.shift + 1);
        row.querySelector('#g087-rng').oninput = (e) => setShift(Number(e.target.value));
      }

      // Columnar transposition grid
      if (lv.mode === 'columnar') {
        const grid = document.createElement('div');
        grid.className = 'g087-col-grid';
        grid.style.gridTemplateColumns = `repeat(${lv.cols}, minmax(46px, 68px))`;
        for (let c = 0; c < lv.cols; c++) {
          const hb = document.createElement('button');
          hb.className = 'g087-col-hd' + (st.selCol === c ? ' sel' : '');
          hb.textContent = `列 ${st.order[c] + 1}`;
          hb.onclick = () => {
            if (st.solved) return;
            if (st.selCol === -1) {
              st.selCol = c;
              ctx.audio.sfx('click', 'retro');
            } else if (st.selCol === c) {
              st.selCol = -1;
            } else {
              [st.order[st.selCol], st.order[c]] = [st.order[c], st.order[st.selCol]];
              st.selCol = -1;
              ctx.audio.sfx('rim', 'retro');
              checkSolved(curIdx);
            }
            renderAll();
          };
          grid.appendChild(hb);
        }
        const previewRows = Math.min(lv.cipherGrid.length, 6);
        for (let r = 0; r < previewRows; r++) {
          for (let c = 0; c < lv.cols; c++) {
            const rawCh = lv.cipherGrid[r][st.order[c]];
            const dispCh = lv.shift ? shiftText(rawCh, -st.shift) : rawCh;
            const cell = document.createElement('div');
            cell.className = 'g087-col-cell' + (st.selCol === c ? ' hl' : '');
            cell.textContent = dispCh === ' ' ? '␣' : dispCh;
            grid.appendChild(cell);
          }
        }
        ctrlEl.appendChild(grid);
      }

      // Substitution plugboard keyboard
      if (lv.mode === 'sub') {
        const info = document.createElement('div');
        info.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:12px;';
        const curMapped = st.map[st.selCipher] || '未映射';
        const lockNote = lv.locked[st.selCipher] ? ' (已锁定基准字)' : '';
        info.innerHTML = `<span>当前选中密文: <strong>${st.selCipher}</strong> → 替换为 <strong>${curMapped}</strong>${lockNote}</span>`;
        const clrBtn = document.createElement('button');
        clrBtn.className = 'g087-btn';
        clrBtn.textContent = '清除此映射';
        clrBtn.onclick = () => {
          if (lv.locked[st.selCipher] || st.solved) return;
          delete st.map[st.selCipher];
          ctx.audio.sfx('click', 'retro');
          renderAll();
        };
        info.appendChild(clrBtn);
        ctrlEl.appendChild(info);

        const usedSet = new Set(Object.values(st.map));
        const kbd = document.createElement('div');
        kbd.className = 'g087-kbd';
        for (const ch of ALPHABET) {
          const btn = document.createElement('button');
          const isCur = st.map[st.selCipher] === ch;
          btn.className = 'g087-key' + (isCur ? ' active' : usedSet.has(ch) ? ' used' : '');
          btn.textContent = ch;
          btn.onclick = () => applySubMapping(ch);
          kbd.appendChild(btn);
        }
        ctrlEl.appendChild(kbd);
      }
    }

    function renderAll() {
      renderChannels();
      renderMessage();
      renderControls();
      updateHud();
    }

    // Interactive click on histogram bar (in sub mode selects that cipher letter)
    const onHistClick = (e) => {
      const lv = levels[curIdx];
      if (lv.mode !== 'sub') return;
      const rect = histCanvasObj.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const idx = Math.floor((x / rect.width) * 26);
      if (idx >= 0 && idx < 26) {
        levelStates[curIdx].selCipher = ALPHABET[idx];
        ctx.audio.sfx('click', 'retro');
        renderAll();
      }
    };
    histCanvasObj.canvas.addEventListener('click', onHistClick);
    ctx.addCleanup(() => histCanvasObj.canvas.removeEventListener('click', onHistClick));

    // Keyboard controls
    ctx.onKey((e) => {
      const lv = levels[curIdx];
      const st = levelStates[curIdx];
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
      }
      if (e.key === ' ' && st.solved) {
        const nxt = levels.findIndex((_, idx) => !solved.has(idx));
        if (nxt >= 0) {
          curIdx = nxt;
          ctx.audio.sfx('score', 'retro');
          renderAll();
        }
        return;
      }
      if (lv.mode === 'caesar' || (lv.mode === 'columnar' && lv.shift > 0)) {
        if (e.key === 'ArrowLeft') {
          st.shift = (st.shift + 25) % 26;
          ctx.audio.playTone(300 + st.shift * 18, 0.035, 'square', 0.12);
          checkSolved(curIdx);
          renderAll();
          return;
        }
        if (e.key === 'ArrowRight') {
          st.shift = (st.shift + 1) % 26;
          ctx.audio.playTone(300 + st.shift * 18, 0.035, 'square', 0.12);
          checkSolved(curIdx);
          renderAll();
          return;
        }
      }
      if (lv.mode === 'sub' && !st.solved) {
        const up = e.key.toUpperCase();
        if (up.length === 1 && up >= 'A' && up <= 'Z') {
          applySubMapping(up);
        } else if (e.key === 'Backspace' && !lv.locked[st.selCipher]) {
          delete st.map[st.selCipher];
          ctx.audio.sfx('click', 'retro');
          renderAll();
        }
      }
    });

    // Resize histogram canvas
    ctx.onResize(() => {
      const s = histCanvasObj.resize();
      hw = s.w;
      hh = s.h;
    });

    // Animated CRT histogram render loop
    ctx.raf((dt) => {
      pulsePhase += dt * 3;
      for (let i = 0; i < 26; i++) {
        barHeights[i] += (targetHeights[i] - barHeights[i]) * Math.min(1, dt * 14);
      }

      ctx.styles.drawCRT(hctx, hw, hh, '#071a0e', 'rgba(34, 197, 94, 0.06)');
      const padL = 8, padR = 8, padT = 8, padB = 18;
      const plotW = hw - padL - padR;
      const plotH = Math.max(20, hh - padT - padB);
      const colW = plotW / 26;
      const maxPct = 18;

      // Subtle horizontal gridlines
      hctx.strokeStyle = 'rgba(34,197,94,0.16)';
      hctx.lineWidth = 1;
      for (let g = 1; g <= 3; g++) {
        const gy = padT + (plotH * g) / 4;
        hctx.beginPath();
        hctx.moveTo(padL, gy);
        hctx.lineTo(hw - padR, gy);
        hctx.stroke();
      }

      const lv = levels[curIdx];
      const st = levelStates[curIdx];
      for (let i = 0; i < 26; i++) {
        const ch = ALPHABET[i];
        const x = padL + i * colW;
        const bw = Math.max(4, colW - 3);
        const curH = Math.min(1, barHeights[i] / maxPct) * plotH;
        const refH = Math.min(1, ENG_FREQ[ch] / maxPct) * plotH;
        const isSel = lv.mode === 'sub' && st.selCipher === ch;

        // Current bar
        hctx.fillStyle = isSel ? '#86efac' : (barHeights[i] > 6.5 ? '#22c55e' : 'rgba(34,197,94,0.62)');
        hctx.fillRect(x + 1.5, padT + plotH - curH, bw, curH);

        // English reference outline marker
        hctx.strokeStyle = 'rgba(134,239,172,0.58)';
        hctx.lineWidth = 1;
        hctx.strokeRect(x + 1.5, padT + plotH - refH, bw, refH);

        // Label
        hctx.fillStyle = isSel ? '#ffffff' : '#86efac';
        hctx.font = `${isSel ? 'bold ' : ''}10px monospace`;
        hctx.textAlign = 'center';
        hctx.fillText(ch, x + colW / 2, hh - 4);
      }

      // Sweep scan highlight
      const sx = ((pulsePhase * 45) % (hw + 60)) - 30;
      const sg = hctx.createLinearGradient(sx - 24, 0, sx + 24, 0);
      sg.addColorStop(0, 'rgba(34,197,94,0)');
      sg.addColorStop(0.5, 'rgba(134,239,172,0.08)');
      sg.addColorStop(1, 'rgba(34,197,94,0)');
      hctx.fillStyle = sg;
      hctx.fillRect(sx - 24, 0, 48, hh);
    });

    function resetAll() {
      curIdx = 0;
      score = 0;
      hintsUsed = 0;
      solved = new Set();
      scoredLevels = new Set();
      levelStates = levels.map((_, i) => initLevelState(i));
      ctx.reportState('playing');
      renderAll();
      // Ensure canvas size after layout paints
      ctx.setTimeout(() => {
        const s = histCanvasObj.resize();
        hw = s.w;
        hh = s.h;
      }, 30);
    }

    ctx.addCleanup(() => {
      styleEl.remove();
      container.innerHTML = '';
    });

    resetAll();
    return {
      restart: resetAll,
      destroy() {
        styleEl.remove();
        container.innerHTML = '';
      },
    };
  },
};
