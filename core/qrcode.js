// Compact zero-dependency QR Code Version 1-4 (Byte mode, ECC Level L) SVG renderer
// Handles URLs up to 78 ASCII bytes cleanly (plenty for http://192.168.xxx.xxx:48124/)

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsPoly(deg) {
  let p = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(p.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < p.length; j++) {
      next[j] ^= p[j];
      next[j + 1] ^= gfMul(p[j], factor);
    }
    p = next;
  }
  return p;
}

function rsEncode(data, ecLen) {
  const gen = rsPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs for ECC-L (single block versions 1..4)
const VERSIONS = [
  null,
  { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
  { size: 25, dataBytes: 34, ecBytes: 10, align: [18] },
  { size: 29, dataBytes: 55, ecBytes: 15, align: [22] },
  { size: 33, dataBytes: 80, ecBytes: 20, align: [26] },
];

export function renderQrSvg(text, px = 200) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  while (ver <= 4 && bytes.length + 2 > VERSIONS[ver].dataBytes) ver++;
  if (ver > 4) return `<svg width="${px}" height="${px}"><text x="10" y="30">URL too long</text></svg>`;

  const spec = VERSIONS[ver];
  const n = spec.size;

  // Build bit stream: 0100 (byte mode) + 8-bit len + data + terminator + pad
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < spec.dataBytes * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    data[i] = v;
  }
  const pads = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < spec.dataBytes; i++, p ^= 1) data[i] = pads[p];

  const ec = rsEncode(data, spec.ecBytes);
  const allBytes = new Uint8Array(data.length + ec.length);
  allBytes.set(data);
  allBytes.set(ec, data.length);

  // Matrix: -1 = empty, 0 = light, 1 = dark; fixed[] tracks reserved modules
  const mat = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const fixed = Array.from({ length: n }, () => new Uint8Array(n));

  const setMod = (r, c, val, isFixed = true) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    mat[r][c] = val ? 1 : 0;
    if (isFixed) fixed[r][c] = 1;
  };

  // Finder patterns + separators
  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inOuter && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setMod(r, c, dark, true);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Alignment pattern for ver >= 2
  for (const a of spec.align) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        setMod(a + dr, a + dc, dark, true);
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setMod(6, i, i % 2 === 0, true);
    setMod(i, 6, i % 2 === 0, true);
  }

  // Dark module & reserve format info
  setMod(n - 8, 8, 1, true);
  for (let i = 0; i <= 8; i++) {
    if (!fixed[8][i]) fixed[8][i] = 1;
    if (!fixed[i][8]) fixed[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    if (!fixed[8][n - 1 - i]) fixed[8][n - 1 - i] = 1;
    if (!fixed[n - 1 - i][8]) fixed[n - 1 - i][8] = 1;
  }

  // Place data bits in zig-zag columns with mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (fixed[r][c]) continue;
        const b = bitIdx < allBytes.length * 8
          ? (allBytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1
          : 0;
        bitIdx++;
        const masked = b ^ (((r + c) % 2 === 0) ? 1 : 0);
        mat[r][c] = masked;
      }
    }
    up = !up;
  }

  // Format bits for ECC-L (01) + Mask 0 (000) -> 01000 => BCH + XOR 101010000010010 = 111011111000100 (0x77c4)
  const fmt = 0x77c4;
  const fbit = (i) => (fmt >> (14 - i)) & 1;
  const coordsA = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  const coordsB = [[n-1,8],[n-2,8],[n-3,8],[n-4,8],[n-5,8],[n-6,8],[n-7,8],[8,n-8],[8,n-7],[8,n-6],[8,n-5],[8,n-4],[8,n-3],[8,n-2],[8,n-1]];
  for (let i = 0; i < 15; i++) {
    mat[coordsA[i][0]][coordsA[i][1]] = fbit(i);
    mat[coordsB[i][0]][coordsB[i][1]] = fbit(i);
  }

  const q = 4;
  const total = n + q * 2;
  let rects = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (mat[r][c] === 1) rects += `<rect x="${c + q}" y="${r + q}" width="1" height="1"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/><g fill="#111">${rects}</g></svg>`;
}
