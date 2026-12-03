import { deflateSync, inflateSync } from "node:zlib";

/**
 * A small PDF writer for the clinic's letters and prescriptions: A4 pages of text in Helvetica, with
 * an optional signature image. It never swaps or drops a character: one it cannot print is refused,
 * because a changed name or dose on a medical document is worse than no document.
 */

const PAGE = { width: 595.28, height: 841.89, margin: 56 };
const TEXT_WIDTH = PAGE.width - PAGE.margin * 2;
/** The widest or tallest picture taken: a signature is far smaller. */
const MAX_SIDE = 2000;

// Helvetica and Helvetica-Bold widths for characters 32 to 126, in thousandths of the font size.
const REGULAR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

// The characters Windows-1252 places between 128 and 159.
const SPECIAL: Record<string, number> = { "€": 128, "‚": 130, "ƒ": 131, "„": 132, "…": 133, "†": 134, "‡": 135, "ˆ": 136, "‰": 137, "Š": 138, "‹": 139, "Œ": 140, "Ž": 142, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "˜": 152, "™": 153, "š": 154, "›": 155, "œ": 156, "ž": 158, "Ÿ": 159 };
// Spellings with exactly the same meaning.
const SAME: Record<string, string> = { "\t": "    ", "μ": "µ", "≥": ">=", "≤": "<=", "→": "->", "−": "-", "‐": "-", "‑": "-", " ": " ", " ": " " };

export class UnprintableCharacter extends Error {
  constructor(readonly character: string) {
    super(`The character "${character}" cannot be printed in the PDF. Please replace it.`);
  }
}

function encode(text: string): number[] {
  const out: number[] = [];
  for (const raw of text.normalize("NFC")) {
    for (const ch of SAME[raw] ?? raw) {
      const code = ch.codePointAt(0) ?? 0;
      if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) out.push(code);
      else if (ch in SPECIAL) out.push(SPECIAL[ch]);
      else throw new UnprintableCharacter(ch);
    }
  }
  return out;
}

function widthOf(bytes: number[], bold: boolean, size: number): number {
  const table = bold ? BOLD : REGULAR;
  return (bytes.reduce((sum, b) => sum + (table[b - 32] ?? 611), 0) * size) / 1000;
}

/** Breaks one paragraph into lines that fit; a word longer than a line is cut. */
function wrap(text: string, bold: boolean, size: number): number[][] {
  const space = encode(" ");
  const lines: number[][] = [];
  let line: number[] = [];
  for (const word of text.split(" ")) {
    let bytes = encode(word);
    const joined = line.length ? [...line, ...space, ...bytes] : bytes;
    if (widthOf(joined, bold, size) <= TEXT_WIDTH) {
      line = joined;
      continue;
    }
    if (line.length) lines.push(line);
    // Cut in one pass, adding widths as it goes, so a very long word costs no more than its length.
    let start = 0;
    let used = 0;
    for (let i = 0; i < bytes.length; i++) {
      const width = widthOf([bytes[i]], bold, size);
      if (used + width > TEXT_WIDTH && i > start) {
        lines.push(bytes.slice(start, i));
        start = i;
        used = 0;
      }
      used += width;
    }
    bytes = bytes.slice(start);
    line = bytes;
  }
  lines.push(line);
  return lines;
}

type Picture = { width: number; height: number; colours: "/DeviceRGB" | "/DeviceGray"; filter: "/DCTDecode" | "/FlateDecode"; data: Buffer };

function readJpeg(data: Buffer): Picture {
  let at = 2;
  while (at + 9 < data.length) {
    if (data[at] !== 0xff) break;
    const marker = data[at + 1];
    const length = data.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      const parts = data[at + 9];
      if (parts !== 1 && parts !== 3) break;
      if (data.readUInt16BE(at + 5) > MAX_SIDE || data.readUInt16BE(at + 7) > MAX_SIDE) break;
      return { height: data.readUInt16BE(at + 5), width: data.readUInt16BE(at + 7), colours: parts === 1 ? "/DeviceGray" : "/DeviceRGB", filter: "/DCTDecode", data };
    }
    at += 2 + length;
  }
  throw new Error("unreadable JPEG");
}

/** An eight-bit, non-interlaced PNG, laid onto white. */
function readPng(data: Buffer): Picture {
  let at = 8;
  let width = 0, height = 0, type = -1;
  let palette: Buffer | null = null, alphas: Buffer | null = null;
  const packed: Buffer[] = [];
  while (at + 8 <= data.length) {
    const length = data.readUInt32BE(at);
    const name = data.toString("latin1", at + 4, at + 8);
    const body = data.subarray(at + 8, at + 8 + length);
    if (name === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      type = body[9];
      if (body[8] !== 8 || body[12] !== 0 || width > MAX_SIDE || height > MAX_SIDE) throw new Error("unsupported PNG");
    } else if (name === "PLTE") palette = body;
    else if (name === "tRNS") alphas = body;
    else if (name === "IDAT") packed.push(body);
    else if (name === "IEND") break;
    at += 12 + length;
  }
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[type];
  if (!channels || !width || !height || (type === 3 && !palette)) throw new Error("unsupported PNG");
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(packed), { maxOutputLength: (stride + 1) * height });
  if (raw.length < (stride + 1) * height) throw new Error("unreadable PNG");
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0;
      const corner = y && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      const p = left + up - corner;
      const paeth = Math.abs(p - left) <= Math.abs(p - up) && Math.abs(p - left) <= Math.abs(p - corner) ? left : Math.abs(p - up) <= Math.abs(p - corner) ? up : corner;
      const add = filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : filter === 4 ? paeth : 0;
      pixels[y * stride + x] = (value + add) & 255;
    }
  }
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels;
    let r: number, g: number, b: number, a = 255;
    if (type === 3) {
      const n = pixels[s];
      [r, g, b] = [palette![n * 3], palette![n * 3 + 1], palette![n * 3 + 2]];
      a = alphas?.[n] ?? 255;
    } else if (type === 0 || type === 4) {
      r = g = b = pixels[s];
      if (type === 4) a = pixels[s + 1];
    } else {
      [r, g, b] = [pixels[s], pixels[s + 1], pixels[s + 2]];
      if (type === 6) a = pixels[s + 3];
    }
    const onWhite = (c: number) => Math.round((c * a + 255 * (255 - a)) / 255);
    rgb.set([onWhite(r), onWhite(g), onWhite(b)], i * 3);
  }
  return { width, height, colours: "/DeviceRGB", filter: "/FlateDecode", data: deflateSync(rgb) };
}

/** A PNG or JPEG, or null for anything this writer cannot place. */
export function readPicture(bytes: Uint8Array): Picture | null {
  const data = Buffer.from(bytes);
  try {
    if (data.length > 8 && data.readUInt32BE(0) === 0x89504e47) return readPng(data);
    if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) return readJpeg(data);
  } catch {
    return null;
  }
  return null;
}

export type Block =
  | { text: string; bold?: boolean; size?: number; gap?: number; keepWithNext?: boolean }
  | { picture: Picture; maxWidth: number; maxHeight: number; gap?: number };

/** Lays the blocks out on as many pages as they need, with the footer and page number on each. */
export function buildPdf(blocks: Block[], options: { title: string; footer: string[] }): Buffer {
  const pages: string[][] = [[]];
  const pictures: Picture[] = [];
  const bottom = PAGE.margin + 14 + options.footer.length * 11;
  let y = PAGE.height - PAGE.margin;
  const newPage = () => {
    pages.push([]);
    y = PAGE.height - PAGE.margin;
  };
  const show = (page: string[], bytes: number[], bold: boolean, size: number, atY: number) => {
    const hex = Buffer.from(bytes).toString("hex");
    page.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${PAGE.margin} ${atY.toFixed(2)} Td <${hex}> Tj ET`);
  };
  for (const block of blocks) {
    y -= block.gap ?? 0;
    if ("picture" in block) {
      const scale = Math.min(block.maxWidth / block.picture.width, block.maxHeight / block.picture.height);
      const w = block.picture.width * scale, h = block.picture.height * scale;
      if (y - h < bottom) newPage();
      y -= h;
      pictures.push(block.picture);
      pages[pages.length - 1].push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${PAGE.margin} ${y.toFixed(2)} cm /Im${pictures.length} Do Q`);
      continue;
    }
    const size = block.size ?? 10.5;
    const step = size * 1.45;
    const lines = block.text.split("\n").flatMap((paragraph) => wrap(paragraph, Boolean(block.bold), size));
    // A heading is not left alone at the foot of a page.
    if (block.keepWithNext && y - step * (lines.length + 2) < bottom) newPage();
    for (const line of lines) {
      if (y - step < bottom) newPage();
      y -= step;
      if (line.length) show(pages[pages.length - 1], line, Boolean(block.bold), size, y);
    }
  }
  pages.forEach((page, index) => {
    [...options.footer, `Page ${index + 1} of ${pages.length}`].reverse().forEach((line, i) => show(page, encode(line), false, 8, PAGE.margin - 8 + i * 11));
  });

  // Objects: 1 catalogue, 2 page list, 3 and 4 fonts, 5 information, then pictures, then each page and its content.
  const objects: Buffer[] = [];
  const text = (s: string) => Buffer.from(s, "latin1");
  const stream = (dictionary: string, data: Buffer) => Buffer.concat([text(`<< ${dictionary} /Length ${data.length} >>\nstream\n`), data, text("\nendstream")]);
  const firstPicture = 6;
  const firstPage = firstPicture + pictures.length;
  objects.push(text("<< /Type /Catalog /Pages 2 0 R >>"));
  objects.push(text(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${firstPage + i * 2} 0 R`).join(" ")}] >>`));
  objects.push(text("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
  objects.push(text("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"));
  objects.push(text(`<< /Title <${Buffer.from(encode(options.title)).toString("hex")}> /Producer (Clinic Hub) >>`));
  for (const p of pictures) objects.push(stream(`/Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace ${p.colours} /BitsPerComponent 8 /Filter ${p.filter}`, p.data));
  const images = pictures.map((_, i) => `/Im${i + 1} ${firstPicture + i} 0 R`).join(" ");
  pages.forEach((page, i) => {
    objects.push(text(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${images} >> >> /Contents ${firstPage + i * 2 + 1} 0 R >>`));
    objects.push(stream("/Filter /FlateDecode", deflateSync(text(page.join("\n")))));
  });

  const parts: Buffer[] = [text("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
  const offsets: number[] = [];
  let length = parts[0].length;
  objects.forEach((body, i) => {
    const object = Buffer.concat([text(`${i + 1} 0 obj\n`), body, text("\nendobj\n")]);
    offsets.push(length);
    length += object.length;
    parts.push(object);
  });
  parts.push(text(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return Buffer.concat(parts);
}
