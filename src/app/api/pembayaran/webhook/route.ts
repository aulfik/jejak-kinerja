import { NextResponse } from "next/server";
import { z } from "zod";
import {
  PENYEDIA_GATEWAY,
  verifikasiCallbackTokenXendit,
  verifikasiSignatureMidtrans,
  verifikasiSignatureTripay,
} from "@/lib/gateway";

const SkemaMidtrans = z.object({
  order_id: z.string().min(1),
  status_code: z.string().min(1),
  gross_amount: z.string().min(1),
  signature_key: z.string().min(1),
  transaction_status: z.string().min(1),
});

const SkemaXendit = z.object({
  external_id: z.string().min(1),
  status: z.string().min(1),
  amount: z.number().positive(),
});

const SkemaTripay = z.object({
  merchant_ref: z.string().min(1),
  status: z.string().min(1),
  total_amount: z.number().positive().optional(),
});

export async function POST(request: Request) {
  const penyediaRaw = process.env.PAYMENT_GATEWAY_PROVIDER?.trim().toLowerCase();
  const rahasia = process.env.PAYMENT_GATEWAY_SECRET?.trim();
  const penyedia = PENYEDIA_GATEWAY.find((p) => p === penyediaRaw);

  if (!penyedia || !rahasia) {
    return NextResponse.json(
      { galat: "Gateway pembayaran otomatis belum dikonfigurasi di server." },
      { status: 503 },
    );
  }

  const rawBody = await request.text().catch(() => "");
  let jsonBody: unknown = null;
  try {
    jsonBody = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    return NextResponse.json({ galat: "Body webhook bukan JSON valid." }, { status: 400 });
  }

  if (penyedia === "midtrans") {
    const p = SkemaMidtrans.safeParse(jsonBody);
    if (!p.success) return NextResponse.json({ galat: "Payload Midtrans tidak valid." }, { status: 400 });
    const sah = verifikasiSignatureMidtrans(
      p.data.order_id,
      p.data.status_code,
      p.data.gross_amount,
      rahasia,
      p.data.signature_key,
    );
    if (!sah) return NextResponse.json({ galat: "Signature tidak valid." }, { status: 401 });
    return NextResponse.json(
      { galat: "Webhook otomatis untuk gateway ini belum didukung. Gunakan Mayar atau pencatatan admin." },
      { status: 501 },
    );
  }

  if (penyedia === "xendit") {
    const token = request.headers.get("x-callback-token");
    if (!verifikasiCallbackTokenXendit(token, rahasia)) {
      return NextResponse.json({ galat: "Callback token tidak valid." }, { status: 401 });
    }
    const p = SkemaXendit.safeParse(jsonBody);
    if (!p.success) return NextResponse.json({ galat: "Payload Xendit tidak valid." }, { status: 400 });
    return NextResponse.json(
      { galat: "Webhook otomatis untuk gateway ini belum didukung. Gunakan Mayar atau pencatatan admin." },
      { status: 501 },
    );
  }

  const sig = request.headers.get("x-callback-signature");
  if (!verifikasiSignatureTripay(rawBody, rahasia, sig)) {
    return NextResponse.json({ galat: "Signature Tripay tidak valid." }, { status: 401 });
  }
  const p = SkemaTripay.safeParse(jsonBody);
  if (!p.success) return NextResponse.json({ galat: "Payload Tripay tidak valid." }, { status: 400 });
  return NextResponse.json(
    { galat: "Webhook otomatis untuk gateway ini belum didukung. Gunakan Mayar atau pencatatan admin." },
    { status: 501 },
  );
}
