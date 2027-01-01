import { test as dasar, expect, type Page } from "@playwright/test";

/**
 * Tunggu sampai React selesai menukar isi halaman hasil streaming.
 *
 * Next.js + React 19 mengirim isi Suspense (mis. dari loading.tsx) lebih dulu dalam `<div hidden id="S:0">`,
 * lalu menukarnya ke posisi akhir sesaat kemudian (bisa ~300 ms setelah `load`). Selama itu setiap elemen
 * halaman ada dua kali di DOM sehingga locator strict Playwright gagal ("resolved to 2 elements").
 * Di dev server jeda ini jarang terlihat karena semuanya lambat; di build produksi hampir selalu.
 */
export async function tungguStreaming(page: Page): Promise<void> {
  await page
    .waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, { timeout: 15000 })
    .catch(() => {
      // Halaman sudah berpindah atau ditutup; biarkan langkah tes berikutnya yang menilai.
    });
}

const terpasang = new WeakSet<Page>();

/** Bungkus goto, reload, dan waitForURL supaya selalu menunggu streaming selesai. */
export function pasangTungguStreaming(page: Page): void {
  if (terpasang.has(page)) return;
  terpasang.add(page);
  for (const nama of ["goto", "reload", "waitForURL"] as const) {
    const asli = (page[nama] as (...a: unknown[]) => Promise<unknown>).bind(page);
    (page as unknown as Record<string, unknown>)[nama] = async (...a: unknown[]) => {
      const hasil = await asli(...a);
      await tungguStreaming(page);
      return hasil;
    };
  }
}

/**
 * `test` Playwright dengan halaman yang menunggu streaming React. Pakai ini di semua berkas e2e.
 * Konteks dari `browser.newContext()` di dalam tes tidak ikut; panggil `pasangTungguStreaming(halaman)` sendiri.
 */
export const test = dasar.extend({
  context: async ({ context }, pakai) => {
    context.pages().forEach(pasangTungguStreaming);
    context.on("page", pasangTungguStreaming);
    await pakai(context);
  },
});

export { expect };
