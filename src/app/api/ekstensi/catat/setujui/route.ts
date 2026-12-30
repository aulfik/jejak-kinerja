import { NextResponse } from "next/server";
import { z } from "zod";
import type { DrafLog } from "@/lib/ai/log";
import { ambilRencanaAktif } from "@/lib/data";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { tentukanRhkLog } from "@/lib/rhk-log";
import { tahunDari } from "@/lib/tahun";
import { picuWebhookPengguna } from "@/lib/webhook-server";

const SkemaSetujuiEkstensi = z.object({
  pesanId: z.string().uuid(),
  indeks: z.number().int().min(0).max(20),
  rencanaId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) {
    return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  }

  const parsed = SkemaSetujuiEkstensi.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Parameter persetujuan draf tidak valid." }, { status: 400 });
  }

  const { supabase, user } = auth;
  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, `ext-setujui:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const { pesanId, indeks, rencanaId } = parsed.data;

    const { data: pesanRow, error: errPesan } = await supabase
      .from("chat_messages")
      .select("draf")
      .eq("id", pesanId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (errPesan || !pesanRow?.draf) {
      return NextResponse.json({ galat: "Draf pesan tidak ditemukan." }, { status: 404 });
    }

    const draf = pesanRow.draf as DrafLog & { tersimpan?: Record<number, string> };
    const entri = draf.entri?.[indeks];
    if (!entri) {
      return NextResponse.json({ galat: "Entri draf tidak ditemukan." }, { status: 404 });
    }

    const idSudah = draf.tersimpan?.[indeks];
    if (idSudah) {
      return NextResponse.json({ ok: true, duplikat: true, logId: idSudah });
    }

    let targetRhkId: string | null = null;
    if (!entri.isHoliday && entri.rhkCode) {
      const rencana = await ambilRencanaAktif(
        supabase,
        tahunDari(entri.tanggal),
        undefined,
        rencanaId ? { rencanaId } : undefined,
      );
      const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === entri.rhkCode?.toLowerCase());
      if (cocok) targetRhkId = cocok.id;
    }

    const rhk = await tentukanRhkLog(supabase, {
      tanggal: entri.tanggal,
      rhkId: targetRhkId,
      isHoliday: entri.isHoliday,
    });
    if (!rhk.ok) {
      return NextResponse.json({ galat: rhk.galat }, { status: 400 });
    }

    const kunciIdem = `ext:${pesanId}:${indeks}`;
    const { data: log, error: errInsert } = await supabase
      .from("logs")
      .insert({
        user_id: user.id,
        rhk_id: rhk.rhkId,
        menunggu_rhk: rhk.menunggu,
        tanggal: entri.tanggal,
        nama_aktivitas: entri.namaAktivitas,
        deskripsi: entri.deskripsi,
        kuantitas: entri.isHoliday ? null : entri.kuantitas,
        satuan: entri.isHoliday ? null : entri.satuan,
        dokumen_pendukung: entri.dokumenPendukung ?? [],
        is_holiday: entri.isHoliday,
        sumber_chat_id: pesanId,
        idempotency_key: kunciIdem,
      })
      .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas")
      .single();

    if (errInsert?.code === "23505") {
      const { data: sudahAda } = await supabase
        .from("logs")
        .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas")
        .eq("user_id", user.id)
        .eq("idempotency_key", kunciIdem)
        .maybeSingle();
      if (sudahAda) {
        const tersimpanBaru = { ...(draf.tersimpan ?? {}), [indeks]: sudahAda.id as string };
        await supabase
          .from("chat_messages")
          .update({ draf: { ...draf, tersimpan: tersimpanBaru } })
          .eq("id", pesanId)
          .eq("user_id", user.id);
        return NextResponse.json({
          ok: true,
          duplikat: true,
          logId: sudahAda.id,
          log: sudahAda,
        });
      }
    }

    if (errInsert || !log) {
      return NextResponse.json({ galat: "Gagal menyimpan log kegiatan." }, { status: 500 });
    }

    const tersimpanBaru = { ...(draf.tersimpan ?? {}), [indeks]: log.id as string };
    await supabase
      .from("chat_messages")
      .update({ draf: { ...draf, tersimpan: tersimpanBaru } })
      .eq("id", pesanId)
      .eq("user_id", user.id);

    void picuWebhookPengguna({
      userId: user.id,
      event: "log.tersimpan",
      payload: {
        logId: log.id,
        tanggal: log.tanggal,
        rhkId: log.rhk_id,
        menungguRhk: log.menunggu_rhk,
        namaAktivitas: log.nama_aktivitas,
        kuantitas: entri.isHoliday ? null : entri.kuantitas,
        satuan: entri.isHoliday ? null : entri.satuan,
        isHoliday: entri.isHoliday,
        saluran: "ekstensi",
      },
      ringkasan: `${String(log.tanggal)} · ${String(log.nama_aktivitas)}`,
    });

    return NextResponse.json({ ok: true, log });
  } finally {
    slot.lepas();
  }
}
