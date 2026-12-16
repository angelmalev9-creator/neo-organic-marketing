import { deflateSync, inflateSync } from "node:zlib";

/** A decoded image: RGBA, 8 bits per channel, row by row. */
export type Pixels = { width: number; height: number; data: Uint8Array };

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function isPng(buf: Uint8Array) {
  return buf.length > 8 && SIGNATURE.every((b, i) => buf[i] === b);
}

export function isJpeg(buf: Uint8Array) {
  return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

/** Decodes a non-interlaced PNG (8 or 16 bits; grey, RGB, palette, with or without alpha) into RGBA. */
export function decodePng(input: Uint8Array): Pixels {
  if (!isPng(input)) throw new Error("Not a PNG image.");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  let pos = 8;
  let width = 0,
    height = 0,
    depth = 8,
    colour = 6,
    interlace = 0;
  let palette: Uint8Array | null = null;
  let alphaTable: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (pos + 8 <= input.length) {
    const len = view.getUint32(pos);
    const type = String.fromCharCode(input[pos + 4], input[pos + 5], input[pos + 6], input[pos + 7]);
    const body = input.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = view.getUint32(pos + 8);
      height = view.getUint32(pos + 12);
      depth = body[8];
      colour = body[9];
      interlace = body[12];
    } else if (type === "PLTE") palette = body;
    else if (type === "tRNS") alphaTable = body;
    else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (!width || !height) throw new Error("PNG without a size.");
  if (interlace) throw new Error("Interlaced PNG is not supported.");
  if (depth !== 8 && depth !== 16) throw new Error("PNG bit depth not supported.");
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colour as 0 | 2 | 3 | 4 | 6];
  if (!channels) throw new Error("PNG colour type not supported.");
  const bytesPerSample = depth / 8;
  const bpp = channels * bytesPerSample;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  let cur = new Uint8Array(stride);
  let prev = new Uint8Array(stride);
  const out = new Uint8Array(width * height * 4);
  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++];
    for (let x = 0; x < stride; x++) {
      const v = raw[p++];
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let r: number;
      switch (filter) {
        case 1:
          r = v + a;
          break;
        case 2:
          r = v + b;
          break;
        case 3:
          r = v + ((a + b) >> 1);
          break;
        case 4: {
          const pa = Math.abs(b - c),
            pb = Math.abs(a - c),
            pc = Math.abs(a + b - 2 * c);
          r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default:
          r = v;
      }
      cur[x] = r & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const s = x * bpp;
      const at = (i: number) => cur[s + i * bytesPerSample];
      const o = (y * width + x) * 4;
      if (colour === 0) {
        out[o] = out[o + 1] = out[o + 2] = at(0);
        out[o + 3] = 255;
      } else if (colour === 2) {
        out[o] = at(0);
        out[o + 1] = at(1);
        out[o + 2] = at(2);
        out[o + 3] = 255;
      } else if (colour === 3) {
        const idx = cur[s];
        out[o] = palette?.[idx * 3] ?? 0;
        out[o + 1] = palette?.[idx * 3 + 1] ?? 0;
        out[o + 2] = palette?.[idx * 3 + 2] ?? 0;
        out[o + 3] = alphaTable && idx < alphaTable.length ? alphaTable[idx] : 255;
      } else if (colour === 4) {
        out[o] = out[o + 1] = out[o + 2] = at(0);
        out[o + 3] = at(1);
      } else {
        out[o] = at(0);
        out[o + 1] = at(1);
        out[o + 2] = at(2);
        out[o + 3] = at(3);
      }
    }
    const t = prev;
    prev = cur;
    cur = t;
  }
  return { width, height, data: out };
}

/** The average colour of a part of the image (fractions of its width and height), as #rrggbb. */
export function averageColour(px: Pixels, box = { x: 0, y: 0, w: 1, h: 1 }) {
  const x0 = Math.floor(px.width * box.x),
    y0 = Math.floor(px.height * box.y);
  const x1 = Math.max(x0 + 1, Math.floor(px.width * (box.x + box.w))),
    y1 = Math.max(y0 + 1, Math.floor(px.height * (box.y + box.h)));
  const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 80));
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let y = y0; y < y1; y += step)
    for (let x = x0; x < x1; x += step) {
      const i = (y * px.width + x) * 4;
      r += px.data[i];
      g += px.data[i + 1];
      b += px.data[i + 2];
      n++;
    }
  const hex = (v: number) => Math.round(v / Math.max(1, n)).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, body: Uint8Array) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, "latin1");
  Buffer.from(body).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

/** Encodes RGBA pixels as a PNG (keeps transparency). */
export function encodePng(px: Pixels): Buffer {
  const { width, height, data } = px;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  return Buffer.concat([Buffer.from(SIGNATURE), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", new Uint8Array(0))]);
}
