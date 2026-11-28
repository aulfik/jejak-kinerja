import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  SkemaHapusKunciAi,
  SkemaSimpanKunciAi,
  validasiFormatKunci,
} from "@/lib/kunci-ai";
import { enkripsiKunci } from "@/lib/kunci-ai-kripto";
import { ambilRingkasanKunciAi } from "@/lib/kunci-ai-server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const ringkas = await ambilRingkasanKunciAi(supabase);
  return NextResponse.json(ringkas);
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = SkemaSimpanKunciAi.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: parsed.error.issues[0]?.message ?? "Isian pengaturan AI tidak sah." }, { status: 400 });
  }

  const body = parsed.data;
  const { data: lama } = await supabase
    .from("pengguna_kunci_ai")
    .select("anthropic_ciphertext, anthropic_hint, openai_ciphertext, openai_hint, model_anthropic, model_openai")
    .maybeSingle();

  let anthropicCipher = (lama?.anthropic_ciphertext as string | null) ?? null;
  let anthropicHint = (lama?.anthropic_hint as string | null) ?? null;
  let openaiCipher = (lama?.openai_ciphertext as string | null) ?? null;
  let openaiHint = (lama?.openai_hint as string | null) ?? null;

  if (body.anthropicKey && body.anthropicKey.trim().length > 0) {
    const cek = validasiFormatKunci("anthropic", body.anthropicKey);
    if (!cek.ok) return NextResponse.json({ galat: cek.galat }, { status: 400 });
    anthropicCipher = enkripsiKunci(cek.nilai);
    anthropicHint = cek.hint;
  }

  if (body.openaiKey && body.openaiKey.trim().length > 0) {
    const cek = validasiFormatKunci("openai", body.openaiKey);
    if (!cek.ok) return NextResponse.json({ galat: cek.galat }, { status: 400 });
    openaiCipher = enkripsiKunci(cek.nilai);
    openaiHint = cek.hint;
  }

  if (body.penyedia === "anthropic" && !anthropicCipher) {
    return NextResponse.json({ galat: "Masukkan kunci API Anthropic terlebih dahulu sebelum mengaktifkannya." }, { status: 400 });
  }
  if (body.penyedia === "openai" && !openaiCipher) {
    return NextResponse.json({ galat: "Masukkan kunci API OpenAI terlebih dahulu sebelum mengaktifkannya." }, { status: 400 });
  }

  const { error } = await supabase.from("pengguna_kunci_ai").upsert(
    {
      user_id: user.id,
      penyedia: body.penyedia,
      model_anthropic:
        body.modelAnthropic !== undefined ? body.modelAnthropic || null : ((lama?.model_anthropic as string | null) ?? null),
      model_openai:
        body.modelOpenai !== undefined ? body.modelOpenai || null : ((lama?.model_openai as string | null) ?? null),
      anthropic_ciphertext: anthropicCipher,
      anthropic_hint: anthropicHint,
      openai_ciphertext: openaiCipher,
      openai_hint: openaiHint,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    console.error("Gagal menyimpan pengaturan kunci AI:", error.message);
    return NextResponse.json({ galat: "Gagal menyimpan kunci API pribadi." }, { status: 500 });
  }

  const ringkas = await ambilRingkasanKunciAi(supabase);
  return NextResponse.json(ringkas);
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const parsed = SkemaHapusKunciAi.safeParse({ target: q.get("target") ?? "semua" });
  if (!parsed.success) return NextResponse.json({ galat: "Target penghapusan tidak sah." }, { status: 400 });

  const { target } = parsed.data;
  if (target === "semua") {
    const { error } = await supabase.from("pengguna_kunci_ai").delete().eq("user_id", user.id);
    if (error) return NextResponse.json({ galat: "Gagal menghapus pengaturan kunci API." }, { status: 500 });
    return NextResponse.json(await ambilRingkasanKunciAi(supabase));
  }

  const { data: lama } = await supabase
    .from("pengguna_kunci_ai")
    .select("penyedia")
    .maybeSingle();
  if (!lama) return NextResponse.json(await ambilRingkasanKunciAi(supabase));

  const patch =
    target === "anthropic"
      ? {
          anthropic_ciphertext: null,
          anthropic_hint: null,
          ...(lama.penyedia === "anthropic" ? { penyedia: "bawaan" } : {}),
          updated_at: new Date().toISOString(),
        }
      : {
          openai_ciphertext: null,
          openai_hint: null,
          ...(lama.penyedia === "openai" ? { penyedia: "bawaan" } : {}),
          updated_at: new Date().toISOString(),
        };

  const { error } = await supabase.from("pengguna_kunci_ai").update(patch).eq("user_id", user.id);
  if (error) return NextResponse.json({ galat: "Gagal menghapus kunci API." }, { status: 500 });

  return NextResponse.json(await ambilRingkasanKunciAi(supabase));
}
