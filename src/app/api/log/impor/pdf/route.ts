import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaImporLog, SYSTEM_IMPOR_LOG } from "@/lib/ai/revisi";
import { PdfTidakTerbaca, teksPdf } from "@/lib/ai/konversi";
import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { porsiAsing } from "@/lib/periksa-impor";
import { BATAS_BARIS_IMPOR } from "@/lib/impor-log";
import { amanXml, redaksiSensitif } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { buatResponStreamSse, inginStreamSse } from "@/lib/sse-server";

export const maxDuration = 300;

const BATAS_PDF = 4 * 1024 * 1024;
const BATAS_BODY_PDF = 6 * 1024 * 1024;
// Satu panggilan AI menulis paling banyak ±150 entri dengan aman; dokumen lebih panjang dipecah per bulan.
const BATAS_TEKS = 60_000;

const kata = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((k) => k.length >= 4);

// PDF log harian (cetakan e-Kinerja/rekap) → entri mentah untuk pratinjau impor. Belum menyimpan apa pun.
// Mendukung JSON standar maupun SSE progres + AbortSignal.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > BATAS_BODY_PDF) {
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
    const file = form?.get("file");
    if (!(file instanceof File) || file.size === 0) return NextResponse.json({ galat: "Pilih berkas PDF." }, { status: 400 });
    if (file.type !== "application/pdf") return NextResponse.json({ galat: "Berkas harus berformat PDF." }, { status: 400 });
    if (file.size > BATAS_PDF) return NextResponse.json({ galat: "Ukuran PDF maksimal 4 MB." }, { status: 400 });

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json({ galat: "Berkas bukan dokumen PDF yang valid." }, { status: 400 });
    }

    let sumber: string;
    try {
      sumber = redaksiSensitif(await teksPdf(buf.toString("base64"), { maksKarakter: BATAS_TEKS }));
    } catch (e) {
      const galat =
        e instanceof PdfTidakTerbaca
          ? "PDF ini hasil pindaian (gambar), jadi teksnya tidak terbaca. Ekspor log dari e-Kinerja sebagai Excel/CSV lalu pakai pilihan CSV."
          : "PDF tidak bisa dibaca.";
      return NextResponse.json({ galat }, { status: 400 });
    }
    if (sumber.length > BATAS_TEKS) {
      return NextResponse.json(
        { galat: "PDF terlalu panjang untuk sekali impor. Cetak atau unggah per bulan atau per triwulan." },
        { status: 400 },
      );
    }

    const adaKata = new Set(kata(sumber));
    const jalankanBacaPdf = async (
      signal: AbortSignal,
      onTahap?: (tahap: string, pesan: string) => void,
    ) => {
      onTahap?.("kredit", "Memeriksa saldo kredit…");
      const permintaanId = crypto.randomUUID();
      const kredit = await siapkanKreditAtauTolak(supabase, "impor_log", permintaanId);
      if (!kredit.ok) {
        const jsonTolak = (await kredit.response.json().catch(() => ({}))) as Record<string, unknown>;
        return { ok: false as const, status: kredit.response.status, payload: jsonTolak };
      }
      if (signal.aborted) {
        if (!kredit.kunciAktif) await lepasKreditTahan(supabase, permintaanId);
        throw new GalatDibatalkan();
      }

      onTahap?.("ai", "AI sedang mengekstrak daftar kegiatan dari PDF…");
      const hasil = await panggilTerstruktur({
        permintaanId,
        fitur: "log",
        fiturCatat: "impor_log",
        system: SYSTEM_IMPOR_LOG,
        konten: [{ type: "text", text: `<dokumen>\n${amanXml(sumber)}\n</dokumen>` }],
        skema: SkemaImporLog,
        supabase,
        userId: user.id,
        maxTokens: 32000,
        signal,
        kunciAktifTerikat: kredit.kunciAktif,
        periksaLunak: true,
        // Pengaman: aktivitas harus berasal dari dokumen (pola yang sama dengan impor Rencana SKP).
        periksa: (h) => {
          const asing = h.entri.filter((e) => porsiAsing(e.namaAktivitas, adaKata) > 0.4);
          return asing.length
            ? `kegiatan berikut tidak tertulis di dokumen: ${asing.slice(0, 5).map((e) => `"${e.namaAktivitas}"`).join("; ")}. Salin kegiatan persis dari dokumen.`
            : null;
        },
      });
      // Tetap buang entri karangan bila ulangan masih menulisnya.
      onTahap?.("selesai", "Memvalidasi kecocokan kegiatan dengan PDF…");
      const entri = hasil.entri.filter((e) => porsiAsing(e.namaAktivitas, adaKata) <= 0.4).slice(0, BATAS_BARIS_IMPOR);
      const dibuang = hasil.entri.length - entri.length;
      return {
        ok: true as const,
        entri: entri.map((e) => ({
          tanggal: e.tanggal,
          rhk: e.rhkCode ?? "",
          aktivitas: e.namaAktivitas,
          deskripsi: e.deskripsi,
          kuantitas: e.kuantitas == null ? "" : String(e.kuantitas),
          satuan: e.satuan ?? "",
          bukti: e.dokumenPendukung.join("; "),
        })),
        catatan: dibuang ? `${hasil.catatan} ${dibuang} entri dibuang karena tidak tertulis di dokumen.` : hasil.catatan,
      };
    };

    if (!inginStreamSse(request)) {
      try {
        const res = await jalankanBacaPdf(request.signal);
        if (!res.ok) return NextResponse.json(res.payload, { status: res.status });
        return NextResponse.json({ entri: res.entri, catatan: res.catatan });
      } catch (e) {
        if (e instanceof GalatDibatalkan || request.signal.aborted) {
          return NextResponse.json({ galat: "Pembacaan PDF dibatalkan.", dibatalkan: true }, { status: 499 });
        }
        const galat =
          e instanceof GalatAI
            ? e.message
            : "PDF belum bisa dibaca. Pastikan berkas tidak terproteksi kata sandi lalu coba lagi.";
        if (!(e instanceof GalatAI)) console.error("impor log pdf gagal", e);
        return NextResponse.json({ galat }, { status: 502 });
      }
    }

    slotDiserahkanKeStream = true;
    return buatResponStreamSse(
      request,
      async ({ signal, kirimTahap, kirimEvent }) => {
        try {
          kirimTahap("ekstrak", "Teks PDF siap diproses…");
          const res = await jalankanBacaPdf(signal, kirimTahap);
          if (!res.ok) {
            kirimEvent("galat", { status: res.status, ...res.payload });
            return;
          }
          kirimEvent("hasil", { entri: res.entri, catatan: res.catatan });
        } catch (e) {
          if (e instanceof GalatDibatalkan || signal.aborted) {
            kirimEvent("galat", { status: 499, galat: "Pembacaan PDF dibatalkan.", dibatalkan: true });
            return;
          }
          const galat =
            e instanceof GalatAI
              ? e.message
              : "PDF belum bisa dibaca. Pastikan berkas tidak terproteksi kata sandi lalu coba lagi.";
          if (!(e instanceof GalatAI)) console.error("impor log pdf gagal", e);
          kirimEvent("galat", { status: 502, galat });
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
