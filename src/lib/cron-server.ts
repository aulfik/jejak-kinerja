import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { kirimAlertAdmin } from "@/lib/alert-admin";
import {
  hitungSelisihRekonsiliasiRiver,
  referensiCronRiverHarian,
  type BarisCronRiwayat,
  type TugasCron,
} from "@/lib/cron";
import {
  akhirPekan,
  daftarHariKerjaKosongRentang,
  mulaiPeriodeRencana,
  rentangBulan,
  rentangMingguIni,
  ringkasHariKerjaMingguIni,
  statusHari,
  type LogKalender,
} from "@/lib/kalender";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import { ambilSemuaHalaman, pecahBatch } from "@/lib/paginasi-supabase";
import {
  buatKandidatPengingatHarian,
  kunciPengingatHarian,
  susunPesanPengingatHarianTelegram,
} from "@/lib/notifikasi";
import { pengingatTelegramAktif } from "@/lib/onboarding";
import { hariIniJakarta } from "@/lib/periode";
import { tarikSaldoRiver, tarikTarifPublikRiver } from "@/lib/river-console-server";
import { serviceSupabase } from "@/lib/supabase/service";
import { tahunDari } from "@/lib/tahun";
import { kirimPesanTelegram } from "@/lib/telegram-server";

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

export interface HasilPengingatHarianCron {
  ok: boolean;
  dilewati?: boolean;
  alasan?: string;
  tanggalWib: string;
  penggunaDiperiksa: number;
  penggunaKosong: number;
  notifikasiDibuat: number;
  telegramTerkirim: number;
  telegramDilewatiOptOut: number;
  telegramGagal: number;
  sudahTerkirimSebelumnya: number;
  galat?: string;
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

/**
 * Memeriksa hari kerja kosong pada minggu & bulan berjalan untuk pengguna aktif,
 * lalu menyisipkan notifikasi in-app dan mengirim pengingat Telegram (opt-out dihormati, idempoten per hari).
 */
export async function kirimPengingatHarianKosong(
  supabase: SupabaseClient,
  opsi?: {
    hariIni?: string;
    asalUrl?: string;
    kirimTelegram?: typeof kirimPesanTelegram;
  },
): Promise<HasilPengingatHarianCron> {
  const hariIni = opsi?.hariIni ?? hariIniJakarta();
  const asalUrl = (
    opsi?.asalUrl ||
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://jejakkinerja.id"
  ).replace(/\/+$/, "");
  const kirimTg = opsi?.kirimTelegram ?? kirimPesanTelegram;

  const hasilDasar = (): HasilPengingatHarianCron => ({
    ok: true,
    tanggalWib: hariIni,
    penggunaDiperiksa: 0,
    penggunaKosong: 0,
    notifikasiDibuat: 0,
    telegramTerkirim: 0,
    telegramDilewatiOptOut: 0,
    telegramGagal: 0,
    sudahTerkirimSebelumnya: 0,
  });

  if (akhirPekan(hariIni)) {
    return { ...hasilDasar(), dilewati: true, alasan: "Akhir pekan" };
  }

  const tahunIni = tahunDari(hariIni);
  const minggu = rentangMingguIni(hariIni);
  const bulan = rentangBulan(Number(hariIni.slice(0, 4)), Number(hariIni.slice(5, 7)));
  const awalRentang = minggu.mulai < bulan.mulai ? minggu.mulai : bulan.mulai;
  const akhirRentang = minggu.akhir > bulan.akhir ? minggu.akhir : bulan.akhir;

  const liburRentang = await ambilHariLiburRentang(supabase, awalRentang, akhirRentang);
  const liburHariIni = liburRentang.find((l) => l.tanggal === hariIni);
  if (liburHariIni) {
    return { ...hasilDasar(), dilewati: true, alasan: `Hari libur: ${liburHariIni.nama}` };
  }

  const { data: rencanaRows, error: errRencana } = await ambilSemuaHalaman<{
    user_id: string;
    periode?: string | null;
  }>((dari, sampai) =>
    supabase
      .from("rencana_skp")
      .select("user_id, periode:dokumen->>periode")
      .eq("tahun", tahunIni)
      .eq("status", "aktif")
      .order("id", { ascending: true })
      .range(dari, sampai),
  );

  if (errRencana) {
    return { ...hasilDasar(), ok: false, galat: errRencana.message };
  }
  if (!rencanaRows || rencanaRows.length === 0) {
    return hasilDasar();
  }

  const rencanaPerUser = new Map<string, string | null>();
  for (const row of rencanaRows) {
    if (!rencanaPerUser.has(row.user_id)) {
      rencanaPerUser.set(row.user_id, row.periode ?? null);
    }
  }
  const userIds = [...rencanaPerUser.keys()];
  const kunciHari = kunciPengingatHarian(hariIni);
  const batches = pecahBatch(userIds, 100);

  const logsRows: { user_id: string; tanggal: string; is_holiday: boolean }[] = [];
  const telegramRows: { user_id: string; chat_id: number; aktif: boolean }[] = [];
  const profilRows: { id: string; onboarding: unknown }[] = [];
  const notifAdaRows: { user_id: string }[] = [];

  for (const batch of batches) {
    const [resLogs, resTelegram, resProfiles, resNotifAda] = await Promise.all([
      ambilSemuaHalaman<{ user_id: string; tanggal: string; is_holiday: boolean }>((dari, sampai) =>
        supabase
          .from("logs")
          .select("user_id, tanggal, is_holiday")
          .in("user_id", batch)
          .gte("tanggal", awalRentang)
          .lte("tanggal", hariIni)
          .order("id", { ascending: true })
          .range(dari, sampai),
      ),
      ambilSemuaHalaman<{ user_id: string; chat_id: number; aktif: boolean }>((dari, sampai) =>
        supabase
          .from("telegram_tautan")
          .select("user_id, chat_id, aktif")
          .in("user_id", batch)
          .eq("aktif", true)
          .order("user_id", { ascending: true })
          .range(dari, sampai),
      ),
      ambilSemuaHalaman<{ id: string; onboarding: unknown }>((dari, sampai) =>
        supabase
          .from("profiles")
          .select("id, onboarding")
          .in("id", batch)
          .order("id", { ascending: true })
          .range(dari, sampai),
      ),
      ambilSemuaHalaman<{ user_id: string }>((dari, sampai) =>
        supabase
          .from("notifikasi")
          .select("user_id")
          .in("user_id", batch)
          .eq("kunci", kunciHari)
          .order("id", { ascending: true })
          .range(dari, sampai),
      ),
    ]);
    const errBatch = resLogs.error || resTelegram.error || resProfiles.error || resNotifAda.error;
    if (errBatch) {
      return { ...hasilDasar(), ok: false, galat: errBatch.message };
    }
    logsRows.push(...(resLogs.data ?? []));
    telegramRows.push(...(resTelegram.data ?? []));
    profilRows.push(...(resProfiles.data ?? []));
    notifAdaRows.push(...(resNotifAda.data ?? []));
  }

  const logsPerUser = new Map<string, LogKalender[]>();
  for (const row of logsRows) {
    const arr = logsPerUser.get(row.user_id);
    const entri: LogKalender = { tanggal: row.tanggal, is_holiday: Boolean(row.is_holiday) };
    if (arr) arr.push(entri);
    else logsPerUser.set(row.user_id, [entri]);
  }

  const telegramPerUser = new Map<string, { chat_id: number; aktif: boolean }>();
  for (const row of telegramRows) {
    telegramPerUser.set(row.user_id, { chat_id: Number(row.chat_id), aktif: Boolean(row.aktif) });
  }

  const profilPerUser = new Map<string, unknown>();
  for (const row of profilRows) {
    profilPerUser.set(row.id, row.onboarding);
  }

  const sudahAdaSet = new Set(notifAdaRows.map((r) => r.user_id));

  const hasil = {
    ...hasilDasar(),
    penggunaDiperiksa: userIds.length,
  };
  const bolehKirimTelegram = Boolean(opsi?.kirimTelegram || process.env.TELEGRAM_BOT_TOKEN?.trim());

  for (const userId of userIds) {
    const mulaiPeriode = mulaiPeriodeRencana(rencanaPerUser.get(userId), tahunIni);
    const logUser = logsPerUser.get(userId) ?? [];
    const logUserHariIni = logUser.filter((l) => l.tanggal === hariIni);
    const statusHariIni = statusHari(hariIni, {
      hariIni,
      mulaiPeriode,
      logs: logUserHariIni,
      libur: null,
    });
    if (statusHariIni === "cuti") continue;

    const ringkasMinggu = ringkasHariKerjaMingguIni({
      hariIni,
      mulaiPeriode,
      logs: logUser,
      libur: liburRentang,
    });
    if (ringkasMinggu.kosong.length === 0) continue;

    hasil.penggunaKosong += 1;
    if (sudahAdaSet.has(userId)) {
      hasil.sudahTerkirimSebelumnya += 1;
      continue;
    }

    const kosongBulanIni = daftarHariKerjaKosongRentang({
      mulai: bulan.mulai,
      akhir: hariIni,
      hariIni,
      mulaiPeriode,
      logs: logUser,
      libur: liburRentang,
    }).length;

    const kandidat = buatKandidatPengingatHarian({
      hariIni,
      kosongMingguIni: ringkasMinggu.kosong,
      kosongBulanIni,
    });
    if (kandidat) {
      const { error: errNotif } = await supabase.from("notifikasi").upsert(
        {
          user_id: userId,
          kunci: kandidat.kunci,
          jenis: kandidat.jenis,
          judul: kandidat.judul,
          isi: kandidat.isi,
          tautan: kandidat.tautan,
        },
        { onConflict: "user_id,kunci", ignoreDuplicates: true },
      );
      if (!errNotif) {
        hasil.notifikasiDibuat += 1;
      }
    }

    const tg = telegramPerUser.get(userId);
    if (tg && tg.aktif && tg.chat_id > 0) {
      if (!pengingatTelegramAktif(profilPerUser.get(userId))) {
        hasil.telegramDilewatiOptOut += 1;
      } else if (bolehKirimTelegram) {
        const pesan = susunPesanPengingatHarianTelegram({
          hariIni,
          statusHariIni,
          kosongMingguIni: ringkasMinggu.kosong,
          kosongBulanIni,
          asalUrl,
        });
        if (pesan) {
          const terkirim = await kirimTg({
            chatId: tg.chat_id,
            text: pesan.teks,
            keyboard: pesan.keyboard,
          });
          if (terkirim) hasil.telegramTerkirim += 1;
          else hasil.telegramGagal += 1;
        }
      }
    }
  }

  return hasil;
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
    console.error("[cron-server] SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.");
    return {
      ok: false,
      status: "gagal",
      tugas,
      durasiMs: 0,
      ringkasan: { pemicu },
      galat: "Layanan pemeliharaan belum diaktifkan di server ini.",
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

  if (tugas === "semua" || tugas === "pengingat_harian") {
    try {
      const pengingat = await kirimPengingatHarianKosong(supabase);
      ringkasan.pengingatHarian = pengingat;
      if (!pengingat.ok && pengingat.galat) {
        daftarGalat.push(`Pengingat Harian: ${pengingat.galat}`);
      }
    } catch (e) {
      daftarGalat.push(
        e instanceof Error ? `Pengingat Harian: ${e.message}` : "Pengingat harian gagal.",
      );
    }
  }

  const durasiMs = Date.now() - mulai;
  const adaHasilSukses =
    Boolean(ringkasan.pembersihan) ||
    Boolean((ringkasan.rekonsiliasiRiver as { ok?: boolean } | undefined)?.ok) ||
    Boolean((ringkasan.pengingatHarian as { ok?: boolean } | undefined)?.ok);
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
