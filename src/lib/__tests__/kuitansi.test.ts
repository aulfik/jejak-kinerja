import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buatKuitansiPdf, sanitasiNamaBerkasKuitansi } from "@/lib/kuitansi";

describe("kuitansi (REAUDIT-29)", () => {
  it("mensanitasi nama berkas kuitansi dari kutip, CRLF, dan karakter tak aman", () => {
    expect(sanitasiNamaBerkasKuitansi('JK/2026/0012"\r\nX-Inject: 1')).toBe("kuitansi-JK-2026-0012X-Inject1.pdf");
    expect(sanitasiNamaBerkasKuitansi("JK/2026/0001")).toBe("kuitansi-JK-2026-0001.pdf");
  });

  it("menghasilkan PDF kuitansi valid untuk metode mayar dengan metadata jejakkinerja", async () => {
    const bytes = await buatKuitansiPdf({
      nomor: "JK/2026/0099",
      tanggal: "2026-12-25T10:00:00.000Z",
      namaPembayar: "Siti Aminah",
      email: "siti@contoh.go.id",
      nip: null,
      paket: "Paket Dasar",
      kredit: 2000,
      nominal: 49000,
      metode: "mayar",
      referensi: "MAYAR:trx-99",
    });
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
