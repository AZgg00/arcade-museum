// g090 - 宋瓷飞花令 (Song Celadon Poetry)
// Visual Style: 宋瓷青绿山水 (东方美学) | Palette: ['#dbe7e4', '#2d6a4f', '#1b4332']

export default {
  id: 'g090',
  mount(container, ctx) {
    // 84 authentic Tang & Song couplets:
    // "lineA|lineB|author|title|eyeChar|3distractors|theme"
    const RAW_POEMS = [
      '春眠不觉晓|处处闻啼鸟|孟浩然|春晓|晓|早明晨|春',
      '床前明月光|疑是地上霜|李白|静夜思|霜|雪露冰|月',
      '白日依山尽|黄河入海流|王之涣|登鹳雀楼|尽|落沉去|山',
      '举头望明月|低头思故乡|李白|静夜思|望|看瞧观|月',
      '红豆生南国|春来发几枝|王维|相思|发|生开长|春',
      '空山不见人|但闻人语响|王维|鹿柴|响|声鸣回|山',
      '野火烧不尽|春风吹又生|白居易|赋得古原草送别|生|起长绿|春',
      '海内存知己|天涯若比邻|王勃|送杜少府之任蜀州|邻|亲友伴|风',
      '大漠孤烟直|长河落日圆|王维|使至塞上|直|起升长|山',
      '明月松间照|清泉石上流|王维|山居秋暝|照|映挂临|月',
      '孤帆远影碧空尽|唯见长江天际流|李白|黄鹤楼送孟浩然之广陵|尽|远没去|水',
      '飞流直下三千尺|疑是银河落九天|李白|望庐山瀑布|落|挂飞降|水',
      '两岸猿声啼不住|轻舟已过万重山|李白|早发白帝城|过|越穿渡|山',
      '桃花潭水深千尺|不及汪伦送我情|李白|赠汪伦|深|长清远|水',
      '朝辞白帝彩云间|千里江陵一日还|李白|早发白帝城|还|归回返|云',
      '春风又绿江南岸|明月何时照我还|王安石|泊船瓜洲|绿|到吹满|春',
      '两个黄鹂鸣翠柳|一行白鹭上青天|杜甫|绝句|上|飞入冲|春',
      '窗含西岭千秋雪|门泊东吴万里船|杜甫|绝句|含|映望藏|雪',
      '好雨知时节|当春乃发生|杜甫|春夜喜雨|知|识晓懂|春',
      '随风潜入夜|润物细无声|杜甫|春夜喜雨|潜|悄暗轻|风',
      '会当凌绝顶|一览众山小|杜甫|望岳|凌|登攀上|山',
      '无边落木萧萧下|不尽长江滚滚来|杜甫|登高|下|落坠飘|秋',
      '星垂平野阔|月涌大江流|杜甫|旅夜书怀|涌|映浮跃|月',
      '国破山河在|城春草木深|杜甫|春望|深|盛密茂|春',
      '千山鸟飞绝|万径人踪灭|柳宗元|江雪|绝|尽断散|雪',
      '孤舟蓑笠翁|独钓寒江雪|柳宗元|江雪|钓|泛饮卧|雪',
      '月落乌啼霜满天|江枫渔火对愁眠|张继|枫桥夜泊|满|覆遍铺|月',
      '姑苏城外寒山寺|夜半钟声到客船|张继|枫桥夜泊|到|入落传|秋',
      '独在异乡为异客|每逢佳节倍思亲|王维|九月九日忆山东兄弟|倍|更愈越|秋',
      '劝君更尽一杯酒|西出阳关无故人|王维|送元二使安西|尽|饮满斟|酒',
      '渭城朝雨浥轻尘|客舍青青柳色新|王维|送元二使安西|浥|润洗湿|春',
      '日出江花红胜火|春来江水绿如蓝|白居易|忆江南|胜|似若比|花',
      '人间四月芳菲尽|山寺桃花始盛开|白居易|大林寺桃花|始|才方初|花',
      '一道残阳铺水中|半江瑟瑟半江红|白居易|暮江吟|铺|洒照映|水',
      '可怜九月初三夜|露似真珠月似弓|白居易|暮江吟|弓|钩眉镰|月',
      '乱花渐欲迷人眼|浅草才能没马蹄|白居易|钱塘湖春行|迷|醉晃遮|花',
      '忽如一夜春风来|千树万树梨花开|岑参|白雪歌送武判官归京|开|落满飞|雪',
      '青海长云暗雪山|孤城遥望玉门关|王昌龄|从军行|暗|覆罩锁|云',
      '秦时明月汉时关|万里长征人未还|王昌龄|出塞|还|归回返|月',
      '洛阳亲友如相问|一片冰心在玉壶|王昌龄|芙蓉楼送辛渐|冰|清素寒|秋',
      '春潮带雨晚来急|野渡无人舟自横|韦应物|滁州西涧|横|飘荡停|水',
      '碧玉妆成一树高|万条垂下绿丝绦|贺知章|咏柳|妆|裁织剪|春',
      '不知细叶谁裁出|二月春风似剪刀|贺知章|咏柳|裁|剪绘织|风',
      '停车坐爱枫林晚|霜叶红于二月花|杜牧|山行|坐|独偏只|秋',
      '千里莺啼绿映红|水村山郭酒旗风|杜牧|江南春|映|衬配伴|春',
      '清明时节雨纷纷|路上行人欲断魂|杜牧|清明|纷|绵蒙细|春',
      '春蚕到死丝方尽|蜡炬成灰泪始干|李商隐|无题|尽|断绝休|春',
      '身无彩凤双飞翼|心有灵犀一点通|李商隐|无题|通|连合明|风',
      '夕阳无限好|只是近黄昏|李商隐|乐游原|近|入临傍|秋',
      '何当共剪西窗烛|却话巴山夜雨时|李商隐|夜雨寄北|剪|挑点拨|秋',
      '海上生明月|天涯共此时|张九龄|望月怀远|生|升起出|月',
      '露从今夜白|月是故乡明|杜甫|月夜忆舍弟|白|寒清凉|月',
      '落霞与孤鹜齐飞|秋水共长天一色|王勃|滕王阁序|齐|同并双|秋',
      '葡萄美酒夜光杯|欲饮琵琶马上催|王翰|凉州词|催|响鸣急|酒',
      '黄河远上白云间|一片孤城万仞山|王之涣|凉州词|上|入去绕|云',
      '春风得意马蹄疾|一日看尽长安花|孟郊|登科后|疾|轻快急|花',
      '天街小雨润如酥|草色遥看近却无|韩愈|早春呈水部张十八员外|润|细软滑|春',
      '沉舟侧畔千帆过|病树前头万木春|刘禹锡|酬乐天扬州初逢席上见赠|春|新荣青|春',
      '晴空一鹤排云上|便引诗情到碧霄|刘禹锡|秋词|排|穿破冲|云',
      '旧时王谢堂前燕|飞入寻常百姓家|刘禹锡|乌衣巷|入|进落归|花',
      '欲把西湖比西子|淡妆浓抹总相宜|苏轼|饮湖上初晴后雨|宜|佳好美|水',
      '不识庐山真面目|只缘身在此山中|苏轼|题西林壁|缘|因由为|山',
      '竹外桃花三两枝|春江水暖鸭先知|苏轼|惠崇春江晚景|知|晓觉悟|春',
      '明月几时有|把酒问青天|苏轼|水调歌头|问|敬望对|月',
      '但愿人长久|千里共婵娟|苏轼|水调歌头|共|赏望寄|月',
      '大江东去|浪淘尽千古风流人物|苏轼|念奴娇·赤壁怀古|淘|卷冲洗|水',
      '竹杖芒鞋轻胜马|一蓑烟雨任平生|苏轼|定风波|任|度傲笑|风',
      '十年生死两茫茫|不思量自难忘|苏轼|江城子|忘|休消绝|月',
      '墙角数枝梅|凌寒独自开|王安石|梅花|凌|傲冒迎|雪',
      '遥知不是雪|为有暗香来|王安石|梅花|暗|清幽冷|雪',
      '不畏浮云遮望眼|自缘身在最高层|王安石|登飞来峰|遮|蔽挡掩|云',
      '小荷才露尖尖角|早有蜻蜓立上头|杨万里|小池|露|展伸探|花',
      '接天莲叶无穷碧|映日荷花别样红|杨万里|晓出净慈寺送林子方|映|照迎向|花',
      '等闲识得东风面|万紫千红总是春|朱熹|春日|识|认辨见|春',
      '问渠那得清如许|为有源头活水来|朱熹|观书有感|活|清泉新|水',
      '山重水复疑无路|柳暗花明又一村|陆游|游山西村|暗|深浓翠|山',
      '纸上得来终觉浅|绝知此事要躬行|陆游|冬夜读书示子聿|浅|薄轻虚|风',
      '众里寻他千百度|蓦然回首那人却在灯火阑珊处|辛弃疾|青玉案·元夕|回|转低仰|花',
      '明月别枝惊鹊|清风半夜鸣蝉|辛弃疾|西江月|惊|栖飞唤|月',
      '稻花香里说丰年|听取蛙声一片|辛弃疾|西江月|说|话道谈|花',
      '醉里挑灯看剑|梦回吹角连营|辛弃疾|破阵子|挑|点剪拨|酒',
      '知否知否|应是绿肥红瘦|李清照|如梦令|瘦|稀残少|花',
      '生当作人杰|死亦为鬼雄|李清照|夏日绝句|作|为成做|风',
      '无可奈何花落去|似曾相识燕归来|晏殊|浣溪沙|归|飞回穿|花',
      '春色满园关不住|一枝红杏出墙来|叶绍翁|游园不值|出|探伸越|春',
      '醉卧沙场君莫笑|古来征战几人回|王翰|凉州词|回|归还返|酒',
    ];

    const POEMS = RAW_POEMS.map((row, idx) => {
      const [a, b, author, title, eye, distStr, theme] = row.split('|');
      return { idx, a, b, author, title, eye, distractors: [...distStr], theme };
    });

    const THEMES = ['月', '花', '春', '山', '水', '风', '雪', '秋', '酒', '云'];
    const FONT_SERIF = '"Songti SC", "STSong", "Noto Serif SC", "Kaiti SC", Georgia, serif';

    // Styling setup
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#dbe7e4';
    container.style.fontFamily = FONT_SERIF;

    // Scoped stylesheet for Song Celadon aesthetic
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g090-root {
        position:absolute; inset:0; display:flex; flex-direction:column;
        color:#1b4332; font-family:${FONT_SERIF}; overflow:hidden;
      }
      .g090-bg { position:absolute; inset:0; pointer-events:none; z-index:0; }
      .g090-shell {
        position:relative; z-index:2; flex:1; display:flex; flex-direction:column;
        align-items:center; justify-content:space-between;
        padding:14px 16px 16px; max-width:740px; width:100%; margin:0 auto; box-sizing:border-box;
      }
      .g090-top {
        width:100%; display:flex; align-items:center; justify-content:space-between;
        gap:8px; flex-wrap:wrap;
      }
      .g090-tabs { display:flex; gap:6px; }
      .g090-tab {
        padding:5px 12px; border-radius:999px; border:1px solid rgba(45,106,79,0.35);
        background:rgba(245,250,248,0.75); color:#2d6a4f; font-family:${FONT_SERIF};
        font-size:12px; cursor:pointer; transition:all .18s; letter-spacing:1px;
      }
      .g090-tab.active {
        background:#1b4332; color:#eef6f3; border-color:#1b4332;
        box-shadow:0 3px 10px rgba(27,67,50,0.22);
      }
      .g090-stats {
        display:flex; align-items:center; gap:10px; font-size:13px; color:#1b4332;
        background:rgba(246,251,249,0.78); padding:5px 12px; border-radius:999px;
        border:1px solid rgba(45,106,79,0.22); backdrop-filter:blur(4px);
      }
      .g090-seal {
        display:inline-flex; align-items:center; justify-content:center;
        padding:2px 7px; border:1.5px solid #b83b2a; color:#b83b2a;
        font-size:11px; font-weight:700; letter-spacing:2px; border-radius:2px;
        background:rgba(184,59,42,0.06);
      }
      .g090-card {
        width:100%; background:linear-gradient(165deg, rgba(248,252,250,0.94), rgba(226,239,235,0.92));
        border:1.5px solid rgba(45,106,79,0.35);
        border-radius:14px; padding:18px 20px 16px; box-sizing:border-box;
        box-shadow:0 12px 32px rgba(27,67,50,0.12), inset 0 0 0 4px rgba(255,255,255,0.55), inset 0 0 0 5px rgba(45,106,79,0.14);
        position:relative; overflow:hidden;
      }
      .g090-timer-track {
        width:100%; height:4px; background:rgba(45,106,79,0.14); border-radius:2px;
        overflow:hidden; margin-bottom:12px;
      }
      .g090-timer-bar {
        height:100%; width:100%; background:linear-gradient(90deg, #2d6a4f, #52b788);
        transition:width 0.1s linear;
      }
      .g090-qheader {
        display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;
      }
      .g090-qtype {
        font-size:12px; color:#2d6a4f; letter-spacing:2px; font-weight:700;
      }
      .g090-prompt {
        text-align:center; font-size:clamp(20px, 3.2vw, 27px); line-height:1.7;
        color:#143326; letter-spacing:3px; margin:8px 0 6px; font-weight:700;
      }
      .g090-sub {
        text-align:center; font-size:13px; color:#3d6b57; letter-spacing:1.5px; margin-bottom:14px;
      }
      .g090-blank {
        display:inline-flex; align-items:center; justify-content:center;
        min-width:1.45em; height:1.45em; margin:0 3px; vertical-align:middle;
        border-radius:6px; border:1.5px dashed #2d6a4f;
        background:rgba(45,106,79,0.1); color:#b83b2a; font-weight:900;
      }
      .g090-opts {
        display:grid; grid-template-columns:1fr 1fr; gap:10px; width:100%;
      }
      .g090-opts.eye-grid { grid-template-columns:repeat(4, 1fr); }
      .g090-opt {
        position:relative; padding:12px 14px; border-radius:10px;
        border:1.5px solid rgba(45,106,79,0.3);
        background:rgba(255,255,255,0.82); color:#1b4332;
        font-family:${FONT_SERIF}; font-size:clamp(14px, 2.2vw, 17px);
        letter-spacing:1.5px; cursor:pointer; transition:all .16s;
        text-align:center; display:flex; align-items:center; justify-content:center; gap:6px;
        box-shadow:0 2px 6px rgba(27,67,50,0.06);
      }
      .g090-opt:hover:not(:disabled) {
        background:#eef7f4; border-color:#1b4332; transform:translateY(-1px);
        box-shadow:0 5px 14px rgba(27,67,50,0.12);
      }
      .g090-opt.correct {
        background:#2d6a4f !important; color:#f4faf7 !important; border-color:#1b4332 !important;
      }
      .g090-opt.wrong {
        background:#f8e2df !important; color:#9e2a20 !important; border-color:#b83b2a !important;
      }
      .g090-opt-key {
        position:absolute; left:8px; top:5px; font-size:10px; opacity:0.45; font-family:monospace;
      }
      .g090-feedback {
        min-height:28px; margin-top:12px; text-align:center; font-size:13px;
        color:#2d6a4f; letter-spacing:1px; display:flex; align-items:center; justify-content:center; gap:8px;
      }
      .g090-flybar {
        display:flex; gap:6px; flex-wrap:wrap; justify-content:center; margin-top:6px;
      }
      .g090-token {
        width:30px; height:30px; border-radius:50%; border:1px solid rgba(45,106,79,0.35);
        background:rgba(248,252,250,0.85); color:#2d6a4f; font-family:${FONT_SERIF};
        font-size:14px; font-weight:700; cursor:pointer; transition:all .15s;
      }
      .g090-token.active {
        background:#b83b2a; color:#fff8f5; border-color:#b83b2a;
        box-shadow:0 2px 8px rgba(184,59,42,0.3);
      }
      .g090-overlay {
        position:absolute; inset:0; z-index:10; display:flex; align-items:center; justify-content:center;
        background:rgba(219,231,228,0.78); backdrop-filter:blur(5px);
      }
      .g090-modal {
        background:linear-gradient(170deg, #f5faf8, #dfece8);
        border:2px solid #2d6a4f; border-radius:16px; padding:26px 30px;
        max-width:440px; width:90%; text-align:center; color:#1b4332;
        box-shadow:0 18px 44px rgba(27,67,50,0.2), inset 0 0 0 5px #f5faf8, inset 0 0 0 6px rgba(45,106,79,0.25);
      }
      .g090-btn {
        background:#1b4332; color:#eef7f4; border:none; border-radius:999px;
        padding:10px 28px; font-family:${FONT_SERIF}; font-size:16px; letter-spacing:3px;
        cursor:pointer; box-shadow:0 6px 16px rgba(27,67,50,0.25); transition:transform .15s;
      }
      .g090-btn:hover { transform:translateY(-1px); background:#2d6a4f; }
      @media (max-width:520px) {
        .g090-opts { grid-template-columns:1fr; }
        .g090-opts.eye-grid { grid-template-columns:repeat(4, 1fr); }
      }
    `;
    document.head.appendChild(styleEl);
    ctx.addCleanup(() => styleEl.remove());

    const root = document.createElement('div');
    root.className = 'g090-root';
    container.appendChild(root);
    ctx.addCleanup(() => root.remove());

    // Ambient celadon landscape + Ru-ware ice-crackle glaze canvas
    const bgCanvas = document.createElement('canvas');
    bgCanvas.className = 'g090-bg';
    root.appendChild(bgCanvas);
    const bgCtx = bgCanvas.getContext('2d');
    const petals = Array.from({ length: 16 }, () => ({
      x: Math.random(), y: Math.random(),
      vx: -0.012 - Math.random() * 0.016, vy: 0.014 + Math.random() * 0.018,
      rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 1.4,
      r: 3 + Math.random() * 3.5,
    }));

    function resizeBg() {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      bgCanvas.width = Math.floor(w * dpr);
      bgCanvas.height = Math.floor(h * dpr);
      bgCanvas.style.width = w + 'px';
      bgCanvas.style.height = h + 'px';
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeBg();
    ctx.onResize(resizeBg);

    function drawCeladonBg(dt, t) {
      const w = bgCanvas.clientWidth || 640;
      const h = bgCanvas.clientHeight || 480;
      const g = bgCtx;
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#e8f1ee');
      sky.addColorStop(0.55, '#dbe7e4');
      sky.addColorStop(1, '#c3d9d2');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Ru-ware subtle ice-crackle glaze geometry
      g.strokeStyle = 'rgba(45,106,79,0.065)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const sx = (i / 7) * w;
        g.moveTo(sx, 0);
        g.lineTo(sx + Math.sin(i * 2.1) * 45, h * 0.38);
        g.lineTo(sx - Math.cos(i * 1.7) * 55, h * 0.72);
        g.lineTo(sx + 20, h);
      }
      g.stroke();

      // Distant Song blue-green mountain ridges
      const drawRidge = (yBase, amp, freq, phase, color) => {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 20) {
          const y = h * yBase - Math.sin(x * freq + phase) * amp - Math.cos(x * freq * 2.1 + phase) * (amp * 0.45);
          g.lineTo(x, y);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      };
      drawRidge(0.76, 36, 0.0045, 0.4, 'rgba(82, 138, 118, 0.16)');
      drawRidge(0.84, 28, 0.0068, 2.2, 'rgba(45, 106, 79, 0.20)');
      drawRidge(0.92, 18, 0.0095, 4.1, 'rgba(27, 67, 50, 0.22)');

      // Drifting celadon mist ribbon
      const mistY = h * 0.78 + Math.sin(t * 0.4) * 6;
      const mist = g.createLinearGradient(0, mistY - 28, 0, mistY + 28);
      mist.addColorStop(0, 'rgba(235,244,241,0)');
      mist.addColorStop(0.5, 'rgba(235,244,241,0.52)');
      mist.addColorStop(1, 'rgba(235,244,241,0)');
      g.fillStyle = mist;
      g.fillRect(0, mistY - 28, w, 56);

      // Gentle falling petals
      for (const p of petals) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.x < -0.05) p.x = 1.05;
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
        g.save();
        g.translate(p.x * w, p.y * h);
        g.rotate(p.rot);
        g.fillStyle = 'rgba(45,106,79,0.2)';
        g.beginPath();
        g.ellipse(0, 0, p.r, p.r * 0.48, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }

    // Game state
    const TOTAL_ROUNDS = 12;
    const TIME_LIMIT = 16;
    let mode = 'mixed'; // 'mixed' | 'feihua' | 'endless'
    let activeTheme = '月';
    let state = 'ready'; // 'ready' | 'playing' | 'won' | 'gameover'
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let correctCount = 0;
    let round = 0;
    let lives = 3;
    let timeLeft = TIME_LIMIT;
    let locked = false;
    let currentQ = null;
    let usedIndices = new Set();
    let nextTimer = null;

    // UI Shell
    const shell = document.createElement('div');
    shell.className = 'g090-shell';
    root.appendChild(shell);

    const topBar = document.createElement('div');
    topBar.className = 'g090-top';
    shell.appendChild(topBar);

    const tabsEl = document.createElement('div');
    tabsEl.className = 'g090-tabs';
    topBar.appendChild(tabsEl);

    const statsEl = document.createElement('div');
    statsEl.className = 'g090-stats';
    topBar.appendChild(statsEl);

    const flyBar = document.createElement('div');
    flyBar.className = 'g090-flybar';
    shell.appendChild(flyBar);

    const cardEl = document.createElement('div');
    cardEl.className = 'g090-card';
    shell.appendChild(cardEl);

    const footEl = document.createElement('div');
    footEl.style.cssText = 'font-size:12px;color:#2d6a4f;opacity:0.8;letter-spacing:1px;';
    footEl.textContent = '快捷键 1-4 作答 · 曲水流觞 · 典藏86首唐诗宋词';
    shell.appendChild(footEl);

    const overlayEl = document.createElement('div');
    overlayEl.className = 'g090-overlay';
    root.appendChild(overlayEl);

    function shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function pickPoem(pool) {
      let avail = pool.filter((p) => !usedIndices.has(p.idx));
      if (!avail.length) {
        usedIndices.clear();
        avail = pool;
      }
      const p = avail[Math.floor(Math.random() * avail.length)];
      usedIndices.add(p.idx);
      return p;
    }

    function buildQuestion() {
      let qType;
      if (mode === 'feihua') {
        qType = Math.random() < 0.55 ? 'imagery' : 'couple_theme';
      } else {
        const r = Math.random();
        qType = r < 0.38 ? 'next_line' : r < 0.72 ? 'poem_eye' : 'imagery';
      }

      if (qType === 'couple_theme' || qType === 'imagery') {
        const theme = mode === 'feihua' ? activeTheme : THEMES[Math.floor(Math.random() * THEMES.length)];
        const matching = POEMS.filter((p) => p.theme === theme || (p.a + p.b).includes(theme));
        const nonMatching = POEMS.filter((p) => p.theme !== theme && !(p.a + p.b).includes(theme));
        const target = pickPoem(matching.length ? matching : POEMS);

        if (qType === 'couple_theme') {
          // Show upper line containing/evoking theme, match lower line
          const sameLen = POEMS.filter((p) => p.idx !== target.idx && p.b.length === target.b.length);
          const distractors = shuffle(sameLen.length >= 3 ? sameLen : POEMS.filter((p) => p.idx !== target.idx)).slice(0, 3);
          const opts = shuffle([
            { text: target.b, ok: true },
            ...distractors.map((d) => ({ text: d.b, ok: false })),
          ]);
          return {
            kind: 'fly',
            badge: `飞花令 · 「${theme}」`,
            promptHtml: `${target.a}，<span class="g090-blank" style="min-width:5.5em;font-size:0.75em;">接下句</span>`,
            sub: `${target.author}《${target.title}》`,
            opts,
            answerText: `${target.a}，${target.b}`,
            poem: target,
            isEye: false,
          };
        } else {
          // Identify which verse carries the target flying-flower theme/char
          const distractors = shuffle(nonMatching).slice(0, 3);
          const opts = shuffle([
            { text: `${target.a}，${target.b}`, ok: true },
            ...distractors.map((d) => ({ text: `${d.a}，${d.b}`, ok: false })),
          ]);
          return {
            kind: 'imagery',
            badge: `意象辨析 · 寻「${theme}」`,
            promptHtml: `请选出含<span class="g090-blank">${theme}</span>字意象之佳句`,
            sub: `飞花传令，以「${theme}」为题，辨析四句真意`,
            opts,
            answerText: `${target.author}《${target.title}》`,
            poem: target,
            isEye: false,
          };
        }
      }

      if (qType === 'poem_eye') {
        const target = pickPoem(POEMS);
        const full = `${target.a}，${target.b}`;
        const pos = full.indexOf(target.eye);
        const masked = pos >= 0
          ? `${full.slice(0, pos)}<span class="g090-blank">？</span>${full.slice(pos + 1)}`
          : full;
        const opts = shuffle([
          { text: target.eye, ok: true },
          ...target.distractors.slice(0, 3).map((ch) => ({ text: ch, ok: false })),
        ]);
        return {
          kind: 'eye',
          badge: '炼字填诗眼',
          promptHtml: masked,
          sub: `${target.author}《${target.title}》 · 一字传神`,
          opts,
          answerText: `诗眼「${target.eye}」 · ${target.a}，${target.b}`,
          poem: target,
          isEye: true,
        };
      }

      // Default: next_line (or upper_line)
      const target = pickPoem(POEMS);
      const askLower = Math.random() < 0.72;
      const wantLen = askLower ? target.b.length : target.a.length;
      const pool = POEMS.filter((p) => p.idx !== target.idx && (askLower ? p.b.length : p.a.length) === wantLen);
      const distractors = shuffle(pool.length >= 3 ? pool : POEMS.filter((p) => p.idx !== target.idx)).slice(0, 3);
      const opts = shuffle([
        { text: askLower ? target.b : target.a, ok: true },
        ...distractors.map((d) => ({ text: askLower ? d.b : d.a, ok: false })),
      ]);
      return {
        kind: 'line',
        badge: askLower ? '对句接下联' : '对句觅上联',
        promptHtml: askLower
          ? `${target.a}，<span style="color:#2d6a4f;border-bottom:2px dashed #2d6a4f;padding:0 8px;">＿＿＿＿</span>`
          : `<span style="color:#2d6a4f;border-bottom:2px dashed #2d6a4f;padding:0 8px;">＿＿＿＿</span>，${target.b}`,
        sub: `${target.author}《${target.title}》`,
        opts,
        answerText: `${target.a}，${target.b}`,
        poem: target,
        isEye: false,
      };
    }

    function renderTabs() {
      const defs = [
        ['mixed', '雅集十二令'],
        ['feihua', '主题飞花令'],
        ['endless', '无尽雅韵'],
      ];
      tabsEl.innerHTML = '';
      for (const [id, label] of defs) {
        const b = document.createElement('button');
        b.className = 'g090-tab' + (mode === id ? ' active' : '');
        b.textContent = label;
        b.onclick = () => {
          if (mode === id && state === 'playing') return;
          mode = id;
          ctx.audio.sfx('click', 'paper');
          startGame();
        };
        tabsEl.appendChild(b);
      }
      flyBar.style.display = mode === 'feihua' ? 'flex' : 'none';
      if (mode === 'feihua') {
        flyBar.innerHTML = '';
        for (const th of THEMES) {
          const btn = document.createElement('button');
          btn.className = 'g090-token' + (activeTheme === th ? ' active' : '');
          btn.textContent = th;
          btn.onclick = () => {
            activeTheme = th;
            ctx.audio.sfx('click', 'ink');
            startGame();
          };
          flyBar.appendChild(btn);
        }
      }
    }

    function updateStatsUI() {
      const progressText = mode === 'endless'
        ? `玉盏 ${'❖'.repeat(lives)}${'◇'.repeat(Math.max(0, 3 - lives))}`
        : `第 ${Math.min(round, TOTAL_ROUNDS)}/${TOTAL_ROUNDS} 令`;
      const comboText = combo >= 2 ? `<span class="g090-seal">连韵 ×${combo}</span>` : '';
      statsEl.innerHTML = `<span>${progressText}</span><span>雅分 <b>${score}</b></span>${comboText}`;
      ctx.setHudInfo(`${progressText} · 雅分 ${score}${combo >= 2 ? ` · 连韵×${combo}` : ''}`);
    }

    function renderQuestion() {
      locked = false;
      timeLeft = TIME_LIMIT;
      currentQ = buildQuestion();
      updateStatsUI();

      cardEl.innerHTML = `
        <div class="g090-timer-track"><div class="g090-timer-bar" id="g090-tbar"></div></div>
        <div class="g090-qheader">
          <span class="g090-qtype">${currentQ.badge}</span>
          <span class="g090-seal">${currentQ.poem.theme}韵</span>
        </div>
        <div class="g090-prompt">${currentQ.promptHtml}</div>
        <div class="g090-sub">${currentQ.sub}</div>
        <div class="g090-opts ${currentQ.isEye ? 'eye-grid' : ''}"></div>
        <div class="g090-feedback"><span>轻点青瓷选项，或按数字键 1-4 作答</span></div>
      `;

      const optsWrap = cardEl.querySelector('.g090-opts');
      currentQ.opts.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.className = 'g090-opt';
        btn.innerHTML = `<span class="g090-opt-key">${i + 1}</span><span>${opt.text}</span>`;
        btn.onclick = () => chooseOption(i);
        optsWrap.appendChild(btn);
      });
    }

    function chooseOption(idx, isTimeout = false) {
      if (locked || state !== 'playing' || !currentQ) return;
      locked = true;
      const btns = [...cardEl.querySelectorAll('.g090-opt')];
      const fb = cardEl.querySelector('.g090-feedback');
      const okIdx = currentQ.opts.findIndex((o) => o.ok);
      const isRight = !isTimeout && idx === okIdx;

      btns.forEach((b, i) => {
        b.disabled = true;
        if (i === okIdx) b.classList.add('correct');
        else if (i === idx && !isRight) b.classList.add('wrong');
      });

      if (isRight) {
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        correctCount++;
        const speedBonus = Math.round(timeLeft * 3);
        const gain = 100 + Math.min(combo - 1, 6) * 25 + speedBonus;
        score += gain;
        ctx.audio.sfx('score', 'guzheng');
        ctx.reportScore(score);
        fb.innerHTML = `<span class="g090-seal" style="border-color:#2d6a4f;color:#2d6a4f;">妙哉 +${gain}</span><span>${currentQ.answerText}</span>`;
      } else {
        combo = 0;
        if (mode === 'endless') lives--;
        ctx.audio.sfx('error', 'ink');
        fb.innerHTML = `<span class="g090-seal">${isTimeout ? '时辰已过' : '惜哉失韵'}</span><span>正解：${currentQ.answerText}</span>`;
      }
      updateStatsUI();

      nextTimer = ctx.setTimeout(() => {
        if (state !== 'playing') return;
        if (mode === 'endless' && lives <= 0) {
          finishSession(false);
        } else if (mode !== 'endless' && round >= TOTAL_ROUNDS) {
          finishSession(correctCount >= Math.ceil(TOTAL_ROUNDS * 0.6));
        } else {
          round++;
          renderQuestion();
        }
      }, isRight ? 950 : 1450);
    }

    function showOverlay(kind) {
      overlayEl.style.display = kind === 'playing' ? 'none' : 'flex';
      if (kind === 'playing') return;
      const best = ctx.getBestScore() || 0;
      if (kind === 'ready') {
        overlayEl.innerHTML = `
          <div class="g090-modal">
            <div class="g090-seal" style="margin-bottom:10px;">宋 瓷 青 绿 · 雅 集</div>
            <h2 style="margin:0 0 8px;font-size:30px;letter-spacing:6px;">宋瓷飞花令</h2>
            <p style="margin:0 0 16px;font-size:14px;line-height:1.8;color:#2d6a4f;">
              收录 <b>${POEMS.length}</b> 首经典唐诗宋词名句，融汇<b>对句接龙</b>、<b>炼字填诗眼</b>与<b>飞花意象辨析</b>。<br/>
              连韵作答可获高倍雅分，可随时切换「雅集」「飞花令」「无尽」三卷。
            </p>
            <div style="font-size:12px;color:#3d6b57;margin-bottom:18px;">最高雅分：${best}</div>
            <button class="g090-btn" id="g090-start">展卷开令</button>
          </div>
        `;
      } else {
        const rank = score >= 1800 ? '谪仙诗圣' : score >= 1300 ? '兰亭词客' : score >= 800 ? '青瓷雅士' : '初入诗坛';
        overlayEl.innerHTML = `
          <div class="g090-modal">
            <div class="g090-seal" style="margin-bottom:10px;">${kind === 'won' ? '雅 集 功 成' : '曲 终 韵 歇'}</div>
            <h2 style="margin:0 0 8px;font-size:28px;letter-spacing:5px;">${rank}</h2>
            <p style="margin:0 0 14px;font-size:14px;line-height:1.9;color:#2d6a4f;">
              本卷雅分：<b>${score}</b> &nbsp;|&nbsp; 最高纪录：<b>${Math.max(best, score)}</b><br/>
              妙答 <b>${correctCount}</b> 句 &nbsp;|&nbsp; 最长连韵 <b>×${maxCombo}</b>
            </p>
            <button class="g090-btn" id="g090-start">再续新卷</button>
          </div>
        `;
      }
      overlayEl.querySelector('#g090-start').onclick = () => {
        ctx.audio.sfx('bell', 'guzheng');
        startGame();
      };
    }

    function finishSession(won) {
      state = won ? 'won' : 'gameover';
      ctx.reportScore(score);
      ctx.reportState(state);
      ctx.audio.sfx(won ? 'win' : 'lose', 'guzheng');
      showOverlay(state);
    }

    function startGame() {
      if (nextTimer) { nextTimer(); nextTimer = null; }
      state = 'playing';
      score = 0;
      combo = 0;
      maxCombo = 0;
      correctCount = 0;
      round = 1;
      lives = 3;
      usedIndices.clear();
      ctx.reportState('playing');
      renderTabs();
      showOverlay('playing');
      renderQuestion();
    }

    // Keyboard shortcuts
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (state !== 'playing') {
        if (e.key === 'Enter' || e.code === 'Space') startGame();
        return;
      }
      if (['1', '2', '3', '4'].includes(e.key)) {
        chooseOption(Number(e.key) - 1);
      }
    });

    // RAF for ambient Song Celadon landscape & smooth timer bar
    ctx.raf((dt, t) => {
      drawCeladonBg(dt, t);
      if (state === 'playing' && !locked) {
        timeLeft = Math.max(0, timeLeft - dt);
        const bar = cardEl.querySelector('#g090-tbar');
        if (bar) {
          const pct = (timeLeft / TIME_LIMIT) * 100;
          bar.style.width = pct + '%';
          bar.style.background = pct < 25 ? '#b83b2a' : 'linear-gradient(90deg, #2d6a4f, #52b788)';
        }
        if (timeLeft <= 0) chooseOption(-1, true);
      }
    });

    renderTabs();
    showOverlay('ready');
    ctx.setHudInfo('宋瓷飞花令 · 展卷待启');

    return {
      restart() { startGame(); },
      destroy() {},
    };
  },
};
