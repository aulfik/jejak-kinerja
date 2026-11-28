import { describe, expect, it } from "vitest";
import { SkemaCatatPembayaran, SkemaKoreksiKredit, bersihkanCariAdmin } from "@/lib/admin";

describe("validasi admin", () => {
  it("memvalidasi payload catat pembayaran", () => {
    const ok = SkemaCatatPembayaran.safeParse({
      email: "  dosen@kampus.ac.id ",
      paket: "Paket Dasar",
      kredit: "2000",
      nominal: 49000,
      metode: "qris",
      referensi: "  QR-01 ",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("dosen@kampus.ac.id");
      expect(ok.data.kredit).toBe(2000);
      expect(ok.data.referensi).toBe("QR-01");
    }

    expect(
      SkemaCatatPembayaran.safeParse({ email: "bukan-email", paket: "A", kredit: 0, nominal: -1 }).success,
    ).toBe(false);
  });

  it("memvalidasi koreksi kredit dan menolak jumlah nol atau keterangan singkat", () => {
    expect(
      SkemaKoreksiKredit.safeParse({ email: "a@b.test", jumlah: 0, keterangan: "tes" }).success,
    ).toBe(false);
    expect(
      SkemaKoreksiKredit.safeParse({ email: "a@b.test", jumlah: -50, keterangan: "x" }).success,
    ).toBe(false);
    expect(
      SkemaKoreksiKredit.safeParse({ email: "a@b.test", jumlah: 150, keterangan: "Refund impor gagal" }).success,
    ).toBe(true);
  });

  it("membersihkan kata kunci pencarian admin", () => {
    expect(bersihkanCariAdmin("  budi\n\tsantoso  ")).toBe("budi santoso");
    expect(bersihkanCariAdmin("a".repeat(120))).toHaveLength(80);
  });
});
