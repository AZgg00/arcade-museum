// g082: 雕版成语填字 (Woodblock Idiom Matrix) — 宣纸竖排古籍雕版
const IDIOM_RAW = [
  '一心一意:专心致志毫无杂念', '一帆风顺:船挂满帆顺风而行', '一举两得:做一件事得到两种收获', '一鸣惊人:平时沉默一旦施展令人震惊',
  '一针见血:比喻话语简短而切中要害', '一丝不苟:形容办事极为认真细致', '一马当先:作战策马冲锋在前', '一诺千金:许下的诺言极有分量',
  '一见如故:初次见面就如老友相投', '一蹴而就:踏一步就成功形容轻而易举', '一叶知秋:从一片落叶预见秋天将至', '一落千丈:声誉地位或境况急剧下降',
  '一视同仁:不分厚薄同样平等看待', '一尘不染:形容环境极其洁净或品行高洁', '一刀两断:比喻坚决断绝关系', '一挥而就:一动笔就写就形容才思敏捷',
  '一清二楚:十分清楚明白毫不糊涂', '一木难支:一根木头支撑不住大厦', '一孔之见:比喻狭隘片面的见解', '一朝一夕:一个早晨或晚上指很短时间',
  '心旷神怡:心境开阔精神愉快', '心想事成:心里想的都能顺利实现', '心照不宣:彼此心里明白不必明说', '心平气和:心情平静态度温和',
  '心花怒放:心里高兴得像鲜花盛开', '心领神会:不用明说心里已领悟透彻', '心驰神往:心神奔向所向往的事物', '心悦诚服:由衷高兴地诚心服从',
  '心安理得:自认为道理正当心里坦然', '心猿意马:形容心思不专变化不定', '心惊胆战:形容十分害怕恐惧', '心狠手辣:心肠凶狠手段毒辣',
  '风和日丽:微风和煦阳光明媚', '风起云涌:大风刮起乌云涌现形容气势盛', '风调雨顺:风雨及时适宜五谷丰登', '风尘仆仆:形容旅途奔波忙碌劳累',
  '风华正茂:风采才华正盛年轻有为', '风驰电掣:形容非常迅速像风和闪电', '风平浪静:没有风浪比喻平静无事', '风声鹤唳:形容惊慌失措自相惊扰',
  '风花雪月:原指四季景色后多指风雅吟咏', '风度翩翩:举止洒脱仪表风雅出众', '风雨同舟:在狂风雨中同船共渡患难与共', '风餐露宿:形容旅途或野外生活艰苦',
  '山明水秀:山光水色清丽秀美', '山穷水尽:山和水到了尽头比喻无路可走', '山高水长:比喻恩德或情谊高尚深远', '山珍海味:山野和海里的各种珍贵佳肴',
  '山盟海誓:指男女相爱立下永恒誓言', '山清水秀:山水风景优美清幽', '水落石出:水位落下石头显露真相大白', '水滴石穿:只要持之以恒小力也能成大事',
  '水乳交融:像水和乳汁融为一体关系融洽', '水到渠成:条件成熟事情自然成功', '水天一色:水光与天色浑然一体', '水深火热:形容百姓生活极端痛苦',
  '天长地久:像天地一样长久永恒不变', '天衣无缝:喻诗文或事物周密完美无破绽', '天翻地覆:形容变化巨大或闹得极乱', '天经地义:绝对正确不可改变的道理',
  '天马行空:比喻诗文书法气势豪放不受拘束', '天伦之乐:泛指家庭骨肉团聚的欢愉', '天南海北:形容距离遥远或谈话漫无边际', '天壤之别:天与地的差别形容相差极大',
  '天造地设:自然形成极为契合完美', '天下无双:普天之下独一无二无人能及', '地大物博:土地辽阔物产极其丰富', '地动山摇:形容声势极大震动天地',
  '龙腾虎跃:形容威武雄壮奋发有为', '龙飞凤舞:形容山势蜿蜒或书法笔势生动', '龙马精神:如龙马般健旺充沛的精神', '画龙点睛:关键处点明要旨使全文生动',
  '卧虎藏龙:隐藏着未被发现的杰出人才', '车水马龙:车像流水马如游龙形容繁华', '马到成功:战马一到就胜利形容迅速成功', '千军万马:形容兵马众多声势浩大',
  '花好月圆:花儿正盛月亮正圆喻美好圆满', '花团锦簇:形容五彩缤纷华丽繁盛', '花言巧语:虚假动听骗人的话', '鸟语花香:鸟儿啼鸣花朵飘香春景怡人',
  '锦上添花:美上加美好上加好', '妙笔生花:比喻杰出的写作才能', '走马观花:骑马看花比喻粗略观察', '铁树开花:比喻极其罕见难实现之事',
  '春暖花开:春天气候温暖百花盛开', '春风得意:形容仕途顺畅或心情极为畅快', '春华秋实:春天开花秋天结果喻文采与实绩', '春风化雨:适宜草木生长的风雨喻良师教化',
  '秋高气爽:秋天晴朗高远气候凉爽宜人', '秋毫无犯:纪律严明丝毫不侵犯百姓利益', '千秋万代:世世代代流传极久', '一日三秋:思念心切一天如隔三年',
  '人杰地灵:山川灵秀之地必出杰出人物', '人山人海:人群如山似海形容聚集极多', '人定胜天:人的智慧力量能够战胜自然', '人云亦云:没有主见随声附和他人',
  '人才济济:有才能的人众多汇聚一堂', '人情世故:为人处世的礼节与经验', '大公无私:完全为公毫不顾及私利', '大刀阔斧:办事果断有魄力大举推进',
  '大智若愚:极有才智却外表看似愚拙', '大显身手:充分展示自己的本领才干', '大相径庭:比喻彼此相差很远大不相同', '大义凛然:坚持正义神情庄严不可侵犯',
  '无微不至:关怀照顾细致入微无处不到', '无所不能:没有什么不能做的本领高强', '无独有偶:不只一个竟还有配对的巧合', '无懈可击:没有任何漏洞可供攻击',
  '无精打采:形容精神萎靡提不起劲', '无影无踪:消失得干干净净不留痕迹', '无动于衷:心里一点不受感动漠然置之', '无与伦比:完美出众没有能相比的',
  '不屈不挠:在压力困难面前毫不屈服', '不折不扣:完全彻底一点也不打折扣', '不耻下问:不以向地位学问低的人请教为耻', '不期而遇:没有约定却意外相逢',
  '不谋而合:未事先商量意见行动却完全一致', '不约而同:事先未约定却采取相同行动', '不言而喻:不用说就能明白道理很浅显', '不知所措:不知道怎么办形容慌乱',
  '不遗余力:把全部力量使出来毫不保留', '不劳而获:自己不劳动却占有他人成果', '自强不息:自己努力向上永不松懈', '自力更生:依靠自身力量克服困难',
  '自知之明:能够透彻了解自己的优缺点', '自相矛盾:言语行动前后抵触不能自圆', '自告奋勇:主动要求承担艰巨任务', '自得其乐:自己从中体会到无穷乐趣',
  '千方百计:想尽一切办法用尽各种计谋', '千锤百炼:经过多次艰苦磨炼精益求精', '千山万水:形容路途遥远险阻重重', '千姿百态:形容姿态多种多样各具风采',
  '千钧一发:千钧重物系于一发比喻危急万分', '万紫千红:形容百花齐放色彩绚丽繁盛', '万众一心:千万人一条心极其团结', '万无一失:绝对不会出差错十分稳妥',
  '万象更新:宇宙间一切事物都换了新面貌', '万水千山:无数山水形容长途跋涉之艰', '百折不挠:无论受多少挫折都不屈服', '百发百中:射箭打枪极准或料事极其准确',
  '百废俱兴:许多荒废的事业都重新兴办', '百花齐放:各种鲜花盛开喻艺术学术繁荣', '十全十美:各方面都非常完美毫无缺陷', '十拿九稳:很有把握成功的可能性极大',
  '生龙活虎:像蛟龙猛虎一样生气勃勃', '生机勃勃:形容生命力旺盛充满朝气', '生死攸关:关系到生存和死亡极其重大', '生生不息:不断生长繁衍永不停止',
  '起死回生:医术极高或挽救危局重获生机', '死灰复燃:喻已熄灭的事物重新活跃', '明察秋毫:目光敏锐能看清极细微之处', '明辨是非:清楚分辨正确与错误',
  '明哲保身:原指通达事理懂得保全自身', '光明磊落:胸怀坦荡襟怀光明正大', '白手起家:毫无基础凭双手创立事业', '白驹过隙:白马驰过缝隙形容光阴飞逝',
  '金碧辉煌:建筑物装饰华丽光彩夺目', '金玉良言:像黄金美玉般珍贵的劝告', '金石为开:精诚所至连金属石头也能劈开', '点石成金:修改文字画龙点睛化腐朽为神奇',
  '玉树临风:形容男子潇洒英俊风度翩翩', '冰清玉洁:像冰清澈像玉纯洁喻品行高尚', '抛砖引玉:用粗浅意见引出高明见解', '亭亭玉立:形容女子身材修长或花木挺拔',
  '海阔天空:像大海天空般宽广无拘无束', '海纳百川:大海容纳百川喻胸怀极其宽广', '海市蜃楼:空中楼阁比喻虚幻渺茫景象', '沧海一粟:大海中一粒谷子喻极其渺小',
  '云淡风轻:微风轻拂浮云淡薄天气晴好', '云开雾散:乌云散开浓雾消退比喻疑虑消除', '青云直上:迅速升迁达到极高地位', '拨云见日:拨开乌云见到太阳喻重见光明',
  '日新月异:每天每月都有新变化发展极快', '日积月累:长时间一点一滴不断积累', '蒸蒸日上:形容事业日益兴旺蓬勃发展', '光阴似箭:时间飞逝像离弦之箭一样快',
  '和光同尘:不露锋芒与世俗平和相处', '光彩夺目:光芒耀眼极其鲜明华丽', '手舞足蹈:两手舞动双脚跳动形容极喜悦', '手足情深:兄弟姐妹之间情谊深厚',
  '得心应手:心里怎么想手就能做到技艺纯熟', '爱不释手:喜爱得舍不得放手', '画蛇添足:多此一举反而弄巧成拙', '足智多谋:富有智慧善于谋划策略',
  '声东击西:制造假象迷惑敌人出其不意', '声情并茂:演唱朗诵声音与感情俱佳', '绘声绘色:形容讲述描摹生动逼真', '不动声色:神情语气平静不露情绪',
  '情投意合:双方思想感情融洽合得来', '情深义重:感情深厚道义沉重', '意气风发:精神振奋气概豪迈昂扬', '出其不意:趁对方没有意料到采取行动',
  '道听途说:路上听来未经证实的传闻', '志同道合:志向相同道路一致', '德高望重:品德高尚声望崇高受人敬仰', '厚德载物:深厚的品德能承载万物',
  '目不转睛:眼珠一动不动形容极其专注', '刮目相看:去掉旧印象用新眼光看待他人', '口若悬河:讲话滔滔不绝如瀑布倾泻', '异口同声:大家说的话完全一致',
  '言行一致:说的和做的完全相符', '言简意赅:话语简练而意思完备深刻', '行云流水:如飘云流水般自然流畅', '知行合一:认识与实践紧密统一',
  '长治久安:国家社会长期安定太平', '高瞻远瞩:站得高看得远形容眼光远大', '高山流水:比喻知音难觅或乐曲高妙', '高风亮节:高尚品格与坚贞气节',
  '深谋远虑:计划周密考虑极其长远', '深入浅出:内容深刻而表达浅显易懂', '平易近人:态度谦和容易接近', '平安无事:平平安安没有发生意外',
  '清风明月:清凉的风皎洁的月喻闲适高雅', '清正廉明:为官清白正直廉洁清明', '和颜悦色:脸色和蔼可亲态度温和', '和衷共济:同心协力克服困难',
  '合情合理:既合乎人情又符合道理', '同舟共济:同坐一条船渡河喻团结互助', '同甘共苦:共同享受欢乐共同分担苦难', '正大光明:心怀坦白言行正当无私',
  '出奇制胜:用奇特策略出人意料取得胜利', '老马识途:有经验的人熟悉情况能引路', '年少有为:年纪轻轻就大有作为', '推陈出新:去掉旧的糟粕创造新的精华',
  '博古通今:对古代和现代知识都极其通晓', '古往今来:从古代到现在泛指漫长历史', '东山再起:失势之后重新振作恢复地位', '南辕北辙:行动与目的完全相反背道而驰',
  '胸有成竹:做事之前心里已有成熟方案', '雪中送炭:在他人急难时给予及时帮助', '实事求是:从实际出发探求真实规律', '精益求精:已经很好仍追求更加完美',
  '集思广益:集中众人智慧广泛吸取有益意见', '循序渐进:按照一定次序步骤逐渐深入', '温故知新:温习旧知识获得新领悟', '饮水思源:喝水不忘掘井人喻不忘本源',
  '破釜沉舟:下定决心不留退路誓死一搏', '卧薪尝胆:刻苦自励发愤图强终成大业', '闻鸡起舞:早起练剑比喻有志者奋发图强', '韦编三绝:读书勤奋刻苦反复研读',
  '悬梁刺股:形容读书学习极其刻苦勤奋', '凿壁偷光:家贫而勤学苦读终成大器', '程门立雪:形容尊师重道虔诚求学', '囊萤映雪:形容家境贫寒却刻苦攻读',
  '守株待兔:妄想不劳而获死守狭隘经验', '刻舟求剑:拘泥成法不知随情势变通', '掩耳盗铃:自己欺骗自己其实早已暴露', '狐假虎威:仗着强者威势欺压弱小',
  '井底之蛙:目光短浅见识狭隘的人', '塞翁失马:坏事在一定条件下可变成好事', '愚公移山:坚持不懈终能克服巨大困难', '精卫填海:意志坚决不畏艰难誓达目标',
  '夸父逐日:决心宏大奋力追求远大目标', '女娲补天:改造自然挽救危局的壮举', '世外桃源:不受外界纷扰的理想安乐境', '曲径通幽:弯曲小路通向清幽胜景',
];

const IDIOMS = IDIOM_RAW.map(line => {
  const [word, desc] = line.split(':');
  return { word, desc };
}).filter(it => it.word && it.word.length === 4);

const CHAR_INDEX = new Map();
for (const item of IDIOMS) {
  for (let i = 0; i < 4; i++) {
    const ch = item.word[i];
    if (!CHAR_INDEX.has(ch)) CHAR_INDEX.set(ch, []);
    CHAR_INDEX.get(ch).push({ item, pos: i });
  }
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateCrossword(targetCount, avoidWords) {
  const SIZE = 9;
  let best = null;

  for (let attempt = 0; attempt < 22; attempt++) {
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    const placed = [];
    const used = new Set();

    const pool = shuffle(IDIOMS.filter(it => !avoidWords.has(it.word)));
    const first = pool[0] || IDIOMS[Math.floor(Math.random() * IDIOMS.length)];

    function canPlace(word, sr, sc, dr, dc) {
      const er = sr + 3 * dr;
      const ec = sc + 3 * dc;
      if (sr < 0 || sc < 0 || er >= SIZE || ec >= SIZE) return 0;
      const br = sr - dr, bc = sc - dc;
      if (br >= 0 && br < SIZE && bc >= 0 && bc < SIZE && grid[br][bc]) return 0;
      const ar = er + dr, ac = ec + dc;
      if (ar >= 0 && ar < SIZE && ac >= 0 && ac < SIZE && grid[ar][ac]) return 0;

      let crosses = 0;
      const dirKey = dr === 0 ? 'h' : 'v';
      for (let i = 0; i < 4; i++) {
        const r = sr + i * dr;
        const c = sc + i * dc;
        const cell = grid[r][c];
        if (cell) {
          if (cell.ch !== word[i] || cell[dirKey]) return 0;
          crosses++;
        } else {
          const p1r = r - dc, p1c = c - dr;
          const p2r = r + dc, p2c = c + dr;
          if (p1r >= 0 && p1r < SIZE && p1c >= 0 && p1c < SIZE && grid[p1r][p1c]) return 0;
          if (p2r >= 0 && p2r < SIZE && p2c >= 0 && p2c < SIZE && grid[p2r][p2c]) return 0;
        }
      }
      return crosses;
    }

    function placeWord(item, sr, sc, dr, dc) {
      const dirKey = dr === 0 ? 'h' : 'v';
      const idx = placed.length;
      const coords = [];
      for (let i = 0; i < 4; i++) {
        const r = sr + i * dr;
        const c = sc + i * dc;
        if (!grid[r][c]) grid[r][c] = { ch: item.word[i], h: null, v: null };
        grid[r][c][dirKey] = idx;
        coords.push([r, c]);
      }
      placed.push({ item, sr, sc, dr, dc, coords, solved: false });
      used.add(item.word);
    }

    placeWord(first, 4, 2, 0, 1);

    let progress = true;
    while (placed.length < targetCount && progress) {
      progress = false;
      const anchors = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (grid[r][c]) anchors.push([r, c, grid[r][c]]);
        }
      }
      const shAnchors = shuffle(anchors);
      outer: for (const [r, c, cell] of shAnchors) {
        const cands = shuffle(CHAR_INDEX.get(cell.ch) || []);
        for (const { item, pos } of cands) {
          if (used.has(item.word)) continue;
          const dirs = [];
          if (cell.h !== null && cell.v === null) dirs.push([1, 0]);
          if (cell.v !== null && cell.h === null) dirs.push([0, 1]);
          for (const [dr, dc] of dirs) {
            const sr = r - pos * dr;
            const sc = c - pos * dc;
            if (canPlace(item.word, sr, sc, dr, dc) >= 1) {
              placeWord(item, sr, sc, dr, dc);
              progress = true;
              break outer;
            }
          }
        }
      }
    }

    let minR = SIZE, maxR = -1, minC = SIZE, maxC = -1;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c]) {
          minR = Math.min(minR, r); maxR = Math.max(maxR, r);
          minC = Math.min(minC, c); maxC = Math.max(maxC, c);
        }
      }
    }
    const rows = maxR - minR + 1;
    const cols = maxC - minC + 1;
    const score = placed.length * 100 - Math.abs(rows - cols) * 8;
    if (!best || score > best.score) {
      best = { grid, placed, minR, maxR, minC, maxC, rows, cols, score };
    }
    if (placed.length >= targetCount && Math.abs(rows - cols) <= 2) break;
  }

  // Crop grid & choose blank cells (1-2 blanks per idiom, preferring intersections)
  const cells = new Map();
  for (let r = best.minR; r <= best.maxR; r++) {
    for (let c = best.minC; c <= best.maxC; c++) {
      const g = best.grid[r][c];
      if (!g) continue;
      const nr = r - best.minR;
      const nc = c - best.minC;
      cells.set(`${nr},${nc}`, {
        r: nr, c: nc, target: g.ch,
        h: g.h, v: g.v,
        isCross: g.h !== null && g.v !== null,
        blank: false, user: '', locked: false, hint: false, wrong: false,
      });
    }
  }
  const idioms = best.placed.map((p, idx) => ({
    idx,
    word: p.item.word,
    desc: p.item.desc,
    dir: p.dr === 0 ? '横' : '竖',
    coords: p.coords.map(([r, c]) => `${r - best.minR},${c - best.minC}`),
    solved: false,
  }));

  const blankCountPerIdiom = Array(idioms.length).fill(0);
  const allCells = shuffle([...cells.values()]).sort((a, b) => (b.isCross ? 1 : 0) - (a.isCross ? 1 : 0));

  for (const cell of allCells) {
    const hOk = cell.h === null || blankCountPerIdiom[cell.h] < 2;
    const vOk = cell.v === null || blankCountPerIdiom[cell.v] < 2;
    if (hOk && vOk) {
      cell.blank = true;
      if (cell.h !== null) blankCountPerIdiom[cell.h]++;
      if (cell.v !== null) blankCountPerIdiom[cell.v]++;
    }
  }
  // Ensure every idiom has at least 1 blank
  for (const idm of idioms) {
    if (blankCountPerIdiom[idm.idx] === 0) {
      const pick = idm.coords.map(k => cells.get(k)).find(c => !c.blank);
      if (pick) {
        pick.blank = true;
        if (pick.h !== null) blankCountPerIdiom[pick.h]++;
        if (pick.v !== null) blankCountPerIdiom[pick.v]++;
      }
    }
  }

  return { rows: best.rows, cols: best.cols, cells, idioms };
}

function generateCompletionWave(avoidWords) {
  const pool = shuffle(IDIOMS.filter(it => !avoidWords.has(it.word)));
  const picks = (pool.length >= 3 ? pool : shuffle(IDIOMS)).slice(0, 3);
  const cells = new Map();
  const idioms = [];

  picks.forEach((item, idx) => {
    const coords = [];
    const blankPositions = shuffle([0, 1, 2, 3]).slice(0, 2);
    for (let i = 0; i < 4; i++) {
      const key = `${idx},${i}`;
      cells.set(key, {
        r: idx, c: i, target: item.word[i],
        h: idx, v: null, isCross: false,
        blank: blankPositions.includes(i),
        user: '', locked: false, hint: false, wrong: false,
      });
      coords.push(key);
    }
    idioms.push({ idx, word: item.word, desc: item.desc, dir: '卷', coords, solved: false });
  });

  // Add 3 plausible decoy chars from other idioms
  const extras = [];
  const usedChars = new Set([...cells.values()].filter(c => c.blank).map(c => c.target));
  for (const it of shuffle(IDIOMS)) {
    for (const ch of it.word) {
      if (!usedChars.has(ch) && extras.length < 3) {
        usedChars.add(ch);
        extras.push(ch);
      }
    }
    if (extras.length >= 3) break;
  }
  return { rows: 3, cols: 4, cells, idioms, decoys: extras };
}

export default {
  id: 'g082',
  mount(container, ctx) {
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g082-root {
        position: relative; width: 100%; height: 100%; overflow: hidden;
        background: #f3ebd8;
        background-image:
          radial-gradient(rgba(38,33,29,0.045) 1px, transparent 0),
          linear-gradient(135deg, #f7f0df 0%, #ede2c9 55%, #e5d7b8 100%);
        background-size: 18px 18px, 100% 100%;
        color: #26211d;
        font-family: "Songti SC", "STSong", "Noto Serif SC", "Kaiti SC", Georgia, serif;
        display: flex; flex-direction: column; padding: clamp(6px, 1.2vh, 12px);
        box-sizing: border-box; user-select: none;
      }
      .g082-frame {
        flex: 1; min-height: 0; display: flex; flex-direction: column;
        border: 3px double #26211d; outline: 1px solid rgba(38,33,29,0.28);
        outline-offset: -6px; padding: clamp(8px, 1.3vh, 14px) clamp(10px, 1.8vw, 18px);
        background: rgba(247, 240, 224, 0.55); position: relative;
      }
      .g082-topbar {
        display: flex; align-items: center; justify-content: space-between;
        border-bottom: 1.5px solid #26211d; padding-bottom: 6px; margin-bottom: 6px;
        gap: 8px; flex-wrap: wrap; flex-shrink: 0;
      }
      .g082-brand {
        display: flex; align-items: center; gap: 8px;
      }
      .g082-seal {
        width: 28px; height: 28px; border: 2px solid #8b1e1e; color: #8b1e1e;
        font-size: 11px; font-weight: 900; line-height: 1.05;
        display: grid; grid-template-columns: 1fr 1fr; place-items: center;
        border-radius: 2px; background: rgba(139,30,30,0.06); flex-shrink: 0;
      }
      .g082-title {
        font-size: clamp(16px, 2.5vh, 22px); font-weight: 900; letter-spacing: 0.14em;
        margin: 0; color: #26211d;
      }
      .g082-vol {
        font-size: 11px; color: #8b1e1e; border: 1px solid #8b1e1e;
        padding: 1px 6px; letter-spacing: 0.08em; font-weight: 700;
      }
      .g082-controls {
        display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
      }
      .g082-btn {
        font-family: inherit; font-size: 12px; padding: 3px 10px;
        border: 1px solid #26211d; background: #f3ebd8; color: #26211d;
        cursor: pointer; letter-spacing: 0.06em; transition: all 0.15s;
      }
      .g082-btn:hover:not(:disabled) { background: #e3d5b7; }
      .g082-btn.active { background: #26211d; color: #f3ebd8; }
      .g082-btn.red { border-color: #8b1e1e; color: #8b1e1e; font-weight: 700; }
      .g082-btn.red:hover:not(:disabled) { background: #8b1e1e; color: #f3ebd8; }
      .g082-btn:disabled { opacity: 0.4; cursor: not-allowed; }
      .g082-cluebar {
        display: flex; align-items: center; justify-content: space-between;
        background: rgba(38, 33, 29, 0.055); border-left: 3px solid #8b1e1e;
        padding: 4px 10px; font-size: clamp(11.5px, 1.5vh, 13px);
        margin-bottom: 6px; min-height: 26px; gap: 10px; flex-shrink: 0;
      }
      .g082-clue-text { color: #26211d; line-height: 1.35; }
      .g082-clue-text b { color: #8b1e1e; }
      .g082-main {
        flex: 1; min-height: 0; display: flex; gap: 12px; align-items: center;
        justify-content: center; overflow: hidden;
      }
      .g082-side-col {
        writing-mode: vertical-rl; text-orientation: upright;
        border-left: 1px solid rgba(38,33,29,0.28);
        border-right: 1px solid rgba(38,33,29,0.28);
        padding: 8px 4px; font-size: 11px; letter-spacing: 0.25em;
        color: #6b5d4d; height: 82%; display: flex; align-items: center;
        justify-content: space-between; flex-shrink: 0;
      }
      .g082-fishtail {
        width: 10px; height: 14px; background: #26211d;
        clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 62%, 0 100%);
      }
      .g082-board-area {
        flex: 1; min-width: 0; height: 100%; display: flex;
        align-items: center; justify-content: center;
      }
      .g082-grid {
        display: grid; gap: 3px;
      }
      .g082-cell {
        display: flex; align-items: center; justify-content: center;
        font-weight: 900; position: relative; box-sizing: border-box;
        transition: transform 0.12s, background 0.15s, border-color 0.15s;
      }
      .g082-cell.empty { background: transparent; pointer-events: none; }
      .g082-cell.fixed {
        background: #26211d; color: #f3ebd8; border: 1.5px solid #1a1613;
        box-shadow: inset 0 0 0 1px rgba(243,235,216,0.18);
      }
      .g082-cell.blank {
        background: #fbf6ea; color: #8b1e1e; border: 1.5px solid #8b1e1e;
        cursor: pointer; box-shadow: inset 0 0 0 2px rgba(139,30,30,0.08);
      }
      .g082-cell.blank::before {
        content: ""; position: absolute; inset: 3px;
        border: 0.5px dashed rgba(139,30,30,0.22); pointer-events: none;
      }
      .g082-cell.blank.selected {
        background: #fff8e6; border: 2px solid #8b1e1e;
        box-shadow: 0 0 0 2.5px rgba(139,30,30,0.32); transform: scale(1.04); z-index: 2;
      }
      .g082-cell.blank.related {
        background: #f5e6cc;
      }
      .g082-cell.blank.filled {
        background: #f6ebd5; color: #26211d; border-color: #6b533b;
      }
      .g082-cell.blank.solved {
        background: #8b1e1e; color: #f8f1df; border-color: #6e1515; cursor: default;
        animation: g082-stamp 0.28s ease;
      }
      .g082-cell.blank.wrong {
        background: #fee2e2; color: #991b1b; border-color: #b91c1c;
        animation: g082-shake 0.3s ease;
      }
      @keyframes g082-stamp {
        0% { transform: scale(1.18); }
        100% { transform: scale(1); }
      }
      @keyframes g082-shake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-4px); }
        75% { transform: translateX(4px); }
      }
      .g082-comp-list {
        display: flex; flex-direction: column; gap: clamp(8px, 1.8vh, 16px);
        width: 100%; max-width: 440px;
      }
      .g082-comp-row {
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        padding: 8px 12px; border: 1px solid rgba(38,33,29,0.28);
        background: rgba(251,246,234,0.7);
      }
      .g082-comp-cells { display: flex; gap: 8px; }
      .g082-comp-desc { font-size: 11.5px; color: #5c4e3f; }
      .g082-log {
        width: 175px; max-height: 86%; overflow-y: auto; flex-shrink: 0;
        border-left: 1px solid rgba(38,33,29,0.22); padding-left: 10px;
        font-size: 11.5px; display: flex; flex-direction: column; gap: 5px;
      }
      .g082-log-title {
        font-weight: 900; color: #8b1e1e; letter-spacing: 0.14em;
        border-bottom: 1px solid rgba(139,30,30,0.3); padding-bottom: 3px;
      }
      .g082-log-item { line-height: 1.35; color: #3f362e; }
      .g082-log-item b { color: #26211d; }
      @media (max-width: 660px) {
        .g082-log, .g082-side-col { display: none; }
      }
      .g082-tray {
        flex-shrink: 0; border-top: 1.5px solid #26211d; padding-top: 7px; margin-top: 6px;
        display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(5px, 0.9vw, 8px);
      }
      .g082-tile {
        width: clamp(34px, 5.4vh, 46px); height: clamp(34px, 5.4vh, 46px);
        border: 1.5px solid #26211d; border-bottom-width: 3px;
        background: linear-gradient(180deg, #faf3e3 0%, #e9dbb8 100%);
        color: #26211d; font-family: inherit; font-size: clamp(16px, 2.5vh, 21px);
        font-weight: 900; cursor: pointer; position: relative;
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.1s, background 0.15s, opacity 0.15s;
      }
      .g082-tile:hover:not(:disabled) {
        background: #8b1e1e; color: #f8f1df; border-color: #5c1111; transform: translateY(-2px);
      }
      .g082-tile:disabled { opacity: 0.24; cursor: default; transform: none; }
      .g082-tile-idx {
        position: absolute; top: 1px; left: 3px; font-size: 9px;
        opacity: 0.45; font-weight: 600;
      }
      .g082-overlay {
        position: absolute; inset: 0; background: rgba(38, 33, 29, 0.48);
        display: flex; align-items: center; justify-content: center; z-index: 15; padding: 14px;
      }
      .g082-card {
        background: #f3ebd8; border: 3px double #26211d; padding: 18px 22px;
        max-width: 370px; width: 100%; text-align: center;
        box-shadow: 0 12px 32px rgba(26,22,19,0.38);
      }
      .g082-card-seal {
        display: inline-block; border: 2px solid #8b1e1e; color: #8b1e1e;
        padding: 2px 10px; font-size: 11px; font-weight: 900; letter-spacing: 0.2em;
        margin-bottom: 6px;
      }
      .g082-card h3 { margin: 4px 0 8px; font-size: 20px; letter-spacing: 0.12em; }
      .g082-card-list {
        text-align: left; max-height: 155px; overflow-y: auto;
        border-top: 1px solid rgba(38,33,29,0.22); border-bottom: 1px solid rgba(38,33,29,0.22);
        padding: 6px 0; margin: 10px 0 14px; font-size: 12px; line-height: 1.5;
      }
    `;
    document.head.appendChild(styleEl);
    ctx.addCleanup(() => styleEl.remove());

    const root = document.createElement('div');
    root.className = 'g082-root';
    container.appendChild(root);
    ctx.addCleanup(() => root.remove());

    let mode = 'matrix'; // 'matrix' | 'complete'
    let level = 1;
    let totalScore = 0;
    let streak = 0;
    let hints = 3;
    let puzzle = null;
    let tray = [];
    let selectedKey = null;
    let recentWords = new Set();

    const el = {};

    function buildShell() {
      root.innerHTML = `
        <div class="g082-frame">
          <div class="g082-topbar">
            <div class="g082-brand">
              <div class="g082-seal"><span>雕</span><span>版</span><span>成</span><span>语</span></div>
              <h1 class="g082-title">雕版成语填字</h1>
              <span class="g082-vol" data-ref="vol">第一卷</span>
            </div>
            <div class="g082-controls">
              <button class="g082-btn active" data-mode="matrix" type="button">纵横阵</button>
              <button class="g082-btn" data-mode="complete" type="button">补全卷</button>
              <button class="g082-btn red" data-ref="hintBtn" type="button">朱批提示 (3)</button>
              <button class="g082-btn" data-ref="skipBtn" type="button">换一版</button>
            </div>
          </div>
          <div class="g082-cluebar">
            <div class="g082-clue-text" data-ref="clue">请点击朱砂方格，自下方活字盘拾字刻印。</div>
            <div style="font-size:11.5px;color:#8b1e1e;font-weight:700;white-space:nowrap;" data-ref="progress">已成 0/0</div>
          </div>
          <div class="g082-main">
            <div class="g082-side-col">
              <span>线装古籍·第捌拾贰卷</span>
              <div class="g082-fishtail"></div>
              <span>词库二百余则</span>
            </div>
            <div class="g082-board-area" data-ref="boardArea"></div>
            <div class="g082-log" data-ref="log">
              <div class="g082-log-title">释义笺</div>
              <div class="g082-log-item" style="opacity:0.6;">每成一则成语，此处自动朱墨批注释义。</div>
            </div>
          </div>
          <div class="g082-tray" data-ref="tray"></div>
        </div>
      `;

      el.vol = root.querySelector('[data-ref="vol"]');
      el.hintBtn = root.querySelector('[data-ref="hintBtn"]');
      el.skipBtn = root.querySelector('[data-ref="skipBtn"]');
      el.clue = root.querySelector('[data-ref="clue"]');
      el.progress = root.querySelector('[data-ref="progress"]');
      el.boardArea = root.querySelector('[data-ref="boardArea"]');
      el.log = root.querySelector('[data-ref="log"]');
      el.tray = root.querySelector('[data-ref="tray"]');

      root.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-mode');
          if (next === mode) return;
          mode = next;
          root.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
          ctx.audio.sfx('click', 'wood');
          loadStage(false);
        });
      });

      el.hintBtn.addEventListener('click', useHint);
      el.skipBtn.addEventListener('click', () => {
        ctx.audio.sfx('click', 'wood');
        streak = 0;
        loadStage(false);
      });
    }

    function cnNum(n) {
      const d = '零一二三四五六七八九十';
      if (n <= 10) return d[n];
      if (n < 20) return '十' + d[n - 10];
      return String(n);
    }

    function getBlankKeys() {
      return [...puzzle.cells.entries()]
        .filter(([, c]) => c.blank && !c.locked)
        .map(([k]) => k);
    }

    function selectNextBlank(preferEmpty = true) {
      const blanks = getBlankKeys();
      if (!blanks.length) {
        selectedKey = null;
        return;
      }
      if (preferEmpty) {
        const empty = blanks.find(k => !puzzle.cells.get(k).user);
        if (empty) { selectedKey = empty; return; }
      }
      selectedKey = blanks[0];
    }

    function updateHud() {
      const solved = puzzle.idioms.filter(i => i.solved).length;
      const total = puzzle.idioms.length;
      el.vol.textContent = `第${cnNum(level)}卷`;
      el.progress.textContent = `已成 ${solved}/${total} · 连胜 ${streak}`;
      el.hintBtn.textContent = `朱批提示 (${hints})`;
      el.hintBtn.disabled = hints <= 0 || !selectedKey;
      ctx.setHudInfo(`第${level}卷 · ${mode === 'matrix' ? '纵横阵' : '补全卷'} · 连胜 ${streak} · 已成 ${solved}/${total}`);
    }

    function updateClue() {
      if (!selectedKey || !puzzle.cells.has(selectedKey)) {
        el.clue.innerHTML = '本卷大功告成，墨香满纸。';
        return;
      }
      const cell = puzzle.cells.get(selectedKey);
      const parts = [];
      if (cell.h !== null) {
        const idm = puzzle.idioms[cell.h];
        parts.push(`<b>【${idm.dir}】</b>${idm.desc}`);
      }
      if (cell.v !== null) {
        const idm = puzzle.idioms[cell.v];
        parts.push(`<b>【${idm.dir}】</b>${idm.desc}`);
      }
      el.clue.innerHTML = parts.join('　｜　') || '点击下方活字填入方格';
    }

    function renderLog() {
      const solved = puzzle.idioms.filter(i => i.solved);
      if (!solved.length) {
        el.log.innerHTML = `<div class="g082-log-title">释义笺</div>
          <div class="g082-log-item" style="opacity:0.65;">点击朱砂格可看释义提示，填妥成语后自动录于此笺。</div>`;
        return;
      }
      el.log.innerHTML = `<div class="g082-log-title">释义笺 (${solved.length}/${puzzle.idioms.length})</div>` +
        solved.map(i => `<div class="g082-log-item"><b>${i.word}</b>：${i.desc}</div>`).join('');
    }

    function renderBoard() {
      const rect = el.boardArea.getBoundingClientRect();
      const availW = Math.max(220, rect.width - 12);
      const availH = Math.max(180, rect.height - 10);
      const selCell = selectedKey ? puzzle.cells.get(selectedKey) : null;

      if (mode === 'matrix') {
        const cellSize = Math.floor(Math.min(
          54,
          (availW - (puzzle.cols - 1) * 3) / puzzle.cols,
          (availH - (puzzle.rows - 1) * 3) / puzzle.rows
        ));
        const fontSize = Math.max(15, Math.floor(cellSize * 0.56));
        const gridEl = document.createElement('div');
        gridEl.className = 'g082-grid';
        gridEl.style.gridTemplateColumns = `repeat(${puzzle.cols}, ${cellSize}px)`;
        gridEl.style.gridTemplateRows = `repeat(${puzzle.rows}, ${cellSize}px)`;

        for (let r = 0; r < puzzle.rows; r++) {
          for (let c = 0; c < puzzle.cols; c++) {
            const key = `${r},${c}`;
            const cell = puzzle.cells.get(key);
            const div = document.createElement('div');
            div.style.fontSize = `${fontSize}px`;
            if (!cell) {
              div.className = 'g082-cell empty';
            } else if (!cell.blank) {
              div.className = 'g082-cell fixed';
              div.textContent = cell.target;
            } else {
              const isRel = selCell && (
                (selCell.h !== null && selCell.h === cell.h) ||
                (selCell.v !== null && selCell.v === cell.v)
              );
              div.className = 'g082-cell blank'
                + (key === selectedKey ? ' selected' : isRel ? ' related' : '')
                + (cell.user && !cell.locked ? ' filled' : '')
                + (cell.locked ? ' solved' : '')
                + (cell.wrong ? ' wrong' : '');
              div.textContent = cell.user || '';
              if (!cell.locked) {
                div.addEventListener('click', () => onCellClick(key));
              }
            }
            gridEl.appendChild(div);
          }
        }
        el.boardArea.innerHTML = '';
        el.boardArea.appendChild(gridEl);
      } else {
        const cellSize = Math.floor(Math.min(54, availW / 5.5, (availH - 96) / 3.4));
        const fontSize = Math.max(17, Math.floor(cellSize * 0.56));
        const list = document.createElement('div');
        list.className = 'g082-comp-list';
        for (const idm of puzzle.idioms) {
          const row = document.createElement('div');
          row.className = 'g082-comp-row';
          const cellsDiv = document.createElement('div');
          cellsDiv.className = 'g082-comp-cells';
          for (const key of idm.coords) {
            const cell = puzzle.cells.get(key);
            const div = document.createElement('div');
            div.style.width = `${cellSize}px`;
            div.style.height = `${cellSize}px`;
            div.style.fontSize = `${fontSize}px`;
            if (!cell.blank) {
              div.className = 'g082-cell fixed';
              div.textContent = cell.target;
            } else {
              div.className = 'g082-cell blank'
                + (key === selectedKey ? ' selected' : '')
                + (cell.user && !cell.locked ? ' filled' : '')
                + (cell.locked ? ' solved' : '')
                + (cell.wrong ? ' wrong' : '');
              div.textContent = cell.user || '';
              if (!cell.locked) div.addEventListener('click', () => onCellClick(key));
            }
            cellsDiv.appendChild(div);
          }
          const desc = document.createElement('div');
          desc.className = 'g082-comp-desc';
          desc.textContent = `【释义】${idm.desc}`;
          row.appendChild(cellsDiv);
          row.appendChild(desc);
          list.appendChild(row);
        }
        el.boardArea.innerHTML = '';
        el.boardArea.appendChild(list);
      }
    }

    function renderTray() {
      el.tray.innerHTML = '';
      tray.forEach((tile, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'g082-tile';
        btn.disabled = tile.used;
        btn.innerHTML = (idx < 9 ? `<span class="g082-tile-idx">${idx + 1}</span>` : '') + tile.ch;
        btn.addEventListener('click', () => placeTile(idx));
        el.tray.appendChild(btn);
      });
    }

    function returnCellTile(cell) {
      if (cell.tileIdx !== undefined && cell.tileIdx !== null && tray[cell.tileIdx]) {
        tray[cell.tileIdx].used = false;
      }
      cell.user = '';
      cell.tileIdx = null;
      cell.wrong = false;
    }

    function onCellClick(key) {
      const cell = puzzle.cells.get(key);
      if (!cell || !cell.blank || cell.locked) return;
      if (cell.user && (selectedKey === key || cell.wrong)) {
        returnCellTile(cell);
        selectedKey = key;
        ctx.audio.sfx('click', 'wood');
      } else {
        selectedKey = key;
        ctx.audio.sfx('click', 'paper');
      }
      renderAll();
    }

    function evaluateIdioms() {
      let newlySolved = 0;
      let anyWrong = false;
      for (const cell of puzzle.cells.values()) {
        if (cell.blank && !cell.locked) cell.wrong = false;
      }

      for (const idm of puzzle.idioms) {
        if (idm.solved) continue;
        const cells = idm.coords.map(k => puzzle.cells.get(k));
        const allFilled = cells.every(c => !c.blank || c.user);
        if (!allFilled) continue;
        const ok = cells.every(c => !c.blank || c.user === c.target);
        if (ok) {
          idm.solved = true;
          newlySolved++;
          streak++;
          totalScore += 120 + streak * 25;
          for (const c of cells) {
            if (c.blank) { c.locked = true; c.wrong = false; }
          }
        } else {
          anyWrong = true;
          for (const c of cells) {
            if (c.blank && c.user !== c.target) c.wrong = true;
          }
        }
      }

      if (newlySolved > 0) {
        ctx.audio.sfx('bell', 'guzheng');
        ctx.reportScore(totalScore);
      } else if (anyWrong) {
        ctx.audio.sfx('error', 'wood');
      }

      if (puzzle.idioms.every(i => i.solved)) {
        totalScore += 200 + level * 40;
        hints = Math.min(5, hints + 1);
        ctx.reportScore(totalScore);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
        selectedKey = null;
        renderAll();
        ctx.setTimeout(showWinCard, 360);
        return true;
      }
      return false;
    }

    function placeTile(tileIdx) {
      const tile = tray[tileIdx];
      if (!tile || tile.used) return;
      if (!selectedKey || !puzzle.cells.has(selectedKey) || puzzle.cells.get(selectedKey).locked) {
        selectNextBlank(true);
      }
      if (!selectedKey) return;
      const cell = puzzle.cells.get(selectedKey);
      if (cell.user) returnCellTile(cell);

      cell.user = tile.ch;
      cell.tileIdx = tileIdx;
      tile.used = true;
      ctx.audio.sfx('click', 'wood');

      const won = evaluateIdioms();
      if (!won) {
        if (!cell.wrong) selectNextBlank(true);
        renderAll();
      }
    }

    function useHint() {
      if (hints <= 0) return;
      if (!selectedKey || puzzle.cells.get(selectedKey)?.locked) selectNextBlank(true);
      if (!selectedKey) return;
      const cell = puzzle.cells.get(selectedKey);
      if (!cell || cell.locked) return;

      if (cell.user) returnCellTile(cell);
      let idx = tray.findIndex(t => !t.used && t.ch === cell.target);
      if (idx === -1) {
        // Free a misassigned cell holding that exact target char
        for (const other of puzzle.cells.values()) {
          if (other.blank && !other.locked && other.user === cell.target && other !== cell) {
            returnCellTile(other);
            break;
          }
        }
        idx = tray.findIndex(t => !t.used && t.ch === cell.target);
      }
      if (idx === -1) return;

      hints--;
      cell.user = cell.target;
      cell.tileIdx = idx;
      cell.locked = true;
      cell.wrong = false;
      tray[idx].used = true;
      ctx.audio.sfx('bell', 'guzheng');

      const won = evaluateIdioms();
      if (!won) {
        selectNextBlank(true);
        renderAll();
      }
    }

    function showWinCard() {
      const prev = root.querySelector('.g082-overlay');
      if (prev) prev.remove();
      const ov = document.createElement('div');
      ov.className = 'g082-overlay';
      ov.innerHTML = `
        <div class="g082-card">
          <div class="g082-card-seal">雕版告成</div>
          <h3>第${cnNum(level)}卷 墨宝已就</h3>
          <div style="font-size:12.5px;color:#5c4e3f;">
            累计总分 <b>${totalScore}</b> · 当前连胜 <b>${streak}</b> · 获赠朱批提示 +1
          </div>
          <div class="g082-card-list">
            ${puzzle.idioms.map(i => `<div><b style="color:#8b1e1e;">${i.word}</b>：${i.desc}</div>`).join('')}
          </div>
          <button class="g082-btn active" data-act="next" type="button" style="padding:7px 22px;font-size:13px;">续刻下一卷 (Enter)</button>
        </div>
      `;
      ov.querySelector('[data-act="next"]').addEventListener('click', () => {
        ov.remove();
        level++;
        loadStage(false);
      });
      root.appendChild(ov);
    }

    function renderAll() {
      updateHud();
      updateClue();
      renderBoard();
      renderTray();
      renderLog();
    }

    function loadStage(fullReset) {
      const prev = root.querySelector('.g082-overlay');
      if (prev) prev.remove();
      if (fullReset) {
        level = 1;
        totalScore = 0;
        streak = 0;
        hints = 3;
        recentWords.clear();
      }
      if (recentWords.size > 160) recentWords.clear();

      if (mode === 'matrix') {
        const count = Math.min(7, 4 + Math.floor((level - 1) / 2));
        puzzle = generateCrossword(count, recentWords);
      } else {
        puzzle = generateCompletionWave(recentWords);
      }
      for (const idm of puzzle.idioms) recentWords.add(idm.word);

      const chars = [...puzzle.cells.values()].filter(c => c.blank).map(c => c.target);
      if (puzzle.decoys) chars.push(...puzzle.decoys);
      tray = shuffle(chars).map(ch => ({ ch, used: false }));

      selectedKey = null;
      selectNextBlank(true);
      ctx.reportState('playing');
      renderAll();
    }

    buildShell();
    loadStage(true);
    ctx.onResize(() => renderBoard());

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
        const blanks = getBlankKeys();
        if (!blanks.length) return;
        const idx = Math.max(0, blanks.indexOf(selectedKey));
        const delta = (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') ? 1 : -1;
        selectedKey = blanks[(idx + delta + blanks.length) % blanks.length];
        renderAll();
        return;
      }
      if (e.key === 'Enter') {
        const nextBtn = root.querySelector('[data-act="next"]');
        if (nextBtn) { e.preventDefault(); nextBtn.click(); }
      } else if (e.key === 'Backspace' && selectedKey) {
        const cell = puzzle.cells.get(selectedKey);
        if (cell && cell.user && !cell.locked) {
          e.preventDefault();
          returnCellTile(cell);
          ctx.audio.sfx('click', 'wood');
          renderAll();
        }
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (tray[idx] && !tray[idx].used) placeTile(idx);
      } else if (e.key === 'h' || e.key === 'H') {
        useHint();
      }
    });

    return {
      restart() {
        loadStage(true);
      },
      destroy() {},
    };
  },
};
