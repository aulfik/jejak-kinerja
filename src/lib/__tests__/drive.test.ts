import { describe, expect, it } from "vitest";
import {
  bangunUrlBerkasDrive,
  bangunUrlFolderDrive,
  buatMultipartDrive,
  ekstrakIdDrive,
  escapeKueriDrive,
  rapikanTujuanOauthDrive,
  susunRencanaFolderDrive,
} from "../drive";

describe("pembantu Google Drive", () => {
  it("mengekstrak ID folder dan berkas dari URL Drive yang sah", () => {
    expect(ekstrakIdDrive("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing")).toBe(
      "1AbCdEfGhIjKlMnOpQrStUvWxYz",
    );
    expect(ekstrakIdDrive("https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQrSt")).toBe(
      "1AbCdEfGhIjKlMnOpQrSt",
    );
    expect(ekstrakIdDrive("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view")).toBe(
      "1AbCdEfGhIjKlMnOpQrStUvWxYz",
    );
    expect(ekstrakIdDrive("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrSt")).toBe("1AbCdEfGhIjKlMnOpQrSt");
  });

  it("menolak host asing atau string bukan URL saat mengekstrak ID Drive", () => {
    expect(ekstrakIdDrive("https://example.com/drive/folders/1AbCdEfGhIjKlMnOp")).toBeNull();
    expect(ekstrakIdDrive("bukan-url")).toBeNull();
    expect(ekstrakIdDrive("")).toBeNull();
  });

  it("menyusun rencana folder tahunan + sub RHK secara aman", () => {
    expect(susunRencanaFolderDrive(2026, "U-1")).toEqual({
      namaInduk: "Jejak Kinerja 2026",
      namaSub: "U-1",
    });
    expect(susunRencanaFolderDrive(2027, "U/1\nTes")).toEqual({
      namaInduk: "Jejak Kinerja 2027",
      namaSub: "U 1 Tes",
    });
  });

  it("mengamankan karakter khusus dalam kueri Drive dan tujuan OAuth", () => {
    expect(escapeKueriDrive("RHK 'U-1' \\ tes")).toBe("RHK \\'U-1\\' \\\\ tes");
    expect(rapikanTujuanOauthDrive("/integrasi")).toBe("/integrasi");
    expect(rapikanTujuanOauthDrive("/catat")).toBe("/catat");
    expect(rapikanTujuanOauthDrive("https://evil.example")).toBe("/integrasi");
    expect(rapikanTujuanOauthDrive("//evil.example")).toBe("/integrasi");
  });

  it("menyusun URL standar dan payload multipart/related yang valid", () => {
    expect(bangunUrlFolderDrive("abc_1234567890")).toBe("https://drive.google.com/drive/folders/abc_1234567890");
    expect(bangunUrlBerkasDrive("file_1234567890")).toBe("https://drive.google.com/file/d/file_1234567890/view");

    const buf = buatMultipartDrive({ name: "bukti.pdf" }, "application/pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46]), "batas123");
    const teks = buf.toString("utf8");
    expect(teks).toContain("--batas123");
    expect(teks).toContain('{"name":"bukti.pdf"}');
    expect(teks).toContain("Content-Type: application/pdf");
    expect(teks).toContain("%PDF");
    expect(teks).toContain("--batas123--");
  });
});
