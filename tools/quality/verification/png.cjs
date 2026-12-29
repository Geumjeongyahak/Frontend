/* eslint-disable @typescript-eslint/no-require-imports */
const { inflateSync, deflateSync } = require("node:zlib");

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = table[(value ^ byte) & 255] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type);
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  name.copy(result, 4);
  data.copy(result, 8);
  result.writeUInt32BE(crc(Buffer.concat([name, data])), data.length + 8);
  return result;
}
function paeth(a, b, c) {
  const p = a + b - c;
  const da = Math.abs(p - a),
    db = Math.abs(p - b),
    dc = Math.abs(p - c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}
function decodePng(bytes) {
  if (
    !Buffer.isBuffer(bytes) ||
    bytes.length > 32 * 1024 * 1024 ||
    !bytes.subarray(0, 8).equals(signature)
  )
    throw new Error("Unsupported PNG");
  let width,
    height,
    channels,
    ended = false;
  const compressed = [];
  for (let pos = 8; pos + 12 <= bytes.length; ) {
    const size = bytes.readUInt32BE(pos);
    if (size > bytes.length - pos - 12) throw new Error("Invalid PNG chunk");
    const type = bytes.toString("ascii", pos + 4, pos + 8);
    const data = bytes.subarray(pos + 8, pos + 8 + size);
    if (crc(bytes.subarray(pos + 4, pos + 8 + size)) !== bytes.readUInt32BE(pos + 8 + size))
      throw new Error("Invalid PNG checksum");
    if (type === "IHDR") {
      if (width || size !== 13) throw new Error("Invalid PNG header");
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = data[9] === 2 ? 3 : data[9] === 6 ? 4 : 0;
      if (
        !width ||
        !height ||
        width * height > 16000000 ||
        data[8] !== 8 ||
        !channels ||
        data[10] ||
        data[11] ||
        data[12]
      )
        throw new Error("Unsupported PNG format");
    } else if (type === "IDAT") compressed.push(data);
    else if (type === "IEND") {
      ended = true;
      break;
    }
    pos += size + 12;
  }
  if (!ended || !width || !compressed.length) throw new Error("Incomplete PNG");
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(compressed), { maxOutputLength: (stride + 1) * height });
  if (raw.length !== (stride + 1) * height) throw new Error("Invalid PNG data length");
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw new Error("Invalid PNG filter");
    for (let x = 0; x < stride; x++) {
      const offset = y * stride + x;
      const a = x >= channels ? pixels[offset - channels] : 0;
      const b = y ? pixels[offset - stride] : 0;
      const c = y && x >= channels ? pixels[offset - stride - channels] : 0;
      const predict =
        filter === 0
          ? 0
          : filter === 1
            ? a
            : filter === 2
              ? b
              : filter === 3
                ? Math.floor((a + b) / 2)
                : paeth(a, b, c);
      pixels[offset] = (raw[y * (stride + 1) + 1 + x] + predict) & 255;
    }
  }
  return { width, height, channels, pixels };
}
function encodePng(width, height, rgba) {
  if (rgba.length !== width * height * 4) throw new Error("Invalid pixel length");
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++)
    rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    signature,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
function diffPng(before, after) {
  const a = decodePng(before),
    b = decodePng(after);
  if (a.width !== b.width || a.height !== b.height) throw new Error("Image dimensions differ");
  const out = Buffer.alloc(a.width * a.height * 4);
  let changed = 0;
  for (let i = 0; i < a.width * a.height; i++) {
    const ai = i * a.channels,
      bi = i * b.channels,
      oi = i * 4;
    const differs = [0, 1, 2, 3].some(
      (c) =>
        (c === 3 && a.channels === 3 ? 255 : a.pixels[ai + c]) !==
        (c === 3 && b.channels === 3 ? 255 : b.pixels[bi + c]),
    );
    if (differs) changed++;
    const gray = Math.round((a.pixels[ai] + a.pixels[ai + 1] + a.pixels[ai + 2]) / 3);
    out[oi] = differs ? 255 : gray;
    out[oi + 1] = differs ? 0 : gray;
    out[oi + 2] = differs ? 0 : gray;
    out[oi + 3] = 255;
  }
  return {
    width: a.width,
    height: a.height,
    changed,
    total: a.width * a.height,
    png: encodePng(a.width, a.height, out),
  };
}
module.exports = { decodePng, encodePng, diffPng };
