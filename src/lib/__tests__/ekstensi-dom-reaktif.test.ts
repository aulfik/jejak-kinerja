// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";

type DomApi = {
  isiInputVue: (el: Element | null, nilai: string) => boolean;
  isiInputNative: (el: Element | null, nilai: string) => boolean;
  isiCheckbox: (el: Element | null, nilai: boolean) => boolean;
  tunggu: <T>(fn: () => T | null | undefined | false, opsi?: { ms?: number; interval?: number }) => Promise<T | null>;
};

let Dom: DomApi;
beforeAll(async () => {
  await import("../../../ekstensi/src/dom-reaktif.js");
  Dom = (globalThis as unknown as { JKDom: DomApi }).JKDom;
});

describe("dom-reaktif JKDom", () => {
  it("isiInputVue mengisi <input>, memicu input/change/blur berurutan, dan memperbarui state v-model", () => {
    const input = document.createElement("input");
    input.type = "text";
    document.body.appendChild(input);

    const urutanEvent: string[] = [];
    let vueState = "";
    input.addEventListener("input", (e) => {
      urutanEvent.push("input");
      vueState = (e.target as HTMLInputElement).value;
    });
    input.addEventListener("change", () => urutanEvent.push("change"));
    input.addEventListener("blur", () => urutanEvent.push("blur"));

    const ok = Dom.isiInputVue(input, "Target Januari 12 dokumen");
    expect(ok).toBe(true);
    expect(input.value).toBe("Target Januari 12 dokumen");
    expect(vueState).toBe("Target Januari 12 dokumen");
    expect(urutanEvent).toEqual(["input", "change", "blur"]);
    input.remove();
  });

  it("isiInputVue mengisi <textarea> dengan setter prototipe dan memicu event reaktif", () => {
    const ta = document.createElement("textarea");
    document.body.appendChild(ta);

    const urutanEvent: string[] = [];
    let vueState = "";
    ta.addEventListener("input", (e) => {
      urutanEvent.push("input");
      vueState = (e.target as HTMLTextAreaElement).value;
    });
    ta.addEventListener("change", () => urutanEvent.push("change"));
    ta.addEventListener("blur", () => urutanEvent.push("blur"));

    const ok = Dom.isiInputVue(ta, "Menyusun rekap layanan kepegawaian bulan Januari");
    expect(ok).toBe(true);
    expect(ta.value).toBe("Menyusun rekap layanan kepegawaian bulan Januari");
    expect(vueState).toBe("Menyusun rekap layanan kepegawaian bulan Januari");
    expect(urutanEvent).toEqual(["input", "change", "blur"]);
    ta.remove();
  });

  it("tunggu mengembalikan nilai saat kondisi terpenuhi atau null saat timeout", async () => {
    let hitung = 0;
    const hasil = await Dom.tunggu(
      () => {
        hitung += 1;
        return hitung >= 3 ? "siap" : null;
      },
      { ms: 500, interval: 10 },
    );
    expect(hasil).toBe("siap");
    expect(hitung).toBe(3);

    const gagal = await Dom.tunggu(() => null, { ms: 60, interval: 15 });
    expect(gagal).toBeNull();
  });

  it("isiCheckbox mencentang dan melepas checkbox serta memicu event input dan change", () => {
    const cb = document.createElement("input");
    cb.type = "checkbox";
    document.body.appendChild(cb);

    const events: string[] = [];
    cb.addEventListener("input", () => events.push(`input:${cb.checked}`));
    cb.addEventListener("change", () => events.push(`change:${cb.checked}`));

    expect(Dom.isiCheckbox(cb, true)).toBe(true);
    expect(cb.checked).toBe(true);
    expect(Dom.isiCheckbox(cb, false)).toBe(true);
    expect(cb.checked).toBe(false);
    expect(events).toEqual(["input:true", "change:true", "input:false", "change:false"]);
    cb.remove();
  });
});
