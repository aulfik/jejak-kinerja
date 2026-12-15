import { NextResponse } from "next/server";
import { z } from "zod";
import { pengingatTelegramAktif, rapikanOnboarding } from "@/lib/onboarding";
import { createClient } from "@/lib/supabase/server";
import { buatKodeTautanTelegram } from "@/lib/telegram";

const SkemaPengingatTelegram = z.object({
  pengingatHarianAktif: z.boolean(),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const sekarangIso = new Date().toISOString();
  const [{ data: tautan }, { data: kodeAktif }, { data: profil }] = await Promise.all([
    supabase.from("telegram_tautan").select("chat_id, username, nama_tampilan, aktif, created_at").maybeSingle(),
    supabase
      .from("telegram_kode_tautan")
      .select("kode, berlaku_sampai")
      .is("dipakai_at", null)
      .gt("berlaku_sampai", sekarangIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("profiles").select("onboarding").eq("id", user.id).maybeSingle(),
  ]);

  return NextResponse.json({
    botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim() || null,
    terhubung: Boolean(tautan?.aktif),
    username: tautan?.username ?? null,
    namaTampilan: tautan?.nama_tampilan ?? null,
    kodeAktif: kodeAktif?.kode ?? null,
    berlakuSampai: kodeAktif?.berlaku_sampai ?? null,
    pengingatHarianAktif: pengingatTelegramAktif(profil?.onboarding),
  });
}

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  // Hapus kode lama yang belum terpakai agar setiap pengguna hanya memiliki satu kode aktif terbaru.
  await supabase.from("telegram_kode_tautan").delete().eq("user_id", user.id).is("dipakai_at", null);

  const kode = buatKodeTautanTelegram();
  const berlakuSampai = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const { error } = await supabase.from("telegram_kode_tautan").insert({
    kode,
    user_id: user.id,
    berlaku_sampai: berlakuSampai,
  });

  if (error) {
    console.error("Gagal membuat kode tautan Telegram:", error.message);
    return NextResponse.json({ galat: "Gagal membuat kode tautan Telegram." }, { status: 500 });
  }

  return NextResponse.json({ kode, berlakuSampai });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = SkemaPengingatTelegram.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Data pengingat tidak valid." }, { status: 400 });
  }

  const { data: profil } = await supabase.from("profiles").select("onboarding").eq("id", user.id).maybeSingle();
  const status: Record<string, boolean> = rapikanOnboarding(profil?.onboarding);
  if (parsed.data.pengingatHarianAktif) {
    delete status.pengingat_telegram_nonaktif;
  } else {
    status.pengingat_telegram_nonaktif = true;
  }

  const { error } = await supabase.from("profiles").update({ onboarding: status }).eq("id", user.id);
  if (error) {
    return NextResponse.json({ galat: "Gagal menyimpan pengaturan pengingat." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    pengingatHarianAktif: parsed.data.pengingatHarianAktif,
  });
}

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  await Promise.all([
    supabase.from("telegram_tautan").delete().eq("user_id", user.id),
    supabase.from("telegram_kode_tautan").delete().eq("user_id", user.id),
  ]);

  return NextResponse.json({ ok: true });
}
