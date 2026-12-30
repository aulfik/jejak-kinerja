// Tipe untuk dom-reaktif.js (skrip klasik yang mendaftar ke globalThis.JKDom); dipakai uji Vitest.
export {};
declare global {
  var JKDom:
    | {
        isiInputVue: (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, nilai: string) => boolean;
        isiInputNative: (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, nilai: string) => boolean;
        isiCheckbox: (el: HTMLInputElement, nilai: boolean) => boolean;
        tunggu: <T>(fn: () => T | null | undefined | false, opsi?: { ms?: number; interval?: number }) => Promise<T | null>;
      }
    | undefined;
}
