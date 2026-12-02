import { describe, expect, it, vi } from "vitest";
import { bacaResponSseAtauJson } from "@/lib/sse-klien";

describe("pembaca stream SSE & JSON klien", () => {
  it("mengurai event tahap dan hasil dari text/event-stream", async () => {
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(ctrl) {
        ctrl.enqueue(enc.encode('event: tahap\ndata: {"tahap":"ai","pesan":"Menyusun…"}\n\n'));
        ctrl.enqueue(enc.encode('event: hasil\ndata: {"item":{"rhkCode":"U-1"}}\n\n'));
        ctrl.close();
      },
    });
    const res = new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
    });
    const onTahap = vi.fn();
    const hasil = await bacaResponSseAtauJson<{ item: { rhkCode: string } }>(res, onTahap);

    expect(onTahap).toHaveBeenCalledWith("ai", "Menyusun…");
    expect(hasil).toEqual({ ok: true, data: { item: { rhkCode: "U-1" } } });
  });

  it("mengembalikan status dibatalkan dan kreditHabis dari event galat SSE maupun JSON", async () => {
    const enc = new TextEncoder();
    const sseBatal = new Response(
      new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(enc.encode('event: galat\ndata: {"status":499,"galat":"Dibatalkan","dibatalkan":true}\n\n'));
          ctrl.close();
        },
      }),
      { status: 200, headers: { "Content-Type": "text/event-stream" } },
    );
    expect(await bacaResponSseAtauJson(sseBatal)).toEqual({
      ok: false,
      status: 499,
      galat: "Dibatalkan",
      dibatalkan: true,
      kreditHabis: false,
    });

    const jsonKredit = new Response(JSON.stringify({ galat: "Saldo habis", kreditHabis: true }), {
      status: 402,
      headers: { "Content-Type": "application/json" },
    });
    expect(await bacaResponSseAtauJson(jsonKredit)).toEqual({
      ok: false,
      status: 402,
      galat: "Saldo habis",
      dibatalkan: false,
      kreditHabis: true,
    });
  });
});
