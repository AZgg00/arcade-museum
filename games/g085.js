// g085 — 红线线索推理板 (Detective Logic Grid)
// Visual Style: 侦探软木线索板 | Palette: #9c6f44, #dc2626, #fef3c7

const CASES = [
  {
    id: 1, diff: '初级 3×3', title: '午夜画廊失窃案',
    brief: '珍藏油画午夜失踪，根据现场线索还原三位嫌疑人的物证与藏匿点。',
    cats: [
      { name: '嫌疑人', items: ['林画师', '沈馆长', '周保安'] },
      { name: '物证', items: ['红漆刷', '黄铜钥匙', '丝绒手套'] },
      { name: '地点', items: ['地下室', '钟楼顶', '储藏间'] },
    ],
    truth: [[0, 2, 1], [1, 1, 0], [2, 0, 2]],
    clues: [
      '沈馆长留下了黄铜钥匙，但他从未去过钟楼顶。',
      '藏在储藏间的那件物证是红漆刷。',
      '周保安的物证既不是丝绒手套，也不在地下室。',
      '林画师从未去过地下室。',
    ],
  },
  {
    id: 2, diff: '初级 3×3', title: '东方快车毒茶案',
    brief: '列车穿过雪原时发生异变，查明三位乘客各自的饮品与所在车厢。',
    cats: [
      { name: '乘客', items: ['白医生', '陆伯爵', '唐记者'] },
      { name: '饮品', items: ['锡兰红茶', '苦艾酒', '黑咖啡'] },
      { name: '车厢', items: ['头等厢', '餐车厢', '观景厢'] },
    ],
    truth: [[0, 2, 1], [1, 0, 2], [2, 1, 0]],
    clues: [
      '在头等厢里点苦艾酒的乘客不是白医生。',
      '陆伯爵坐在观景厢，但他不喝黑咖啡。',
      '喝锡兰红茶的人不在餐车厢。',
    ],
  },
  {
    id: 3, diff: '初级 3×3', title: '古董怀表调包案',
    brief: '晚宴停电三分钟，辨明三位宾客所持怀表与各自现身时刻。',
    cats: [
      { name: '宾客', items: ['苏小姐', '顾律师', '程教授'] },
      { name: '怀表', items: ['翡翠表', '银链表', '金雕表'] },
      { name: '时刻', items: ['20:00', '21:00', '22:00'] },
    ],
    truth: [[0, 1, 2], [1, 2, 0], [2, 0, 1]],
    clues: [
      '拿着翡翠表的宾客在 21:00 现身，且此人不是苏小姐。',
      '顾律师现身的时间比程教授更早。',
      '携带金雕表的人在 20:00 到场。',
      '苏小姐没有在 20:00 到场。',
    ],
  },
  {
    id: 4, diff: '进阶 4×4', title: '雾都钟楼密室案',
    brief: '庄园钟声敲响十二下，四名住客分别在四个区域留下了关键证物。',
    cats: [
      { name: '住客', items: ['韩侦探', '叶夫人', '萧神父', '许管家'] },
      { name: '证物', items: ['怀表链', '羽毛笔', '火漆印', '单片镜'] },
      { name: '区域', items: ['图书室', '温室廊', '酒窖', '阁楼'] },
    ],
    truth: [[0, 3, 0], [1, 2, 1], [2, 1, 3], [3, 0, 2]],
    clues: [
      '许管家在酒窖里发现了怀表链。',
      '留下羽毛笔的人身处阁楼，但此人不是韩侦探。',
      '叶夫人去的是温室廊，她没有携带单片镜。',
      '在图书室落下的证物是单片镜。',
    ],
  },
  {
    id: 5, diff: '进阶 4×4', title: '红宝石拍卖会失窃案',
    brief: '四位神秘买家身着伪装现身拍卖厅，追踪他们的道具与席位。',
    cats: [
      { name: '买家', items: ['杜先生', '梅小姐', '齐博士', '魏船长'] },
      { name: '道具', items: ['礼帽', '折扇', '手杖', '披风'] },
      { name: '席位', items: ['一号席', '二号席', '三号席', '四号席'] },
    ],
    truth: [[0, 2, 1], [1, 1, 3], [2, 0, 0], [3, 3, 2]],
    clues: [
      '戴礼帽的买家坐在最前面的一号席。',
      '梅小姐拿着折扇，她的席位号比魏船长更靠后。',
      '杜先生坐在二号席，既不戴礼帽也不穿披风。',
      '穿披风的买家不在四号席，且不是齐博士。',
      '魏船长不戴礼帽，也不坐一号席。',
    ],
  },
  {
    id: 6, diff: '进阶 4×4', title: '剧场歌伶失踪案',
    brief: '大幕拉开前夕，剧团四人各持一物分散各处，梳理他们的去向。',
    cats: [
      { name: '成员', items: ['柳花旦', '秦指挥', '方灯光', '莫编剧'] },
      { name: '物品', items: ['乐谱夹', '红玫瑰', '银哨子', '铜望远镜'] },
      { name: '地点', items: ['后台', '包厢', '乐池', '屋顶'] },
    ],
    truth: [[0, 1, 1], [1, 0, 2], [2, 3, 3], [3, 2, 0]],
    clues: [
      '带着乐谱夹的人在乐池，此人不是莫编剧也不是柳花旦。',
      '方灯光最后出现在屋顶，他没拿乐谱夹也没带银哨子。',
      '柳花旦不在后台也不在屋顶，且随身带着红玫瑰。',
      '带着银哨子的人出现在后台。',
    ],
  },
  {
    id: 7, diff: '高阶 4×4', title: '灯塔守夜人谜案',
    brief: '狂风暴雨夜灯塔火光骤灭，核实四位值班员的工具与值守时段。',
    cats: [
      { name: '值班员', items: ['老陈', '阿明', '林姐', '赵工'] },
      { name: '工具', items: ['煤油灯', '信号旗', '扳手', '罗盘'] },
      { name: '时段', items: ['子夜', '凌晨', '拂晓', '黄昏'] },
    ],
    truth: [[0, 3, 3], [1, 0, 1], [2, 1, 2], [3, 2, 0]],
    clues: [
      '子夜值守的人提着扳手，且不是老陈也不是林姐。',
      '阿明在凌晨当班，他既没带罗盘也没带信号旗。',
      '拿着信号旗的值班员不是老陈，也不在黄昏值守。',
      '拂晓时分出现在灯塔的是林姐。',
    ],
  },
  {
    id: 8, diff: '高阶 4×4', title: '博物馆秘宝暗号案',
    brief: '四件镇馆之宝重新布展，查清四位学者各自负责的藏品与展厅。',
    cats: [
      { name: '学者', items: ['严馆员', '钟教授', '夏研究员', '裴修复师'] },
      { name: '藏品', items: ['青铜爵', '古玉璧', '羊皮卷', '星象仪'] },
      { name: '展厅', items: ['东偏厅', '西密室', '南长廊', '北穹顶'] },
    ],
    truth: [[0, 1, 1], [1, 3, 3], [2, 2, 0], [3, 0, 2]],
    clues: [
      '藏在北穹顶的珍宝是星象仪，负责它的不是严馆员也不是裴修复师。',
      '裴修复师负责青铜爵，但他的展厅既不在东偏厅也不在西密室。',
      '夏研究员在东偏厅工作，那里没有星象仪，也没有古玉璧。',
      '古玉璧被安放在西密室。',
    ],
  },
];

const CSS = `
.g085{width:100%;height:100%;box-sizing:border-box;overflow:auto;padding:12px 14px;font-family:"PingFang SC","Noto Serif SC",Georgia,serif;color:#2c1d12;
  background:radial-gradient(circle at 20% 20%,rgba(255,236,195,.18),transparent 42%),
  repeating-radial-gradient(circle at 50% 50%,rgba(68,38,14,.09) 0 1px,transparent 1px 6px),#9c6f44;
  border:8px solid #59371d;box-shadow:inset 0 0 28px rgba(34,18,6,.55);display:flex;flex-direction:column;gap:10px;user-select:none}
.g085-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.g085-tabs{display:flex;flex-wrap:wrap;gap:5px}
.g085-tab{background:#f5e4be;border:1.5px solid #6b4423;color:#3d2411;padding:4px 9px;border-radius:4px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:1px 2px 3px rgba(0,0,0,.28);position:relative}
.g085-tab.active{background:#fef3c7;border-color:#dc2626;color:#991b1b;transform:translateY(-1px)}
.g085-tab.solved::after{content:"✓";color:#15803d;margin-left:3px}
.g085-actions{display:flex;flex-wrap:wrap;gap:6px}
.g085-btn{background:#fef3c7;border:1.5px solid #78350f;color:#451a03;padding:4px 10px;border-radius:4px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:1px 2px 3px rgba(0,0,0,.25)}
.g085-btn:hover{background:#fffbeb}
.g085-btn.red{background:#dc2626;border-color:#7f1d1d;color:#fef3c7}
.g085-btn.on{background:#fde68a;border-color:#b45309}
.g085-main{display:grid;grid-template-columns:minmax(310px,1.25fr) minmax(230px,0.95fr);gap:12px;align-items:start;flex:1}
@media (max-width:740px){.g085-main{grid-template-columns:1fr}}
.g085-card{background:#fef3c7;border:1.5px solid #b08968;border-radius:4px;padding:12px 13px;position:relative;box-shadow:2px 4px 10px rgba(34,18,6,.36)}
.g085-pin{width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fca5a5,#dc2626 60%,#7f1d1d);box-shadow:1px 2px 3px rgba(0,0,0,.45);position:absolute;top:6px;left:50%;transform:translateX(-50%)}
.g085-pin.l{left:12px;transform:none}.g085-pin.r{left:auto;right:12px;transform:none}
.g085-hdr{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1.5px dashed #b08968;padding-bottom:6px;margin-bottom:8px;padding-top:4px}
.g085-title{font-size:16px;font-weight:800;color:#7f1d1d}
.g085-badge{font-size:11px;font-weight:700;background:#dc2626;color:#fef3c7;padding:2px 7px;border-radius:3px}
.g085-brief{font-size:12px;color:#5c3d22;margin-bottom:9px;line-height:1.45}
.g085-gridwrap{overflow-x:auto}
.g085-tbl{border-collapse:collapse;margin:0 auto;background:#fffbeb}
.g085-tbl th,.g085-tbl td{border:1px solid #c4a47c;text-align:center;font-size:12px;padding:0}
.g085-cat{background:#451a03;color:#fef3c7;font-weight:700;padding:3px 6px!important;font-size:11px!important;letter-spacing:.5px}
.g085-rh{background:#f5e1b8;color:#3d2411;font-weight:700;padding:4px 7px!important;text-align:right!important;white-space:nowrap}
.g085-ch{background:#f5e1b8;color:#3d2411;font-weight:700;padding:5px 3px!important;min-width:44px;max-width:58px;line-height:1.15;word-break:break-all}
.g085-cell{width:42px;height:34px;cursor:pointer;font-size:18px;font-weight:800;transition:background .12s}
.g085-cell:hover{background:#fde68a}
.g085-cell.v1{color:#dc2626;background:#fee2e2}
.g085-cell.v2{color:#15803d;background:#dcfce7}
.g085-cell.auto{color:rgba(185,28,28,.42);background:#fef9ec}
.g085-cell.err{outline:2px solid #dc2626;background:#fecaca!important;animation:g085shk .28s}
.g085-btop{border-top:2.5px solid #59371d!important}.g085-bleft{border-left:2.5px solid #59371d!important}
.g085-blank{background:transparent!important;border:none!important}
.g085-yarnbox{margin-top:10px;background:#3a2414;border:1.5px solid #6b4423;border-radius:5px;padding:6px 8px;color:#fef3c7}
.g085-yarnbox svg{width:100%;height:auto;display:block}
.g085-clues{display:flex;flex-direction:column;gap:8px}
.g085-clue{background:#fef3c7;border:1px solid #b08968;border-radius:3px;padding:14px 12px 10px;position:relative;cursor:pointer;font-size:13px;line-height:1.5;box-shadow:2px 3px 6px rgba(34,18,6,.3);transition:opacity .15s,transform .15s}
.g085-clue:nth-child(odd){transform:rotate(-.4deg)}.g085-clue:nth-child(even){transform:rotate(.45deg)}
.g085-clue:hover{transform:scale(1.01)}
.g085-clue.done{opacity:.58;text-decoration:line-through;background:#ebd9b2}
.g085-clue b{color:#b91c1c;margin-right:4px}
.g085-msg{font-size:12px;font-weight:700;padding:6px 10px;border-radius:4px;background:#451a03;color:#fef3c7;display:flex;justify-content:space-between;align-items:center}
.g085-stamp{position:absolute;right:14px;top:32px;border:3px solid #dc2626;color:#dc2626;font-weight:900;font-size:15px;padding:3px 9px;border-radius:4px;transform:rotate(-11deg);letter-spacing:1.5px;background:rgba(254,243,199,.88);pointer-events:none;box-shadow:0 0 0 1px rgba(220,38,38,.3)}
@keyframes g085shk{0%,100%{transform:translateX(0)}25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
`;

export default {
  id: 'g085',
  mount(container, ctx) {
    container.innerHTML = '';
    const styleEl = document.createElement('style');
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);
    ctx.addCleanup(() => styleEl.remove());

    const root = document.createElement('div');
    root.className = 'g085';
    container.appendChild(root);

    let caseIdx = 0;
    let autoCross = true;
    let score = 0;
    let solvedSet = new Set();
    let grids = {}; // { ab, ac, cb } each N*N of 0(empty), 1(manual X), 2(check), 3(auto X)
    let clueDone = [];
    let errCells = new Set();
    let hintsUsed = 0;
    let checksUsed = 0;
    let statusMsg = '左键切换 ✗ / ✓，右键快速排除 ✗；点击右侧线索卡可划去已读线索。';

    function makeEmptyGrid(n) {
      return Array.from({ length: n }, () => Array(n).fill(0));
    }

    function initCase(idx) {
      caseIdx = idx;
      const c = CASES[idx];
      const n = c.cats[0].items.length;
      grids = { ab: makeEmptyGrid(n), ac: makeEmptyGrid(n), cb: makeEmptyGrid(n) };
      clueDone = c.clues.map(() => false);
      errCells.clear();
      hintsUsed = 0;
      checksUsed = 0;
      statusMsg = `卷宗 #${c.id}《${c.title}》已展开，逐条分析线索锁定真相。`;
      syncHud();
      render();
    }

    function syncHud() {
      const c = CASES[caseIdx];
      ctx.setHudInfo(`案卷 ${caseIdx + 1}/8 · ${c.title} · 已破 ${solvedSet.size}/8 · 得分 ${score}`);
    }

    function recomputeAutoMarks(sub) {
      const g = grids[sub];
      const n = g.length;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (g[r][c] === 3) g[r][c] = 0;
        }
      }
      if (!autoCross) return;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (g[r][c] === 2) {
            for (let k = 0; k < n; k++) {
              if (k !== c && g[r][k] === 0) g[r][k] = 3;
              if (k !== r && g[k][c] === 0) g[k][c] = 3;
            }
          }
        }
      }
    }

    function isTruthMatch(sub, r, c) {
      const t = CASES[caseIdx].truth;
      if (sub === 'ab') return t.some(([a, b]) => a === r && b === c);
      if (sub === 'ac') return t.some(([a, , ci]) => a === r && ci === c);
      return t.some(([, b, ci]) => ci === r && b === c);
    }

    function checkComplete() {
      const c = CASES[caseIdx];
      const n = c.cats[0].items.length;
      // Solved when all A-B and A-C truths are marked ✓ and no false ✓ exists in ab/ac/cb
      for (const sub of ['ab', 'ac']) {
        let count = 0;
        for (let r = 0; r < n; r++) {
          for (let col = 0; col < n; col++) {
            if (grids[sub][r][col] === 2) {
              if (!isTruthMatch(sub, r, col)) return false;
              count++;
            }
          }
        }
        if (count !== n) return false;
      }
      // Also ensure cb has no false ✓
      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          if (grids.cb[r][col] === 2 && !isTruthMatch('cb', r, col)) return false;
        }
      }
      return true;
    }

    function onSolved() {
      const c = CASES[caseIdx];
      const n = c.cats[0].items.length;
      // Fill CB cleanly for visual satisfaction
      for (const [, b, ci] of c.truth) grids.cb[ci][b] = 2;
      recomputeAutoMarks('cb');
      const firstSolve = !solvedSet.has(c.id);
      if (firstSolve) {
        solvedSet.add(c.id);
        const base = n === 3 ? 120 : 200;
        const pts = Math.max(40, base - hintsUsed * 30 - checksUsed * 15);
        score += pts;
        ctx.reportScore(score);
        statusMsg = `结案成功！《${c.title}》真相大白，获 +${pts} 侦探分！`;
      } else {
        statusMsg = `《${c.title}》复盘无误！可切换其他未破案卷继续推理。`;
      }
      ctx.audio.sfx('win', 'wood');
      if (solvedSet.size >= 3) ctx.reportState('won');
      syncHud();
      render();
    }

    function toggleCell(sub, r, col, rightClick = false) {
      const g = grids[sub];
      const cur = g[r][col];
      errCells.delete(`${sub}:${r}:${col}`);
      if (rightClick) {
        g[r][col] = cur === 1 ? 0 : 1;
        ctx.audio.sfx('click', 'paper');
      } else {
        if (cur === 0 || cur === 3) {
          g[r][col] = 1;
          ctx.audio.sfx('click', 'paper');
        } else if (cur === 1) {
          g[r][col] = 2;
          ctx.audio.sfx('click', 'wood');
        } else {
          g[r][col] = 0;
          ctx.audio.sfx('click', 'paper');
        }
      }
      recomputeAutoMarks(sub);
      if (checkComplete()) {
        onSolved();
        return;
      }
      render();
    }

    function verifyBoard() {
      errCells.clear();
      const n = CASES[caseIdx].cats[0].items.length;
      let wrong = 0;
      for (const sub of ['ab', 'ac', 'cb']) {
        for (let r = 0; r < n; r++) {
          for (let col = 0; col < n; col++) {
            const v = grids[sub][r][col];
            const truth = isTruthMatch(sub, r, col);
            if ((v === 2 && !truth) || (v === 1 && truth)) {
              errCells.add(`${sub}:${r}:${col}`);
              wrong++;
            }
          }
        }
      }
      checksUsed++;
      if (wrong === 0) {
        ctx.audio.sfx('coin', 'wood');
        statusMsg = '目前所有已标线索完全符合事实，继续推理！';
      } else {
        ctx.audio.sfx('error', 'wood');
        statusMsg = `发现 ${wrong} 处矛盾标记（已红框标出），请重新核对线索。`;
      }
      render();
    }

    function giveHint() {
      const c = CASES[caseIdx];
      const candidates = [];
      for (const [a, b, ci] of c.truth) {
        if (grids.ab[a][b] !== 2) candidates.push({ sub: 'ab', r: a, col: b, text: `${c.cats[0].items[a]} ↔ ${c.cats[1].items[b]}` });
        if (grids.ac[a][ci] !== 2) candidates.push({ sub: 'ac', r: a, col: ci, text: `${c.cats[0].items[a]} ↔ ${c.cats[2].items[ci]}` });
      }
      if (!candidates.length) return;
      const pick = candidates[0];
      grids[pick.sub][pick.r][pick.col] = 2;
      recomputeAutoMarks(pick.sub);
      hintsUsed++;
      ctx.audio.sfx('bell', 'wood');
      statusMsg = `红线线索提示：已锁定【${pick.text}】！`;
      if (checkComplete()) {
        onSolved();
        return;
      }
      render();
    }

    function buildYarnSvg(c) {
      const n = c.cats[0].items.length;
      const w = 440, h = 28 + n * 28;
      const colX = [64, 220, 376];
      let lines = '';
      let nodes = '';

      // Draw confirmed crimson yarns for A->B and A->C (and B->C when both confirmed)
      for (let a = 0; a < n; a++) {
        const yA = 26 + a * 28;
        for (let b = 0; b < n; b++) {
          if (grids.ab[a][b] === 2) {
            const yB = 26 + b * 28;
            lines += `<path d="M${colX[0]},${yA} Q142,${(yA + yB) / 2 + 5} ${colX[1]},${yB}" stroke="#dc2626" stroke-width="2.2" fill="none" opacity="0.92"/>`;
            for (let ci = 0; ci < n; ci++) {
              if (grids.ac[a][ci] === 2) {
                const yC = 26 + ci * 28;
                lines += `<path d="M${colX[1]},${yB} Q298,${(yB + yC) / 2 + 5} ${colX[2]},${yC}" stroke="#dc2626" stroke-width="2.2" fill="none" opacity="0.92"/>`;
              }
            }
          }
        }
        // Direct faint dashed A->C if B not yet found
        for (let ci = 0; ci < n; ci++) {
          if (grids.ac[a][ci] === 2 && !grids.ab[a].includes(2)) {
            const yC = 26 + ci * 28;
            lines += `<path d="M${colX[0]},${yA} Q220,${(yA + yC) / 2 - 12} ${colX[2]},${yC}" stroke="#f87171" stroke-width="1.6" stroke-dasharray="4 3" fill="none"/>`;
          }
        }
      }

      for (let catIdx = 0; catIdx < 3; catIdx++) {
        nodes += `<text x="${colX[catIdx]}" y="12" fill="#fde68a" font-size="10" font-weight="700" text-anchor="middle">${c.cats[catIdx].name}</text>`;
        for (let i = 0; i < n; i++) {
          const y = 26 + i * 28;
          const x = colX[catIdx];
          nodes += `<rect x="${x - 42}" y="${y - 10}" width="84" height="20" rx="3" fill="#fef3c7" stroke="#b08968" stroke-width="1"/>`;
          nodes += `<text x="${x}" y="${y + 4}" fill="#2c1d12" font-size="11" font-weight="700" text-anchor="middle">${c.cats[catIdx].items[i]}</text>`;
          nodes += `<circle cx="${x}" cy="${y - 9}" r="3.2" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.8"/>`;
        }
      }
      return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${lines}${nodes}</svg>`;
    }

    function cellMarkup(sub, r, col, extraClass = '') {
      const v = grids[sub][r][col];
      const cls = ['g085-cell', extraClass];
      let sym = '';
      if (v === 1) { cls.push('v1'); sym = '✗'; }
      else if (v === 2) { cls.push('v2'); sym = '✓'; }
      else if (v === 3) { cls.push('auto'); sym = '×'; }
      if (errCells.has(`${sub}:${r}:${col}`)) cls.push('err');
      return `<td class="${cls.join(' ')}" data-sub="${sub}" data-r="${r}" data-c="${col}">${sym}</td>`;
    }

    function render() {
      const c = CASES[caseIdx];
      const n = c.cats[0].items.length;
      const isSolved = checkComplete();

      // Build L-shaped Einstein Logic Grid table
      let tbl = `<table class="g085-tbl"><thead><tr>
        <th class="g085-blank" colspan="2" rowspan="2"></th>
        <th class="g085-cat g085-bleft" colspan="${n}">${c.cats[1].name}</th>
        <th class="g085-cat g085-bleft" colspan="${n}">${c.cats[2].name}</th>
      </tr><tr>`;
      for (let i = 0; i < n; i++) tbl += `<th class="g085-ch ${i === 0 ? 'g085-bleft' : ''}">${c.cats[1].items[i]}</th>`;
      for (let i = 0; i < n; i++) tbl += `<th class="g085-ch ${i === 0 ? 'g085-bleft' : ''}">${c.cats[2].items[i]}</th>`;
      tbl += `</tr></thead><tbody>`;

      // Top block: A rows × (B cols + C cols)
      for (let r = 0; r < n; r++) {
        tbl += `<tr>`;
        if (r === 0) tbl += `<th class="g085-cat g085-btop" rowspan="${n}" style="writing-mode:vertical-rl">${c.cats[0].name}</th>`;
        tbl += `<th class="g085-rh ${r === 0 ? 'g085-btop' : ''}">${c.cats[0].items[r]}</th>`;
        for (let col = 0; col < n; col++) {
          tbl += cellMarkup('ab', r, col, `${r === 0 ? 'g085-btop' : ''} ${col === 0 ? 'g085-bleft' : ''}`);
        }
        for (let col = 0; col < n; col++) {
          tbl += cellMarkup('ac', r, col, `${r === 0 ? 'g085-btop' : ''} ${col === 0 ? 'g085-bleft' : ''}`);
        }
        tbl += `</tr>`;
      }

      // Bottom-left block: C rows × B cols
      for (let r = 0; r < n; r++) {
        tbl += `<tr>`;
        if (r === 0) tbl += `<th class="g085-cat g085-btop" rowspan="${n}" style="writing-mode:vertical-rl">${c.cats[2].name}</th>`;
        tbl += `<th class="g085-rh ${r === 0 ? 'g085-btop' : ''}">${c.cats[2].items[r]}</th>`;
        for (let col = 0; col < n; col++) {
          tbl += cellMarkup('cb', r, col, `${r === 0 ? 'g085-btop' : ''} ${col === 0 ? 'g085-bleft' : ''}`);
        }
        if (r === 0) tbl += `<td class="g085-blank" colspan="${n}" rowspan="${n}"></td>`;
        tbl += `</tr>`;
      }
      tbl += `</tbody></table>`;

      const tabsHtml = CASES.map((cs, i) =>
        `<button class="g085-tab ${i === caseIdx ? 'active' : ''} ${solvedSet.has(cs.id) ? 'solved' : ''}" data-case="${i}">案卷${cs.id}</button>`
      ).join('');

      const cluesHtml = c.clues.map((txt, i) =>
        `<div class="g085-clue ${clueDone[i] ? 'done' : ''}" data-clue="${i}"><span class="g085-pin"></span><b>线索 ${i + 1}.</b>${txt}</div>`
      ).join('');

      root.innerHTML = `
        <div class="g085-bar">
          <div class="g085-tabs">${tabsHtml}</div>
          <div class="g085-actions">
            <button class="g085-btn ${autoCross ? 'on' : ''}" data-act="auto">自动排除:${autoCross ? '开' : '关'}</button>
            <button class="g085-btn" data-act="check">查错</button>
            <button class="g085-btn" data-act="hint">提示</button>
            <button class="g085-btn" data-act="clear">清空</button>
            ${isSolved && caseIdx < CASES.length - 1 ? '<button class="g085-btn red" data-act="next">下一宗案卷 →</button>' : ''}
          </div>
        </div>
        <div class="g085-msg"><span>📌 ${statusMsg}</span><span>已破 ${solvedSet.size}/8 案 · ${score} 分</span></div>
        <div class="g085-main">
          <div class="g085-card">
            <span class="g085-pin l"></span><span class="g085-pin r"></span>
            ${isSolved ? '<div class="g085-stamp">结案 · CASE CLOSED</div>' : ''}
            <div class="g085-hdr">
              <div class="g085-title">案卷 #${c.id} · ${c.title}</div>
              <span class="g085-badge">${c.diff}</span>
            </div>
            <div class="g085-brief">${c.brief}</div>
            <div class="g085-gridwrap">${tbl}</div>
            <div class="g085-yarnbox">
              <div style="font-size:11px;color:#fde68a;margin-bottom:3px;font-weight:700">红线关系图（每确认一处 ✓ 自动牵引红线）</div>
              ${buildYarnSvg(c)}
            </div>
          </div>
          <div class="g085-clues">${cluesHtml}</div>
        </div>
      `;
    }

    const onClick = (e) => {
      const cell = e.target.closest('.g085-cell');
      if (cell) {
        toggleCell(cell.dataset.sub, +cell.dataset.r, +cell.dataset.c, false);
        return;
      }
      const tab = e.target.closest('.g085-tab');
      if (tab) {
        ctx.audio.sfx('click', 'paper');
        initCase(+tab.dataset.case);
        return;
      }
      const clue = e.target.closest('.g085-clue');
      if (clue) {
        const i = +clue.dataset.clue;
        clueDone[i] = !clueDone[i];
        ctx.audio.sfx('click', 'paper');
        render();
        return;
      }
      const btn = e.target.closest('.g085-btn');
      if (btn) {
        const act = btn.dataset.act;
        if (act === 'auto') {
          autoCross = !autoCross;
          ['ab', 'ac', 'cb'].forEach(recomputeAutoMarks);
          ctx.audio.sfx('click', 'wood');
          render();
        } else if (act === 'check') verifyBoard();
        else if (act === 'hint') giveHint();
        else if (act === 'clear') { ctx.audio.sfx('click', 'paper'); initCase(caseIdx); }
        else if (act === 'next') { ctx.audio.sfx('click', 'paper'); initCase((caseIdx + 1) % CASES.length); }
      }
    };

    const onContextMenu = (e) => {
      const cell = e.target.closest('.g085-cell');
      if (cell) {
        e.preventDefault();
        toggleCell(cell.dataset.sub, +cell.dataset.r, +cell.dataset.c, true);
      }
    };

    root.addEventListener('click', onClick);
    root.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('contextmenu', onContextMenu);
    });

    initCase(0);

    return {
      restart() {
        score = 0;
        solvedSet.clear();
        ctx.reportScore(0);
        ctx.reportState('playing');
        initCase(0);
      },
      destroy() {},
    };
  },
};
