import "server-only";

export type HasilBodyTerbatas =
  | { ok: true; buffer: Buffer }
  | { ok: false; alasan: "terlalu_besar" | "kosong" };

/**
 * Membaca body `Response` secara streaming dengan batas byte ketat.
 * Stream segera dibatalkan ketika total byte melewati `batasBytes` tanpa membuffer seluruh respons.
 */
export async function bacaBodyTerbatas(
  res: Response,
  batasBytes: number,
): Promise<HasilBodyTerbatas> {
  if (!res.body) {
    return { ok: false, alasan: "kosong" };
  }
  const reader = res.body.getReader();
  const potongan: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > batasBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, alasan: "terlalu_besar" };
      }
      potongan.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (total === 0) {
    return { ok: false, alasan: "kosong" };
  }
  return { ok: true, buffer: Buffer.concat(potongan, total) };
}
