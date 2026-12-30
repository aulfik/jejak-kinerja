import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GalatAI, GalatDibatalkan, panggilTerstruktur, type SaluranAi } from "@/lib/ai/klien";
import type { BlokKonten } from "@/lib/ai/konversi";
import { SkemaDrafLog, SYSTEM_LOG, type DrafLog } from "@/lib/ai/log";
import { ambilRencanaAktif, mundurHari, namaHari } from "@/lib/data";
import type { JenisPortal } from "@/lib/portal";
import { buangEntriRusak, periksaDrafLog, rapikanDrafLog } from "@/lib/draf-log";
import { BATAS_JUMLAH, perintahIngat, saringUsulan } from "@/lib/ingatan";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { formatRingkasLampiran } from "@/lib/lampiran-catat";
import { hariIniJakarta } from "@/lib/periode";
import {
  amanXml,
  deteksiDataSensitif,
  formatRingkasRedaksi,
  gabungRingkasanRedaksi,
  redaksiKredensial,
  type RingkasanRedaksi,
} from "@/lib/privasi";
import { tahunDari } from "@/lib/tahun";

type DrafTersimpan = DrafLog & { tersimpan?: Record<number, string> };

type LogMirip = {
  tanggal: string;
  rhk_id: string | null;
  nama_aktivitas: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[] | null;
};

const KATA_UMUM = new Set(
  "yang dan untuk dengan dari pada kemarin hari tadi pagi siang sore malam saya sudah akan juga atau dalam ini itu ada bisa telah sebagai oleh kami kita minggu senin selasa rabu kamis jumat sabtu".split(
    " ",
  ),
);

const CERITA_LAMPIRAN_OTOMATIS =
  "Baca dokumen atau gambar lampiran ini dan susun draf log kegiatan SKP yang sesuai (tanggal, nama aktivitas, deskripsi, kuantitas, satuan, dokumen pendukung, dan kode RHK).";

function kataKunci(pesan: string): string[] {
  const kata = pesan.toLowerCase().match(/[\p{L}\p{N}-]{4,40}/gu) ?? [];
  return [...new Set(kata.filter((k) => !KATA_UMUM.has(k) && !/^\d+$/.test(k)))].slice(0, 8);
}

function ringkasDraf(isi: string, draf: DrafTersimpan | null): string {
  if (!draf) return isi;
  const bagian = [rapikanDrafLog(draf).balasan];
  draf.entri?.forEach((e, i) =>
    bagian.push(
      `- Entri ${e.tanggal} ${e.isHoliday ? "LIBUR" : (e.rhkCode ?? "MENUNGGU RHK")} ${e.namaAktivitas} [${draf.tersimpan?.[i] ? "tersimpan" : "belum disetujui"}]`,
    ),
  );
  draf.diLuarRhk?.forEach((x) => bagian.push(`- Di luar RHK: ${x.kegiatan}`));
  draf.duplikat?.forEach((x) => bagian.push(`- Sudah tercatat: ${x.keterangan}`));
  if (draf.pertanyaan?.length) {
    bagian.push(`Pertanyaan: ${draf.pertanyaan.map((p, i) => `${i + 1}. ${p.teks}`).join(" ")}`);
  }
  return bagian.join("\n");
}

async function simpanPerintahIngat(
  supabase: SupabaseClient,
  userId: string,
  pesan: string,
  isi: string,
): Promise<HasilCatat> {
  const { count } = await supabase.from("ingatan").select("id", { count: "exact", head: true }).eq("user_id", userId);
  const penuh = (count ?? 0) >= BATAS_JUMLAH;
  const { error } = penuh
    ? { error: null }
    : await supabase
        .from("ingatan")
        .upsert({ user_id: userId, jenis: "pengguna", isi, sumber: "manual", aktif: true }, { onConflict: "user_id,isi" });
  const balasan = penuh
    ? `Ingatan sudah penuh (${BATAS_JUMLAH} butir). Hapus yang tidak perlu di Pengaturan → Ingatan, lalu coba lagi.`
    : error
      ? "Gagal menyimpan ke ingatan."
      : `Saya ingat: "${isi}". Ingatan bisa dilihat dan diubah di Pengaturan → Ingatan.`;
  const draf: DrafLog = {
    balasan,
    entri: [],
    duplikat: [],
    pertanyaan: [],
    diLuarRhk: [],
    jejak: [],
    usulanIngatan: [],
  };
  await supabase.from("chat_messages").insert({ user_id: userId, role: "user", content: pesan });
  const { data } = await supabase
    .from("chat_messages")
    .insert({ user_id: userId, role: "assistant", content: balasan, draf })
    .select("id")
    .single();
  return { ok: true, pesanId: data?.id, draf, tanpaKuota: true };
}

export type HasilCatat =
  | {
      ok: true;
      pesanId?: string;
      draf: DrafLog;
      pesanTersimpan?: string;
      tanpaKuota?: boolean;
      ringkasanPrivasi?: RingkasanRedaksi;
      peringatanPrivasi?: string[];
    }
  | {
      ok: false;
      status: number;
      galat: string;
      dibatalkan?: boolean;
      kreditHabis?: boolean;
      saldo?: number;
      perkiraan?: number;
    };

export async function jalankanCatat(p: {
  supabase: SupabaseClient;
  userId: string;
  pesan: string;
  namaLampiran?: string[];
  pdfLampiran?: string[];
  gambarLampiran?: BlokKonten[];
  ringkasanRedaksiLampiran?: RingkasanRedaksi;
  peringatanLampiran?: string[];
  gunakanServiceScope?: boolean;
  bearerToken?: string;
  saluran?: SaluranAi;
  signal?: AbortSignal;
  onTahap?: (tahap: string, pesan: string) => void;
  rencanaId?: string | null;
  portal?: JenisPortal | null;
}): Promise<HasilCatat> {
  const {
    supabase,
    userId,
    pesan,
    namaLampiran = [],
    pdfLampiran = [],
    gambarLampiran = [],
    ringkasanRedaksiLampiran,
    peringatanLampiran = [],
    gunakanServiceScope = false,
    bearerToken,
    saluran = "web",
    signal,
    onTahap,
    rencanaId,
    portal,
  } = p;

  if (signal?.aborted) {
    return { ok: false, status: 499, galat: "Penyusunan draf dibatalkan.", dibatalkan: true };
  }

  // "ingat: …" disimpan langsung ke ingatan, tanpa AI dan tanpa kredit (hanya pesan teks murni).
  if (namaLampiran.length === 0) {
    const ingat = perintahIngat(pesan);
    if (ingat) return simpanPerintahIngat(supabase, userId, pesan, ingat);
  }

  const hariIni = hariIniJakarta();
  const tahunIni = tahunDari(hariIni);
  const awalJendela = mundurHari(hariIni, 30);
  const uidFilter = gunakanServiceScope ? userId : undefined;
  const opsiRencana = rencanaId || portal ? { rencanaId, portal } : undefined;
  const [rencana, rencanaLalu, terbaru] = await Promise.all([
    ambilRencanaAktif(supabase, tahunIni, uidFilter, opsiRencana),
    tahunDari(awalJendela) !== tahunIni
      ? ambilRencanaAktif(supabase, tahunDari(awalJendela), uidFilter, portal ? { portal } : undefined)
      : Promise.resolve(null),
    ambilRencanaAktif(supabase, undefined, uidFilter, opsiRencana),
  ]);
  if (!terbaru) {
    return { ok: false, status: 400, galat: "Masukkan Rencana SKP dulu sebelum mencatat kegiatan." };
  }

  onTahap?.("kredit", "Memeriksa Rencana SKP dan saldo kredit…");
  const permintaanId = crypto.randomUUID();
  const kredit = await siapkanKreditAtauTolak(supabase, "log", permintaanId, uidFilter, {
    userId,
    bearerToken,
  });
  if (!kredit.ok) {
    const jsonTolak = (await kredit.response.json().catch(() => ({}))) as {
      galat?: string;
      kreditHabis?: boolean;
      saldo?: number;
      perkiraan?: number;
    };
    return {
      ok: false,
      status: kredit.response.status,
      galat: jsonTolak.galat ?? "Kredit tidak mencukupi.",
      kreditHabis: jsonTolak.kreditHabis,
      saldo: jsonTolak.saldo,
      perkiraan: jsonTolak.perkiraan,
    };
  }

  let konteks: string;
  let pengguna: Awaited<ReturnType<typeof konteksPengguna>>;
  let ringkasLampiran: string;
  let pesanTersimpan: string;
  let ringkasanPrivasi: ReturnType<typeof gabungRingkasanRedaksi>;
  let peringatanPrivasi: string[];
  let pesanUser: { id: string } | null = null;

  try {
    if (signal?.aborted) {
      if (!kredit.kunciAktif) await lepasKreditTahan(supabase, permintaanId, uidFilter);
      return { ok: false, status: 499, galat: "Penyusunan draf dibatalkan.", dibatalkan: true };
    }

    onTahap?.("konteks", "Membaca konteks log dan RHK aktif…");
    const ceritaUntukCari = pesan || namaLampiran.join(" ");
    const [{ data: logs }, { data: riwayat }, penggunaHasil, { data: logLama }] = await Promise.all([
      supabase
        .from("logs")
        .select("id, tanggal, rhk_id, indikator_teks, nama_aktivitas, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday")
        .eq("user_id", userId)
        .gte("tanggal", awalJendela)
        .order("tanggal"),
      supabase
        .from("chat_messages")
        .select("role, content, draf")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(6),
      konteksPengguna(supabase, userId, "log-harian"),
      gunakanServiceScope
        ? supabase.rpc("telegram_cari_log_mirip", {
            p_user: userId,
            p_kata: kataKunci(ceritaUntukCari),
            p_sebelum: mundurHari(hariIni, 30),
            p_batas: 8,
          })
        : supabase.rpc("cari_log_mirip", {
            p_kata: kataKunci(ceritaUntukCari),
            p_sebelum: mundurHari(hariIni, 30),
            p_batas: 8,
          }),
    ]);
    pengguna = penggunaHasil;

    const kodeRhk = new Map([...(rencanaLalu?.rhk ?? []), ...(rencana?.rhk ?? [])].map((r) => [r.id, r.code]));
    const kodeLog = (l: { rhk_id: string | null }) => (l.rhk_id ? (kodeRhk.get(l.rhk_id) ?? "?") : "MENUNGGU RHK");

    const ceritaEfektif = pesan || CERITA_LAMPIRAN_OTOMATIS;
    konteks = [
      pengguna.teks,
      `<hari_ini>${hariIni} (${namaHari(hariIni)})</hari_ini>`,
      rencana ? `<rhk_aktif tahun="${tahunIni}">` : `<rhk_aktif tahun="${tahunIni}" status="belum-ada">`,
      ...(rencana?.rhk ?? []).map(
        (r) =>
          `${r.code} | ${r.short_title} | satuan bawaan: ${r.default_satuan ?? "-"}\n  RHK: ${r.title}\n  Indikator: ${r.indikator.join(" || ")}`,
      ),
      `</rhk_aktif>`,
      `<log_30_hari_terakhir>`,
      ...(logs ?? []).map((l) => {
        const bukti = [...new Set([...(l.dokumen_pendukung ?? []), ...(l.link_bukti ? [l.link_bukti] : [])].map((s) => s.trim()).filter(Boolean))];
        const ind = l.indikator_teks ? ` | output SKP: ${l.indikator_teks}` : "";
        return amanXml(
          l.is_holiday
            ? `${l.id} | ${l.tanggal} | LIBUR | ${l.nama_aktivitas}`
            : `${l.id} | ${l.tanggal} | ${kodeLog(l)} | ${l.nama_aktivitas}${ind} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""} | bukti: ${bukti.join("; ") || "-"}`,
        );
      }),
      `</log_30_hari_terakhir>`,
      ...((logLama ?? []) as LogMirip[]).length
        ? [
            `<log_lama_mirip>`,
            ...((logLama ?? []) as LogMirip[]).map((l) =>
              amanXml(
                `${l.tanggal} | ${kodeLog(l)} | ${l.nama_aktivitas} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""} | bukti: ${(l.dokumen_pendukung ?? []).join("; ") || "-"}`,
              ),
            ),
            `</log_lama_mirip>`,
          ]
        : [],
      `<percakapan_sebelumnya>`,
      ...(riwayat ?? [])
        .reverse()
        .map((m) =>
          m.role === "user"
            ? `Pengguna: ${amanXml(m.content)}`
            : `Asisten: ${amanXml(ringkasDraf(m.content, m.draf as DrafTersimpan | null))}`,
        ),
      `</percakapan_sebelumnya>`,
      `<cerita_baru>\n${amanXml(ceritaEfektif)}\n</cerita_baru>`,
      ...pdfLampiran,
    ].join("\n");

    const temuanPesan = deteksiDataSensitif(pesan);
    ringkasanPrivasi = gabungRingkasanRedaksi(temuanPesan, ringkasanRedaksiLampiran);
    peringatanPrivasi = [];
    if (ringkasanPrivasi.total > 0) {
      peringatanPrivasi.push(
        `Data sensitif otomatis disamarkan sebelum dikirim ke AI: ${formatRingkasRedaksi(ringkasanPrivasi)}.`,
      );
    }
    for (const info of peringatanLampiran) {
      if (info && !peringatanPrivasi.includes(info)) {
        peringatanPrivasi.push(info);
      }
    }

    const pesanUntukSimpan = redaksiKredensial(pesan);
    ringkasLampiran = formatRingkasLampiran(namaLampiran);
    pesanTersimpan = [pesanUntukSimpan, ringkasLampiran].filter(Boolean).join("\n");

    const { data: pesanUserBaru, error: galatSimpan } = await supabase
      .from("chat_messages")
      .insert({ user_id: userId, role: "user", content: pesanTersimpan })
      .select("id")
      .single();
    if (galatSimpan || !pesanUserBaru) {
      if (!kredit.kunciAktif) await lepasKreditTahan(supabase, permintaanId, uidFilter);
      return { ok: false, status: 500, galat: "Gagal menyimpan pesan." };
    }
    pesanUser = pesanUserBaru;
  } catch (err) {
    if (!kredit.kunciAktif) await lepasKreditTahan(supabase, permintaanId, uidFilter);
    throw err;
  }

  const kontenAi: BlokKonten[] = [{ type: "text", text: konteks }, ...gambarLampiran];

  onTahap?.("ai", "Menyusun draf log dari cerita Anda…");
  try {
    let draf = await panggilTerstruktur({
      permintaanId,
      fitur: "log",
      saluran,
      signal,
      system: SYSTEM_LOG,
      konten: kontenAi,
      skema: SkemaDrafLog,
      periksa: periksaDrafLog,
      periksaLunak: true,
      supabase,
      userId,
      kunciAktifTerikat: kredit.kunciAktif,
    });

    if (signal?.aborted) {
      await supabase.from("chat_messages").delete().eq("id", pesanUser.id).eq("user_id", userId);
      return { ok: false, status: 499, galat: "Penyusunan draf dibatalkan.", dibatalkan: true };
    }

    onTahap?.("simpan", "Menyiapkan pratinjau draf…");
    draf = rapikanDrafLog(buangEntriRusak(draf));
    draf = { ...draf, usulanIngatan: saringUsulan(draf.usulanIngatan, pengguna.ingatan) };
    const { data: pesanAsisten } = await supabase
      .from("chat_messages")
      .insert({ user_id: userId, role: "assistant", content: draf.balasan, draf })
      .select("id, created_at")
      .single();

    return {
      ok: true,
      pesanId: pesanAsisten?.id,
      draf,
      pesanTersimpan,
      ...(ringkasanPrivasi.total > 0 ? { ringkasanPrivasi } : {}),
      ...(peringatanPrivasi.length > 0 ? { peringatanPrivasi } : {}),
    };
  } catch (e) {
    if (e instanceof GalatDibatalkan || signal?.aborted) {
      await supabase.from("chat_messages").delete().eq("id", pesanUser.id).eq("user_id", userId);
      return { ok: false, status: 499, galat: "Penyusunan draf dibatalkan.", dibatalkan: true };
    }
    const pesanGalat = e instanceof GalatAI ? e.message : "Draf belum bisa disusun. Coba kirim ulang beberapa saat lagi.";
    if (!(e instanceof GalatAI)) console.error("catat gagal", e);
    return { ok: false, status: 502, galat: pesanGalat };
  }
}
