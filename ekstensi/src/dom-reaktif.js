// Helper pengisian DOM reaktif untuk ekstensi Jejak Kinerja.
// Diekspor sebagai globalThis.JKDom agar dapat dipakai adaptor-osdm.js, adaptor-bkn.js, dan diuji Vitest (jsdom).
(function () {
  "use strict";

  function ambilSetterValue(el) {
    const proto = Object.getPrototypeOf(el);
    const deskProto = proto ? Object.getOwnPropertyDescriptor(proto, "value") : null;
    if (deskProto && typeof deskProto.set === "function") return deskProto.set;

    const kandidat =
      el.tagName === "TEXTAREA"
        ? typeof HTMLTextAreaElement !== "undefined" && HTMLTextAreaElement.prototype
        : el.tagName === "SELECT"
          ? typeof HTMLSelectElement !== "undefined" && HTMLSelectElement.prototype
          : typeof HTMLInputElement !== "undefined" && HTMLInputElement.prototype;
    const deskKandidat = kandidat ? Object.getOwnPropertyDescriptor(kandidat, "value") : null;
    return deskKandidat && typeof deskKandidat.set === "function" ? deskKandidat.set : null;
  }

  /**
   * Isi elemen input/textarea/select pada aplikasi reaktif (Vue 3 / VeeValidate).
   * Memakai setter native prototipe lalu memicu event input, change, dan blur secara berurutan.
   */
  function isiInputVue(el, nilai) {
    if (!el || typeof el.dispatchEvent !== "function") return false;
    const val = nilai == null ? "" : String(nilai);
    if (typeof el.focus === "function") el.focus();
    const setter = ambilSetterValue(el);
    if (setter) setter.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
    return el.value === val;
  }

  /** Versi kompatibel portal klasik (setter native + event input dan change). */
  function isiInputNative(el, nilai) {
    if (!el || typeof el.dispatchEvent !== "function") return false;
    const val = nilai == null ? "" : String(nilai);
    const setter = ambilSetterValue(el);
    if (setter) setter.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  /** Setel status checkbox secara aman lalu picu event input dan change. */
  function isiCheckbox(el, nilai) {
    if (!el || typeof el.dispatchEvent !== "function") return false;
    const target = Boolean(nilai);
    el.checked = target;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return el.checked === target;
  }

  /** Polling hingga `fn()` mengembalikan nilai truthy atau batas waktu `ms` habis. */
  async function tunggu(fn, opsi = {}) {
    const maksMs = Number.isFinite(opsi?.ms) ? opsi.ms : 5000;
    const interval = Number.isFinite(opsi?.interval) && opsi.interval > 0 ? opsi.interval : 100;
    const batas = Date.now() + maksMs;
    while (true) {
      const hasil = fn();
      if (hasil) return hasil;
      if (Date.now() >= batas) return null;
      await new Promise((r) => setTimeout(r, interval));
    }
  }

  globalThis.JKDom = {
    isiInputVue,
    isiInputNative,
    isiCheckbox,
    tunggu,
  };
})();
