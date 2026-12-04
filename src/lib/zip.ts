import zlib from "node:zlib";

export interface BerkasZip {
  nama: string;
  isi: Buffer | Uint8Array | string;
}

const TABEL_CRC32 = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function hitungCrc32(data: Buffer): number {
  if (typeof zlib.crc32 === "function") return zlib.crc32(data) >>> 0;
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = TABEL_CRC32[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function waktuDos(tgl: Date): { jam: number; tanggal: number } {
  const tahun = Math.max(1980, tgl.getFullYear());
  const jam = ((tgl.getHours() & 0x1f) << 11) | ((tgl.getMinutes() & 0x3f) << 5) | ((tgl.getSeconds() >> 1) & 0x1f);
  const tanggal = (((tahun - 1980) & 0x7f) << 9) | (((tgl.getMonth() + 1) & 0xf) << 5) | (tgl.getDate() & 0x1f);
  return { jam, tanggal };
}

function normalisasiNamaEntriZip(raw: string): string {
  const bersih = raw
    .replace(/\\/g, "/")
    .replace(/[\x00-\x1f\x7f]/g, "")
    .split("/")
    .filter((seg) => seg !== "" && seg !== "." && seg !== "..")
    .join("/");
  return bersih || "berkas.txt";
}

/**
 * Bangun arsip ZIP standar (PKZIP 2.0, deflate + UTF-8 filename flag) tanpa dependensi eksternal.
 */
export function buatArsipZip(berkas: readonly BerkasZip[], waktu: Date = new Date()): Buffer {
  const { jam, tanggal } = waktuDos(waktu);
  const lokalBagian: Buffer[] = [];
  const direktoriBagian: Buffer[] = [];
  let offset = 0;

  for (const b of berkas) {
    const namaBuf = Buffer.from(normalisasiNamaEntriZip(b.nama), "utf8");
    const mentah = typeof b.isi === "string" ? Buffer.from(b.isi, "utf8") : Buffer.from(b.isi);
    const terkompres = zlib.deflateRawSync(mentah);
    const pakaiDeflate = terkompres.length < mentah.length;
    const data = pakaiDeflate ? terkompres : mentah;
    const metode = pakaiDeflate ? 8 : 0;
    const crc = hitungCrc32(mentah);

    // Local file header (30 bytes + filename)
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); // version needed: 2.0
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(metode, 8);
    lh.writeUInt16LE(jam, 10);
    lh.writeUInt16LE(tanggal, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18);
    lh.writeUInt32LE(mentah.length, 22);
    lh.writeUInt16LE(namaBuf.length, 26);
    lh.writeUInt16LE(0, 28);

    // Central directory header (46 bytes + filename)
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4); // version made by
    ch.writeUInt16LE(20, 6); // version needed
    ch.writeUInt16LE(0x0800, 8); // UTF-8
    ch.writeUInt16LE(metode, 10);
    ch.writeUInt16LE(jam, 12);
    ch.writeUInt16LE(tanggal, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(data.length, 20);
    ch.writeUInt32LE(mentah.length, 24);
    ch.writeUInt16LE(namaBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);

    lokalBagian.push(lh, namaBuf, data);
    direktoriBagian.push(ch, namaBuf);
    offset += lh.length + namaBuf.length + data.length;
  }

  const ukuranDirektori = direktoriBagian.reduce((n, buf) => n + buf.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(berkas.length, 8);
  eocd.writeUInt16LE(berkas.length, 10);
  eocd.writeUInt32LE(ukuranDirektori, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...lokalBagian, ...direktoriBagian, eocd]);
}
