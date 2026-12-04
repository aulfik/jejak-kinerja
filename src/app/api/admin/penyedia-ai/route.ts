import { NextResponse } from "next/server";
import { z } from "zod";
import { wajibAdminApi } from "@/lib/admin-server";
import { enkripsiKunci } from "@/lib/kunci-ai-kripto";
import {
  SkemaAksiPenyediaAi,
  SkemaSimpanPenyediaAi,
  samarkanKunciAdmin,
  sedangProduksi,
} from "@/lib/ai-penyedia";
import {
  ambilDaftarPenyediaAdminUi,
  ambilKonfigAiGlobalServer,
  resetCachePenyediaAdmin,
  verifikasiUrlDanDnsAman,
} from "@/lib/ai-penyedia-server";

export async function GET() {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const [daftar, konfig] = await Promise.all([
      ambilDaftarPenyediaAdminUi(auth.supabase),
      ambilKonfigAiGlobalServer(auth.supabase),
    ]);
    return NextResponse.json({
      daftar,
      konfig,
      envProvider: process.env.AI_PROVIDER || "anthropic",
    });
  } catch (e) {
    return NextResponse.json(
      { galat: e instanceof Error ? e.message : "Gagal memuat konfigurasi penyedia AI." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const masukan = SkemaSimpanPenyediaAi.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: masukan.error.issues[0]?.message ?? "Data penyedia AI tidak valid." }, { status: 400 });
  }

  const d = masukan.data;
  const apiKey = d.apiKey?.trim() ?? "";
  if (apiKey.length < 10) {
    return NextResponse.json({ galat: "API Key wajib diisi (minimal 10 karakter)." }, { status: 400 });
  }

  const cekUrl = await verifikasiUrlDanDnsAman(d.baseUrl);
  if (!cekUrl.ok) {
    return NextResponse.json({ galat: cekUrl.galat }, { status: 400 });
  }

  let ciphertext: string;
  try {
    ciphertext = enkripsiKunci(apiKey, `admin_penyedia_ai:${d.penyedia}`);
  } catch (e) {
    return NextResponse.json(
      { galat: e instanceof Error ? e.message : "Gagal mengenkripsi kunci API." },
      { status: 500 },
    );
  }

  const { data, error } = await auth.supabase.rpc("panel_admin_simpan_penyedia_ai", {
    p_id: null,
    p_peran: d.peran,
    p_label: d.label,
    p_penyedia: d.penyedia,
    p_base_url: cekUrl.url,
    p_api_key_ciphertext: ciphertext,
    p_api_key_hint: samarkanKunciAdmin(apiKey),
    p_model_log: d.modelLog?.trim() || null,
    p_model_berat: d.modelBerat?.trim() || null,
    p_reasoning_effort: d.reasoningEffort ?? null,
    p_aktif: d.aktif ?? true,
  });

  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menambah penyedia AI." }, { status: 400 });
  }

  resetCachePenyediaAdmin();
  return NextResponse.json({ entri: data });
}

export async function PATCH(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ galat: "Permintaan tidak valid." }, { status: 400 });
  }

  if ("aksi" in body) {
    const aksi = SkemaAksiPenyediaAi.safeParse(body);
    if (!aksi.success) {
      return NextResponse.json({ galat: "Aksi penyedia AI tidak valid." }, { status: 400 });
    }

    const v = aksi.data;
    if (v.aksi === "jadikan_utama") {
      const { error } = await auth.supabase.rpc("panel_admin_jadikan_utama_penyedia_ai", { p_id: v.id });
      if (error) return NextResponse.json({ galat: error.message || "Gagal mengubah penyedia utama." }, { status: 400 });
    } else if (v.aksi === "geser") {
      const { error } = await auth.supabase.rpc("panel_admin_geser_penyedia_ai", { p_id: v.id, p_arah: v.arah });
      if (error) return NextResponse.json({ galat: error.message || "Gagal menggeser urutan." }, { status: 400 });
    } else if (v.aksi === "status_aktif") {
      const { error } = await auth.supabase.rpc("panel_admin_status_aktif_penyedia_ai", {
        p_id: v.id,
        p_aktif: v.aktif,
      });
      if (error) return NextResponse.json({ galat: error.message || "Gagal mengubah status." }, { status: 400 });
    } else if (v.aksi === "konfig_global") {
      if (v.konfig.penyediaAktif === "palsu" && sedangProduksi()) {
        return NextResponse.json({ galat: "Mode simulasi (palsu) dilarang di server produksi." }, { status: 400 });
      }
      const { error } = await auth.supabase.rpc("panel_admin_simpan_konfig_ai", { p_nilai: v.konfig });
      if (error) return NextResponse.json({ galat: error.message || "Gagal menyimpan mode penyedia." }, { status: 400 });
    }

    resetCachePenyediaAdmin();
    return NextResponse.json({ ok: true });
  }

  const masukan = SkemaSimpanPenyediaAi.safeParse(body);
  if (!masukan.success || !masukan.data.id) {
    return NextResponse.json(
      { galat: masukan.success ? "ID entri wajib disertakan." : (masukan.error.issues[0]?.message ?? "Data tidak valid.") },
      { status: 400 },
    );
  }

  const d = masukan.data;
  const cekUrl = await verifikasiUrlDanDnsAman(d.baseUrl);
  if (!cekUrl.ok) {
    return NextResponse.json({ galat: cekUrl.galat }, { status: 400 });
  }

  let ciphertext: string | null = null;
  let hint: string | null = null;
  const apiKey = d.apiKey?.trim() ?? "";
  if (apiKey) {
    if (apiKey.length < 10) {
      return NextResponse.json({ galat: "API Key baru minimal 10 karakter." }, { status: 400 });
    }
    try {
      ciphertext = enkripsiKunci(apiKey, `admin_penyedia_ai:${d.penyedia}`);
      hint = samarkanKunciAdmin(apiKey);
    } catch (e) {
      return NextResponse.json(
        { galat: e instanceof Error ? e.message : "Gagal mengenkripsi kunci API." },
        { status: 500 },
      );
    }
  } else {
    const daftarSaatIni = await ambilDaftarPenyediaAdminUi(auth.supabase).catch(() => []);
    const entriLama = daftarSaatIni.find((item) => item.id === d.id);
    if (!entriLama) {
      return NextResponse.json({ galat: "Entri penyedia AI tidak ditemukan." }, { status: 404 });
    }
    const urlLama = entriLama.baseUrl?.trim().replace(/\/+$/, "") || null;
    const urlBaru = cekUrl.url?.trim().replace(/\/+$/, "") || null;
    if (entriLama.penyedia !== d.penyedia || urlLama !== urlBaru) {
      return NextResponse.json(
        { galat: "Masukkan ulang API Key saat mengubah jenis penyedia atau Base URL." },
        { status: 400 },
      );
    }
  }

  const { data, error } = await auth.supabase.rpc("panel_admin_simpan_penyedia_ai", {
    p_id: d.id,
    p_peran: d.peran,
    p_label: d.label,
    p_penyedia: d.penyedia,
    p_base_url: cekUrl.url,
    p_api_key_ciphertext: ciphertext,
    p_api_key_hint: hint,
    p_model_log: d.modelLog?.trim() || null,
    p_model_berat: d.modelBerat?.trim() || null,
    p_reasoning_effort: d.reasoningEffort ?? null,
    p_aktif: d.aktif ?? true,
  });

  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal memperbarui penyedia AI." }, { status: 400 });
  }

  resetCachePenyediaAdmin();
  return NextResponse.json({ entri: data });
}

export async function DELETE(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const idQuery = url.searchParams.get("id");
  const body = idQuery ? { id: idQuery } : await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ galat: "ID penyedia AI tidak valid." }, { status: 400 });
  }

  const { error } = await auth.supabase.rpc("panel_admin_hapus_penyedia_ai", { p_id: parsed.data.id });
  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menghapus penyedia AI." }, { status: 400 });
  }

  resetCachePenyediaAdmin();
  return NextResponse.json({ ok: true });
}
