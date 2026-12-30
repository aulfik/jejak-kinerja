import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaPetakanLog, SYSTEM_PETAKAN_LOG } from "@/lib/ai/revisi";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { ambilRencanaAktif } from "@/lib/data";
import { saringPemetaan, type LogMenunggu } from "@/lib/petakan-log";
import { buangIdInternal } from "@/lib/usulan-log";
import { amanXml } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";

import { rentangBulan } from "@/lib/kalender";

export const maxDuration = 120;

/** Log per panggilan AI; sisanya dipetakan setelah yang pertama diterapkan. */
const BATAS_LOG_PETAKAN = 150;

const Tahun = z.number().int().min(2000).max(2100);
const CariUsulan = z.object({
  tahun: Tahun,
  rencanaId: z.string().uuid().optional(),
  logIds: z.array(z.string().uuid()).min(1).max(BATAS_LOG_PETAKAN).optional(),
  bulan: z.number().int().min(1).max(12).optional(),
  hanyaMenunggu: z.boolean().optional().default(true),
});

async function pengguna() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// Usulan RHK untuk log menunggu atau log/bulan tertentu. Kredit dipotong sesuai token; pengguna yang menerapkan.
export async function POST(request: Request) {
  const { supabase, user } = await pengguna();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = CariUsulan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) return NextResponse.json({ galat: "Parameter pemetaan tidak valid." }, { status: 400 });
  const { tahun, rencanaId, logIds, bulan, hanyaMenunggu } = masukan.data;

  const rencana = await ambilRencanaAktif(
    supabase,
    tahun,
    undefined,
    rencanaId ? { rencanaId } : undefined,
  );
  if (!rencana?.rhk.length) {
    return NextResponse.json({ galat: `Rencana SKP ${tahun} belum ada.` }, { status: 409 });
  }

  const rentang = bulan ? rentangBulan(tahun, bulan) : { mulai: `${tahun}-01-01`, akhir: `${tahun}-12-31` };
  let kueri = supabase
    .from("logs")
    .select("id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan")
    .eq("is_holiday", false)
    .gte("tanggal", rentang.mulai)
    .lte("tanggal", rentang.akhir)
    .order("tanggal")
    .limit(BATAS_LOG_PETAKAN);

  if (logIds?.length) kueri = kueri.in("id", logIds);
  else if (hanyaMenunggu) kueri = kueri.eq("menunggu_rhk", true);

  const { data } = await kueri;
  const logs = (data ?? []) as LogMenunggu[];
  if (!logs.length) return NextResponse.json({ usulan: {} });

  const konteks = [
    `<rhk_aktif tahun="${tahun}">`,
    ...rencana.rhk.map((r) => `${r.code} | ${r.short_title ?? "-"} | ${r.title} | satuan bawaan: ${r.default_satuan ?? "-"}`),
    `</rhk_aktif>`,
    `<log_menunggu>`,
    ...logs.map((l) =>
      amanXml(`${l.id} | ${l.tanggal} | ${l.nama_aktivitas} | ${l.deskripsi} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""}`),
    ),
    `</log_menunggu>`,
  ].join("\n");

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const p = await konteksPengguna(supabase, user.id, "petakan-log");
    const permintaanId = crypto.randomUUID();
    const kredit = await siapkanKreditAtauTolak(supabase, "petakan_log", permintaanId);
    if (!kredit.ok) return kredit.response;

    const hasil = await panggilTerstruktur({
      permintaanId,
      fitur: "log",
      fiturCatat: "petakan_log",
      saluran: "web",
      system: SYSTEM_PETAKAN_LOG,
      konten: [{ type: "text", text: `${p.teks}\n${konteks}` }],
      skema: SkemaPetakanLog,
      supabase,
      userId: user.id,
      signal: request.signal,
      kunciAktifTerikat: kredit.kunciAktif,
    });
    const usulan = saringPemetaan(hasil.pemetaan, logs, rencana.rhk);
    for (const u of Object.values(usulan)) u.alasan = buangIdInternal(u.alasan);
    return NextResponse.json({ usulan });
  } catch (e) {
    if (e instanceof GalatDibatalkan || request.signal.aborted) {
      return NextResponse.json({ galat: "Pemetaan log dibatalkan.", dibatalkan: true }, { status: 499 });
    }
    const galat = e instanceof GalatAI ? e.message : "Usulan RHK belum bisa disusun. Coba ulangi beberapa saat lagi.";
    if (!(e instanceof GalatAI)) console.error("petakan log gagal", e);
    return NextResponse.json({ galat }, { status: 502 });
  } finally {
    slot.lepas();
  }
}

const Terapkan = z.object({
  tahun: Tahun,
  rencanaId: z.string().uuid().optional(),
  pasangan: z.array(z.object({ id: z.string().uuid(), rhkId: z.string().uuid() })).min(1).max(500),
});

// Terapkan pilihan pengguna untuk log kerja di tahun itu ke RHK dari Rencana SKP aktif tahun itu.
export async function PUT(request: Request) {
  const { supabase, user } = await pengguna();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = Terapkan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) return NextResponse.json({ galat: "Data pemetaan tidak valid." }, { status: 400 });
  const { tahun, rencanaId, pasangan } = masukan.data;

  const rencana = await ambilRencanaAktif(
    supabase,
    tahun,
    undefined,
    rencanaId ? { rencanaId } : undefined,
  );
  const sah = new Set((rencana?.rhk ?? []).map((r) => r.id));
  if (pasangan.some((p) => !sah.has(p.rhkId))) {
    return NextResponse.json({ galat: `RHK harus dari Rencana SKP ${tahun} yang aktif.` }, { status: 400 });
  }

  // Deduplikasi berdasarkan log id (pilihan terakhir menang) agar tidak double-update.
  const pasanganUnik = new Map<string, string>();
  for (const p of pasangan) pasanganUnik.set(p.id, p.rhkId);

  const perRhk = new Map<string, string[]>();
  for (const [logId, rhkId] of pasanganUnik) {
    perRhk.set(rhkId, [...(perRhk.get(rhkId) ?? []), logId]);
  }

  let diterapkan = 0;
  for (const [rhkId, ids] of perRhk) {
    const { data, error } = await supabase
      .from("logs")
      .update({ rhk_id: rhkId, menunggu_rhk: false, indikator_teks: null })
      .in("id", ids)
      .eq("is_holiday", false)
      .gte("tanggal", `${tahun}-01-01`)
      .lte("tanggal", `${tahun}-12-31`)
      .select("id");
    if (error) {
      console.error("terapkan pemetaan gagal", error);
      return NextResponse.json({ galat: "Sebagian pemetaan gagal disimpan.", diterapkan }, { status: 500 });
    }
    diterapkan += data?.length ?? 0;
  }

  const { count } = await supabase
    .from("logs")
    .select("id", { count: "exact", head: true })
    .eq("menunggu_rhk", true)
    .gte("tanggal", `${tahun}-01-01`)
    .lte("tanggal", `${tahun}-12-31`);
  return NextResponse.json({ diterapkan, sisa: count ?? 0 });
}
