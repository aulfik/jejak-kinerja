import { NextResponse } from "next/server";
import {
  cocokkanPaketMayar,
  deteksiTargetWebhookMayar,
  mayarWebhookToken,
  TargetWebhookMayar,
  uraiWebhookMayar,
  verifikasiTokenMayar,
} from "@/lib/mayar";
import { serviceSupabase } from "@/lib/supabase/service";

function upstreamUrlForTarget(target: Exclude<TargetWebhookMayar, "jejak-kinerja">): string {
  if (target === "skp-kit") {
    return process.env.SKP_KIT_WEBHOOK_URL?.trim() || "http://127.0.0.1:8788/api/webhooks/mayar";
  }
  return process.env.SOP_PRODI_WEBHOOK_URL?.trim() || "http://127.0.0.1:8787/api/webhooks/mayar";
}

async function teruskanWebhookLokal(
  target: Exclude<TargetWebhookMayar, "jejak-kinerja">,
  rawBody: string,
  token: string,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const url = upstreamUrlForTarget(target);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Callback-Token": token,
      },
      body: rawBody,
      signal: AbortSignal.timeout(15_000),
    });
    const text = await res.text().catch(() => "");
    let parsed: Record<string, unknown> = {};
    try {
      const obj = text ? JSON.parse(text) : null;
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        parsed = obj as Record<string, unknown>;
      } else if (text) {
        parsed = { raw: text.slice(0, 300) };
      }
    } catch {
      if (text) parsed = { raw: text.slice(0, 300) };
    }
    return { status: res.status, json: { ...parsed, routedTo: target } };
  } catch (err) {
    return {
      status: 502,
      json: {
        galat: `Gagal meneruskan webhook Mayar ke layanan lokal ${target}.`,
        detail: err instanceof Error ? err.message.slice(0, 180) : "upstream error",
        routedTo: target,
      },
    };
  }
}

export async function POST(request: Request) {
  const tokenDiharapkan = mayarWebhookToken();
  if (!tokenDiharapkan) {
    return NextResponse.json(
      { galat: "Webhook Mayar belum dikonfigurasi di server." },
      { status: 503 },
    );
  }

  if (!verifikasiTokenMayar(request, tokenDiharapkan)) {
    return NextResponse.json({ galat: "Token webhook Mayar tidak valid." }, { status: 401 });
  }

  const rawBody = await request.text().catch(() => "");
  let jsonBody: unknown = null;
  try {
    jsonBody = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    return NextResponse.json({ galat: "Body webhook Mayar bukan JSON valid." }, { status: 400 });
  }

  const hasilUrai = uraiWebhookMayar(jsonBody);
  if (hasilUrai.jenis === "tidak_valid") {
    return NextResponse.json({ galat: hasilUrai.galat }, { status: 400 });
  }
  if (hasilUrai.jenis === "abaikan") {
    return NextResponse.json({ ok: true, status: "diabaikan", alasan: hasilUrai.alasan });
  }

  const { transaksi } = hasilUrai;
  const target = deteksiTargetWebhookMayar(transaksi, jsonBody);
  if (target === "skp-kit" || target === "sop-prodi") {
    const forwarded = await teruskanWebhookLokal(target, rawBody, tokenDiharapkan);
    return NextResponse.json(forwarded.json, { status: forwarded.status });
  }

  const paket = cocokkanPaketMayar(transaksi);
  if (!paket) {
    for (const fallbackTarget of ["skp-kit", "sop-prodi"] as const) {
      const forwarded = await teruskanWebhookLokal(fallbackTarget, rawBody, tokenDiharapkan);
      if (forwarded.status === 200 && forwarded.json.status === "PAID") {
        return NextResponse.json(forwarded.json, { status: 200 });
      }
    }
    return NextResponse.json({
      ok: true,
      status: "diabaikan",
      alasan: "Produk atau nominal transaksi bukan paket kredit Jejak Kinerja.",
    });
  }

  const adminDb = serviceSupabase();
  if (!adminDb) {
    return NextResponse.json(
      { galat: "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server." },
      { status: 503 },
    );
  }

  const referensi = `MAYAR:${transaksi.transactionId}`;
  const { data, error } = await adminDb.rpc("proses_pembayaran_otomatis", {
    p_penyedia: "mayar",
    p_referensi: referensi,
    p_email: transaksi.email ?? "",
    p_nama_pembeli: transaksi.namaPembeli,
    p_paket: paket.nama,
    p_kredit: paket.kredit,
    p_nominal: paket.harga,
    p_payload: {
      transactionId: transaksi.transactionId,
      amount: transaksi.amount,
      productId: transaksi.productId,
      productName: transaksi.productName,
      customerEmail: transaksi.email,
      extraData: transaksi.extraData,
    },
  });

  if (error || !data || typeof data !== "object") {
    console.error("proses_pembayaran_otomatis mayar gagal", error);
    return NextResponse.json({ galat: "Gagal memproses pembayaran Mayar." }, { status: 500 });
  }

  const hasil = data as { status?: string; nomor?: string; referensi?: string };
  return NextResponse.json({
    ok: true,
    status: hasil.status ?? "tercatat",
    nomor: hasil.nomor ?? null,
    referensi: hasil.referensi ?? referensi,
  });
}
