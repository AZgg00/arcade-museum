// g079 — 绘本画廊找不同 (Editorial Spot the Diff)
// Style: 扁平矢量绘本插画 | Palette: ['#fef9ef', '#ff6b6b', '#1d3557']

const ART_W = 400;
const ART_H = 320;
const DIFFS_PER_STAGE = 6;
const STAGE_TIME = 90;

const PAL = {
  paper: '#fef9ef',
  cream: '#f8efe0',
  coral: '#ff6b6b',
  navy: '#1d3557',
  slate: '#457b9d',
  sky: '#a8dadc',
  teal: '#2a9d8f',
  ochre: '#f4a261',
  gold: '#e9c46a',
  blush: '#ffd6d6',
};

function drawRisoOutline(c, x, y, w, h, fill, stroke = PAL.navy, lw = 2) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.strokeRect(x, y, w, h);
  }
}

function drawCircle(c, x, y, r, fill, stroke = PAL.navy, lw = 2) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

function drawCloud(c, x, y, s, fill = '#fffdf7') {
  c.save();
  c.fillStyle = fill;
  c.strokeStyle = PAL.navy;
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(x - 16 * s, y, 12 * s, Math.PI * 0.5, Math.PI * 1.5);
  c.arc(x - 2 * s, y - 9 * s, 15 * s, Math.PI, Math.PI * 1.95);
  c.arc(x + 15 * s, y - 3 * s, 12 * s, Math.PI * 1.25, Math.PI * 0.5);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

function drawBird(c, x, y, s = 1, flip = 1) {
  c.save();
  c.translate(x, y);
  c.scale(flip * s, s);
  c.strokeStyle = PAL.navy;
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-11, 2);
  c.quadraticCurveTo(-5, -7, 0, 0);
  c.quadraticCurveTo(5, -7, 11, 2);
  c.stroke();
  c.restore();
}

function drawCat(c, x, y, fill = PAL.navy) {
  c.save();
  c.translate(x, y);
  c.fillStyle = fill;
  // Body & head
  c.beginPath();
  c.ellipse(0, 2, 10, 7, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(-7, -5, 6, 0, Math.PI * 2);
  c.fill();
  // Ears
  c.beginPath();
  c.moveTo(-12, -8); c.lineTo(-10, -15); c.lineTo(-6, -10);
  c.moveTo(-6, -10); c.lineTo(-3, -15); c.lineTo(-2, -8);
  c.fill();
  // Tail
  c.strokeStyle = fill;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(9, 3);
  c.quadraticCurveTo(18, -3, 14, -10);
  c.stroke();
  // Eyes
  c.fillStyle = PAL.gold;
  c.fillRect(-10, -6, 2, 2);
  c.fillRect(-6, -6, 2, 2);
  c.restore();
}

// 4 rich editorial scenes; each returns { title, subtitle, slots[], draw(c, diffs, v) }
const SCENES = [
  {
    title: '街角咖啡馆',
    subtitle: 'RUE DU CAFÉ',
    slots: [
      { id: 'sun', x: 336, y: 52, r: 28, label: '天际日月' },
      { id: 'cloud', x: 96, y: 52, r: 28, label: '漂浮云朵' },
      { id: 'smoke', x: 170, y: 58, r: 26, label: '烟囱炊烟' },
      { id: 'upperWin', x: 90, y: 140, r: 26, label: '二楼窗灯' },
      { id: 'awning', x: 146, y: 196, r: 34, label: '遮阳雨棚' },
      { id: 'cat', x: 258, y: 152, r: 24, label: '窗台黑猫' },
      { id: 'cup', x: 246, y: 246, r: 24, label: '咖啡茶点' },
      { id: 'lamp', x: 338, y: 148, r: 26, label: '复古街灯' },
      { id: 'tree', x: 46, y: 248, r: 26, label: '门前盆栽' },
      { id: 'bike', x: 324, y: 266, r: 28, label: '单车车筐' },
    ],
    draw(c, diff, v) {
      // Sky
      const sky = c.createLinearGradient(0, 0, 0, 230);
      sky.addColorStop(0, v.altSky ? '#dceef2' : '#f8ead8');
      sky.addColorStop(1, PAL.paper);
      c.fillStyle = sky;
      c.fillRect(0, 0, ART_W, ART_H);

      // Sun vs crescent moon
      if (diff.has('sun')) {
        drawCircle(c, 336, 52, 20, PAL.gold, PAL.navy, 2);
        c.fillStyle = v.altSky ? '#dceef2' : '#f8ead8';
        c.beginPath(); c.arc(344, 47, 17, 0, Math.PI * 2); c.fill();
      } else {
        drawCircle(c, 336, 52, 20, PAL.coral, PAL.navy, 2);
        c.strokeStyle = PAL.coral;
        c.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          c.beginPath();
          c.moveTo(336 + Math.cos(a) * 24, 52 + Math.sin(a) * 24);
          c.lineTo(336 + Math.cos(a) * 30, 52 + Math.sin(a) * 30);
          c.stroke();
        }
      }

      // Clouds
      drawCloud(c, 226 + v.shift * 14, 42, 0.8);
      if (!diff.has('cloud')) drawCloud(c, 96, 52, 0.92);

      // Sidewalk & road
      drawRisoOutline(c, 0, 268, ART_W, 52, '#e8dfd1', null);
      c.strokeStyle = PAL.navy;
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 268); c.lineTo(ART_W, 268); c.stroke();
      // Cobble lines
      c.strokeStyle = 'rgba(29,53,87,0.22)';
      c.lineWidth = 1.4;
      for (let x = 20; x < ART_W; x += 44) {
        c.beginPath(); c.moveTo(x, 286); c.lineTo(x + 22, 286); c.stroke();
        c.beginPath(); c.moveTo(x + 12, 304); c.lineTo(x + 34, 304); c.stroke();
      }

      // Left café townhouse
      drawRisoOutline(c, 58, 108, 166, 160, '#fff7e8');
      // Pitched roof
      c.fillStyle = v.altRoof ? PAL.slate : PAL.coral;
      c.strokeStyle = PAL.navy;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(48, 108); c.lineTo(141, 66); c.lineTo(234, 108);
      c.closePath(); c.fill(); c.stroke();

      // Chimney & smoke
      drawRisoOutline(c, 160, 68, 20, 32, PAL.navy);
      if (!diff.has('smoke')) {
        drawCircle(c, 171, 56, 7, '#ffffff', PAL.navy, 1.5);
        drawCircle(c, 180, 44, 9, '#ffffff', PAL.navy, 1.5);
      }

      // Right neighbor building
      drawRisoOutline(c, 224, 124, 90, 144, '#f3e5d0');
      drawRisoOutline(c, 220, 114, 98, 12, PAL.navy);
      // Right window + cat
      drawRisoOutline(c, 244, 148, 36, 42, PAL.sky);
      drawRisoOutline(c, 240, 188, 44, 6, PAL.coral);
      if (!diff.has('cat')) drawCat(c, 258, 152, PAL.navy);

      // Left building 2nd floor windows
      const lit = !diff.has('upperWin');
      drawRisoOutline(c, 74, 122, 32, 38, lit ? PAL.gold : PAL.slate);
      c.strokeStyle = PAL.navy; c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(90, 122); c.lineTo(90, 160);
      c.moveTo(74, 141); c.lineTo(106, 141);
      c.stroke();

      drawRisoOutline(c, 134, 122, 32, 38, PAL.sky);
      c.beginPath();
      c.moveTo(150, 122); c.lineTo(150, 160);
      c.moveTo(134, 141); c.lineTo(166, 141);
      c.stroke();

      // Café door & shopfront window
      drawRisoOutline(c, 78, 204, 34, 64, PAL.navy);
      drawRisoOutline(c, 84, 212, 22, 26, PAL.gold, PAL.paper, 1.5);
      drawRisoOutline(c, 124, 204, 82, 50, '#fffdf9');
      // Café sign text
      c.fillStyle = PAL.navy;
      c.font = '800 10px ui-monospace, monospace';
      c.textAlign = 'center';
      c.fillText('CAFÉ', 142, 177);

      // Striped awning
      const stripeAlt = diff.has('awning');
      for (let i = 0; i < 7; i++) {
        const ax = 68 + i * 21;
        const col = i % 2 === 0 ? (stripeAlt ? PAL.teal : PAL.coral) : '#ffffff';
        c.fillStyle = col;
        c.strokeStyle = PAL.navy;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(ax, 184); c.lineTo(ax + 21, 184); c.lineTo(ax + 21, 202);
        c.arc(ax + 10.5, 202, 10.5, 0, Math.PI);
        c.closePath();
        c.fill(); c.stroke();
      }

      // Potted cypress tree left
      const potCol = diff.has('tree') ? PAL.teal : PAL.coral;
      c.fillStyle = potCol;
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(34, 248); c.lineTo(58, 248); c.lineTo(54, 272); c.lineTo(38, 272);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = PAL.teal;
      c.beginPath();
      c.ellipse(46, 226, 14, 25, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      if (diff.has('tree')) {
        drawCircle(c, 42, 222, 3.5, PAL.coral, null);
        drawCircle(c, 51, 232, 3.5, PAL.gold, null);
      }

      // Café bistro table & cup
      c.strokeStyle = PAL.navy; c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(246, 252); c.lineTo(246, 282);
      c.moveTo(234, 282); c.lineTo(258, 282);
      c.stroke();
      drawRisoOutline(c, 224, 248, 44, 6, PAL.coral);
      if (!diff.has('cup')) {
        drawRisoOutline(c, 238, 236, 13, 11, '#ffffff');
        c.strokeStyle = PAL.coral; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(244, 232); c.quadraticCurveTo(248, 226, 244, 222); c.stroke();
      } else {
        // Tall teal bottle instead
        drawRisoOutline(c, 241, 227, 9, 20, PAL.teal);
      }

      // Vintage streetlamp
      c.strokeStyle = PAL.navy; c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(356, 272); c.lineTo(356, 134); c.quadraticCurveTo(356, 122, 338, 128); c.stroke();
      const lampOn = !diff.has('lamp');
      c.fillStyle = lampOn ? PAL.gold : PAL.slate;
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(328, 136); c.lineTo(348, 136); c.lineTo(344, 154); c.lineTo(332, 154);
      c.closePath(); c.fill(); c.stroke();
      if (lampOn) {
        c.fillStyle = 'rgba(233,196,106,0.28)';
        c.beginPath(); c.arc(338, 146, 18, 0, Math.PI * 2); c.fill();
      }

      // Parked vintage bicycle
      drawCircle(c, 298, 280, 14, null, PAL.navy, 2.4);
      drawCircle(c, 342, 280, 14, null, PAL.navy, 2.4);
      c.strokeStyle = PAL.coral; c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(298, 280); c.lineTo(318, 280); c.lineTo(332, 260); c.lineTo(308, 260); c.closePath();
      c.moveTo(342, 280); c.lineTo(332, 254); c.lineTo(324, 254);
      c.stroke();
      if (!diff.has('bike')) {
        drawRisoOutline(c, 333, 254, 16, 11, PAL.ochre);
      }
    },
  },

  {
    title: '海港灯塔日落',
    subtitle: 'PHARE DU PORT',
    slots: [
      { id: 'sun', x: 74, y: 66, r: 28, label: '海面落日' },
      { id: 'cloud', x: 318, y: 50, r: 28, label: '远空彩云' },
      { id: 'birds', x: 184, y: 58, r: 28, label: '飞翔海鸥' },
      { id: 'beam', x: 194, y: 102, r: 30, label: '灯塔光束' },
      { id: 'stripes', x: 264, y: 158, r: 26, label: '塔身红纹' },
      { id: 'cottageWin', x: 334, y: 184, r: 24, label: '木屋圆窗' },
      { id: 'boat1Flag', x: 112, y: 162, r: 24, label: '帆船桅旗' },
      { id: 'boat2Dir', x: 204, y: 234, r: 30, label: '小船风帆' },
      { id: 'buoy', x: 64, y: 248, r: 24, label: '红色浮标' },
      { id: 'whale', x: 320, y: 274, r: 26, label: '海浪鲸尾' },
    ],
    draw(c, diff, v) {
      // Sunset sky
      const sky = c.createLinearGradient(0, 0, 0, 210);
      sky.addColorStop(0, v.altSky ? '#f6d5c3' : '#fce4c8');
      sky.addColorStop(1, PAL.paper);
      c.fillStyle = sky;
      c.fillRect(0, 0, ART_W, 210);

      // Sun
      const sunCol = diff.has('sun') ? PAL.gold : PAL.coral;
      drawCircle(c, 74, 66, diff.has('sun') ? 18 : 25, sunCol, PAL.navy, 2);

      // Clouds
      drawCloud(c, 150 + v.shift * 12, 92, 0.72);
      if (!diff.has('cloud')) drawCloud(c, 318, 50, 0.88);

      // Seagulls
      drawBird(c, 152, 66, 0.9);
      drawBird(c, 214, 72, 0.8);
      if (!diff.has('birds')) drawBird(c, 184, 48, 1.05);

      // Sea
      drawRisoOutline(c, 0, 206, ART_W, 114, PAL.slate, null);
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 206); c.lineTo(ART_W, 206); c.stroke();
      // Graphic wave crests
      c.strokeStyle = '#d7eef0'; c.lineWidth = 2;
      for (let row = 0; row < 3; row++) {
        const wy = 230 + row * 32;
        for (let wx = 18 + row * 24; wx < ART_W - 20; wx += 74) {
          c.beginPath();
          c.moveTo(wx, wy);
          c.quadraticCurveTo(wx + 12, wy - 7, wx + 24, wy);
          c.stroke();
        }
      }

      // Lighthouse beam
      if (!diff.has('beam')) {
        c.fillStyle = 'rgba(233, 196, 106, 0.45)';
        c.beginPath();
        c.moveTo(256, 98); c.lineTo(132, 74); c.lineTo(132, 126);
        c.closePath(); c.fill();
      }

      // Rocky cliff headland
      c.fillStyle = '#c8b39a';
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(220, 214); c.lineTo(246, 196); c.lineTo(398, 192); c.lineTo(400, 232); c.lineTo(230, 232);
      c.closePath(); c.fill(); c.stroke();

      // Lighthouse tower
      const midBand = diff.has('stripes') ? PAL.teal : PAL.coral;
      c.fillStyle = '#fffdf8';
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(246, 204); c.lineTo(254, 110); c.lineTo(274, 110); c.lineTo(282, 204);
      c.closePath(); c.fill(); c.stroke();
      // Stripes
      c.fillStyle = PAL.coral;
      c.beginPath(); c.moveTo(252, 134); c.lineTo(276, 134); c.lineTo(277, 148); c.lineTo(251, 148); c.closePath(); c.fill();
      c.fillStyle = midBand;
      c.beginPath(); c.moveTo(249, 166); c.lineTo(279, 166); c.lineTo(280, 182); c.lineTo(248, 182); c.closePath(); c.fill();
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(246, 204); c.lineTo(254, 110); c.lineTo(274, 110); c.lineTo(282, 204);
      c.closePath(); c.stroke();
      // Lantern gallery & dome
      drawRisoOutline(c, 249, 104, 30, 6, PAL.navy);
      drawRisoOutline(c, 255, 88, 18, 16, PAL.gold);
      c.fillStyle = PAL.coral;
      c.beginPath(); c.arc(264, 88, 10, Math.PI, 0); c.closePath(); c.fill(); c.stroke();

      // Harbor cottage
      drawRisoOutline(c, 310, 166, 52, 34, '#fff8eb');
      c.fillStyle = PAL.navy;
      c.beginPath(); c.moveTo(304, 166); c.lineTo(336, 144); c.lineTo(368, 166); c.closePath(); c.fill();
      if (diff.has('cottageWin')) {
        drawRisoOutline(c, 326, 176, 16, 16, PAL.gold);
      } else {
        drawCircle(c, 334, 184, 8, PAL.gold, PAL.navy, 2);
      }

      // Sailboat 1 (left)
      c.fillStyle = PAL.navy;
      c.beginPath(); c.moveTo(86, 212); c.lineTo(142, 212); c.lineTo(132, 224); c.lineTo(94, 224); c.closePath(); c.fill();
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath(); c.moveTo(112, 212); c.lineTo(112, 158); c.stroke();
      c.fillStyle = '#fffdf7';
      c.beginPath(); c.moveTo(114, 164); c.lineTo(138, 206); c.lineTo(114, 206); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = PAL.ochre;
      c.beginPath(); c.moveTo(110, 174); c.lineTo(92, 206); c.lineTo(110, 206); c.closePath(); c.fill(); c.stroke();
      if (!diff.has('boat1Flag')) {
        c.fillStyle = PAL.coral;
        c.beginPath(); c.moveTo(112, 156); c.lineTo(126, 161); c.lineTo(112, 166); c.closePath(); c.fill();
      }

      // Sailboat 2 (center foreground)
      const flip2 = diff.has('boat2Dir') ? -1 : 1;
      c.save();
      c.translate(204, 250);
      c.fillStyle = PAL.coral;
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.lineTo(18, 12); c.lineTo(-18, 12); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -38); c.stroke();
      c.fillStyle = '#fffdf7';
      c.beginPath(); c.moveTo(0, -35); c.lineTo(22 * flip2, -4); c.lineTo(0, -4); c.closePath(); c.fill(); c.stroke();
      c.restore();

      // Floating buoy
      if (!diff.has('buoy')) {
        drawCircle(c, 64, 252, 10, PAL.coral, PAL.navy, 2);
        drawRisoOutline(c, 61, 234, 6, 10, '#ffffff');
      }

      // Playful whale tail
      if (!diff.has('whale')) {
        c.fillStyle = PAL.navy;
        c.beginPath();
        c.moveTo(320, 286);
        c.quadraticCurveTo(318, 272, 304, 266);
        c.quadraticCurveTo(316, 264, 320, 272);
        c.quadraticCurveTo(324, 264, 336, 266);
        c.quadraticCurveTo(322, 272, 320, 286);
        c.fill();
      }
    },
  },

  {
    title: '静物画室长桌',
    subtitle: 'NATURE MORTE',
    slots: [
      { id: 'lamp', x: 204, y: 54, r: 28, label: '悬垂吊灯' },
      { id: 'frame', x: 78, y: 92, r: 28, label: '墙面版画' },
      { id: 'clock', x: 332, y: 80, r: 24, label: '木架挂钟' },
      { id: 'books', x: 280, y: 94, r: 24, label: '书脊色彩' },
      { id: 'tulips', x: 118, y: 158, r: 26, label: '瓶中郁金香' },
      { id: 'pitcher', x: 112, y: 214, r: 26, label: '陶瓶花纹' },
      { id: 'fruit', x: 238, y: 238, r: 26, label: '果盘红果' },
      { id: 'candle', x: 300, y: 184, r: 24, label: '黄铜烛火' },
      { id: 'teacup', x: 192, y: 264, r: 24, label: '热茶青烟' },
      { id: 'succulent', x: 350, y: 216, r: 24, label: '多肉小花' },
    ],
    draw(c, diff, v) {
      // Editorial striped wallpaper
      c.fillStyle = v.altSky ? '#f6efe4' : '#fbf4e4';
      c.fillRect(0, 0, ART_W, 224);
      c.fillStyle = 'rgba(29,53,87,0.045)';
      for (let x = 0; x < ART_W; x += 24) c.fillRect(x, 0, 10, 224);

      // Framed botanical print on left wall
      drawRisoOutline(c, 48, 54, 60, 76, '#ffffff', PAL.navy, 2.5);
      drawRisoOutline(c, 54, 60, 48, 64, PAL.sky, null);
      if (diff.has('frame')) {
        drawCircle(c, 78, 86, 14, PAL.gold, PAL.navy, 1.8);
        c.fillStyle = PAL.sky;
        c.beginPath(); c.arc(84, 82, 12, 0, Math.PI * 2); c.fill();
      } else {
        drawCircle(c, 78, 88, 14, PAL.coral, PAL.navy, 1.8);
      }
      c.fillStyle = PAL.teal;
      c.beginPath(); c.moveTo(54, 124); c.lineTo(74, 102); c.lineTo(102, 124); c.closePath(); c.fill();

      // Pendant lamp
      c.strokeStyle = PAL.navy; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(204, 0); c.lineTo(204, 34); c.stroke();
      c.fillStyle = diff.has('lamp') ? PAL.navy : PAL.coral;
      c.beginPath();
      c.moveTo(188, 34); c.lineTo(220, 34); c.lineTo(230, 62); c.lineTo(178, 62);
      c.closePath(); c.fill(); c.stroke();
      drawCircle(c, 204, 64, 7, PAL.gold, PAL.navy, 1.6);

      // Wall shelf with books & clock
      drawRisoOutline(c, 256, 110, 114, 9, PAL.ochre);
      drawRisoOutline(c, 266, 78, 12, 32, PAL.teal);
      drawRisoOutline(c, 279, 82, 12, 28, diff.has('books') ? PAL.gold : PAL.coral);
      drawRisoOutline(c, 292, 74, 11, 36, PAL.navy);
      // Clock
      drawCircle(c, 332, 82, 18, '#ffffff', PAL.navy, 2.4);
      c.strokeStyle = PAL.coral; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(332, 82); c.lineTo(332, 70);
      c.moveTo(332, 82); c.lineTo(diff.has('clock') ? 321 : 343, 82);
      c.stroke();

      // Table & checkered cloth
      drawRisoOutline(c, 0, 224, ART_W, 96, '#f2e4ce', null);
      c.strokeStyle = PAL.navy; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(0, 224); c.lineTo(ART_W, 224); c.stroke();
      for (let i = 0; i < 10; i++) {
        c.fillStyle = i % 2 === 0 ? 'rgba(255,107,107,0.16)' : 'rgba(29,53,87,0.08)';
        c.fillRect(i * 40, 226, 40, 94);
      }

      // Tulips in ceramic pitcher
      const stems = [
        { x: 96, y: 158, col: PAL.coral },
        { x: 118, y: 146, col: PAL.gold },
        { x: 136, y: 162, col: PAL.coral },
      ];
      stems.forEach((st, idx) => {
        if (idx === 1 && diff.has('tulips')) return;
        c.strokeStyle = PAL.teal; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(112, 192); c.quadraticCurveTo(112, 174, st.x, st.y); c.stroke();
        c.fillStyle = st.col; c.strokeStyle = PAL.navy; c.lineWidth = 1.8;
        c.beginPath();
        c.arc(st.x, st.y, 9, 0, Math.PI);
        c.lineTo(st.x - 9, st.y - 7); c.lineTo(st.x - 3, st.y - 2);
        c.lineTo(st.x, st.y - 9); c.lineTo(st.x + 3, st.y - 2); c.lineTo(st.x + 9, st.y - 7);
        c.closePath(); c.fill(); c.stroke();
      });

      // Ceramic pitcher
      c.fillStyle = '#fffdf8'; c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.ellipse(112, 222, 22, 28, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      drawRisoOutline(c, 100, 186, 24, 14, '#fffdf8');
      if (diff.has('pitcher')) {
        // Horizontal navy stripes
        c.strokeStyle = PAL.coral; c.lineWidth = 3;
        c.beginPath();
        c.moveTo(93, 214); c.lineTo(131, 214);
        c.moveTo(93, 226); c.lineTo(131, 226);
        c.stroke();
      } else {
        // Polka dots
        drawCircle(c, 104, 214, 3.5, PAL.coral, null);
        drawCircle(c, 120, 214, 3.5, PAL.navy, null);
        drawCircle(c, 112, 228, 3.5, PAL.teal, null);
      }

      // Fruit bowl
      c.fillStyle = PAL.navy;
      c.beginPath(); c.arc(236, 242, 32, 0, Math.PI); c.closePath(); c.fill();
      drawCircle(c, 222, 236, 11, PAL.gold, PAL.navy, 1.8);
      drawCircle(c, 246, 235, 11, PAL.teal, PAL.navy, 1.8);
      if (!diff.has('fruit')) {
        drawCircle(c, 234, 226, 11, PAL.coral, PAL.navy, 1.8);
      }

      // Teacup & steam
      c.fillStyle = '#ffffff'; c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath(); c.arc(186, 272, 16, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
      drawRisoOutline(c, 164, 287, 44, 5, PAL.coral);
      if (!diff.has('teacup')) {
        c.strokeStyle = PAL.navy; c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(182, 266); c.quadraticCurveTo(176, 256, 184, 248);
        c.moveTo(192, 266); c.quadraticCurveTo(198, 256, 190, 248);
        c.stroke();
      }

      // Candlestick & flame
      drawRisoOutline(c, 294, 194, 12, 42, '#fffdf7');
      drawRisoOutline(c, 286, 236, 28, 7, PAL.gold);
      if (!diff.has('candle')) {
        c.fillStyle = PAL.coral;
        c.beginPath();
        c.moveTo(300, 174); c.quadraticCurveTo(308, 186, 300, 193); c.quadraticCurveTo(292, 186, 300, 174);
        c.fill();
      }

      // Potted succulent
      drawRisoOutline(c, 336, 234, 28, 26, PAL.coral);
      c.fillStyle = PAL.teal; c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath(); c.ellipse(350, 224, 12, 15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      if (!diff.has('succulent')) {
        drawCircle(c, 350, 207, 6, PAL.gold, PAL.navy, 1.6);
      }
    },
  },

  {
    title: '植物温室花园',
    subtitle: 'JARDIN BOTANIQUE',
    slots: [
      { id: 'roofCrest', x: 200, y: 40, r: 26, label: '穹顶徽章' },
      { id: 'hangLeft', x: 82, y: 86, r: 26, label: '左侧吊盆' },
      { id: 'hangRight', x: 318, y: 86, r: 26, label: '右侧吊兰' },
      { id: 'butterfly', x: 204, y: 122, r: 26, label: '彩翼蝴蝶' },
      { id: 'sunflower', x: 86, y: 184, r: 26, label: '向日葵花' },
      { id: 'lantern', x: 158, y: 192, r: 24, label: '花园提灯' },
      { id: 'cactusFlower', x: 342, y: 170, r: 24, label: '仙人掌花' },
      { id: 'benchCat', x: 248, y: 204, r: 26, label: '长椅小猫' },
      { id: 'wateringCan', x: 136, y: 264, r: 28, label: '浇花水壶' },
      { id: 'stones', x: 286, y: 282, r: 26, label: '园径蘑菇' },
    ],
    draw(c, diff, v) {
      // Conservatory glass backdrop
      c.fillStyle = v.altSky ? '#eef7f4' : '#f7fbf7';
      c.fillRect(0, 0, ART_W, 240);
      // Arched iron trusses
      c.strokeStyle = 'rgba(29,53,87,0.28)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(200, 220, 190, Math.PI, 0);
      c.stroke();
      for (let x = 50; x < ART_W; x += 50) {
        c.beginPath(); c.moveTo(x, 30); c.lineTo(x, 240); c.stroke();
      }
      // Roof crest medallion
      drawCircle(c, 200, 40, 14, diff.has('roofCrest') ? PAL.teal : PAL.coral, PAL.navy, 2);
      drawCircle(c, 200, 40, 5, PAL.gold, null);

      // Hanging planters
      c.strokeStyle = PAL.navy; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(82, 0); c.lineTo(82, 74); c.stroke();
      c.fillStyle = diff.has('hangLeft') ? PAL.ochre : PAL.coral;
      c.beginPath(); c.arc(82, 82, 16, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = PAL.teal;
      drawCircle(c, 74, 78, 7, PAL.teal, PAL.navy, 1.5);
      drawCircle(c, 90, 78, 7, PAL.teal, PAL.navy, 1.5);

      if (!diff.has('hangRight')) {
        c.beginPath(); c.moveTo(318, 0); c.lineTo(318, 74); c.stroke();
        c.fillStyle = PAL.navy;
        c.beginPath(); c.arc(318, 82, 16, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
        drawCircle(c, 310, 78, 7, PAL.teal, PAL.navy, 1.5);
        drawCircle(c, 326, 78, 7, PAL.teal, PAL.navy, 1.5);
      }

      // Butterfly
      if (!diff.has('butterfly')) {
        c.fillStyle = PAL.coral; c.strokeStyle = PAL.navy; c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(196, 120, 9, 6, -0.4, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(212, 120, 9, 6, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = PAL.navy; c.fillRect(203, 114, 2, 14);
      }

      // Garden soil & tile path
      drawRisoOutline(c, 0, 240, ART_W, 80, '#efe2cc', null);
      c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 240); c.lineTo(ART_W, 240); c.stroke();

      // Sunflowers left
      const fls = [[56, 178], [86, 164], [110, 186]];
      fls.forEach(([fx, fy], idx) => {
        if (idx === 1 && diff.has('sunflower')) return;
        c.strokeStyle = PAL.teal; c.lineWidth = 3;
        c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, 246); c.stroke();
        drawCircle(c, fx, fy, 12, PAL.gold, PAL.navy, 1.8);
        drawCircle(c, fx, fy, 5, PAL.navy, null);
      });
      drawRisoOutline(c, 42, 232, 82, 20, PAL.coral);

      // Garden lantern post
      c.strokeStyle = PAL.navy; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(158, 244); c.lineTo(158, 198); c.stroke();
      drawRisoOutline(c, 148, 178, 20, 22, diff.has('lantern') ? PAL.sky : PAL.gold);
      c.fillStyle = PAL.navy;
      c.beginPath(); c.moveTo(144, 178); c.lineTo(158, 166); c.lineTo(172, 178); c.closePath(); c.fill();

      // Wooden garden bench
      drawRisoOutline(c, 204, 212, 92, 10, PAL.ochre);
      drawRisoOutline(c, 204, 194, 92, 10, PAL.ochre);
      drawRisoOutline(c, 212, 222, 8, 24, PAL.navy);
      drawRisoOutline(c, 280, 222, 8, 24, PAL.navy);
      if (!diff.has('benchCat')) drawCat(c, 248, 208, PAL.navy);

      // Tall potted cactus right
      drawRisoOutline(c, 326, 224, 32, 26, PAL.coral);
      c.fillStyle = PAL.teal; c.strokeStyle = PAL.navy; c.lineWidth = 2;
      c.beginPath();
      c.roundRect(334, 172, 16, 52, 8);
      c.fill(); c.stroke();
      c.beginPath();
      c.roundRect(320, 190, 16, 10, 5);
      c.roundRect(348, 184, 16, 10, 5);
      c.fill(); c.stroke();
      if (!diff.has('cactusFlower')) {
        drawCircle(c, 342, 168, 7, PAL.coral, PAL.navy, 1.6);
      }

      // Watering can foreground
      const canCol = diff.has('wateringCan') ? PAL.teal : PAL.coral;
      drawRisoOutline(c, 122, 256, 28, 22, canCol);
      c.strokeStyle = PAL.navy; c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(150, 270); c.lineTo(166, 254);
      c.arc(122, 266, 9, Math.PI * 0.5, Math.PI * 1.5);
      c.stroke();

      // Stepping stones & red mushroom
      c.fillStyle = '#d6c7b2'; c.strokeStyle = PAL.navy; c.lineWidth = 1.8;
      c.beginPath(); c.ellipse(226, 284, 24, 9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(326, 288, 22, 8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      if (!diff.has('stones')) {
        drawRisoOutline(c, 282, 280, 8, 12, '#fffdf7');
        c.fillStyle = PAL.coral;
        c.beginPath(); c.arc(286, 280, 12, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
      }
    },
  },
];

export default {
  id: 'g079',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c = view.ctx;
    let W = view.w, H = view.h;

    let runSeed = Math.floor(Math.random() * 1e6) + 17;
    let stageNum = 1;
    let score = 0;
    let combo = 0;
    let hearts = 3;
    let timeLeft = STAGE_TIME;
    let hintsLeft = 1;
    let scene = SCENES[0];
    let activeDiffs = []; // [{ id, x, y, r, label, found, anim }]
    let diffIdSet = new Set();
    let stageVariant = { altSky: false, altRoof: false, shift: 0 };
    let wrongMarks = []; // [{ side, x, y, t }]
    let popups = []; // [{ x, y, text, t, color }]
    let hintPulse = null; // { x, y, t }
    let phase = 'playing'; // 'playing' | 'cleared' | 'failed'
    let hitButtons = [];
    let layout = null;

    function buildStage(num) {
      stageNum = num;
      const rng = ctx.utils.createSeededRng(runSeed + num * 7919);
      scene = SCENES[(num - 1) % SCENES.length];
      stageVariant = {
        altSky: rng() > 0.5,
        altRoof: rng() > 0.5,
        shift: rng() - 0.5,
      };
      // Shuffle slots and pick DIFFS_PER_STAGE well-separated differences
      const pool = scene.slots.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      activeDiffs = pool.slice(0, DIFFS_PER_STAGE).map((s) => ({
        ...s,
        found: false,
        anim: 0,
      }));
      diffIdSet = new Set(activeDiffs.map((d) => d.id));
      hearts = 3;
      timeLeft = STAGE_TIME;
      hintsLeft = 1;
      combo = 0;
      wrongMarks = [];
      popups = [];
      hintPulse = null;
      phase = 'playing';
      updateHud();
    }

    function updateHud() {
      const found = activeDiffs.filter((d) => d.found).length;
      ctx.setHudInfo(`画作 #${stageNum} ${scene.title} · 已发现 ${found}/${DIFFS_PER_STAGE} · 余时 ${Math.ceil(timeLeft)}s · 失误机会 ${hearts}`);
    }

    function computeLayout() {
      const topBar = 54;
      const botBar = 64;
      const availW = W - 40;
      const availH = Math.max(180, H - topBar - botBar);
      const stacked = W < 620 && H > W;
      let pw, ph, lx, ly, rx, ry;
      if (stacked) {
        const gap = 16;
        ph = Math.min((availH - gap) * 0.5, availW * (ART_H / ART_W));
        pw = ph * (ART_W / ART_H);
        lx = (W - pw) * 0.5;
        rx = lx;
        const totalH = ph * 2 + gap;
        ly = topBar + (availH - totalH) * 0.5;
        ry = ly + ph + gap;
      } else {
        const gap = 22;
        pw = Math.min((availW - gap) * 0.5, availH * (ART_W / ART_H));
        ph = pw * (ART_H / ART_W);
        const totalW = pw * 2 + gap;
        lx = (W - totalW) * 0.5;
        rx = lx + pw + gap;
        ly = topBar + (availH - ph) * 0.5;
        ry = ly;
      }
      return { pw, ph, lx, ly, rx, ry, scale: pw / ART_W };
    }

    function triggerHint() {
      if (phase !== 'playing' || hintsLeft <= 0) return;
      const remaining = activeDiffs.filter((d) => !d.found);
      if (!remaining.length) return;
      hintsLeft--;
      const target = remaining[0];
      hintPulse = { x: target.x, y: target.y, t: 3.5 };
      ctx.audio.sfx('bell');
      updateHud();
    }

    function handleArtClick(side, ax, ay, screenX, screenY) {
      if (phase !== 'playing') return;
      // Check unfound diffs
      let best = null;
      let bestDist = Infinity;
      for (const d of activeDiffs) {
        if (d.found) continue;
        const dist = Math.hypot(ax - d.x, ay - d.y);
        if (dist <= d.r + 12 && dist < bestDist) {
          best = d;
          bestDist = dist;
        }
      }

      if (best) {
        best.found = true;
        best.anim = 0.01;
        combo++;
        const pts = 120 + (combo - 1) * 35;
        score += pts;
        ctx.reportScore(score);
        ctx.audio.sfx('score', 'paper');
        hintPulse = null;
        popups.push({
          x: screenX,
          y: screenY - 10,
          text: `✓ ${best.label} +${pts}`,
          t: 1.35,
          color: PAL.teal,
        });

        const foundCount = activeDiffs.filter((d) => d.found).length;
        if (foundCount >= DIFFS_PER_STAGE) {
          const timeBonus = Math.ceil(timeLeft) * 4;
          score += timeBonus;
          ctx.reportScore(score);
          phase = 'cleared';
          ctx.audio.sfx('win');
          if (stageNum >= 3) ctx.reportState('won');
          popups.push({
            x: W * 0.5,
            y: H * 0.45,
            text: `鉴赏完成！时间加分 +${timeBonus}`,
            t: 2.0,
            color: PAL.coral,
          });
        }
        updateHud();
      } else {
        combo = 0;
        hearts = Math.max(0, hearts - 1);
        wrongMarks.push({ side, x: ax, y: ay, t: 0.9 });
        ctx.audio.sfx('error', 'paper');
        popups.push({
          x: screenX,
          y: screenY - 8,
          text: '此处一致',
          t: 0.9,
          color: PAL.coral,
        });
        if (hearts <= 0) {
          phase = 'failed';
          ctx.audio.sfx('lose');
        }
        updateHud();
      }
    }

    function drawFramedPrint(x, y, pw, ph, isRight, t) {
      // Paper shadow & gallery mat frame
      c.save();
      c.fillStyle = 'rgba(29, 53, 87, 0.12)';
      c.beginPath();
      c.roundRect(x + 4, y + 6, pw, ph, 6);
      c.fill();

      c.fillStyle = '#ffffff';
      c.strokeStyle = isRight ? PAL.coral : PAL.navy;
      c.lineWidth = isRight ? 2.4 : 1.6;
      c.beginPath();
      c.roundRect(x - 6, y - 6, pw + 12, ph + 12, 8);
      c.fill();
      c.stroke();

      // Clip & render vector scene at 400x320 logical space
      c.save();
      c.beginPath();
      c.rect(x, y, pw, ph);
      c.clip();
      c.translate(x, y);
      c.scale(pw / ART_W, ph / ART_H);

      scene.draw(c, isRight ? diffIdSet : new Set(), stageVariant);

      // Subtle risograph paper grain line accent
      c.strokeStyle = 'rgba(29,53,87,0.35)';
      c.lineWidth = 2;
      c.strokeRect(1, 1, ART_W - 2, ART_H - 2);

      // Found diff circles (shown on BOTH left & right prints!)
      for (const d of activeDiffs) {
        if (!d.found) continue;
        const p = ctx.utils.clamp(d.anim * 3.5, 0, 1);
        c.save();
        c.strokeStyle = PAL.coral;
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(d.x, d.y, d.r * (0.7 + 0.3 * p), -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * p);
        c.stroke();
        c.strokeStyle = 'rgba(255,107,107,0.35)';
        c.lineWidth = 7;
        c.beginPath();
        c.arc(d.x, d.y, d.r, 0, Math.PI * 2 * p);
        c.stroke();
        c.restore();
      }

      // Hint pulse ring on right print
      if (isRight && hintPulse && hintPulse.t > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 9);
        c.save();
        c.strokeStyle = `rgba(255, 107, 107, ${0.4 + pulse * 0.6})`;
        c.lineWidth = 3;
        c.setLineDash([6, 4]);
        c.beginPath();
        c.arc(hintPulse.x, hintPulse.y, 26 + pulse * 10, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Wrong-click red X marks
      for (const m of wrongMarks) {
        if ((isRight && m.side !== 'right') || (!isRight && m.side !== 'left')) continue;
        c.save();
        c.globalAlpha = ctx.utils.clamp(m.t * 1.4, 0, 1);
        c.strokeStyle = PAL.coral;
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(m.x - 10, m.y - 10); c.lineTo(m.x + 10, m.y + 10);
        c.moveTo(m.x + 10, m.y - 10); c.lineTo(m.x - 10, m.y + 10);
        c.stroke();
        c.restore();
      }

      c.restore();

      // Plate label badge above print
      c.fillStyle = isRight ? PAL.coral : PAL.navy;
      c.beginPath();
      c.roundRect(x + 8, y - 18, isRight ? 108 : 74, 20, 4);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '700 11px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(isRight ? '对照画 · 点击寻异' : '原画 · REF', x + 15, y - 8);
      c.restore();
    }

    function drawUI() {
      hitButtons = [];

      // Editorial gallery masthead
      c.save();
      c.fillStyle = PAL.navy;
      c.font = '800 17px Georgia, "Songti SC", serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`PLATE ${String(stageNum).padStart(2, '0')} — ${scene.title}`, 22, 26);

      c.fillStyle = PAL.slate;
      c.font = '600 11px ui-monospace, monospace';
      c.textAlign = 'right';
      c.fillText(`${scene.subtitle} · SCORE ${score}`, W - 22, 26);
      c.restore();

      // Bottom editorial control strip
      const by = H - 32;
      // 6 progress ink stamps
      const foundCount = activeDiffs.filter((d) => d.found).length;
      let sx = 26;
      for (let i = 0; i < DIFFS_PER_STAGE; i++) {
        drawCircle(c, sx, by, 9, i < foundCount ? PAL.coral : '#ffffff', PAL.navy, 1.8);
        if (i < foundCount) {
          c.fillStyle = '#ffffff';
          c.font = '700 11px system-ui, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('✓', sx, by + 0.5);
        }
        sx += 24;
      }

      // Hearts & Timer in center
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 14px system-ui, sans-serif';
      const heartStr = '♥ '.repeat(hearts) + '♡ '.repeat(3 - hearts);
      c.fillStyle = PAL.coral;
      c.fillText(heartStr.trim(), W * 0.5 - 48, by);
      c.fillStyle = timeLeft < 15 ? PAL.coral : PAL.navy;
      c.font = '700 14px ui-monospace, monospace';
      c.fillText(`⏱ ${Math.ceil(timeLeft)}s`, W * 0.5 + 36, by);
      c.restore();

      // Hint button bottom-right
      const hw = 104, hh = 30;
      const hx = W - hw - 22, hy = by - hh * 0.5;
      c.save();
      c.fillStyle = hintsLeft > 0 ? PAL.navy : '#cbd5e1';
      c.beginPath();
      c.roundRect(hx, hy, hw, hh, 15);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '700 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(hintsLeft > 0 ? '🔍 提示 (H)' : '已用提示', hx + hw * 0.5, by);
      c.restore();
      if (hintsLeft > 0 && phase === 'playing') {
        hitButtons.push({ x: hx, y: hy, w: hw, h: hh, action: triggerHint });
      }

      // Stage Clear or Failed modal card
      if (phase !== 'playing') {
        c.save();
        c.fillStyle = 'rgba(29, 53, 87, 0.45)';
        c.fillRect(0, 0, W, H);
        const cw = 310, ch = 176;
        const cx0 = (W - cw) * 0.5, cy0 = (H - ch) * 0.5;
        c.fillStyle = PAL.paper;
        c.strokeStyle = PAL.navy;
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(cx0, cy0, cw, ch, 12);
        c.fill();
        c.stroke();

        c.fillStyle = phase === 'cleared' ? PAL.teal : PAL.coral;
        c.font = '800 22px Georgia, "Songti SC", serif';
        c.textAlign = 'center';
        c.fillText(phase === 'cleared' ? `第 ${stageNum} 幅画作鉴赏通关！` : '本幅画作挑战失败', W * 0.5, cy0 + 46);

        c.fillStyle = PAL.navy;
        c.font = '600 14px system-ui, sans-serif';
        c.fillText(
          phase === 'cleared' ? `当前累计积分：${score} 分` : (hearts <= 0 ? '失误次数已用尽' : '鉴赏时间已结束'),
          W * 0.5,
          cy0 + 82
        );

        const bw = 152, bh = 38;
        const bx = W * 0.5 - bw * 0.5, by0 = cy0 + 114;
        c.fillStyle = phase === 'cleared' ? PAL.coral : PAL.navy;
        c.beginPath();
        c.roundRect(bx, by0, bw, bh, 19);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = '700 14px system-ui, sans-serif';
        c.fillText(phase === 'cleared' ? '下一幅绘本 →' : '重新鉴赏此画', W * 0.5, by0 + 23);
        c.restore();

        hitButtons.push({
          x: bx, y: by0, w: bw, h: bh,
          action: () => {
            if (phase === 'cleared') buildStage(stageNum + 1);
            else buildStage(stageNum);
          },
        });
      }
    }

    // Input events
    ctx.onKey((e) => {
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      if (e.key === 'h' || e.key === 'H') triggerHint();
      else if (e.key === ' ' || e.key === 'Enter') {
        if (phase === 'cleared') buildStage(stageNum + 1);
        else if (phase === 'failed') buildStage(stageNum);
      }
    });

    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (let i = hitButtons.length - 1; i >= 0; i--) {
        const b = hitButtons[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          b.action();
          return;
        }
      }
      if (!layout || phase !== 'playing') return;
      // Right print click (primary)
      if (px >= layout.rx && px <= layout.rx + layout.pw && py >= layout.ry && py <= layout.ry + layout.ph) {
        const ax = ((px - layout.rx) / layout.pw) * ART_W;
        const ay = ((py - layout.ry) / layout.ph) * ART_H;
        handleArtClick('right', ax, ay, px, py);
        return;
      }
      // Left print click (also supported ergonomically)
      if (px >= layout.lx && px <= layout.lx + layout.pw && py >= layout.ly && py <= layout.ly + layout.ph) {
        const ax = ((px - layout.lx) / layout.pw) * ART_W;
        const ay = ((py - layout.ly) / layout.ph) * ART_H;
        handleArtClick('left', ax, ay, px, py);
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w; H = s.h;
    });

    let lastHudSec = -1;
    ctx.raf((dt, t) => {
      if (phase === 'playing') {
        timeLeft = Math.max(0, timeLeft - dt);
        const sec = Math.ceil(timeLeft);
        if (sec !== lastHudSec) {
          lastHudSec = sec;
          updateHud();
        }
        if (timeLeft <= 0) {
          phase = 'failed';
          ctx.audio.sfx('lose');
        }
      }

      for (const d of activeDiffs) {
        if (d.found && d.anim < 1) d.anim = Math.min(1, d.anim + dt);
      }
      if (hintPulse && hintPulse.t > 0) hintPulse.t = Math.max(0, hintPulse.t - dt);
      for (let i = wrongMarks.length - 1; i >= 0; i--) {
        wrongMarks[i].t -= dt;
        if (wrongMarks[i].t <= 0) wrongMarks.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].t -= dt;
        popups[i].y -= 26 * dt;
        if (popups[i].t <= 0) popups.splice(i, 1);
      }

      // Warm editorial gallery paper backdrop
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(29, 53, 87, 0.09)';
      c.lineWidth = 1;
      c.strokeRect(10, 10, W - 20, H - 20);

      layout = computeLayout();
      drawFramedPrint(layout.lx, layout.ly, layout.pw, layout.ph, false, t);
      drawFramedPrint(layout.rx, layout.ry, layout.pw, layout.ph, true, t);

      // Floating feedback popups
      for (const p of popups) {
        c.save();
        c.globalAlpha = ctx.utils.clamp(p.t * 1.4, 0, 1);
        c.font = '700 13px system-ui, sans-serif';
        const tw = c.measureText(p.text).width + 18;
        c.fillStyle = '#ffffff';
        c.strokeStyle = p.color;
        c.lineWidth = 1.6;
        c.beginPath();
        c.roundRect(p.x - tw * 0.5, p.y - 12, tw, 24, 12);
        c.fill();
        c.stroke();
        c.fillStyle = p.color;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(p.text, p.x, p.y);
        c.restore();
      }

      drawUI();
    });

    ctx.reportState('playing');
    buildStage(1);

    return {
      destroy() {},
      restart() {
        runSeed = Math.floor(Math.random() * 1e6) + 31;
        score = 0;
        ctx.reportScore(0);
        ctx.reportState('playing');
        buildStage(1);
      },
    };
  },
};
