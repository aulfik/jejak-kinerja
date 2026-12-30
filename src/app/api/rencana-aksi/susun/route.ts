import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";
import {
  periksaDrafRencanaAksi,
  SkemaDrafRencanaAksi,
  SYSTEM_RENCANA_AKSI,
  type DrafRencanaAksi,
} from "@/lib/ai/rencana-aksi";
import { ambilRencanaAktif } from "@/lib/data";
import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { labelPeriode, PERIODE, PERIODE_SEMUA, rentangPeriode } from "@/lib/periode";
import { amanXml } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { buatResponStreamSse, inginStreamSse } from "@/lib/sse-server";
import { konteksTahun } from "@/lib/tahun-server";

export const maxDuration = 300;

const Masukan = z.object({
  periode: z.enum(PERIODE_SEMUA),
  tahun: z.number().int().min(2000).max(2100).optional(),
  rencanaId: z.string().uuid().optional(),
  rhkCode: z.string().trim().min(1),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  putaranId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = Masukan.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Data permintaan tidak valid." }, { status: 400 });
  }
  const { periode, rhkCode, indikatorKunci, putaranId, rencanaId: rencanaIdBody } = parsed.data;

  const ctx = await konteksTahun();
  const tahunDipakai = parsed.data.tahun ?? ctx.tahun;
  const rencanaIdDipakai = rencanaIdBody ?? (tahunDipakai === ctx.tahun ? ctx.rencanaId : null);
  const rencana = await ambilRencanaAktif(
    supabase,
    tahunDipakai,
    undefined,
    rencanaIdDipakai ? { rencanaId: rencanaIdDipakai } : undefined,
  );
  if (!rencana) return NextResponse.json({ galat: "Belum ada Rencana SKP." }, { status: 400 });
  if (rencana.portal !== "bkn" && !(PERIODE as readonly string[]).includes(periode)) {
    return NextResponse.json(
      { galat: "Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN." },
      { status: 400 },
    );
  }

  const targetRhk = rencana.rhk.find((r) => r.code === rhkCode);
  if (!targetRhk) {
    return NextResponse.json({ galat: `RHK ${rhkCode} tidak ditemukan.` }, { status: 400 });
  }

  const { mulai, akhir } = rentangPeriode(periode, rencana.tahun);
  const { data: riwayat } = await supabase
    .from("rencana_aksi")
    .select("periode, indikator_kunci, deskripsi, target")
    .eq("rhk_id", targetRhk.id)
    .eq("tahun", rencana.tahun)
    .neq("periode", periode)
    .order("periode", { ascending: true })
    .limit(30);

  const konteks = [
    `<portal>${rencana.portal === "bkn" ? "bkn" : "osdm"}</portal>`,
    `<periode kunci="${periode}" label="${labelPeriode(periode)}">Rentang: ${mulai} s.d. ${akhir}</periode>`,
    `<tahun>${rencana.tahun}</tahun>`,
    `<pendekatan>${amanXml(rencana.pendekatan ?? "-")}</pendekatan>`,
    `<indikator_kunci>${amanXml(indikatorKunci)}</indikator_kunci>`,
    `<rhk code="${amanXml(targetRhk.code)}" jenis="${targetRhk.jenis}">`,
    `Judul: ${amanXml(targetRhk.title)}`,
    `Target tahunan: ${amanXml(targetRhk.target_deskripsi ?? "-")}`,
    `Indikator IKI: ${amanXml(JSON.stringify(targetRhk.indikator_terstruktur ?? targetRhk.indikator))}`,
    `Riwayat rencana aksi periode lain: ${
      riwayat?.length
        ? amanXml(
            riwayat
              .map((r) => `[${r.periode}] ${r.deskripsi}${r.target ? ` (target: ${r.target})` : ""}`)
              .join(" || "),
          )
        : "-"
    }`,
    `</rhk>`,
  ].join("\n");

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  const idPutaran = putaranId ?? crypto.randomUUID();

  const jalankan = async (
    signal: AbortSignal,
    onTahap?: (tahap: string, pesan: string) => void,
  ): Promise<
    | { ok: true; draf: DrafRencanaAksi; tahun: number; periode: string }
    | { ok: false; status: number; payload: Record<string, unknown> }
  > => {
    onTahap?.("kredit", `Memeriksa kredit untuk rencana aksi ${targetRhk.code}…`);
    const kredit = await siapkanKreditAtauTolak(supabase, "rencana_aksi", idPutaran);
    if (!kredit.ok) {
      const jsonTolak = (await kredit.response.json().catch(() => ({}))) as Record<string, unknown>;
      return { ok: false, status: kredit.response.status, payload: jsonTolak };
    }
    if (signal.aborted) {
      if (!kredit.kunciAktif) await lepasKreditTahan(supabase, idPutaran);
      return { ok: false, status: 499, payload: { galat: "Penyusunan dibatalkan.", dibatalkan: true } };
    }

    onTahap?.("ai", `Menyusun draf rencana aksi AI untuk ${targetRhk.code}…`);
    const draf = await panggilTerstruktur({
      fitur: "rencana_aksi",
      saluran: "web",
      system: SYSTEM_RENCANA_AKSI,
      konten: [{ type: "text", text: konteks }],
      skema: SkemaDrafRencanaAksi,
      supabase,
      userId: user.id,
      permintaanId: idPutaran,
      periode,
      signal,
      kunciAktifTerikat: kredit.kunciAktif,
      periksa: (d) => periksaDrafRencanaAksi(d, { rhkCode: targetRhk.code }),
    });

    onTahap?.("selesai", `Merapikan draf ${targetRhk.code}…`);
    return {
      ok: true,
      draf: {
        ...draf,
        rhkCode: targetRhk.code,
        butir: draf.butir.map((b) => ({
          indikatorKunci: (b.indikatorKunci || indikatorKunci || "").trim(),
          deskripsi: b.deskripsi.trim().slice(0, 255),
          target: b.target.trim().slice(0, 255),
        })),
      },
      tahun: rencana.tahun,
      periode,
    };
  };

  if (!inginStreamSse(request)) {
    try {
      const hasil = await jalankan(request.signal);
      if (!hasil.ok) return NextResponse.json(hasil.payload, { status: hasil.status });
      return NextResponse.json({ draf: hasil.draf, tahun: hasil.tahun, periode: hasil.periode });
    } catch (e) {
      if (e instanceof GalatDibatalkan || request.signal.aborted) {
        return NextResponse.json({ galat: "Penyusunan dibatalkan.", dibatalkan: true }, { status: 499 });
      }
      const pesan =
        e instanceof GalatAI
          ? e.message
          : "Draf rencana aksi belum bisa disusun. Coba ulangi beberapa saat lagi.";
      if (!(e instanceof GalatAI)) console.error("rencana aksi susun gagal", e);
      return NextResponse.json({ galat: pesan }, { status: 502 });
    } finally {
      slot.lepas();
    }
  }

  return buatResponStreamSse(
    request,
    async ({ signal, kirimTahap, kirimEvent }) => {
      try {
        kirimTahap("validasi", `Menyiapkan data ${targetRhk.code}…`);
        const hasil = await jalankan(signal, kirimTahap);
        if (!hasil.ok) {
          kirimEvent("galat", { status: hasil.status, ...hasil.payload });
          return;
        }
        kirimEvent("hasil", { draf: hasil.draf, tahun: hasil.tahun, periode: hasil.periode });
      } catch (e) {
        if (e instanceof GalatDibatalkan || signal.aborted) {
          kirimEvent("galat", { status: 499, galat: "Penyusunan dibatalkan.", dibatalkan: true });
          return;
        }
        const pesan =
          e instanceof GalatAI
            ? e.message
            : "Draf rencana aksi belum bisa disusun. Coba ulangi beberapa saat lagi.";
        if (!(e instanceof GalatAI)) console.error("rencana aksi susun gagal", e);
        kirimEvent("galat", { status: 502, galat: pesan });
      }
    },
    () => slot.lepas(),
  );
}
