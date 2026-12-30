import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PdfTidakTerbaca, teksPdf, type BlokKonten } from "@/lib/ai/konversi";
import { jalankanCatat } from "@/lib/catat-server";
import { ambilKredit } from "@/lib/kredit-server";
import { konteksTahun } from "@/lib/tahun-server";
import {
  deteksiTipeLampiran,
  evaluasiRisikoLampiran,
  MAKS_BERKAS_CATAT,
  MAKS_UKURAN_BERKAS_CATAT,
} from "@/lib/lampiran-catat";
import {
  amanXml,
  formatRingkasRedaksi,
  gabungRingkasanRedaksi,
  redaksiSensitifDenganLaporan,
  type RingkasanRedaksi,
} from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";

export const maxDuration = 120;

const MasukanJson = z.object({ pesan: z.string().trim().min(1).max(4000) });
const MAKS_BODY_CATAT_BYTES = 24 * 1024 * 1024;
const MAKS_TEKS_PDF_CATAT = 40_000;

// Cerita kegiatan (plus lampiran PDF/gambar opsional) → draf log. Pesan pengguna dan draf AI disimpan di chat_messages.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAKS_BODY_CATAT_BYTES) {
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
    let pesan = "";
    let berkasMentah: File[] = [];
    const tipeKonten = request.headers.get("content-type") ?? "";
    if (tipeKonten.includes("multipart/form-data")) {
      const form = await request.formData().catch(() => null);
      if (!form) return NextResponse.json({ galat: "Data formulir tidak valid." }, { status: 400 });
      pesan = String(form.get("pesan") ?? "").trim();
      berkasMentah = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    } else {
      const body = await request.json().catch(() => null);
      const masukan = MasukanJson.safeParse(body);
      if (!masukan.success) {
        return NextResponse.json({ galat: "Pesan kosong atau terlalu panjang." }, { status: 400 });
      }
      pesan = masukan.data.pesan;
    }

    if (pesan.length > 4000) {
      return NextResponse.json({ galat: "Pesan terlalu panjang (maksimal 4.000 karakter)." }, { status: 400 });
    }
    if (!pesan && berkasMentah.length === 0) {
      return NextResponse.json({ galat: "Tulis cerita atau lampirkan minimal satu PDF/gambar." }, { status: 400 });
    }
    if (berkasMentah.length > MAKS_BERKAS_CATAT) {
      return NextResponse.json(
        { galat: `Maksimal ${MAKS_BERKAS_CATAT} lampiran per pesan.` },
        { status: 400 },
      );
    }

    // Validasi ukuran, magic bytes, dan ekstrak PDF sebelum menahan kredit.
    const namaLampiran: string[] = [];
    const pdfLampiran: string[] = [];
    const gambarLampiran: BlokKonten[] = [];
    const ringkasanPdfList: RingkasanRedaksi[] = [];
    const peringatanLampiranApi: string[] = [];
    const daftarMetaLampiran: { nama: string; adalahGambar: boolean }[] = [];
    let totalKarakterPdf = 0;
    for (const file of berkasMentah) {
      if (file.size > MAKS_UKURAN_BERKAS_CATAT) {
        return NextResponse.json(
          { galat: `Ukuran ${file.name} melebihi batas 4 MB per berkas.` },
          { status: 400 },
        );
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const tipe = deteksiTipeLampiran(buf);
      if (!tipe) {
        return NextResponse.json(
          { galat: `Format berkas ${file.name} tidak didukung. Gunakan PDF, JPG, PNG, atau WebP.` },
          { status: 400 },
        );
      }
      namaLampiran.push(file.name);
      const base64 = buf.toString("base64");
      if (tipe === "application/pdf") {
        try {
          const sisaBatas = MAKS_TEKS_PDF_CATAT - totalKarakterPdf;
          const teks = await teksPdf(base64, {
            minKarakter: 20,
            maksKarakter: Math.max(20, sisaBatas),
            pesanGagal:
              "PDF lampiran tidak memiliki teks terbaca (hasil pindaian). Unggah foto atau tangkapan layar halamannya sebagai gambar (JPG/PNG).",
          });
          totalKarakterPdf += teks.length;
          const { teks: teksAman, ringkasan } = redaksiSensitifDenganLaporan(teks);
          if (ringkasan.total > 0) {
            ringkasanPdfList.push(ringkasan);
            peringatanLampiranApi.push(
              `Lampiran PDF "${file.name}" memuat data sensitif (${formatRingkasRedaksi(ringkasan)}) yang otomatis disamarkan sebelum dikirim ke AI.`,
            );
          }
          daftarMetaLampiran.push({ nama: file.name, adalahGambar: false });
          pdfLampiran.push(
            `<dokumen_lampiran nama="${amanXml(file.name)}">\n${amanXml(teksAman)}\n</dokumen_lampiran>`,
          );
        } catch (e) {
          const galat = e instanceof PdfTidakTerbaca ? e.message : `Gagal membaca PDF ${file.name}.`;
          return NextResponse.json({ galat }, { status: 400 });
        }
      } else {
        daftarMetaLampiran.push({ nama: file.name, adalahGambar: true });
        gambarLampiran.push({ type: "image", source: { type: "base64", media_type: tipe, data: base64 } });
      }
    }

    for (const risiko of evaluasiRisikoLampiran(daftarMetaLampiran)) {
      peringatanLampiranApi.push(risiko.pesan);
    }
    const ringkasanRedaksiLampiran = gabungRingkasanRedaksi(...ringkasanPdfList);
    const { rencanaId } = await konteksTahun();

    const inginStream =
      (request.headers.get("accept") ?? "").includes("text/event-stream") ||
      new URL(request.url).searchParams.get("stream") === "1";

    if (!inginStream) {
      const hasil = await jalankanCatat({
        supabase,
        userId: user.id,
        pesan,
        namaLampiran,
        pdfLampiran,
        gambarLampiran,
        ringkasanRedaksiLampiran,
        peringatanLampiran: peringatanLampiranApi,
        saluran: "web",
        signal: request.signal,
        rencanaId,
      });

      if (!hasil.ok) {
        return NextResponse.json(
          {
            galat: hasil.galat,
            ...(hasil.dibatalkan ? { dibatalkan: true } : {}),
            ...(hasil.kreditHabis !== undefined ? { kreditHabis: hasil.kreditHabis } : {}),
            ...(hasil.saldo !== undefined ? { saldo: hasil.saldo } : {}),
            ...(hasil.perkiraan !== undefined ? { perkiraan: hasil.perkiraan } : {}),
          },
          { status: hasil.status },
        );
      }

      const kreditBaru = await ambilKredit(supabase);
      return NextResponse.json({
        pesanId: hasil.pesanId,
        draf: hasil.draf,
        ...(kreditBaru ? { kreditSaldo: kreditBaru.saldo } : {}),
        ...(hasil.pesanTersimpan !== undefined ? { pesanTersimpan: hasil.pesanTersimpan } : {}),
        ...(hasil.tanpaKuota ? { tanpaKuota: true } : {}),
        ...(hasil.ringkasanPrivasi ? { ringkasanPrivasi: hasil.ringkasanPrivasi } : {}),
        ...(hasil.peringatanPrivasi ? { peringatanPrivasi: hasil.peringatanPrivasi } : {}),
      });
    }

    slotDiserahkanKeStream = true;
    const ac = new AbortController();
    const putus = () => ac.abort();
    if (request.signal.aborted) ac.abort();
    else request.signal.addEventListener("abort", putus, { once: true });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let ditutup = false;
        const kirimEvent = (event: string, data: unknown) => {
          if (ditutup || ac.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          } catch {
            ditutup = true;
          }
        };

        try {
          kirimEvent("tahap", { tahap: "validasi", pesan: "Menyiapkan permintaan…" });
          const hasil = await jalankanCatat({
            supabase,
            userId: user.id,
            pesan,
            namaLampiran,
            pdfLampiran,
            gambarLampiran,
            ringkasanRedaksiLampiran,
            peringatanLampiran: peringatanLampiranApi,
            saluran: "web",
            signal: ac.signal,
            rencanaId,
            onTahap: (tahap, pesanTahap) => kirimEvent("tahap", { tahap, pesan: pesanTahap }),
          });

          if (!hasil.ok) {
            kirimEvent("galat", {
              status: hasil.status,
              galat: hasil.galat,
              ...(hasil.dibatalkan ? { dibatalkan: true } : {}),
              ...(hasil.kreditHabis !== undefined ? { kreditHabis: hasil.kreditHabis } : {}),
              ...(hasil.saldo !== undefined ? { saldo: hasil.saldo } : {}),
              ...(hasil.perkiraan !== undefined ? { perkiraan: hasil.perkiraan } : {}),
            });
          } else {
            const kreditBaru = await ambilKredit(supabase);
            kirimEvent("hasil", {
              pesanId: hasil.pesanId,
              draf: hasil.draf,
              ...(kreditBaru ? { kreditSaldo: kreditBaru.saldo } : {}),
              ...(hasil.pesanTersimpan !== undefined ? { pesanTersimpan: hasil.pesanTersimpan } : {}),
              ...(hasil.tanpaKuota ? { tanpaKuota: true } : {}),
              ...(hasil.ringkasanPrivasi ? { ringkasanPrivasi: hasil.ringkasanPrivasi } : {}),
              ...(hasil.peringatanPrivasi ? { peringatanPrivasi: hasil.peringatanPrivasi } : {}),
            });
          }
        } catch (e) {
          if (!ac.signal.aborted) {
            kirimEvent("galat", {
              status: 500,
              galat: e instanceof Error ? e.message : "Gagal menyusun draf log.",
            });
          }
        } finally {
          request.signal.removeEventListener("abort", putus);
          slot.lepas();
          if (!ditutup) {
            ditutup = true;
            try {
              controller.close();
            } catch {
              // Stream sudah ditutup klien.
            }
          }
        }
      },
      cancel() {
        ac.abort();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } finally {
    if (!slotDiserahkanKeStream) {
      slot.lepas();
    }
  }
}

// Hapus seluruh riwayat percakapan Catat milik pengguna yang sedang masuk.
export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const { error } = await supabase.from("chat_messages").delete().eq("user_id", user.id);
  if (error) {
    console.error("bersihkan obrolan catat gagal", error);
    return NextResponse.json({ galat: "Gagal membersihkan riwayat obrolan." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
