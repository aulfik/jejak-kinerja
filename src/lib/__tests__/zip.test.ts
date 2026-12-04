import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { buatArsipZip } from "@/lib/zip";

describe("buatArsipZip", () => {
  it("menghasilkan arsip PKZIP valid yang dapat didekompresi persis sama", () => {
    const teksPanjang = "Catatan kinerja dosen ASN: ".repeat(20);
    const teksPendek = "OK";
    const zip = buatArsipZip([
      { nama: "catatan/log.txt", isi: teksPanjang },
      { nama: "pendek.txt", isi: teksPendek },
    ]);

    // Magic header PK\x03\x04
    expect(zip.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    // End of Central Directory PK\x05\x06 di 22 byte terakhir
    expect(zip.subarray(zip.length - 22, zip.length - 18)).toEqual(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    expect(zip.readUInt16LE(zip.length - 14)).toBe(2);

    // Ekstrak entri pertama (deflate) dan verifikasi isinya.
    const lenNama1 = zip.readUInt16LE(26);
    const lenComp1 = zip.readUInt32LE(18);
    const metode1 = zip.readUInt16LE(8);
    expect(metode1).toBe(8);
    expect(zip.subarray(30, 30 + lenNama1).toString("utf8")).toBe("catatan/log.txt");
    const isi1 = zlib.inflateRawSync(zip.subarray(30 + lenNama1, 30 + lenNama1 + lenComp1));
    expect(isi1.toString("utf8")).toBe(teksPanjang);
  });

  it("menetralkan path traversal (..) dan backslash pada nama entri ZIP", () => {
    const zip = buatArsipZip([{ nama: "../../etc\\passwd", isi: "aman" }]);
    const lenNama = zip.readUInt16LE(26);
    const nama = zip.subarray(30, 30 + lenNama).toString("utf8");
    expect(nama).toBe("etc/passwd");
    expect(nama).not.toContain("..");
  });
});
