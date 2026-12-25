import "server-only";
import dns from "node:dns/promises";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceSupabase } from "@/lib/supabase/service";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";
import { buatFetchAmanTersemat } from "@/lib/ssrf-fetch";
import {
  BASE_URL_BAWAAN,
  adalahIpPrivat,
  sedangProduksi,
  validasiBaseUrlAman,
  type EntriPenyediaAdmin,
  type JenisPenyediaAdmin,
  type KonfigAiGlobal,
  type ModePenyediaGlobal,
} from "@/lib/ai-penyedia";

export interface PenyediaTerpecahkan {
  id: string | null;
  sumber: "db" | "env";
  peran: "utama" | "cadangan";
  label: string;
  penyedia: JenisPenyediaAdmin;
  baseUrl: string;
  apiKey: string;
  modelLog: string | null;
  modelBerat: string | null;
  reasoningEffort: "low" | "high" | null;
}

const TTL_KONFIG_MS = 30_000;
let cacheKonfig: {
  dibacaPada: number;
  daftar: PenyediaTerpecahkan[];
  global: KonfigAiGlobal;
} | null = null;

const cacheKlienSdk = new Map<string, { dibuatPada: number; klien: unknown }>();

export function resetCachePenyediaAdmin(): void {
  cacheKonfig = null;
  cacheKlienSdk.clear();
}

export function ambilDariCacheKlien<T>(kunci: string, buat: () => T): T {
  const sekarang = Date.now();
  const ada = cacheKlienSdk.get(kunci);
  if (ada && sekarang - ada.dibuatPada < TTL_KONFIG_MS) {
    return ada.klien as T;
  }
  const klien = buat();
  cacheKlienSdk.set(kunci, { dibuatPada: sekarang, klien });
  return klien;
}

/** Verifikasi DNS agar hostname tidak me-resolve ke IP privat/metadata (proteksi DNS rebinding). */
export async function verifikasiUrlDanDnsAman(raw?: string | null): Promise<{ ok: true; url: string | null } | { ok: false; galat: string }> {
  const cek = validasiBaseUrlAman(raw);
  if (!cek.ok) return cek;
  if (!cek.url) return cek;

  const produksi = sedangProduksi();
  const hostname = new URL(cek.url).hostname.replace(/^\[|\]$/g, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(":")) {
    return cek;
  }

  try {
    const hasil = await dns.lookup(hostname, { all: true });
    for (const item of hasil) {
      if (adalahIpPrivat(item.address, !produksi)) {
        return { ok: false, galat: "Hostname Base URL mengarah ke alamat jaringan privat atau metadata." };
      }
    }
  } catch {
    return { ok: false, galat: "Hostname Base URL tidak dapat diresolusi DNS." };
  }

  return cek;
}

function uraiKonfigGlobal(nilai: unknown): KonfigAiGlobal {
  if (!nilai || typeof nilai !== "object") {
    return { penyediaAktif: null, failoverAktif: true };
  }
  const obj = nilai as Record<string, unknown>;
  const p = obj.penyediaAktif;
  const penyediaAktif =
    p === "river" || p === "anthropic" || p === "openai_kompatibel" || p === "palsu"
      ? (p as ModePenyediaGlobal)
      : null;
  const failoverAktif = typeof obj.failoverAktif === "boolean" ? obj.failoverAktif : true;
  return { penyediaAktif, failoverAktif };
}

export async function ambilKonfigAiGlobalServer(supabase?: SupabaseClient): Promise<KonfigAiGlobal> {
  const klien = supabase ?? serviceSupabase();
  if (!klien) return { penyediaAktif: null, failoverAktif: true };
  const { data, error } = await klien
    .from("pengaturan_aplikasi")
    .select("nilai")
    .eq("kunci", "ai_konfig_global")
    .maybeSingle();
  if (error || !data) return { penyediaAktif: null, failoverAktif: true };
  return uraiKonfigGlobal(data.nilai);
}

export async function ambilDaftarPenyediaAdminUi(supabase: SupabaseClient): Promise<EntriPenyediaAdmin[]> {
  const { data, error } = await supabase.rpc("panel_admin_daftar_penyedia_ai");
  if (error || !Array.isArray(data)) {
    throw new Error(error?.message || "Gagal memuat daftar penyedia AI.");
  }
  return data as EntriPenyediaAdmin[];
}

/**
 * Ambil konfigurasi AI global dan daftar penyedia aktif dari admin_penyedia_ai (melalui service_role)
 * dengan cache singkat 30 detik. Bila service_role belum diatur atau tabel kosong, kembalikan daftar kosong
 * agar klien.ts otomatis fallback ke environment variable.
 */
export async function ambilResolusiPenyediaAdmin(supabasePengguna?: SupabaseClient): Promise<{
  global: KonfigAiGlobal;
  daftar: PenyediaTerpecahkan[];
}> {
  const sekarang = Date.now();
  if (cacheKonfig && sekarang - cacheKonfig.dibacaPada < TTL_KONFIG_MS) {
    return { global: cacheKonfig.global, daftar: cacheKonfig.daftar };
  }

  const service = serviceSupabase();
  const klienKonfig = service ?? supabasePengguna;
  const global = await ambilKonfigAiGlobalServer(klienKonfig);

  if (!service) {
    return { global, daftar: [] };
  }

  const { data, error } = await service
    .from("admin_penyedia_ai")
    .select("id, urutan, peran, label, penyedia, base_url, api_key_ciphertext, model_log, model_berat, reasoning_effort, aktif")
    .eq("aktif", true)
    .order("urutan", { ascending: true });

  if (error || !Array.isArray(data)) {
    if (error) console.error("Gagal membaca admin_penyedia_ai:", error.message);
    return { global, daftar: [] };
  }

  const terurut = [...data].sort((a, b) => {
    if (a.peran === "utama" && b.peran !== "utama") return -1;
    if (a.peran !== "utama" && b.peran === "utama") return 1;
    return (a.urutan ?? 0) - (b.urutan ?? 0);
  });

  const daftar: PenyediaTerpecahkan[] = [];
  for (const row of terurut) {
    try {
      const jenis = row.penyedia as JenisPenyediaAdmin;
      const apiKey = dekripsiKunci(row.api_key_ciphertext as string, `admin_penyedia_ai:${jenis}`);
      const baseCek = await verifikasiUrlDanDnsAman((row.base_url as string | null) ?? null);
      if (!baseCek.ok) {
        console.error(`Base URL tidak valid pada penyedia ${row.label}:`, baseCek.galat);
        continue;
      }
      daftar.push({
        id: row.id as string,
        sumber: "db",
        peran: row.peran as "utama" | "cadangan",
        label: row.label as string,
        penyedia: jenis,
        baseUrl: baseCek.url ?? BASE_URL_BAWAAN[jenis],
        apiKey,
        modelLog: (row.model_log as string | null) ?? null,
        modelBerat: (row.model_berat as string | null) ?? null,
        reasoningEffort: (row.reasoning_effort as "low" | "high" | null) ?? null,
      });
    } catch (err) {
      console.error(
        `Gagal mendekripsi kunci penyedia ${row.label}:`,
        err instanceof Error ? err.message : "galat",
      );
    }
  }

  cacheKonfig = { dibacaPada: sekarang, daftar, global };
  return { global, daftar };
}

export async function catatStatusRuntimePenyedia(
  id: string | null,
  status: "sukses" | "gagal",
  galat?: string | null,
): Promise<void> {
  if (!id) return;
  const service = serviceSupabase();
  if (!service) return;
  try {
    await service
      .from("admin_penyedia_ai")
      .update({
        status_terakhir: status,
        galat_terakhir: galat ? galat.slice(0, 300) : null,
        terakhir_diuji_at: new Date().toISOString(),
      })
      .eq("id", id);
  } catch {
    // Pencatatan status runtime tidak boleh menggagalkan alur panggilan AI.
  }
}

export async function ujiKoneksiPenyediaServer(params: {
  penyedia: JenisPenyediaAdmin;
  baseUrl?: string | null;
  apiKey: string;
}): Promise<{ ok: boolean; status: "sukses" | "gagal"; durasiMs: number; modelTersedia: string[]; galat?: string }> {
  const mulai = Date.now();
  const cekUrl = await verifikasiUrlDanDnsAman(params.baseUrl);
  if (!cekUrl.ok) {
    return { ok: false, status: "gagal", durasiMs: Date.now() - mulai, modelTersedia: [], galat: cekUrl.galat };
  }

  const baseUrl = cekUrl.url ?? BASE_URL_BAWAAN[params.penyedia];

  const fetchAman = buatFetchAmanTersemat({
    timeoutMs: 12_000,
    maksByteRespons: 2 * 1024 * 1024,
    // verifikasiUrlDanDnsAman(params.baseUrl) di atas sudah menolak query string pada input pengguna;
    // SDK resmi Anthropic menambahkan ?limit=20 saat memanggil models.list().
    izinQuery: params.penyedia === "anthropic",
  });

  try {
    if (params.penyedia === "anthropic") {
      const klien = new Anthropic({
        apiKey: params.apiKey,
        ...(cekUrl.url ? { baseURL: cekUrl.url } : {}),
        timeout: 12_000,
        fetch: fetchAman,
      });
      const daftar = await klien.models.list({ limit: 20 });
      const modelTersedia = daftar.data.map((m) => m.id).slice(0, 20);
      return { ok: true, status: "sukses", durasiMs: Date.now() - mulai, modelTersedia };
    }

    const klien = new OpenAI({
      apiKey: params.apiKey,
      baseURL: baseUrl,
      timeout: 12_000,
      fetch: fetchAman,
    });
    const daftar = await klien.models.list();
    const modelTersedia: string[] = [];
    for await (const m of daftar) {
      modelTersedia.push(m.id);
      if (modelTersedia.length >= 25) break;
    }
    return { ok: true, status: "sukses", durasiMs: Date.now() - mulai, modelTersedia };
  } catch (e) {
    const pesan = e instanceof Error ? e.message : "Koneksi ke penyedia AI gagal.";
    return {
      ok: false,
      status: "gagal",
      durasiMs: Date.now() - mulai,
      modelTersedia: [],
      galat: pesan.slice(0, 250),
    };
  }
}
