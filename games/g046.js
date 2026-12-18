// g046: 精密腕表切环 (Chronograph Orbit Tap)
// Style: 瑞士精密机械腕表 (Haute Horlogerie Guilloché & Tourbillon Chronograph)
// Palette: ['#121821', '#d4af37', '#e2e8f0']

export default {
  id: 'g046',
  mount(container, ctx) {
    container.innerHTML = '';
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c } = view;
    const { clamp, lerp } = ctx.utils;
    const TAU = Math.PI * 2;
    let W = view.w;
    let H = view.h;

    let state = 'ready'; // ready | playing | gameover
    let score = 0;
    let hits = 0;
    let perfects = 0;
    let combo = 0;
    let maxCombo = 0;
    let jewels = 3; // Power reserve lives
    let calibre = 1; // Watch movement tier

    // Chronograph hand state
    let handAngle = -Math.PI / 2;
    let dir = 1; // 1 CW, -1 CCW
    let baseSpeed = 1.95; // rad/s
    let currentSpeed = 1.95;
    let lastTickSector = 0;
    let gearPhase = 0;

    // Target arc state
    let arcCenter = Math.PI * 0.45;
    let arcHalf = 0.46; // radians (half-width)
    let arcDrift = 0; // rad/s
    let enteredArc = false;
    let travelSinceSpawn = 0;
    let firstGrace = true;

    // Visual feedback
    let dialShake = 0;
    let goldFlash = 0;
    let missFlash = 0;
    let handGlow = 0;
    const trail = [];
    const sparks = [];
    const popups = [];

    function normAngle(a) {
      return ((a % TAU) + TAU) % TAU;
    }

    function angleDiff(a, b) {
      return (((a - b + Math.PI) % TAU) + TAU) % TAU - Math.PI;
    }

    function playWatchTick(accent = false) {
      ctx.audio.playNoise(0.016, accent ? 0.14 : 0.06, 2600, 7500);
      if (accent) ctx.audio.playTone(2150, 0.022, 'triangle', 0.07, 1700);
    }

    function playHitSound(isPerfect) {
      if (isPerfect) {
        ctx.audio.sfx('bell');
        ctx.audio.playTone(1318.5, 0.24, 'triangle', 0.2);
      } else {
        ctx.audio.playTone(880, 0.09, 'triangle', 0.24, 1046);
        ctx.audio.sfx('click', 'wood');
      }
    }

    function playMissSound() {
      ctx.audio.playTone(195, 0.2, 'sawtooth', 0.24, 92);
      ctx.audio.playNoise(0.11, 0.22, 220, 1400);
    }

    function getDialMetrics() {
      const cx = W * 0.5;
      const cy = H * 0.52;
      const R = Math.min(W, H) * 0.41;
      return { cx, cy, R };
    }

    function spawnArcSparks(angle, color, count = 18) {
      const { cx, cy, R } = getDialMetrics();
      const tr = R * 0.82;
      const x = cx + Math.cos(angle) * tr;
      const y = cy + Math.sin(angle) * tr;
      const tangent = angle + (Math.PI * 0.5) * dir;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 2.2;
        const spd = 70 + Math.random() * 210;
        sparks.push({
          x,
          y,
          vx: Math.cos(tangent + spread) * spd,
          vy: Math.sin(tangent + spread) * spd,
          r: 1.8 + Math.random() * 2.8,
          color: i % 3 === 0 ? '#ffffff' : color,
          life: 0.38 + Math.random() * 0.34,
          maxLife: 0.72,
        });
      }
    }

    function spawnPopup(text, color, sub = '') {
      const { cx, cy, R } = getDialMetrics();
      popups.push({
        text,
        sub,
        x: cx,
        y: cy - R * 0.28,
        vy: -38,
        color,
        life: 0.9,
        maxLife: 0.9,
      });
    }

    function spawnNextArc() {
      const ahead = (115 + Math.random() * 145) * (Math.PI / 180);
      arcCenter = normAngle(handAngle + dir * ahead);
      // Narrow smoothly with hits while staying genuinely playable
      const tierLocal = hits % 10;
      const baseHalf = clamp(0.45 - hits * 0.011 + (tierLocal === 0 && hits > 0 ? 0.05 : 0), 0.175, 0.45);
      arcHalf = baseHalf;

      // Drifting complication from tier 2 onwards (hits >= 6)
      if (hits >= 6 && (hits % 2 === 0 || hits >= 14)) {
        const driftSign = Math.random() < 0.5 ? 1 : -1;
        arcDrift = driftSign * clamp(0.18 + (hits - 6) * 0.025, 0.18, 0.62);
      } else {
        arcDrift = 0;
      }

      enteredArc = false;
      travelSinceSpawn = 0;
    }

    function updateHud() {
      const rpm = Math.round((currentSpeed / TAU) * 60);
      ctx.setHudInfo(
        `机芯 Cal.${calibre} | 命中:${hits} | 连击:${combo} | 转速:${rpm} RPM | 发条:${'♦'.repeat(jewels)}${'◇'.repeat(3 - jewels)}`
      );
    }

    function startGame() {
      state = 'playing';
      score = 0;
      hits = 0;
      perfects = 0;
      combo = 0;
      maxCombo = 0;
      jewels = 3;
      calibre = 1;
      handAngle = -Math.PI * 0.5;
      dir = 1;
      baseSpeed = 1.95;
      currentSpeed = baseSpeed;
      firstGrace = true;
      dialShake = 0;
      goldFlash = 0;
      missFlash = 0;
      handGlow = 0;
      trail.length = 0;
      sparks.length = 0;
      popups.length = 0;
      spawnNextArc();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('click', 'wood');
      updateHud();
    }

    function registerMiss(reason) {
      jewels--;
      combo = 0;
      dialShake = 11;
      missFlash = 1.0;
      playMissSound();
      spawnPopup(reason, '#f43f5e', jewels > 0 ? `剩余发条 ${jewels}` : '发条耗尽');
      spawnArcSparks(handAngle, '#f43f5e', 16);

      if (jewels <= 0) {
        state = 'gameover';
        ctx.reportState('gameover');
        ctx.reportScore(score);
      } else {
        baseSpeed = Math.max(1.9, baseSpeed * 0.9);
        spawnNextArc();
      }
      updateHud();
    }

    function triggerTap() {
      if (state !== 'playing') {
        startGame();
        return;
      }

      const diff = Math.abs(angleDiff(handAngle, arcCenter));
      const bullseyeHalf = arcHalf * 0.34;

      if (diff <= arcHalf + 0.03) {
        const isPerfect = diff <= bullseyeHalf;
        hits++;
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        if (isPerfect) perfects++;
        firstGrace = false;

        const mult = 1 + Math.min(5, Math.floor(combo / 4));
        const pts = (isPerfect ? 200 : 100) * mult;
        score += pts;
        ctx.reportScore(score);

        // Calibre progression every 10 hits
        const newCalibre = 1 + Math.floor(hits / 10);
        if (newCalibre > calibre) {
          calibre = newCalibre;
          if (jewels < 3) jewels++; // Repair 1 ruby jewel on calibre upgrade!
          spawnPopup(`机芯升级 CAL.${calibre}`, '#fde68a', '发条修复 +1');
          ctx.audio.sfx('win');
        } else {
          spawnPopup(
            isPerfect ? `完美切环 +${pts}` : `精准命中 +${pts}`,
            isPerfect ? '#fde68a' : '#e2e8f0',
            combo >= 3 ? `${combo} 连击 ×${mult}` : ''
          );
        }

        playHitSound(isPerfect);
        spawnArcSparks(handAngle, isPerfect ? '#fde68a' : '#d4af37', isPerfect ? 26 : 15);
        goldFlash = isPerfect ? 1.0 : 0.45;
        handGlow = 1.0;

        // Reverse direction and accelerate
        dir = -dir;
        const speedStep = hits % 10 === 0 ? -0.35 : 0.145;
        baseSpeed = clamp(baseSpeed + speedStep, 1.95, 5.15);
        spawnNextArc();
        updateHud();
      } else {
        registerMiss('脱靶滑齿!');
      }
    }

    function drawGear(gx, gy, rOuter, teeth, angle, fill, stroke) {
      c.save();
      c.translate(gx, gy);
      c.rotate(angle);
      c.beginPath();
      const rInner = rOuter * 0.78;
      for (let i = 0; i < teeth * 2; i++) {
        const r = i % 2 === 0 ? rOuter : rInner;
        const a = (i * Math.PI) / teeth;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = stroke;
      c.lineWidth = 1.2;
      c.stroke();

      // Cutout spokes
      c.fillStyle = '#0c1118';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        c.beginPath();
        c.arc(Math.cos(a) * rOuter * 0.42, Math.sin(a) * rOuter * 0.42, rOuter * 0.17, 0, TAU);
        c.fill();
      }
      // Ruby pivot
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.arc(0, 0, rOuter * 0.14, 0, TAU);
      c.fill();
      c.restore();
    }

    function drawBackground(cx, cy, R) {
      // Dark horological velvet & slate backdrop
      const bg = c.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(W, H) * 0.85);
      bg.addColorStop(0, '#1a2332');
      bg.addColorStop(0.55, '#121821');
      bg.addColorStop(1, '#090d13');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Subtle watchmaker blueprint hairlines
      c.strokeStyle = 'rgba(212, 175, 55, 0.06)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, cy);
      c.lineTo(W, cy);
      c.moveTo(cx, 0);
      c.lineTo(cx, H);
      c.stroke();

      // Watch lugs (top and bottom metallic strap anchors)
      const lugW = R * 0.56;
      const lugH = R * 0.34;
      const lugGrad = c.createLinearGradient(cx - lugW, 0, cx + lugW, 0);
      lugGrad.addColorStop(0, '#1e293b');
      lugGrad.addColorStop(0.25, '#94a3b8');
      lugGrad.addColorStop(0.5, '#e2e8f0');
      lugGrad.addColorStop(0.75, '#64748b');
      lugGrad.addColorStop(1, '#1e293b');

      // Leather strap hint
      c.fillStyle = '#181311';
      c.fillRect(cx - R * 0.36, 0, R * 0.72, H);
      c.strokeStyle = 'rgba(212, 175, 55, 0.22)';
      c.setLineDash([5, 5]);
      c.beginPath();
      c.moveTo(cx - R * 0.31, 0);
      c.lineTo(cx - R * 0.31, H);
      c.moveTo(cx + R * 0.31, 0);
      c.lineTo(cx + R * 0.31, H);
      c.stroke();
      c.setLineDash([]);

      // Metal lugs
      c.fillStyle = lugGrad;
      for (const sy of [-1, 1]) {
        c.beginPath();
        c.moveTo(cx - R * 0.56, cy + sy * R * 0.85);
        c.lineTo(cx - R * 0.4, cy + sy * (R + lugH * 0.72));
        c.lineTo(cx + R * 0.4, cy + sy * (R + lugH * 0.72));
        c.lineTo(cx + R * 0.56, cy + sy * R * 0.85);
        c.closePath();
        c.fill();
      }

      // Chronograph Crown & Pushers on right side
      const crownX = cx + R * 1.07;
      c.fillStyle = '#b48a28';
      c.strokeStyle = '#fef08a';
      c.lineWidth = 1.5;
      c.fillRect(crownX - 4, cy - 16, 15, 32);
      c.strokeRect(crownX - 4, cy - 16, 15, 32);
      for (const a of [-0.52, 0.52]) {
        c.save();
        c.translate(cx + Math.cos(a) * R * 1.04, cy + Math.sin(a) * R * 1.04);
        c.rotate(a);
        c.fillStyle = '#cbd5e1';
        c.fillRect(0, -7, 14, 14);
        c.strokeStyle = '#475569';
        c.strokeRect(0, -7, 14, 14);
        c.restore();
      }
    }

    function drawWatchCaseAndDial(cx, cy, R) {
      // Outer metallic shadow
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.7)';
      c.shadowBlur = 32;
      c.beginPath();
      c.arc(cx, cy, R * 1.08, 0, TAU);
      c.fillStyle = '#0f172a';
      c.fill();
      c.restore();

      // Brushed 18K Gold Bezel
      const bezelGrad = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      bezelGrad.addColorStop(0, '#f3dc89');
      bezelGrad.addColorStop(0.28, '#d4af37');
      bezelGrad.addColorStop(0.52, '#8a6918');
      bezelGrad.addColorStop(0.76, '#e5c76b');
      bezelGrad.addColorStop(1, '#7a5c14');

      c.beginPath();
      c.arc(cx, cy, R * 1.07, 0, TAU);
      c.fillStyle = bezelGrad;
      c.fill();

      // Fluted bezel notches
      c.strokeStyle = 'rgba(18, 24, 33, 0.25)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 72; i++) {
        const a = (i * TAU) / 72;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * R * 1.01, cy + Math.sin(a) * R * 1.01);
        c.lineTo(cx + Math.cos(a) * R * 1.07, cy + Math.sin(a) * R * 1.07);
        c.stroke();
      }

      // Inner dark rhodium rehaut
      c.beginPath();
      c.arc(cx, cy, R * 0.99, 0, TAU);
      c.fillStyle = '#0c1118';
      c.fill();

      // Deep midnight sunray enamel dial
      const dialGrad = c.createRadialGradient(cx - R * 0.22, cy - R * 0.25, R * 0.06, cx, cy, R * 0.96);
      dialGrad.addColorStop(0, '#223045');
      dialGrad.addColorStop(0.5, '#121821');
      dialGrad.addColorStop(1, '#090d14');
      c.beginPath();
      c.arc(cx, cy, R * 0.95, 0, TAU);
      c.fillStyle = dialGrad;
      c.fill();

      // Guilloché concentric engine-turned rings
      c.strokeStyle = 'rgba(226, 232, 240, 0.045)';
      c.lineWidth = 1;
      for (let r = R * 0.18; r < R * 0.74; r += 6) {
        c.beginPath();
        c.arc(cx, cy, r, 0, TAU);
        c.stroke();
      }

      // Open-heart mechanical gear bridge
      c.save();
      c.beginPath();
      c.arc(cx, cy, R * 0.44, 0, TAU);
      c.fillStyle = 'rgba(7, 10, 16, 0.72)';
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.55)';
      c.lineWidth = 2;
      c.stroke();
      c.clip();

      drawGear(cx - R * 0.16, cy - R * 0.08, R * 0.23, 14, gearPhase, '#9a7b2c', '#f3dc89');
      drawGear(cx + R * 0.18, cy + R * 0.1, R * 0.19, 12, -gearPhase * 1.17, '#64748b', '#e2e8f0');
      drawGear(cx + R * 0.02, cy - R * 0.24, R * 0.14, 10, -gearPhase * 1.4, '#b89235', '#fef08a');
      c.restore();

      // Chapter ring track groove
      c.beginPath();
      c.arc(cx, cy, R * 0.82, 0, TAU);
      c.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      c.lineWidth = R * 0.11;
      c.stroke();

      c.beginPath();
      c.arc(cx, cy, R * 0.875, 0, TAU);
      c.strokeStyle = 'rgba(212, 175, 55, 0.42)';
      c.lineWidth = 1.4;
      c.stroke();

      c.beginPath();
      c.arc(cx, cy, R * 0.765, 0, TAU);
      c.strokeStyle = 'rgba(212, 175, 55, 0.42)';
      c.lineWidth = 1.4;
      c.stroke();

      // 60 precision ticks + 12 baton hour indices
      for (let i = 0; i < 60; i++) {
        const a = (i * TAU) / 60 - Math.PI * 0.5;
        const isMajor = i % 5 === 0;
        const r0 = isMajor ? R * 0.885 : R * 0.905;
        const r1 = R * 0.94;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        c.strokeStyle = isMajor ? '#d4af37' : 'rgba(226, 232, 240, 0.45)';
        c.lineWidth = isMajor ? 2.6 : 1;
        c.stroke();
      }

      // Roman numerals XII / III / VI / IX
      const romans = [
        { t: 'XII', a: -Math.PI * 0.5 },
        { t: 'III', a: 0 },
        { t: 'VI', a: Math.PI * 0.5 },
        { t: 'IX', a: Math.PI },
      ];
      c.fillStyle = '#e2e8f0';
      c.font = `700 ${clamp(R * 0.085, 11, 17)}px Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const r of romans) {
        c.fillText(r.t, cx + Math.cos(r.a) * R * 0.67, cy + Math.sin(r.a) * R * 0.67);
      }

      // Brand engraving
      c.fillStyle = 'rgba(212, 175, 55, 0.88)';
      c.font = `700 ${clamp(R * 0.056, 9, 13)}px Georgia, serif`;
      c.fillText('GENÈVE · CHRONO', cx, cy - R * 0.48);
      c.fillStyle = 'rgba(226, 232, 240, 0.55)';
      c.font = `600 ${clamp(R * 0.044, 8, 11)}px monospace`;
      c.fillText(`CAL.${calibre} · ${dir > 0 ? 'CW ↻' : 'CCW ↺'}`, cx, cy - R * 0.39);

      // Left Sub-dial (COMBO) & Right Sub-dial (SCORE)
      const subR = R * 0.165;
      const drawSubDial = (sx, sy, label, val, accent) => {
        c.beginPath();
        c.arc(sx, sy, subR, 0, TAU);
        c.fillStyle = 'rgba(10, 15, 22, 0.86)';
        c.fill();
        c.strokeStyle = 'rgba(212, 175, 55, 0.55)';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = '#94a3b8';
        c.font = `700 ${clamp(subR * 0.28, 8, 11)}px system-ui, sans-serif`;
        c.fillText(label, sx, sy - subR * 0.34);
        c.fillStyle = accent;
        c.font = `800 ${clamp(subR * 0.56, 12, 20)}px monospace`;
        c.fillText(val, sx, sy + subR * 0.22);
      };
      drawSubDial(cx - R * 0.43, cy, '连击', `${combo}`, '#fde68a');
      drawSubDial(cx + R * 0.43, cy, '得分', `${score}`, '#e2e8f0');

      // Bottom Power Reserve (3 Ruby Jewels)
      const jy = cy + R * 0.45;
      for (let i = 0; i < 3; i++) {
        const jx = cx + (i - 1) * (R * 0.12);
        c.beginPath();
        c.arc(jx, jy, R * 0.036, 0, TAU);
        c.fillStyle = i < jewels ? '#ef4444' : '#1e293b';
        c.fill();
        c.strokeStyle = '#d4af37';
        c.lineWidth = 1.6;
        c.stroke();
        if (i < jewels) {
          c.beginPath();
          c.arc(jx - R * 0.01, jy - R * 0.01, R * 0.012, 0, TAU);
          c.fillStyle = '#fecaca';
          c.fill();
        }
      }
    }

    function drawTargetArc(cx, cy, R) {
      const trackR = R * 0.82;
      const trackW = R * 0.11;
      const startA = arcCenter - arcHalf;
      const endA = arcCenter + arcHalf;

      // Outer luminous aura
      c.save();
      c.beginPath();
      c.arc(cx, cy, trackR, startA, endA);
      c.strokeStyle = 'rgba(212, 175, 55, 0.32)';
      c.lineWidth = trackW + 10;
      c.lineCap = 'butt';
      c.stroke();

      // Main gilded target zone
      c.beginPath();
      c.arc(cx, cy, trackR, startA, endA);
      c.strokeStyle = '#d4af37';
      c.lineWidth = trackW;
      c.stroke();

      // Inner bright Bullseye band
      const bullHalf = arcHalf * 0.34;
      c.beginPath();
      c.arc(cx, cy, trackR, arcCenter - bullHalf, arcCenter + bullHalf);
      c.strokeStyle = '#fef3c7';
      c.lineWidth = trackW * 0.72;
      c.stroke();

      // Precision end-cap brackets
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.2;
      for (const ea of [startA, endA]) {
        c.beginPath();
        c.moveTo(cx + Math.cos(ea) * (trackR - trackW * 0.56), cy + Math.sin(ea) * (trackR - trackW * 0.56));
        c.lineTo(cx + Math.cos(ea) * (trackR + trackW * 0.56), cy + Math.sin(ea) * (trackR + trackW * 0.56));
        c.stroke();
      }

      // Drifting indicator chevron if arc is moving
      if (Math.abs(arcDrift) > 0.01) {
        const indA = arcCenter + (arcDrift > 0 ? arcHalf + 0.08 : -arcHalf - 0.08);
        c.fillStyle = '#fde68a';
        c.beginPath();
        c.arc(cx + Math.cos(indA) * trackR, cy + Math.sin(indA) * trackR, 3.2, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    function drawHand(cx, cy, R) {
      const trackR = R * 0.82;

      // Motion sweep trail
      for (let i = 0; i < trail.length; i++) {
        const t = i / trail.length;
        const a = trail[i];
        c.strokeStyle = `rgba(212, 175, 55, ${t * 0.32})`;
        c.lineWidth = 2.5 * t;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * R * 0.25, cy + Math.sin(a) * R * 0.25);
        c.lineTo(cx + Math.cos(a) * trackR, cy + Math.sin(a) * trackR);
        c.stroke();
      }

      c.save();
      c.translate(cx, cy);
      c.rotate(handAngle);

      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.moveTo(-R * 0.2, 4);
      c.lineTo(R * 0.89, 2);
      c.lineTo(-R * 0.2, 7);
      c.closePath();
      c.fill();

      // Breguet gilded needle
      c.beginPath();
      c.moveTo(-R * 0.22, -4);
      c.lineTo(R * 0.89, -1.2);
      c.lineTo(R * 0.93, 0);
      c.lineTo(R * 0.89, 1.2);
      c.lineTo(-R * 0.22, 4);
      c.closePath();
      c.fillStyle = handGlow > 0.1 ? '#fef9c3' : '#e2e8f0';
      c.fill();
      c.strokeStyle = '#d4af37';
      c.lineWidth = 1.2;
      c.stroke();

      // Luminous diamond pointer right on target track
      c.beginPath();
      c.moveTo(trackR - 9, 0);
      c.lineTo(trackR, -6);
      c.lineTo(trackR + 9, 0);
      c.lineTo(trackR, 6);
      c.closePath();
      c.fillStyle = '#fde68a';
      c.fill();
      c.strokeStyle = '#121821';
      c.lineWidth = 1.5;
      c.stroke();

      // Counterweight crescent ring
      c.beginPath();
      c.arc(-R * 0.16, 0, R * 0.045, 0, TAU);
      c.strokeStyle = '#d4af37';
      c.lineWidth = 2.5;
      c.stroke();

      // Center gilded cap & ruby bearing
      c.beginPath();
      c.arc(0, 0, R * 0.068, 0, TAU);
      c.fillStyle = '#d4af37';
      c.fill();
      c.beginPath();
      c.arc(0, 0, R * 0.032, 0, TAU);
      c.fillStyle = '#dc2626';
      c.fill();

      c.restore();

      // Gold / Miss flash ring
      if (goldFlash > 0) {
        c.beginPath();
        c.arc(cx, cy, R * 0.82, 0, TAU);
        c.strokeStyle = `rgba(253, 230, 138, ${goldFlash * 0.5})`;
        c.lineWidth = 6 * goldFlash;
        c.stroke();
      }
      if (missFlash > 0) {
        c.beginPath();
        c.arc(cx, cy, R * 0.95, 0, TAU);
        c.strokeStyle = `rgba(244, 63, 94, ${missFlash * 0.65})`;
        c.lineWidth = 10 * missFlash;
        c.stroke();
      }
    }

    function drawOverlay(cx, cy, R) {
      if (state === 'playing') return;
      c.fillStyle = 'rgba(9, 13, 19, 0.66)';
      c.fillRect(0, 0, W, H);

      const pw = clamp(W * 0.68, 280, 440);
      const ph = state === 'ready' ? 255 : 290;
      const px = cx - pw * 0.5;
      const py = cy - ph * 0.5;

      c.fillStyle = '#121821';
      c.fillRect(px, py, pw, ph);
      c.strokeStyle = '#d4af37';
      c.lineWidth = 2.5;
      c.strokeRect(px, py, pw, ph);
      c.strokeStyle = 'rgba(212, 175, 55, 0.35)';
      c.lineWidth = 1;
      c.strokeRect(px + 6, py + 6, pw - 12, ph - 12);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#d4af37';
      c.font = '700 24px Georgia, "PingFang SC", serif';
      c.fillText(state === 'ready' ? '精密腕表切环' : '机芯停摆 · 结算', cx, py + 44);

      if (state === 'ready') {
        c.fillStyle = '#e2e8f0';
        c.font = '600 14px system-ui, sans-serif';
        c.fillText('指针掠过鎏金靶区时按下「空格」或「点击」', cx, py + 96);
        c.fillStyle = '#94a3b8';
        c.font = '500 13px system-ui, sans-serif';
        c.fillText('每次命中后指针反向加速，靶区逐渐收窄', cx, py + 124);
        c.fillText('切中亮白核心获双倍得分，每10次命中升级机芯', cx, py + 148);
      } else {
        const best = Math.max(score, ctx.getBestScore() || 0);
        c.fillStyle = '#fde68a';
        c.font = '800 42px monospace';
        c.fillText(`${score}`, cx, py + 102);

        c.fillStyle = '#e2e8f0';
        c.font = '600 14px system-ui, sans-serif';
        c.fillText(`最佳纪录: ${best}   ·   最高连击: ${maxCombo}`, cx, py + 148);
        c.fillStyle = '#94a3b8';
        c.fillText(`总命中: ${hits} 次   ·   完美核心: ${perfects} 次   ·   机芯: Cal.${calibre}`, cx, py + 176);
      }

      // Gilded pill CTA
      const bw = 200;
      const bh = 44;
      const bx = cx - bw * 0.5;
      const by = py + ph - 66;
      const g = c.createLinearGradient(bx, by, bx + bw, by + bh);
      g.addColorStop(0, '#f3dc89');
      g.addColorStop(0.5, '#d4af37');
      g.addColorStop(1, '#b48a28');
      c.fillStyle = g;
      c.fillRect(bx, by, bw, bh);
      c.strokeStyle = '#fef9c3';
      c.lineWidth = 1.5;
      c.strokeRect(bx, by, bw, bh);

      c.fillStyle = '#121821';
      c.font = '800 16px system-ui, sans-serif';
      c.fillText(state === 'ready' ? '上弦启动 (空格)' : '重新校准 (空格)', cx, by + bh * 0.5);
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      triggerTap();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        triggerTap();
      }
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    ctx.setHudInfo('按空格或点击表盘启动 · 精准卡入鎏金靶区');

    ctx.raf((dt, t) => {
      if (dialShake > 0) dialShake = Math.max(0, dialShake - dt * 36);
      if (goldFlash > 0) goldFlash = Math.max(0, goldFlash - dt * 2.4);
      if (missFlash > 0) missFlash = Math.max(0, missFlash - dt * 2.5);
      if (handGlow > 0) handGlow = Math.max(0, handGlow - dt * 3.2);

      if (state === 'playing') {
        // Subtle escapement speed pulse at high tiers (hits >= 14)
        const pulse = hits >= 14 ? 1 + Math.sin(t * 5.2) * 0.14 : 1;
        currentSpeed = baseSpeed * pulse;
        const deltaA = dir * currentSpeed * dt;
        handAngle = normAngle(handAngle + deltaA);
        gearPhase += deltaA * 0.7;
        travelSinceSpawn += Math.abs(deltaA);

        if (arcDrift !== 0) {
          arcCenter = normAngle(arcCenter + arcDrift * dt);
        }

        // Audible Swiss escapement tick every 30 degrees
        const sector = Math.floor((handAngle / TAU) * 12);
        if (sector !== lastTickSector) {
          lastTickSector = sector;
          playWatchTick(sector % 3 === 0);
        }

        // Trail
        trail.push(handAngle);
        if (trail.length > 16) trail.shift();

        // Detect passing completely through the arc without tapping
        const diff = Math.abs(angleDiff(handAngle, arcCenter));
        if (diff <= arcHalf) {
          enteredArc = true;
        } else if (enteredArc && diff > arcHalf + 0.08) {
          if (firstGrace) {
            firstGrace = false;
            enteredArc = false;
          } else {
            registerMiss('错过靶区!');
          }
        } else if (!firstGrace && travelSinceSpawn > TAU + 0.5) {
          registerMiss('超时空转!');
        }
      } else {
        // Gentle display idle sweep
        handAngle = normAngle(handAngle + 0.45 * dt);
        gearPhase += 0.35 * dt;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }

      const { cx, cy, R } = getDialMetrics();
      c.save();
      if (dialShake > 0) {
        c.translate((Math.random() - 0.5) * dialShake, (Math.random() - 0.5) * dialShake);
      }
      drawBackground(cx, cy, R);
      drawWatchCaseAndDial(cx, cy, R);
      drawTargetArc(cx, cy, R);
      drawHand(cx, cy, R);

      // Sparks
      for (const sp of sparks) {
        c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
        c.fillStyle = sp.color;
        c.beginPath();
        c.arc(sp.x, sp.y, sp.r, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating callouts
      for (const p of popups) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = p.color;
        c.font = '800 18px system-ui, sans-serif';
        c.fillText(p.text, p.x, p.y);
        if (p.sub) {
          c.fillStyle = '#e2e8f0';
          c.font = '700 12px system-ui, sans-serif';
          c.fillText(p.sub, p.x, p.y + 20);
        }
        c.restore();
      }

      drawOverlay(cx, cy, R);
      c.restore();
    });

    return {
      restart() {
        startGame();
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
