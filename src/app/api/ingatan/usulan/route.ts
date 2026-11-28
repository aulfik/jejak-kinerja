import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { DrafLog } from "@/lib/ai/log";
import { susunUsulanKoreksi, type PasanganKoreksi } from "@/lib/koreksi";

// Usulan ingatan dari pola koreksi: draf AI di chat_messages dibandingkan dengan log yang disimpan.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const [{ data: pesan }, { data: ingatan }, { data: rhk }] = await Promise.all([
    supabase
      .from("chat_messages")
      .select("draf")
      .eq("role", "assistant")
      .not("draf", "is", null)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("ingatan").select("isi"),
    supabase.from("rhk").select("id, code"),
  ]);

  const drafPerLog = new Map<string, PasanganKoreksi["draf"]>();
  for (const m of pesan ?? []) {
    const d = m.draf as (DrafLog & { tersimpan?: Record<string, string> }) | null;
    for (const [indeks, logId] of Object.entries(d?.tersimpan ?? {})) {
      const e = d?.entri?.[Number(indeks)];
      if (e) drafPerLog.set(logId, { rhkCode: e.rhkCode, satuan: e.satuan, dokumenPendukung: e.dokumenPendukung ?? [], namaAktivitas: e.namaAktivitas });
    }
  }
  if (drafPerLog.size === 0) return NextResponse.json({ usulan: [] });

  const { data: logs } = await supabase
    .from("logs")
    .select("id, rhk_id, satuan, dokumen_pendukung, nama_aktivitas")
    .in("id", [...drafPerLog.keys()]);
  const kode = new Map((rhk ?? []).map((r) => [r.id, r.code as string]));
  const pasangan: PasanganKoreksi[] = (logs ?? []).map((l) => ({
    draf: drafPerLog.get(l.id)!,
    log: {
      rhkCode: l.rhk_id ? (kode.get(l.rhk_id) ?? null) : null,
      satuan: l.satuan,
      dokumenPendukung: l.dokumen_pendukung ?? [],
      namaAktivitas: l.nama_aktivitas,
    },
  }));

  return NextResponse.json({ usulan: susunUsulanKoreksi(pasangan, (ingatan ?? []).map((i) => i.isi)) });
}
