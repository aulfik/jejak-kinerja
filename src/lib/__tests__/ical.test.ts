import { describe, expect, it } from "vitest";
import { buatKontenIcal, escapeIcal, tambahSatuHari } from "@/lib/ical";

describe("ekspor kalender iCal (.ics)", () => {
  it("meng-escape karakter khusus RFC 5545 dan menghapus karakter kontrol", () => {
    expect(escapeIcal("Rapat; Tim, A\\B\nBaris 2\x07")).toBe("Rapat\\; Tim\\, A\\\\B\\nBaris 2");
    expect(tambahSatuHari("2026-12-31")).toBe("2027-01-01");
  });

  it("membuat berkas VCALENDAR valid dengan CRLF untuk log, cuti, dan hari libur", () => {
    const ics = buatKontenIcal({
      tahun: 2026,
      logs: [
        {
          id: "log-1",
          tanggal: "2026-11-10",
          nama_aktivitas: "Mengajar Statistika Kelas A",
          volume: 1,
          satuan: "Pertemuan",
          rhk_code: "U-1",
          rhk_title: "Pembelajaran Mata Kuliah",
          is_holiday: false,
        },
        {
          id: "log-2",
          tanggal: "2026-11-11",
          nama_aktivitas: "Cuti Tahunan",
          is_holiday: true,
        },
      ],
      libur: [{ tanggal: "2026-12-25", nama: "Hari Raya Natal", jenis: "nasional" }],
      dibuatPada: new Date("2026-11-28T00:00:00Z"),
    });

    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("SUMMARY:[U-1] Mengajar Statistika Kelas A");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261110");
    expect(ics).toContain("DTEND;VALUE=DATE:20261111");
    expect(ics).toContain("SUMMARY:[Cuti] Cuti Tahunan");
    expect(ics).toContain("SUMMARY:[Libur] Hari Raya Natal");
  });
});
