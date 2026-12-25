import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bacaUtm,
  bersihkanEventPostHog,
  catat,
  pasangPengirimAnalitik,
  type PropertiBersih,
} from "../analitik";

afterEach(() => {
  pasangPengirimAnalitik(null);
});

describe("catat", () => {
  it("tidak melakukan apa pun tanpa pengirim (no-op)", () => {
    expect(() => catat("demo_dibuka", { utm_source: "linkedin" })).not.toThrow();
  });

  it("mengirim event dan properti bersih ke pengirim", () => {
    const kirim = vi.fn();
    pasangPengirimAnalitik(kirim);
    catat("log_dibuat", { hari_libur: false, jumlah: 2 });
    expect(kirim).toHaveBeenCalledWith("log_dibuat", { hari_libur: false, jumlah: 2 });
  });

  it("membuang properti berkunci sensitif (PII & kredensial)", () => {
    const kirim = vi.fn();
    pasangPengirimAnalitik(kirim);
    catat("daftar_berhasil", {
      metode: "email",
      email: "dosen@untan.ac.id",
      nama: "Aulia",
      namaPengguna: "Aulia",
      nip: "198001012005011001",
      nik: "6171010101900001",
      npwp: "01.234.567.8-901.000",
      telepon: "081234567890",
      noHp: "081234567890",
      token: "rahasia",
      password: "rahasia",
      alamat: "Pontianak",
      authorization: "Bearer abc",
    });
    expect(kirim).toHaveBeenCalledWith("daftar_berhasil", { metode: "email" });
  });

  it("menyamarkan PII di dalam nilai teks", () => {
    const kirim = vi.fn();
    pasangPengirimAnalitik(kirim);
    catat("rencana_skp_diimpor", {
      catatan: "NIP 198001012005011001 email dosen@untan.ac.id hp 081234567890",
    });
    const [, props] = kirim.mock.calls[0] as [string, PropertiBersih];
    expect(props.catatan).not.toContain("198001012005011001");
    expect(props.catatan).not.toContain("dosen@untan.ac.id");
    expect(props.catatan).not.toContain("081234567890");
    expect(props.catatan).toContain("DIREDAKSI");
  });

  it("membatasi panjang nilai teks agar payload tetap kecil", () => {
    const kirim = vi.fn();
    pasangPengirimAnalitik(kirim);
    catat("demo_dibuka", { utm_campaign: "a".repeat(500) });
    const [, props] = kirim.mock.calls[0] as [string, PropertiBersih];
    expect(String(props.utm_campaign).length).toBeLessThanOrEqual(200);
  });

  it("membuang nilai null/undefined dan angka tidak valid", () => {
    const kirim = vi.fn();
    pasangPengirimAnalitik(kirim);
    catat("pembayaran_sukses", { paket: "Hemat", kredit: Number.NaN, catatan: undefined, lain: null });
    expect(kirim).toHaveBeenCalledWith("pembayaran_sukses", { paket: "Hemat" });
  });

  it("tidak melempar galat saat pengirim gagal", () => {
    pasangPengirimAnalitik(() => {
      throw new Error("jaringan putus");
    });
    expect(() => catat("demo_dibuka")).not.toThrow();
  });
});

describe("bacaUtm", () => {
  it("mengambil utm_source, utm_medium, dan utm_campaign dari query string", () => {
    expect(
      bacaUtm("?utm_source=linkedin&utm_medium=social&utm_campaign=peluncuran&lain=bar"),
    ).toEqual({
      utm_source: "linkedin",
      utm_medium: "social",
      utm_campaign: "peluncuran",
    });
  });

  it("menerima query string tanpa tanda tanya dan mengabaikan kunci lain", () => {
    expect(bacaUtm("utm_source=instagram&email=dosen@untan.ac.id")).toEqual({
      utm_source: "instagram",
    });
  });

  it("menyamarkan PII yang menyelip di nilai UTM", () => {
    const hasil = bacaUtm("?utm_campaign=dosen@untan.ac.id");
    expect(hasil.utm_campaign).not.toContain("dosen@untan.ac.id");
  });

  it("mengembalikan objek kosong tanpa query", () => {
    expect(bacaUtm("")).toEqual({});
  });
});

describe("bersihkanEventPostHog", () => {
  it("membuang query non-UTM dari URL dan referrer", () => {
    const hasil = bersihkanEventPostHog({
      properties: {
        $current_url:
          "https://jejakkinerja.id/masuk?email=dosen@untan.ac.id&utm_source=linkedin&code=abc123",
        $referrer: "https://google.com/search?q=jejak+kinerja",
      },
    });
    expect(hasil.properties?.$current_url).toBe("https://jejakkinerja.id/masuk?utm_source=linkedin");
    expect(hasil.properties?.$referrer).toBe("https://google.com/search");
  });

  it("membuang $el_text, $elements, $elements_chain, dan attr__* agar teks bebas SKP tidak bocor", () => {
    const hasil = bersihkanEventPostHog({
      properties: {
        halaman: "/log",
        $el_text: "Rapat rahasia penyusunan Renstra Prodi",
        $elements: [{ text: "NIP 198001012005011001", attr_class: "btn-primary" }],
        $elements_chain: 'button:text="Rapat rahasia"',
        attr__data_rhk: "U-3",
        "attr__aria-label": "Edit RHK U-3",
      },
    });
    expect(hasil.properties).toEqual({ halaman: "/log" });
  });

  it("membuang $set, $set_once, dan properti berkunci sensitif", () => {
    const hasil = bersihkanEventPostHog({
      properties: { email: "dosen@untan.ac.id", halaman: "/demo", $session_id: "sesi-1" },
      $set: { email: "dosen@untan.ac.id" },
      $set_once: { nama: "Aulia" },
    });
    expect(hasil.properties).toEqual({ halaman: "/demo", $session_id: "sesi-1" });
    expect("$set" in hasil).toBe(false);
    expect("$set_once" in hasil).toBe(false);
  });

  it("aman untuk event tanpa properti", () => {
    expect(bersihkanEventPostHog({ properties: undefined }).properties).toEqual({});
  });
});
