import { NextResponse } from "next/server";
import { cocokkanPaketMayar, mayarWebhookToken, uraiWebhookMayar, verifikasiTokenMayar } from "@/lib/mayar";
import { serviceSupabase } from "@/lib/supabase/service";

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
  const paket = cocokkanPaketMayar(transaksi);
  if (!paket) {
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
