// A small baseline JPEG encoder (4:4:4, standard Huffman tables), so posters drawn as PNG
// can be published to Instagram, which accepts only JPEG, without a native image library.
// Follows the well-known AAN-DCT encoder design (as in jpeg-js by Andreas Ritter).
import type { Pixels } from "./png";

const ZIGZAG = [
  0, 1, 5, 6, 14, 15, 27, 28, 2, 4, 7, 13, 16, 26, 29, 42, 3, 8, 12, 17, 25, 30, 41, 43, 9, 11, 18, 24, 31, 40, 44, 53, 10, 19, 23, 32, 39,
  45, 52, 54, 20, 22, 33, 38, 46, 51, 55, 60, 21, 34, 37, 47, 50, 56, 59, 61, 35, 36, 48, 49, 57, 58, 62, 63,
];
const Y_QT = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22,
  37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const UV_QT = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
];
const AASF = [1.0, 1.387039845, 1.306562965, 1.175875602, 1.0, 0.785694958, 0.5411961, 0.275899379];

const DC_LUM_CODES = [0, 0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_LUM_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_LUM_CODES = [0, 0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const AC_LUM_VALUES = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1,
  0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56,
  0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85,
  0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa,
  0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6,
  0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9,
  0xfa,
];
const DC_CHR_CODES = [0, 0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
const DC_CHR_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_CHR_CODES = [0, 0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
const AC_CHR_VALUES = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42,
  0x91, 0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19,
  0x1a, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55,
  0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83,
  0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8,
  0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4,
  0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9,
  0xfa,
];

type Code = [number, number]; // [bits, length]

function huffmanTable(counts: number[], values: number[]): Code[] {
  const table: Code[] = [];
  let code = 0,
    k = 0;
  for (let len = 1; len <= 16; len++) {
    for (let j = 0; j < counts[len]; j++) table[values[k++]] = [code++, len];
    code *= 2;
  }
  return table;
}

const HT = {
  ydc: huffmanTable(DC_LUM_CODES, DC_LUM_VALUES),
  yac: huffmanTable(AC_LUM_CODES, AC_LUM_VALUES),
  uvdc: huffmanTable(DC_CHR_CODES, DC_CHR_VALUES),
  uvac: huffmanTable(AC_CHR_CODES, AC_CHR_VALUES),
};

// Category (number of bits) and the bits of every value a coefficient can take.
const CATEGORY = new Uint8Array(65535);
const BITCODE: Code[] = new Array(65535);
{
  let lower = 1,
    upper = 2;
  for (let cat = 1; cat <= 15; cat++) {
    for (let n = lower; n < upper; n++) {
      CATEGORY[32767 + n] = cat;
      BITCODE[32767 + n] = [n, cat];
    }
    for (let n = -(upper - 1); n <= -lower; n++) {
      CATEGORY[32767 + n] = cat;
      BITCODE[32767 + n] = [upper - 1 + n, cat];
    }
    lower <<= 1;
    upper <<= 1;
  }
}

function tables(quality: number) {
  const q = Math.min(100, Math.max(1, Math.round(quality)));
  const sf = q < 50 ? Math.floor(5000 / q) : Math.floor(200 - q * 2);
  const yt = new Array<number>(64),
    uvt = new Array<number>(64);
  for (let i = 0; i < 64; i++) {
    yt[ZIGZAG[i]] = Math.min(255, Math.max(1, Math.floor((Y_QT[i] * sf + 50) / 100)));
    uvt[ZIGZAG[i]] = Math.min(255, Math.max(1, Math.floor((UV_QT[i] * sf + 50) / 100)));
  }
  const fy = new Float64Array(64),
    fuv = new Float64Array(64);
  let k = 0;
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      fy[k] = 1 / (yt[ZIGZAG[k]] * AASF[row] * AASF[col] * 8);
      fuv[k] = 1 / (uvt[ZIGZAG[k]] * AASF[row] * AASF[col] * 8);
      k++;
    }
  return { yt, uvt, fy, fuv };
}

function fdctQuant(d: Float64Array, fdtbl: Float64Array, out: Int32Array) {
  for (let off = 0; off < 64; off += 8) {
    const t0 = d[off] + d[off + 7],
      t7 = d[off] - d[off + 7],
      t1 = d[off + 1] + d[off + 6],
      t6 = d[off + 1] - d[off + 6],
      t2 = d[off + 2] + d[off + 5],
      t5 = d[off + 2] - d[off + 5],
      t3 = d[off + 3] + d[off + 4],
      t4 = d[off + 3] - d[off + 4];
    let t10 = t0 + t3;
    const t13 = t0 - t3;
    let t11 = t1 + t2;
    let t12 = t1 - t2;
    d[off] = t10 + t11;
    d[off + 4] = t10 - t11;
    const z1 = (t12 + t13) * 0.707106781;
    d[off + 2] = t13 + z1;
    d[off + 6] = t13 - z1;
    t10 = t4 + t5;
    t11 = t5 + t6;
    t12 = t6 + t7;
    const z5 = (t10 - t12) * 0.382683433;
    const z2 = 0.5411961 * t10 + z5;
    const z4 = 1.306562965 * t12 + z5;
    const z3 = t11 * 0.707106781;
    const z11 = t7 + z3,
      z13 = t7 - z3;
    d[off + 5] = z13 + z2;
    d[off + 3] = z13 - z2;
    d[off + 1] = z11 + z4;
    d[off + 7] = z11 - z4;
  }
  for (let off = 0; off < 8; off++) {
    const t0 = d[off] + d[off + 56],
      t7 = d[off] - d[off + 56],
      t1 = d[off + 8] + d[off + 48],
      t6 = d[off + 8] - d[off + 48],
      t2 = d[off + 16] + d[off + 40],
      t5 = d[off + 16] - d[off + 40],
      t3 = d[off + 24] + d[off + 32],
      t4 = d[off + 24] - d[off + 32];
    let t10 = t0 + t3;
    const t13 = t0 - t3;
    let t11 = t1 + t2;
    let t12 = t1 - t2;
    d[off] = t10 + t11;
    d[off + 32] = t10 - t11;
    const z1 = (t12 + t13) * 0.707106781;
    d[off + 16] = t13 + z1;
    d[off + 48] = t13 - z1;
    t10 = t4 + t5;
    t11 = t5 + t6;
    t12 = t6 + t7;
    const z5 = (t10 - t12) * 0.382683433;
    const z2 = 0.5411961 * t10 + z5;
    const z4 = 1.306562965 * t12 + z5;
    const z3 = t11 * 0.707106781;
    const z11 = t7 + z3,
      z13 = t7 - z3;
    d[off + 40] = z13 + z2;
    d[off + 24] = z13 - z2;
    d[off + 8] = z11 + z4;
    d[off + 56] = z11 - z4;
  }
  for (let i = 0; i < 64; i++) {
    const v = d[i] * fdtbl[i];
    out[i] = v > 0 ? (v + 0.5) | 0 : (v - 0.5) | 0;
  }
}

class BitWriter {
  bytes: number[] = [];
  private cur = 0;
  private pos = 7;
  byte(b: number) {
    this.bytes.push(b & 0xff);
  }
  word(w: number) {
    this.byte(w >> 8);
    this.byte(w);
  }
  bits([value, length]: Code) {
    let p = length - 1;
    while (p >= 0) {
      if (value & (1 << p)) this.cur |= 1 << this.pos;
      p--;
      this.pos--;
      if (this.pos < 0) {
        this.byte(this.cur);
        if (this.cur === 0xff) this.byte(0);
        this.cur = 0;
        this.pos = 7;
      }
    }
  }
  flush() {
    if (this.pos < 7) this.bits([(1 << (this.pos + 1)) - 1, this.pos + 1]);
  }
}

/** Encodes RGBA pixels (alpha is ignored) as a baseline JPEG. */
export function encodeJpeg(px: Pixels, quality = 90): Buffer {
  const { width, height, data } = px;
  const { yt, uvt, fy, fuv } = tables(quality);
  const w = new BitWriter();
  // SOI, JFIF APP0
  w.word(0xffd8);
  w.word(0xffe0);
  w.word(16);
  [0x4a, 0x46, 0x49, 0x46, 0].forEach((b) => w.byte(b));
  w.byte(1);
  w.byte(1);
  w.byte(0);
  w.word(1);
  w.word(1);
  w.byte(0);
  w.byte(0);
  // DQT
  w.word(0xffdb);
  w.word(132);
  w.byte(0);
  yt.forEach((v) => w.byte(v));
  w.byte(1);
  uvt.forEach((v) => w.byte(v));
  // SOF0
  w.word(0xffc0);
  w.word(17);
  w.byte(8);
  w.word(height);
  w.word(width);
  w.byte(3);
  [
    [1, 0x11, 0],
    [2, 0x11, 1],
    [3, 0x11, 1],
  ].forEach(([id, s, t]) => {
    w.byte(id);
    w.byte(s);
    w.byte(t);
  });
  // DHT
  w.word(0xffc4);
  w.word(0x01a2);
  const dht = (cls: number, counts: number[], values: number[]) => {
    w.byte(cls);
    for (let i = 1; i <= 16; i++) w.byte(counts[i]);
    values.forEach((v) => w.byte(v));
  };
  dht(0x00, DC_LUM_CODES, DC_LUM_VALUES);
  dht(0x10, AC_LUM_CODES, AC_LUM_VALUES);
  dht(0x01, DC_CHR_CODES, DC_CHR_VALUES);
  dht(0x11, AC_CHR_CODES, AC_CHR_VALUES);
  // SOS
  w.word(0xffda);
  w.word(12);
  w.byte(3);
  [
    [1, 0],
    [2, 0x11],
    [3, 0x11],
  ].forEach(([id, t]) => {
    w.byte(id);
    w.byte(t);
  });
  w.byte(0);
  w.byte(0x3f);
  w.byte(0);

  const Y = new Float64Array(64),
    U = new Float64Array(64),
    V = new Float64Array(64);
  const q = new Int32Array(64),
    du = new Int32Array(64);
  let dcy = 0,
    dcu = 0,
    dcv = 0;
  const unit = (block: Float64Array, fdtbl: Float64Array, dc: number, htdc: Code[], htac: Code[]) => {
    fdctQuant(block, fdtbl, q);
    for (let j = 0; j < 64; j++) du[ZIGZAG[j]] = q[j];
    const diff = du[0] - dc;
    if (diff === 0) w.bits(htdc[0]);
    else {
      w.bits(htdc[CATEGORY[32767 + diff]]);
      w.bits(BITCODE[32767 + diff]);
    }
    let end = 63;
    while (end > 0 && du[end] === 0) end--;
    if (end === 0) {
      w.bits(htac[0x00]);
      return du[0];
    }
    let i = 1;
    while (i <= end) {
      const start = i;
      while (du[i] === 0 && i <= end) i++;
      let zeros = i - start;
      if (zeros >= 16) {
        for (let m = 0; m < zeros >> 4; m++) w.bits(htac[0xf0]);
        zeros &= 0xf;
      }
      const pos = 32767 + du[i];
      w.bits(htac[(zeros << 4) + CATEGORY[pos]]);
      w.bits(BITCODE[pos]);
      i++;
    }
    if (end !== 63) w.bits(htac[0x00]);
    return du[0];
  };

  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      for (let k = 0; k < 64; k++) {
        const x = Math.min(width - 1, bx + (k & 7)),
          y = Math.min(height - 1, by + (k >> 3));
        const i = (y * width + x) * 4;
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        Y[k] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
        U[k] = -0.16874 * r - 0.33126 * g + 0.5 * b;
        V[k] = 0.5 * r - 0.41869 * g - 0.08131 * b;
      }
      dcy = unit(Y, fy, dcy, HT.ydc, HT.yac);
      dcu = unit(U, fuv, dcu, HT.uvdc, HT.uvac);
      dcv = unit(V, fuv, dcv, HT.uvdc, HT.uvac);
    }
  }
  w.flush();
  w.word(0xffd9);
  return Buffer.from(w.bytes);
}
