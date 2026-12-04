import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { kirimAlertAdmin } from "@/lib/alert-admin";
import {
  hitungSelisihRekonsiliasiRiver,
  referensiCronRiverHarian,
  type BarisCronRiwayat,
  type TugasCron,
} from "@/lib/cron";
import { hariIniJakarta } from "@/lib/periode";
import { tarikSaldoRiver, tarikTarifPublikRiver } from "@/lib/river-console-server";
import { serviceSupabase } from "@/lib/supabase/service";

export interface HasilPembersihanCron {
  mcpOauthCodeKadaluarsa: number;
  mcpOauthCodeTerpakai: number;
  mcpOauthClientLama: number;
  telegramKodeKadaluarsa: number;
  telegramUpdateLama: number;
  webhookDeliveryLama: number;
  cronRiwayatLama: number;
}

export interface HasilRekonsiliasiCron {
  ok: boolean;
  dilewati?: boolean;
  alasan?: string;
  galat?: string;
  tanggalWib?: string;
  saldoResmiUsd?: number;
  availableUsd?: number;
  estimasiLokalUsd?: number;
  selisihUsd?: number;
  ledgerDicatat?: boolean;
  referensi?: string;
  tarifTersinkron?: number;
  saldoKritis?: boolean;
}

export async function bersihkanArtefakKedaluwarsa(
  supabase: SupabaseClient,
): Promise<HasilPembersihanCron> {
  const sekarang = Date.now();
  const isoSekarang = new Date(sekarang).toISOString();
  const iso24JamLalu = new Date(sekarang - 24 * 3600_000).toISOString();
  const iso7HariLalu = new Date(sekarang - 7 * 86_400_000).toISOString();
  const iso30HariLalu = new Date(sekarang - 30 * 86_400_000).toISOString();
  const iso90HariLalu = new Date(sekarang - 90 * 86_400_000).toISOString();

  const [r1, r2, r3, r4, r5, r6, r7] = await Promise.all([
    supabase
      .from("mcp_oauth_code")
      .delete({ count: "exact" })
      .lt("expires_at", isoSekarang),
    supabase
      .from("mcp_oauth_code")
      .delete({ count: "exact" })
      .not("used_at", "is", null)
      .lt("created_at", iso24JamLalu),
    supabase
      .from("telegram_kode_tautan")
      .delete({ count: "exact" })
      .lt("berlaku_sampai", iso24JamLalu),
    supabase
      .from("webhook_delivery")
      .delete({ count: "exact" })
      .lt("created_at", iso30HariLalu),
    supabase
      .from("cron_riwayat")
      .delete({ count: "exact" })
      .lt("created_at", iso90HariLalu),
    supabase
      .from("mcp_oauth_client")
      .delete({ count: "exact" })
      .lt("created_at", iso90HariLalu),
    supabase
      .from("telegram_webhook_updates")
      .delete({ count: "exact" })
      .lt("received_at", iso7HariLalu),
  ]);

  return {
    mcpOauthCodeKadaluarsa: r1.count ?? 0,
    mcpOauthCodeTerpakai: r2.count ?? 0,
    mcpOauthClientLama: r6.count ?? 0,
    telegramKodeKadaluarsa: r3.count ?? 0,
    telegramUpdateLama: r7.count ?? 0,
    webhookDeliveryLama: r4.count ?? 0,
    cronRiwayatLama: r5.count ?? 0,
  };
}

export async function rekonsiliasiSaldoRiverHarian(
  supabase: SupabaseClient,
): Promise<HasilRekonsiliasiCron> {
  const saldo = await tarikSaldoRiver();
  if (!saldo.ok) {
    if (saldo.galat === "Kunci API River belum diatur.") {
      return { ok: true, dilewati: true, alasan: saldo.galat };
    }
    void kirimAlertAdmin({
      kunci: "cron_river_gagal",
      judul: "Rekonsiliasi Harian River Gagal",
      detail: `Gagal mengambil saldo River Console: ${saldo.galat}`,
      cooldownMs: 6 * 3600_000,
    });
    return { ok: false, galat: saldo.galat };
  }

  const { data: ringkasRaw, error: errRingkas } = await supabase.rpc("cron_ringkas_saldo_river_lokal");
  if (errRingkas || !ringkasRaw || typeof ringkasRaw !== "object") {
    return {
      ok: false,
      galat: errRingkas?.message || "Gagal menghitung ringkasan saldo lokal River.",
    };
  }

  const ringkas = ringkasRaw as {
    estimasiSaldoUsd?: number;
    kursIdr?: number;
  };
  const estimasiLokalUsd = Number(ringkas.estimasiSaldoUsd ?? 0);
  const kursIdr = Number(ringkas.kursIdr ?? 16000) || 16000;
  const { selisihUsd, perluPenyesuaian } = hitungSelisihRekonsiliasiRiver(
    saldo.balanceUsd,
    estimasiLokalUsd,
  );

  const tanggalWib = hariIniJakarta();
  const referensiHarian = referensiCronRiverHarian(tanggalWib);
  let ledgerDicatat = false;

  if (perluPenyesuaian) {
    const { data: sudahAda } = await supabase
      .from("ledger_penyedia")
      .select("id")
      .eq("penyedia", "river")
      .eq("jenis", "rekonsiliasi")
      .eq("referensi", referensiHarian)
      .maybeSingle();

    if (!sudahAda) {
      const { error: errInsert } = await supabase.from("ledger_penyedia").insert({
        penyedia: "river",
        jenis: "rekonsiliasi",
        jumlah_usd: selisihUsd,
        kurs_idr: kursIdr,
        nominal_idr: Math.round(selisihUsd * kursIdr),
        referensi: referensiHarian,
        catatan: `Rekonsiliasi harian otomatis River Console (Resmi $${saldo.balanceUsd.toFixed(4)} vs Estimasi lokal $${estimasiLokalUsd.toFixed(4)})`,
        tanggal: tanggalWib,
        created_by: "cron:otomatis",
      });
      if (errInsert) {
        return { ok: false, galat: `Gagal menyimpan penyesuaian rekonsiliasi: ${errInsert.message}` };
      }
      ledgerDicatat = true;
    }
  }

  // Sinkronisasi tarif publik River secara best-effort.
  let tarifTersinkron = 0;
  const tarifRes = await tarikTarifPublikRiver();
  if (tarifRes.ok && tarifRes.inference.length > 0) {
    const baris = tarifRes.inference.map((item) => ({
      penyedia: "river",
      model: item.model,
      harga_input_1m: item.input,
      harga_cache_1m: item.cached_input,
      harga_output_1m: item.output,
      catatan: "Sinkron harian otomatis dari console.river.ai/api/public/pricing",
      updated_by: "cron:otomatis",
    }));
    const { error: errTarif } = await supabase
      .from("tarif_model")
      .upsert(baris, { onConflict: "penyedia,model" });
    if (!errTarif) tarifTersinkron = baris.length;
  }

  const saldoKritis =
    saldo.status !== "active" || saldo.balanceUsd <= 2 || saldo.availableUsd <= 1;
  if (saldoKritis) {
    void kirimAlertAdmin({
      kunci: "cron_river_saldo_kritis",
      judul: "Saldo River AI Kritis (Cek Harian)",
      detail: `Status wallet: ${saldo.status}, saldo: $${saldo.balanceUsd.toFixed(4)} (tersedia: $${saldo.availableUsd.toFixed(4)}).`,
      cooldownMs: 6 * 3600_000,
    });
  }

  return {
    ok: true,
    tanggalWib,
    saldoResmiUsd: saldo.balanceUsd,
    availableUsd: saldo.availableUsd,
    estimasiLokalUsd,
    selisihUsd,
    ledgerDicatat,
    referensi: referensiHarian,
    tarifTersinkron,
    saldoKritis,
  };
}

export async function jalankanPemeliharaanHarian(opsi?: {
  tugas?: TugasCron;
  pemicu?: string;
}): Promise<{
  ok: boolean;
  status: "sukses" | "sebagian" | "gagal";
  tugas: TugasCron;
  durasiMs: number;
  ringkasan: Record<string, unknown>;
  galat: string | null;
}> {
  const tugas = opsi?.tugas ?? "semua";
  const pemicu = opsi?.pemicu ?? "sistem";
  const mulai = Date.now();
  const supabase = serviceSupabase();

  if (!supabase) {
    return {
      ok: false,
      status: "gagal",
      tugas,
      durasiMs: 0,
      ringkasan: { pemicu },
      galat: "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.",
    };
  }

  const ringkasan: Record<string, unknown> = { pemicu };
  const daftarGalat: string[] = [];

  if (tugas === "semua" || tugas === "bersihkan") {
    try {
      ringkasan.pembersihan = await bersihkanArtefakKedaluwarsa(supabase);
    } catch (e) {
      daftarGalat.push(
        e instanceof Error ? `Pembersihan: ${e.message}` : "Pembersihan artefak gagal.",
      );
    }
  }

  if (tugas === "semua" || tugas === "rekonsiliasi_river") {
    try {
      const rekon = await rekonsiliasiSaldoRiverHarian(supabase);
      ringkasan.rekonsiliasiRiver = rekon;
      if (!rekon.ok && rekon.galat) {
        daftarGalat.push(`Rekonsiliasi River: ${rekon.galat}`);
      }
    } catch (e) {
      daftarGalat.push(
        e instanceof Error ? `Rekonsiliasi River: ${e.message}` : "Rekonsiliasi River gagal.",
      );
    }
  }

  const durasiMs = Date.now() - mulai;
  const adaHasilSukses = Boolean(ringkasan.pembersihan) || Boolean((ringkasan.rekonsiliasiRiver as { ok?: boolean } | undefined)?.ok);
  const status: "sukses" | "sebagian" | "gagal" =
    daftarGalat.length === 0 ? "sukses" : adaHasilSukses ? "sebagian" : "gagal";
  const galat = daftarGalat.length > 0 ? daftarGalat.join(" | ").slice(0, 500) : null;

  await supabase.from("cron_riwayat").insert({
    tugas,
    status,
    durasi_ms: durasiMs,
    ringkasan,
    galat,
  });

  return {
    ok: status !== "gagal",
    status,
    tugas,
    durasiMs,
    ringkasan,
    galat,
  };
}

export async function ambilRiwayatCronAdmin(batas = 15): Promise<BarisCronRiwayat[]> {
  const supabase = serviceSupabase();
  if (!supabase) return [];

  const { data } = await supabase
    .from("cron_riwayat")
    .select("id, tugas, status, durasi_ms, ringkasan, galat, created_at")
    .order("created_at", { ascending: false })
    .limit(batas);

  return (data ?? []).map((row) => ({
    id: row.id as string,
    tugas: row.tugas as string,
    status: row.status === "sebagian" || row.status === "gagal" ? row.status : "sukses",
    durasiMs: (row.durasi_ms as number | null) ?? null,
    ringkasan: ((row.ringkasan as Record<string, unknown> | null) ?? {}),
    galat: (row.galat as string | null) ?? null,
    createdAt: row.created_at as string,
  }));
}
