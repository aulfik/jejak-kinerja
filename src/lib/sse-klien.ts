export type HasilSse<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      galat: string;
      dibatalkan?: boolean;
      kreditHabis?: boolean;
    };

/**
 * Konsumsi respons HTTP baik sebagai SSE (`text/event-stream`) maupun JSON standar
 * secara seragam, dengan dukungan pelaporan tahap langsung dari server.
 */
export async function bacaResponSseAtauJson<T>(
  res: Response,
  onTahap?: (tahap: string, pesan: string) => void,
): Promise<HasilSse<T>> {
  const ct = (res.headers?.get("content-type") ?? "").toLowerCase();
  if (!ct.includes("text/event-stream") || !res.body) {
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        galat: String(json?.galat ?? `Permintaan gagal (HTTP ${res.status}).`),
        dibatalkan: Boolean(json?.dibatalkan) || res.status === 499,
        kreditHabis: Boolean(json?.kreditHabis) || res.status === 402,
      };
    }
    return { ok: true, data: (json ?? {}) as T };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let hasilAkhir: HasilSse<T> | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let batas: number;
    while ((batas = buffer.indexOf("\n\n")) !== -1) {
      const blok = buffer.slice(0, batas);
      buffer = buffer.slice(batas + 2);
      let namaEvent = "message";
      const dataBaris: string[] = [];
      for (const line of blok.split(/\r?\n/)) {
        if (line.startsWith("event:")) namaEvent = line.slice(6).trim();
        else if (line.startsWith("data:")) dataBaris.push(line.slice(5).trim());
      }
      if (!dataBaris.length) continue;

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(dataBaris.join("\n")) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (namaEvent === "tahap" && typeof payload.pesan === "string") {
        onTahap?.(String(payload.tahap ?? ""), payload.pesan);
      } else if (namaEvent === "hasil") {
        hasilAkhir = { ok: true, data: payload as unknown as T };
      } else if (namaEvent === "galat") {
        const status = Number(payload.status ?? 502);
        hasilAkhir = {
          ok: false,
          status,
          galat: String(payload.galat ?? "Permintaan gagal."),
          dibatalkan: Boolean(payload.dibatalkan) || status === 499,
          kreditHabis: Boolean(payload.kreditHabis) || status === 402,
        };
      }
    }
  }

  return hasilAkhir ?? { ok: false, status: 502, galat: "Koneksi progres terputus sebelum selesai." };
}
