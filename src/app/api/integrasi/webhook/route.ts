import { NextResponse } from "next/server";
import { z } from "zod";
import { enkripsiKunci } from "@/lib/kunci-ai-kripto";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";
import {
  SkemaBuatWebhook,
  SkemaUbahWebhook,
  type BarisWebhookDelivery,
  type BarisWebhookEndpoint,
  type EventWebhook,
  type EventWebhookAtauUji,
} from "@/lib/webhook";
import { buatRahasiaWebhook, samarkanRahasiaWebhook } from "@/lib/webhook-kripto";
import { verifikasiUrlWebhookDanDnsAman } from "@/lib/webhook-server";

const MAKS_ENDPOINT_WEBHOOK = 5;

function petakanEndpoint(row: Record<string, unknown>): BarisWebhookEndpoint {
  const eventsRaw = Array.isArray(row.events) ? row.events : [];
  const events = eventsRaw.filter(
    (e): e is EventWebhook => e === "log.tersimpan" || e === "log.diperbarui" || e === "realisasi.tersimpan",
  );
  return {
    id: row.id as string,
    nama: row.nama as string,
    url: row.url as string,
    events,
    secretHint: row.secret_hint as string,
    aktif: Boolean(row.aktif),
    terakhirKirimAt: (row.terakhir_kirim_at as string | null) ?? null,
    statusTerakhir: (row.status_terakhir as number | null) ?? null,
    galatTerakhir: (row.galat_terakhir as string | null) ?? null,
    gagalBeruntun: Number(row.gagal_beruntun ?? 0),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function petakanDelivery(row: Record<string, unknown>): BarisWebhookDelivery {
  const ev = row.event as string;
  const event: EventWebhookAtauUji =
    ev === "log.tersimpan" || ev === "log.diperbarui" || ev === "realisasi.tersimpan" || ev === "webhook.uji"
      ? ev
      : "webhook.uji";
  return {
    id: row.id as string,
    endpointId: row.endpoint_id as string,
    event,
    deliveryId: row.delivery_id as string,
    statusHttp: (row.status_http as number | null) ?? null,
    berhasil: Boolean(row.berhasil),
    percobaan: Number(row.percobaan ?? 1),
    durasiMs: (row.durasi_ms as number | null) ?? null,
    galat: (row.galat as string | null) ?? null,
    ringkasan: (row.ringkasan as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const [{ data: endpointsRaw, error }, { data: deliveriesRaw }] = await Promise.all([
    supabase
      .from("webhook_endpoint")
      .select(
        "id, nama, url, events, secret_hint, aktif, terakhir_kirim_at, status_terakhir, galat_terakhir, gagal_beruntun, created_at, updated_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("webhook_delivery")
      .select("id, endpoint_id, event, delivery_id, status_http, berhasil, percobaan, durasi_ms, galat, ringkasan, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (error) {
    return NextResponse.json({ galat: "Gagal memuat daftar webhook." }, { status: 500 });
  }

  return NextResponse.json({
    endpoints: (endpointsRaw ?? []).map((r) => petakanEndpoint(r as Record<string, unknown>)),
    deliveries: (deliveriesRaw ?? []).map((r) => petakanDelivery(r as Record<string, unknown>)),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const svc = serviceSupabase();
  if (!svc) {
    return NextResponse.json({ galat: "Layanan penyimpanan webhook belum tersedia." }, { status: 503 });
  }

  const parsed = SkemaBuatWebhook.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Data webhook tidak valid." },
      { status: 400 },
    );
  }

  const { count } = await svc
    .from("webhook_endpoint")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if ((count ?? 0) >= MAKS_ENDPOINT_WEBHOOK) {
    return NextResponse.json(
      { galat: `Maksimal ${MAKS_ENDPOINT_WEBHOOK} endpoint webhook per akun.` },
      { status: 400 },
    );
  }

  const cekUrl = await verifikasiUrlWebhookDanDnsAman(parsed.data.url);
  if (!cekUrl.ok) {
    return NextResponse.json({ galat: cekUrl.galat }, { status: 400 });
  }

  const secret = buatRahasiaWebhook();
  const secretHint = samarkanRahasiaWebhook(secret);
  const secretCiphertext = enkripsiKunci(secret, `webhook_endpoint:${user.id}`);

  const { data, error } = await svc
    .from("webhook_endpoint")
    .insert({
      user_id: user.id,
      nama: parsed.data.nama,
      url: cekUrl.url,
      events: parsed.data.events,
      secret_ciphertext: secretCiphertext,
      secret_hint: secretHint,
      aktif: true,
    })
    .select(
      "id, nama, url, events, secret_hint, aktif, terakhir_kirim_at, status_terakhir, galat_terakhir, gagal_beruntun, created_at, updated_at",
    )
    .single();

  if (error || !data) {
    return NextResponse.json({ galat: "Gagal menyimpan endpoint webhook." }, { status: 500 });
  }

  return NextResponse.json({
    endpoint: petakanEndpoint(data as Record<string, unknown>),
    secretBaru: secret,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const svc = serviceSupabase();
  if (!svc) {
    return NextResponse.json({ galat: "Layanan penyimpanan webhook belum tersedia." }, { status: 503 });
  }

  const parsed = SkemaUbahWebhook.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Pembaruan webhook tidak valid." },
      { status: 400 },
    );
  }

  const { data: ada } = await svc
    .from("webhook_endpoint")
    .select("id")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!ada) {
    return NextResponse.json({ galat: "Endpoint webhook tidak ditemukan." }, { status: 404 });
  }

  const pembaruan: Record<string, unknown> = {};
  if (parsed.data.nama !== undefined) pembaruan.nama = parsed.data.nama;
  if (parsed.data.events !== undefined) pembaruan.events = parsed.data.events;

  if (parsed.data.url !== undefined) {
    const cekUrl = await verifikasiUrlWebhookDanDnsAman(parsed.data.url);
    if (!cekUrl.ok) {
      return NextResponse.json({ galat: cekUrl.galat }, { status: 400 });
    }
    pembaruan.url = cekUrl.url;
  }

  if (parsed.data.aktif !== undefined) {
    pembaruan.aktif = parsed.data.aktif;
    if (parsed.data.aktif) {
      pembaruan.gagal_beruntun = 0;
      pembaruan.galat_terakhir = null;
    }
  }

  let secretBaru: string | null = null;
  if (parsed.data.putarRahasia) {
    secretBaru = buatRahasiaWebhook();
    pembaruan.secret_ciphertext = enkripsiKunci(secretBaru, `webhook_endpoint:${user.id}`);
    pembaruan.secret_hint = samarkanRahasiaWebhook(secretBaru);
  }

  if (Object.keys(pembaruan).length === 0) {
    return NextResponse.json({ galat: "Tidak ada perubahan yang dikirimkan." }, { status: 400 });
  }

  const { data, error } = await svc
    .from("webhook_endpoint")
    .update(pembaruan)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select(
      "id, nama, url, events, secret_hint, aktif, terakhir_kirim_at, status_terakhir, galat_terakhir, gagal_beruntun, created_at, updated_at",
    )
    .single();

  if (error || !data) {
    return NextResponse.json({ galat: "Gagal memperbarui endpoint webhook." }, { status: 500 });
  }

  return NextResponse.json({
    endpoint: petakanEndpoint(data as Record<string, unknown>),
    ...(secretBaru ? { secretBaru } : {}),
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const svc = serviceSupabase();
  if (!svc) {
    return NextResponse.json({ galat: "Layanan penyimpanan webhook belum tersedia." }, { status: 503 });
  }

  const id = new URL(request.url).searchParams.get("id");
  const parsed = z.object({ id: z.string().uuid() }).safeParse({ id });
  if (!parsed.success) {
    return NextResponse.json({ galat: "ID endpoint webhook tidak valid." }, { status: 400 });
  }

  const { error, count } = await svc
    .from("webhook_endpoint")
    .delete({ count: "exact" })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ galat: "Gagal menghapus endpoint webhook." }, { status: 500 });
  }
  if (!count) {
    return NextResponse.json({ galat: "Endpoint webhook tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
