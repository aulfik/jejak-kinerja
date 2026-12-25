import { NextResponse } from "next/server";
import { wajibAdminApi } from "@/lib/admin-server";
import { serviceSupabase } from "@/lib/supabase/service";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";
import { SkemaUjiPenyediaAi, type JenisPenyediaAdmin } from "@/lib/ai-penyedia";
import { ujiKoneksiPenyediaServer } from "@/lib/ai-penyedia-server";
import { ambilSlotRateLimit, BATAS_UJI_KUNCI } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const slot = ambilSlotRateLimit(BATAS_UJI_KUNCI, `admin-uji:${auth.user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const masukan = SkemaUjiPenyediaAi.safeParse(await request.json().catch(() => null));
    if (!masukan.success) {
      return NextResponse.json({ galat: "Parameter uji koneksi tidak valid." }, { status: 400 });
    }

    const d = masukan.data;
    let penyedia: JenisPenyediaAdmin | undefined = d.penyedia;
    let baseUrl: string | null | undefined = d.baseUrl;
    let apiKey = d.apiKey?.trim() ?? "";

    if (!apiKey && d.id) {
      const service = serviceSupabase();
      if (!service) {
        return NextResponse.json(
          { galat: "Layanan kunci penyedia AI belum tersedia di server." },
          { status: 503 },
        );
      }

      const { data } = await service
        .from("admin_penyedia_ai")
        .select("penyedia, base_url, api_key_ciphertext")
        .eq("id", d.id)
        .maybeSingle();
      const baris = (data as { penyedia: string; base_url: string | null; api_key_ciphertext: string } | null) ?? null;

      if (!baris) {
        return NextResponse.json({ galat: "Entri penyedia AI tidak ditemukan." }, { status: 404 });
      }

      try {
        apiKey = dekripsiKunci(baris.api_key_ciphertext, `admin_penyedia_ai:${baris.penyedia}`);
      } catch {
        return NextResponse.json({ galat: "Gagal mendekripsi kunci API tersimpan." }, { status: 500 });
      }
      const penyediaTersimpan = baris.penyedia as JenisPenyediaAdmin;
      const urlTersimpan = baris.base_url?.trim().replace(/\/+$/, "") || null;
      const urlMasukan = baseUrl?.trim().replace(/\/+$/, "") || null;
      if (
        (penyedia && penyedia !== penyediaTersimpan) ||
        (baseUrl !== undefined && urlMasukan !== urlTersimpan)
      ) {
        return NextResponse.json(
          { galat: "Untuk menguji penyedia atau Base URL berbeda dengan kunci tersimpan, masukkan ulang API Key." },
          { status: 400 },
        );
      }
      penyedia = penyediaTersimpan;
      baseUrl = baris.base_url;
    }

    if (!penyedia || !apiKey) {
      return NextResponse.json({ galat: "Jenis penyedia dan API Key wajib ada untuk uji koneksi." }, { status: 400 });
    }

    const hasil = await ujiKoneksiPenyediaServer({ penyedia, baseUrl, apiKey });

    if (d.id) {
      await auth.supabase.rpc("panel_admin_catat_uji_penyedia_ai", {
        p_id: d.id,
        p_status: hasil.status,
        p_galat: hasil.galat ?? null,
      });
    }

    return NextResponse.json(hasil, { status: hasil.ok ? 200 : 400 });
  } finally {
    slot.lepas();
  }
}
