import { afterEach, describe, expect, it } from "vitest";
import {
  bacaKontakAdmin,
  bersihkanHandleTelegram,
  bersihkanNomorWa,
  tautanTelegram,
  tautanWa,
} from "@/lib/kontak";

describe("kontak admin", () => {
  const envAsli = {
    tg: process.env.NEXT_PUBLIC_TELEGRAM_ADMIN,
    wa: process.env.NEXT_PUBLIC_WA_ADMIN,
  };

  afterEach(() => {
    if (envAsli.tg === undefined) delete process.env.NEXT_PUBLIC_TELEGRAM_ADMIN;
    else process.env.NEXT_PUBLIC_TELEGRAM_ADMIN = envAsli.tg;
    if (envAsli.wa === undefined) delete process.env.NEXT_PUBLIC_WA_ADMIN;
    else process.env.NEXT_PUBLIC_WA_ADMIN = envAsli.wa;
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
});
