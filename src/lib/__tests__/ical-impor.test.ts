import { describe, expect, it } from "vitest";
import { susunCeritaDariAcara, uraiIcal } from "@/lib/ical-impor";

describe("impor kalender .ics (RFC 5545)", () => {
  it("mengurai VEVENT DATE, UTC+7, line unfolding, dan unescape karakter", () => {
    const sample = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:ev-1",
      "DTSTART:20261201T013000Z",
      "DTEND:20261201T030000Z",
      "SUMMARY:Rapat Koordinasi\\, Evaluasi",
      "  setengah tahun",
      "LOCATION:Ruang Rapat Lantai 2",
      "DESCRIPTION:Membahas progres\\n target triwulan",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:ev-2",
      "DTSTART;VALUE=DATE:20261210",
      "SUMMARY:Seminar Nasional Mendatang",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const hasil = uraiIcal(sample, "2026-12-02");
    expect(hasil).toHaveLength(2);
    expect(hasil[0].uid).toBe("ev-2");
    expect(hasil[0].sudahLewat).toBe(false);

    expect(hasil[1].uid).toBe("ev-1");
    expect(hasil[1].tanggal).toBe("2026-12-01");
    expect(hasil[1].jamMulai).toBe("08:30");
    expect(hasil[1].jamSelesai).toBe("10:00");
    expect(hasil[1].judul).toBe("Rapat Koordinasi, Evaluasi setengah tahun");
    expect(hasil[1].lokasi).toBe("Ruang Rapat Lantai 2");
    expect(hasil[1].sudahLewat).toBe(true);
  });

  it("menyusun cerita terstruktur maksimal 10 acara tanpa mengarang bukti", () => {
    const cerita = susunCeritaDariAcara([
      {
        uid: "1",
        tanggal: "2026-12-01",
        jamMulai: "09:00",
        jamSelesai: "11:00",
        judul: "Rapat Tim Akreditasi",
        deskripsi: "Review borang",
        lokasi: "Ruang 301",
        sudahLewat: true,
      },
    ]);

    expect(cerita).toContain("Pada 2026-12-01 (09:00-11:00): Rapat Tim Akreditasi di Ruang 301");
    expect(cerita).toContain("jangan mengarang bukti dokumen");
    expect(susunCeritaDariAcara([])).toBe("");
  });

  it("mengabaikan blok VALARM, melakukan unescape single-pass, dan mengonversi TZID non-UTC ke WIB", () => {
    const sample = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:ev-tz-1",
      "DTSTART;TZID=Asia/Makassar:20261201T100000",
      "DTEND;TZID=Asia/Makassar:20261201T120000",
      "SUMMARY:Kuliah Umum \\\\n Sesi 1",
      "DESCRIPTION:Materi utama\\, bukan reminder",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "SUMMARY:Pengingat 15 menit",
      "DESCRIPTION:This is an event reminder",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const hasil = uraiIcal(sample, "2026-12-02");
    expect(hasil).toHaveLength(1);
    expect(hasil[0].judul).toBe("Kuliah Umum \\n Sesi 1");
    expect(hasil[0].deskripsi).toBe("Materi utama, bukan reminder");
    // 10:00 WITA (UTC+8) = 09:00 WIB (UTC+7)
    expect(hasil[0].jamMulai).toBe("09:00");
    expect(hasil[0].jamSelesai).toBe("11:00");
  });
});
