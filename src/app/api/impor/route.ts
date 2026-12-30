import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaDrafRencanaAi, SYSTEM_IMPOR, type DrafRencana } from "@/lib/ai/impor";
import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { normalisasiKode } from "@/lib/rencana";
import { PdfTidakTerbaca, teksPdf } from "@/lib/ai/konversi";
import { mintaRevisiRencana, permintaanLengkapi } from "@/lib/ai/revisi-rencana";
import { periksaRhkBersumber } from "@/lib/periksa-impor";
import { amanXml, bersihkanNipDraf, redaksiSensitif } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { buatResponStreamSse, inginStreamSse } from "@/lib/sse-server";

export const maxDuration = 300;

// Vercel membatasi isi permintaan ±4,5 MB; PDF Rencana SKP biasanya < 1 MB.
const BATAS_PDF = 4 * 1024 * 1024;
const BATAS_BODY_IMPOR = 6 * 1024 * 1024;
const BATAS_TEKS_IMPOR = 100_000;

// Teks pendek tetap diterima: isi yang belum lengkap dilengkapi pengguna lewat chat di layar periksa.
const MIN_TEKS_IMPOR = 40;
// Pelengkapan RHK yang kurang berhenti setelah batas ini supaya permintaan tetap di bawah 300 detik.
const BATAS_LENGKAPI_MS = 170_000;

// Ubah PDF atau teks Rencana SKP menjadi draf terstruktur. Belum menyimpan apa pun.
// Mendukung respons JSON maupun SSE progres + AbortSignal.
export async function POST(request: Request) {
  const mulai = Date.now();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > BATAS_BODY_IMPOR) {
    return NextResponse.json({ galat: "Ukuran permintaan terlalu besar." }, { status: 413 });
  }

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  let slotDiserahkanKeStream = false;
  try {
    const form = await request.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ galat: "Format data unggahan tidak valid." }, { status: 400 });
    }
    const file = form.get("file");
    const teks = String(form.get("teks") ?? "").trim();

    let konten: { type: "text"; text: string }[];
    // Teks sumber dikirim ke klien supaya chat perbaikan bisa merujuk dokumen yang sama.
    let sumber: string | null = null;
    if (file instanceof File && file.size > 0) {
      if (file.type !== "application/pdf") {
        return NextResponse.json({ galat: "File harus berformat PDF." }, { status: 400 });
      }
      if (file.size > BATAS_PDF) {
        return NextResponse.json({ galat: "Ukuran PDF maksimal 4 MB." }, { status: 400 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      if (buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return NextResponse.json({ galat: "Berkas bukan dokumen PDF yang valid." }, { status: 400 });
      }
      let teksAsli: string;
      try {
        teksAsli = await teksPdf(buf.toString("base64"), { maksKarakter: BATAS_TEKS_IMPOR });
      } catch (e) {
        const galat = e instanceof PdfTidakTerbaca ? e.message : "PDF tidak bisa dibaca.";
        return NextResponse.json({ galat }, { status: 400 });
      }
      // Redaksi PII & kunci rahasia sebelum teks keluar ke penyedia AI (AMAN-09).
      sumber = redaksiSensitif(teksAsli);
      if (sumber.length > BATAS_TEKS_IMPOR) {
        return NextResponse.json(
          { galat: "Teks di dalam PDF terlalu panjang (maksimal 100.000 karakter)." },
          { status: 400 },
        );
      }
      konten = [
        {
          type: "text" as const,
          text: `Ini berkas Rencana SKP saya. Susun drafnya.\n\n<dokumen_pdf>\n${amanXml(sumber)}\n</dokumen_pdf>`,
        },
      ];
    } else if (teks.length > BATAS_TEKS_IMPOR) {
      return NextResponse.json(
        { galat: "Teks Rencana SKP terlalu panjang (maksimal 100.000 karakter)." },
        { status: 400 },
      );
    } else if (teks.length >= MIN_TEKS_IMPOR) {
      const bersih = redaksiSensitif(teks);
      sumber = bersih;
      konten = [
        {
          type: "text" as const,
          text: `Ini teks Rencana SKP yang saya salin dari e-SKP. Susun drafnya.\n\n<dokumen>\n${amanXml(bersih)}\n</dokumen>`,
        },
      ];
    } else {
      return NextResponse.json(
        { galat: "Unggah PDF Rencana SKP, atau tempel teksnya (minimal satu RHK)." },
        { status: 400 },
      );
    }

    const jalankanImpor = async (
      signal: AbortSignal,
      onTahap?: (tahap: string, pesan: string) => void,
    ) => {
      onTahap?.("kredit", "Memeriksa saldo kredit…");
      const permintaanId = crypto.randomUUID();
      const kredit = await siapkanKreditAtauTolak(supabase, "impor", permintaanId);
      if (!kredit.ok) {
        const jsonTolak = (await kredit.response.json().catch(() => ({}))) as Record<string, unknown>;
        return { ok: false as const, status: kredit.response.status, payload: jsonTolak };
      }
      if (signal.aborted) {
        if (!kredit.kunciAktif) await lepasKreditTahan(supabase, permintaanId);
        throw new GalatDibatalkan();
      }

      onTahap?.("ai", "AI sedang mengekstrak RHK dan indikator…");
      const draf = await panggilTerstruktur({
        permintaanId,
        fitur: "impor",
        saluran: "web",
        system: SYSTEM_IMPOR,
        konten,
        skema: SkemaDrafRencanaAi,
        supabase,
        userId: user.id,
        maxTokens: 32000,
        signal,
        kunciAktifTerikat: kredit.kunciAktif,
        periksa: (d) => periksaRhkBersumber(d.rhk, sumber),
      });
      let hasil: DrafRencana = normalisasiKode(draf);

      // Model kadang hanya menulis sebagian RHK walaupun sudah menghitung semuanya. Minta sisanya
      // beberapa RHK sekali jalan; berhenti bila tidak ada kemajuan, dibatalkan, atau waktu hampir habis.
      for (let i = 0; i < 4 && hasil.dokumenDikenali; i++) {
        if (signal.aborted) throw new GalatDibatalkan();
        const permintaan = permintaanLengkapi(hasil);
        if (!permintaan || Date.now() - mulai > BATAS_LENGKAPI_MS) break;
        onTahap?.("lengkapi", `Melengkapi RHK tersisa (putaran ${i + 1}/4)…`);
        const iterId = crypto.randomUUID();
        const kreditIter = await siapkanKreditAtauTolak(supabase, "revisi_rencana", iterId);
        if (!kreditIter.ok) break;
        const sebelum = hasil.rhk.length;
        try {
          const r = await mintaRevisiRencana({
            permintaanId: iterId,
            supabase,
            userId: user.id,
            draf: hasil,
            sumber,
            permintaan,
            signal,
            effort: "low",
            kunciAktifTerikat: kreditIter.kunciAktif,
          });
          hasil = r.draf;
        } catch (e) {
          if (e instanceof GalatDibatalkan || signal.aborted) throw new GalatDibatalkan();
          console.warn("melengkapi RHK gagal:", e instanceof Error ? e.message : e);
          break;
        }
        if (hasil.rhk.length <= sebelum) break;
      }

      onTahap?.("selesai", "Memeriksa dan merapikan hasil bacaan…");
      hasil = {
        ...hasil,
        pegawai: { ...hasil.pegawai, nip: bersihkanNipDraf(hasil.pegawai.nip) },
        pejabatPenilai: { ...hasil.pejabatPenilai, nip: bersihkanNipDraf(hasil.pejabatPenilai.nip) },
      };

      return { ok: true as const, draf: hasil, sumber };
    };

    if (!inginStreamSse(request)) {
      try {
        const res = await jalankanImpor(request.signal);
        if (!res.ok) return NextResponse.json(res.payload, { status: res.status });
        return NextResponse.json({ draf: res.draf, sumber: res.sumber });
      } catch (e) {
        if (e instanceof GalatDibatalkan || request.signal.aborted) {
          return NextResponse.json({ galat: "Pembacaan dokumen dibatalkan.", dibatalkan: true }, { status: 499 });
        }
        const pesan =
          e instanceof GalatAI
            ? e.message
            : "Dokumen belum bisa dibaca. Coba unggah ulang atau tempel teks Rencana SKP.";
        if (!(e instanceof GalatAI)) console.error("impor gagal", e);
        return NextResponse.json({ galat: pesan }, { status: 502 });
      }
    }

    slotDiserahkanKeStream = true;
    return buatResponStreamSse(
      request,
      async ({ signal, kirimTahap, kirimEvent }) => {
        try {
          kirimTahap("ekstrak", "Teks dokumen siap diproses…");
          const res = await jalankanImpor(signal, kirimTahap);
          if (!res.ok) {
            kirimEvent("galat", { status: res.status, ...res.payload });
            return;
          }
          kirimEvent("hasil", { draf: res.draf, sumber: res.sumber });
        } catch (e) {
          if (e instanceof GalatDibatalkan || signal.aborted) {
            kirimEvent("galat", { status: 499, galat: "Pembacaan dokumen dibatalkan.", dibatalkan: true });
            return;
          }
          const pesan =
            e instanceof GalatAI
              ? e.message
              : "Dokumen belum bisa dibaca. Coba unggah ulang atau tempel teks Rencana SKP.";
          if (!(e instanceof GalatAI)) console.error("impor gagal", e);
          kirimEvent("galat", { status: 502, galat: pesan });
        }
      },
      () => slot.lepas(),
    );
  } finally {
    if (!slotDiserahkanKeStream) {
      slot.lepas();
    }
  }
}
