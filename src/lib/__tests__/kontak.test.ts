import { afterEach, describe, expect, it } from "vitest";
import {
  bacaEmailKontak,
  bacaKontakAdmin,
  bersihkanEmailKontak,
  bersihkanHandleTelegram,
  bersihkanNomorWa,
  buatTombolKontakHero,
  daftarLabelKanalAktif,
  EMAIL_KONTAK_BAWAAN,
  tautanBeliEmail,
  tautanEmail,
  tautanTelegram,
  tautanWa,
} from "@/lib/kontak";

describe("kontak admin", () => {
  const envAsli = {
    tg: process.env.NEXT_PUBLIC_TELEGRAM_ADMIN,
    wa: process.env.NEXT_PUBLIC_WA_ADMIN,
    email: process.env.NEXT_PUBLIC_EMAIL_KONTAK,
  };

  afterEach(() => {
    if (envAsli.tg === undefined) delete process.env.NEXT_PUBLIC_TELEGRAM_ADMIN;
    else process.env.NEXT_PUBLIC_TELEGRAM_ADMIN = envAsli.tg;
    if (envAsli.wa === undefined) delete process.env.NEXT_PUBLIC_WA_ADMIN;
    else process.env.NEXT_PUBLIC_WA_ADMIN = envAsli.wa;
    if (envAsli.email === undefined) delete process.env.NEXT_PUBLIC_EMAIL_KONTAK;
    else process.env.NEXT_PUBLIC_EMAIL_KONTAK = envAsli.email;
  });

  it("menormalkan nomor WhatsApp Bisnis dan menyusun tautan", () => {
    expect(bersihkanNomorWa("+62 812-3456-7890")).toBe("6281234567890");
    expect(bersihkanNomorWa("123")).toBeNull();
    expect(bersihkanNomorWa(null)).toBeNull();
    expect(tautanWa("6281234567890")).toBe("https://wa.me/6281234567890");
    expect(tautanWa("6281234567890", "Halo CS")).toBe("https://wa.me/6281234567890?text=Halo%20CS");
  });

  it("menormalkan username CS Telegram dan menyusun tautan", () => {
    expect(bersihkanHandleTelegram("@cs_jejak")).toBe("cs_jejak");
    expect(bersihkanHandleTelegram("https://t.me/cs_jejak?start=1")).toBe("cs_jejak");
    expect(bersihkanHandleTelegram("bad user!")).toBeNull();
    expect(bersihkanHandleTelegram("")).toBeNull();
    expect(tautanTelegram("@cs_jejak")).toBe("https://t.me/cs_jejak");
    expect(tautanTelegram("cs_jejak", "Beli Paket")).toBe("https://t.me/cs_jejak?text=Beli%20Paket");
  });

  it("membaca variabel env admin", () => {
    process.env.NEXT_PUBLIC_TELEGRAM_ADMIN = "@admin_jk";
    process.env.NEXT_PUBLIC_WA_ADMIN = "628111222333";
    expect(bacaKontakAdmin()).toEqual({
      telegram: "admin_jk",
      wa: "628111222333",
    });
  });

  it("menormalkan email kontak, membaca env, dan menyusun tautan mailto", () => {
    expect(bersihkanEmailKontak(" halo@jejakkinerja.id ")).toBe("halo@jejakkinerja.id");
    expect(bersihkanEmailKontak("off")).toBeNull();
    expect(bersihkanEmailKontak("-")).toBeNull();
    expect(bersihkanEmailKontak("bukan-email")).toBeNull();

    delete process.env.NEXT_PUBLIC_EMAIL_KONTAK;
    expect(bacaEmailKontak()).toBe(EMAIL_KONTAK_BAWAAN);

    process.env.NEXT_PUBLIC_EMAIL_KONTAK = "cs@contoh.go.id";
    expect(bacaEmailKontak()).toBe("cs@contoh.go.id");

    process.env.NEXT_PUBLIC_EMAIL_KONTAK = "off";
    expect(bacaEmailKontak()).toBeNull();

    expect(tautanEmail("halo@jejakkinerja.id")).toBe("mailto:halo@jejakkinerja.id");
    expect(tautanEmail("halo@jejakkinerja.id", "Tanya", "Isi pesan")).toBe(
      "mailto:halo@jejakkinerja.id?subject=Tanya&body=Isi%20pesan",
    );
    expect(tautanBeliEmail("halo@jejakkinerja.id", "Paket Dasar")).toContain(
      "mailto:halo@jejakkinerja.id?subject=Pembelian%20Paket%20Kredit%20Jejak%20Kinerja",
    );
    expect(daftarLabelKanalAktif({ telegram: null, wa: null, email: "halo@jejakkinerja.id" })).toEqual([
      "email resmi (halo@jejakkinerja.id)",
    ]);
    expect(daftarLabelKanalAktif({ telegram: "@cs_jk", wa: "628111222333", email: "halo@jejakkinerja.id" })).toEqual([
      "CS Telegram",
      "WhatsApp Bisnis",
      "email resmi (halo@jejakkinerja.id)",
    ]);
  });
});

describe("buatTombolKontakHero", () => {
  it("mengembalikan fallback ke /kontak saat telegram dan wa keduanya null", () => {
    const hasil = buatTombolKontakHero({ linkTelegram: null, linkWa: null });
    expect(hasil).toHaveLength(1);
    expect(hasil[0]).toEqual({
      label: "Hubungi kami",
      href: "/kontak",
      eksternal: false,
      ikon: "kontak",
    });
  });

  it("mengembalikan hanya telegram saat hanya telegram tersedia", () => {
    const hasil = buatTombolKontakHero({
      linkTelegram: "https://t.me/jejakkinerja",
      linkWa: null,
    });
    expect(hasil).toHaveLength(1);
    expect(hasil[0]).toEqual({
      label: "CS Telegram",
      href: "https://t.me/jejakkinerja",
      eksternal: true,
      ikon: "telegram",
    });
  });

  it("mengembalikan hanya wa saat hanya wa tersedia", () => {
    const hasil = buatTombolKontakHero({
      linkTelegram: null,
      linkWa: "https://wa.me/6281234567890",
    });
    expect(hasil).toHaveLength(1);
    expect(hasil[0]).toEqual({
      label: "CS WhatsApp Bisnis",
      href: "https://wa.me/6281234567890",
      eksternal: true,
      ikon: "wa",
    });
  });

  it("mengembalikan telegram dan wa saat keduanya tersedia", () => {
    const hasil = buatTombolKontakHero({
      linkTelegram: "https://t.me/jejakkinerja",
      linkWa: "https://wa.me/6281234567890",
    });
    expect(hasil).toHaveLength(2);
    expect(hasil[0].ikon).toBe("telegram");
    expect(hasil[1].ikon).toBe("wa");
    expect(hasil.find((t) => t.ikon === "kontak")).toBeUndefined();
  });

  it("tidak menambahkan fallback jika minimal satu kanal ada", () => {
    const hasil = buatTombolKontakHero({
      linkTelegram: "https://t.me/jejakkinerja",
      linkWa: null,
    });
    expect(hasil.find((t) => t.ikon === "kontak")).toBeUndefined();
  });
});
