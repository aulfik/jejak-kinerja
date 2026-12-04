import { NextResponse } from "next/server";
import { ujiKoneksiPenyediaServer } from "@/lib/ai-penyedia-server";
import { SkemaUjiKunciAi, validasiFormatKunci } from "@/lib/kunci-ai";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";
import { ambilSlotRateLimit, BATAS_UJI_KUNCI } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = SkemaUjiKunciAi.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Parameter uji koneksi tidak valid." }, { status: 400 });
  }

  const slot = ambilSlotRateLimit(BATAS_UJI_KUNCI, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const { penyedia } = parsed.data;
    let apiKey = parsed.data.apiKey?.trim() ?? "";
    const memakaiKunciTersimpan = !apiKey;
    const baseUrlMasukan = parsed.data.baseUrl?.trim().replace(/\/+$/, "") ?? "";
    let baseUrl = baseUrlMasukan || null;

    if (apiKey) {
      const cek = validasiFormatKunci(penyedia, apiKey);
      if (!cek.ok) return NextResponse.json({ galat: cek.galat }, { status: 400 });
      apiKey = cek.nilai;
    }

    if (memakaiKunciTersimpan) {
      const klienService = serviceSupabase() ?? supabase;
      const { data: tersimpan } = await klienService
        .from("pengguna_kunci_ai")
        .select("anthropic_ciphertext, openai_ciphertext, kustom_ciphertext, kustom_base_url")
        .eq("user_id", user.id)
        .maybeSingle();

      if (tersimpan) {
        const cipher =
          penyedia === "anthropic"
            ? (tersimpan.anthropic_ciphertext as string | null)
            : penyedia === "openai"
              ? (tersimpan.openai_ciphertext as string | null)
              : (tersimpan.kustom_ciphertext as string | null);

        if (cipher) {
          if (penyedia === "openai_kompatibel") {
            const urlTersimpan = ((tersimpan.kustom_base_url as string | null) ?? "").trim().replace(/\/+$/, "");
            if (baseUrl && urlTersimpan && baseUrl !== urlTersimpan) {
              return NextResponse.json(
                { galat: "Untuk menguji Base URL baru dengan kunci tersimpan, masukkan ulang API Key." },
                { status: 400 },
              );
            }
            baseUrl = urlTersimpan || null;
          }
          try {
            apiKey = dekripsiKunci(cipher, `pengguna_kunci_ai:${user.id}`);
          } catch {
            return NextResponse.json({ galat: "Gagal mendekripsi kunci tersimpan." }, { status: 500 });
          }
        }
      }
    }

    if (!apiKey) {
      return NextResponse.json({ galat: "Masukkan API key terlebih dahulu sebelum menguji koneksi." }, { status: 400 });
    }
    if (penyedia === "openai_kompatibel" && !baseUrl) {
      return NextResponse.json({ galat: "Masukkan Base URL terlebih dahulu sebelum menguji koneksi." }, { status: 400 });
    }

    const hasil = await ujiKoneksiPenyediaServer({
      penyedia: penyedia === "openai" ? "openai_kompatibel" : penyedia,
      baseUrl: penyedia === "openai" ? "https://api.openai.com/v1" : baseUrl,
      apiKey,
    });

    return NextResponse.json(hasil, { status: hasil.ok ? 200 : 400 });
  } finally {
    slot.lepas();
  }
}
