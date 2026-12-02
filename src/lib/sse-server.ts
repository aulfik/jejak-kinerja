import "server-only";

export function inginStreamSse(request: Request): boolean {
  return (
    (request.headers.get("accept") ?? "").toLowerCase().includes("text/event-stream") ||
    new URL(request.url).searchParams.get("stream") === "1"
  );
}

export interface KonteksSse {
  signal: AbortSignal;
  kirimTahap: (tahap: string, pesan: string) => void;
  kirimEvent: (event: string, data: unknown) => void;
}

/**
 * Bungkus proses server panjang ke respons Server-Sent Events (SSE) dengan dukungan
 * pembatalan otomatis saat klien menutup koneksi atau mengirim AbortSignal.
 */
export function buatResponStreamSse(
  request: Request,
  jalankan: (ctx: KonteksSse) => Promise<void>,
  onSelesai?: () => void,
): Response {
  const ac = new AbortController();
  const putus = () => ac.abort();
  if (request.signal.aborted) ac.abort();
  else request.signal.addEventListener("abort", putus, { once: true });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let ditutup = false;
      const kirimEvent = (event: string, data: unknown) => {
        if (ditutup || ac.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          ditutup = true;
        }
      };
      const kirimTahap = (tahap: string, pesan: string) => {
        kirimEvent("tahap", { tahap, pesan });
      };

      try {
        await jalankan({ signal: ac.signal, kirimTahap, kirimEvent });
      } finally {
        request.signal.removeEventListener("abort", putus);
        onSelesai?.();
        if (!ditutup) {
          ditutup = true;
          try {
            controller.close();
          } catch {
            // Stream sudah ditutup klien.
          }
        }
      }
    },
    cancel() {
      ac.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
