// Read and write PNG tEXt chunks so exported images carry their seed,
// name and full settings — an ArtFlow PNG can be re-opened in the studio.

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Latin-1 safe: escape anything outside printable ASCII. */
function toLatin1(str: string): string {
  return str.replace(/[^\x20-\x7e\n]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

function textChunk(keyword: string, text: string): Uint8Array {
  const kw = toLatin1(keyword).slice(0, 79);
  const body = kw + '\0' + toLatin1(text);
  const data = new Uint8Array(body.length);
  for (let i = 0; i < body.length; i++) data[i] = body.charCodeAt(i) & 0xff;
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set([0x74, 0x45, 0x58, 0x74], 4); // "tEXt"
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

export async function addPngText(blob: Blob, entries: Record<string, string>): Promise<Blob> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  // IHDR is always first: 8-byte signature + (4 len + 4 type + 13 data + 4 crc)
  const insertAt = 8 + 25;
  const chunks = Object.entries(entries).map(([k, v]) => textChunk(k, v));
  const extra = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(buf.length + extra);
  out.set(buf.subarray(0, insertAt), 0);
  let o = insertAt;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  out.set(buf.subarray(insertAt), o);
  return new Blob([out], { type: 'image/png' });
}

export async function readPngText(blob: Blob): Promise<Record<string, string>> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((b, i) => buf[i] === b)) throw new Error('Not a PNG file');
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const out: Record<string, string> = {};
  let p = 8;
  while (p + 8 <= buf.length) {
    const len = view.getUint32(p);
    const type = String.fromCharCode(buf[p + 4], buf[p + 5], buf[p + 6], buf[p + 7]);
    if (type === 'tEXt') {
      const data = buf.subarray(p + 8, p + 8 + len);
      const zero = data.indexOf(0);
      if (zero > 0) {
        let key = '';
        let val = '';
        for (let i = 0; i < zero; i++) key += String.fromCharCode(data[i]);
        for (let i = zero + 1; i < data.length; i++) val += String.fromCharCode(data[i]);
        out[key] = val.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
      }
    }
    if (type === 'IEND') break;
    p += 12 + len;
  }
  return out;
}
