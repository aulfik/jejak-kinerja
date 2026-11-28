import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaPetakanLog, SYSTEM_PETAKAN_LOG } from "@/lib/ai/revisi";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { tahanKreditAtauTolak } from "@/lib/kredit-server";
import { ambilRencanaAktif } from "@/lib/data";
import { saringPemetaan, type LogMenunggu } from "@/lib/petakan-log";
import { buangIdInternal } from "@/lib/usulan-log";
import { amanXml } from "@/lib/privasi";

export const maxDuration = 120;

/** Log per panggilan AI; sisanya dipetakan setelah yang pertama diterapkan. */
const BATAS_LOG_PETAKAN = 150;

const Tahun = z.number().int().min(2000).max(2100);

async function pengguna() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// Usulan RHK untuk log yang menunggu. Kredit dipotong sesuai token; pengguna yang menerapkan.
export async function POST(request: Request) {
  const { supabase, user } = await pengguna();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = z.object({ tahun: Tahun }).safeParse(await request.json().catch(() => null));
  if (!masukan.success) return NextResponse.json({ galat: "Tahun tidak valid." }, { status: 400 });
  const { tahun } = masukan.data;

  const rencana = await ambilRencanaAktif(supabase, tahun);
  if (!rencana?.rhk.length) {
    return NextResponse.json({ galat: `Rencana SKP ${tahun} belum ada.` }, { status: 409 });
  }

  const { data } = await supabase
    .from("logs")
    .select("id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan")
    .eq("menunggu_rhk", true)
    .gte("tanggal", `${tahun}-01-01`)
    .lte("tanggal", `${tahun}-12-31`)
    .order("tanggal")
    .limit(BATAS_LOG_PETAKAN);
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

  const p = await konteksPengguna(supabase, user.id, "petakan-log");
  const permintaanId = crypto.randomUUID();
  const tolak = await tahanKreditAtauTolak(supabase, "petakan_log", permintaanId);
  if (tolak) return tolak;
  try {
    const hasil = await panggilTerstruktur({
      permintaanId,
      fitur: "log",
      fiturCatat: "petakan_log",
      system: SYSTEM_PETAKAN_LOG,
      konten: [{ type: "text", text: `${p.teks}\n${konteks}` }],
      skema: SkemaPetakanLog,
      supabase,
      userId: user.id,
    });
    const usulan = saringPemetaan(hasil.pemetaan, logs, rencana.rhk);
    for (const u of Object.values(usulan)) u.alasan = buangIdInternal(u.alasan);
    return NextResponse.json({ usulan });
  } catch (e) {
    const galat = e instanceof GalatAI ? e.message : "Terjadi kesalahan saat menyusun usulan.";
    if (!(e instanceof GalatAI)) console.error("petakan log gagal", e);
    return NextResponse.json({ galat }, { status: 502 });
  }
}

const Terapkan = z.object({
  tahun: Tahun,
  pasangan: z.array(z.object({ id: z.string().uuid(), rhkId: z.string().uuid() })).min(1).max(500),
});

// Terapkan pilihan pengguna. Hanya log yang masih menunggu di tahun itu dan RHK dari Rencana SKP aktif tahun itu.
export async function PUT(request: Request) {
  const { supabase, user } = await pengguna();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = Terapkan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) return NextResponse.json({ galat: "Data pemetaan tidak valid." }, { status: 400 });
  const { tahun, pasangan } = masukan.data;

  const rencana = await ambilRencanaAktif(supabase, tahun);
  const sah = new Set((rencana?.rhk ?? []).map((r) => r.id));
  if (pasangan.some((p) => !sah.has(p.rhkId))) {
    return NextResponse.json({ galat: `RHK harus dari Rencana SKP ${tahun} yang aktif.` }, { status: 400 });
  }

  const perRhk = new Map<string, string[]>();
  for (const p of pasangan) perRhk.set(p.rhkId, [...(perRhk.get(p.rhkId) ?? []), p.id]);

  let diterapkan = 0;
  for (const [rhkId, ids] of perRhk) {
    const { data, error } = await supabase
      .from("logs")
      .update({ rhk_id: rhkId })
      .in("id", ids)
      .eq("menunggu_rhk", true)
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
