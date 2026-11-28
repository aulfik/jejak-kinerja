import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaDrafLog, SYSTEM_LOG, type DrafLog } from "@/lib/ai/log";
import { ambilRencanaAktif, mundurHari, namaHari } from "@/lib/data";
import { hariIniJakarta } from "@/lib/periode";
import { tahunDari } from "@/lib/tahun";
import { tahanKreditAtauTolak } from "@/lib/kredit-server";
import { buangEntriRusak, periksaDrafLog, rapikanDrafLog } from "@/lib/draf-log";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { BATAS_JUMLAH, perintahIngat, saringUsulan } from "@/lib/ingatan";
import { amanXml } from "@/lib/privasi";

type DrafTersimpan = DrafLog & { tersimpan?: Record<number, string> };

/** Pesan asisten di riwayat beserta status drafnya, supaya model tidak menanyakan ulang yang sudah tersimpan. */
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
  if (draf.pertanyaan?.length)
    bagian.push(`Pertanyaan: ${draf.pertanyaan.map((p, i) => `${i + 1}. ${p.teks}`).join(" ")}`);
  return bagian.join("\n");
}

export const maxDuration = 120;

const Masukan = z.object({ pesan: z.string().trim().min(1).max(4000) });

// Cerita kegiatan → draf log. Pesan pengguna dan draf AI disimpan di chat_messages.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const masukan = Masukan.safeParse(body);
  if (!masukan.success) {
    return NextResponse.json({ galat: "Pesan kosong atau terlalu panjang." }, { status: 400 });
  }

  // "ingat: …" disimpan langsung ke ingatan, tanpa AI dan tanpa kredit.
  const ingat = perintahIngat(masukan.data.pesan);
  if (ingat) return simpanPerintahIngat(supabase, user.id, masukan.data.pesan, ingat);

  // Catat memakai Rencana SKP tahun berjalan (cerita umumnya tentang hari-hari terakhir). Bila tahun ini belum
  // punya Rencana SKP tetapi tahun lain punya, entri disimpan sebagai "menunggu RHK".
  const hariIni = hariIniJakarta();
  const tahunIni = tahunDari(hariIni);
  const awalJendela = mundurHari(hariIni, 30);
  const [rencana, rencanaLalu, terbaru] = await Promise.all([
    ambilRencanaAktif(supabase, tahunIni),
    tahunDari(awalJendela) !== tahunIni ? ambilRencanaAktif(supabase, tahunDari(awalJendela)) : Promise.resolve(null),
    ambilRencanaAktif(supabase),
  ]);
  if (!terbaru) {
    return NextResponse.json(
      { galat: "Masukkan Rencana SKP dulu sebelum mencatat kegiatan." },
      { status: 400 },
    );
  }

  const permintaanId = crypto.randomUUID();

  const tolak = await tahanKreditAtauTolak(supabase, "log", permintaanId);
  if (tolak) return tolak;

  const [{ data: logs }, { data: riwayat }, pengguna, { data: logLama }] = await Promise.all([
    supabase
      .from("logs")
      .select("id, tanggal, rhk_id, nama_aktivitas, kuantitas, satuan, dokumen_pendukung, is_holiday")
      .gte("tanggal", awalJendela)
      .order("tanggal"),
    supabase
      .from("chat_messages")
      .select("role, content, draf")
      .order("created_at", { ascending: false })
      .limit(6),
    konteksPengguna(supabase, user.id, "log-harian"),
    supabase.rpc("cari_log_mirip", {
      p_kata: kataKunci(masukan.data.pesan),
      p_sebelum: mundurHari(hariIni, 30),
      p_batas: 8,
    }),
  ]);

  const kodeRhk = new Map([...(rencanaLalu?.rhk ?? []), ...(rencana?.rhk ?? [])].map((r) => [r.id, r.code]));
  const kodeLog = (l: { rhk_id: string | null }) => (l.rhk_id ? (kodeRhk.get(l.rhk_id) ?? "?") : "MENUNGGU RHK");

  const konteks = [
    pengguna.teks,
    `<hari_ini>${hariIni} (${namaHari(hariIni)})</hari_ini>`,
    rencana ? `<rhk_aktif tahun="${tahunIni}">` : `<rhk_aktif tahun="${tahunIni}" status="belum-ada">`,
    ...(rencana?.rhk ?? []).map(
      (r) =>
        `${r.code} | ${r.short_title} | satuan bawaan: ${r.default_satuan ?? "-"}\n  RHK: ${r.title}\n  Indikator: ${r.indikator.join(" || ")}`,
    ),
    `</rhk_aktif>`,
    `<log_30_hari_terakhir>`,
    ...(logs ?? []).map((l) =>
      amanXml(
        l.is_holiday
          ? `${l.id} | ${l.tanggal} | LIBUR | ${l.nama_aktivitas}`
          : `${l.id} | ${l.tanggal} | ${kodeLog(l)} | ${l.nama_aktivitas} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""} | bukti: ${(l.dokumen_pendukung ?? []).join("; ") || "-"}`,
      ),
    ),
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
    `<cerita_baru>\n${amanXml(masukan.data.pesan)}\n</cerita_baru>`,
  ].join("\n");

  const { data: pesanUser, error: galatSimpan } = await supabase
    .from("chat_messages")
    .insert({ user_id: user.id, role: "user", content: masukan.data.pesan })
    .select("id")
    .single();
  if (galatSimpan || !pesanUser) {
    return NextResponse.json({ galat: "Gagal menyimpan pesan." }, { status: 500 });
  }

  try {
    let draf = await panggilTerstruktur({
      permintaanId,
      fitur: "log",
      system: SYSTEM_LOG,
      konten: [{ type: "text", text: konteks }],
      skema: SkemaDrafLog,
      periksa: periksaDrafLog,
      periksaLunak: true,
      supabase,
      userId: user.id,
    });

    draf = rapikanDrafLog(buangEntriRusak(draf));
    draf = { ...draf, usulanIngatan: saringUsulan(draf.usulanIngatan, pengguna.ingatan) };
    const { data: pesanAsisten } = await supabase
      .from("chat_messages")
      .insert({ user_id: user.id, role: "assistant", content: draf.balasan, draf })
      .select("id, created_at")
      .single();

    return NextResponse.json({ pesanId: pesanAsisten?.id, draf });
  } catch (e) {
    const pesan = e instanceof GalatAI ? e.message : "Terjadi kesalahan saat menyusun draf.";
    if (!(e instanceof GalatAI)) console.error("catat gagal", e);
    return NextResponse.json({ galat: pesan }, { status: 502 });
  }
}

type LogMirip = {
  tanggal: string;
  rhk_id: string | null;
  nama_aktivitas: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[] | null;
};

const KATA_UMUM = new Set(
  "yang dan untuk dengan dari pada kemarin hari tadi pagi siang sore malam saya sudah akan juga atau dalam ini itu ada bisa telah sebagai oleh kami kita minggu senin selasa rabu kamis jumat sabtu".split(" "),
);

/** Kata kunci cerita untuk pencarian log lama (maks 8). */
function kataKunci(pesan: string): string[] {
  const kata = pesan.toLowerCase().match(/[\p{L}\p{N}-]{4,40}/gu) ?? [];
  return [...new Set(kata.filter((k) => !KATA_UMUM.has(k) && !/^\d+$/.test(k)))].slice(0, 8);
}

async function simpanPerintahIngat(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  pesan: string,
  isi: string,
) {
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
  const draf: DrafLog = { balasan, entri: [], duplikat: [], pertanyaan: [], diLuarRhk: [], jejak: [], usulanIngatan: [] };
  await supabase.from("chat_messages").insert({ user_id: userId, role: "user", content: pesan });
  const { data } = await supabase
    .from("chat_messages")
    .insert({ user_id: userId, role: "assistant", content: balasan, draf })
    .select("id")
    .single();
  return NextResponse.json({ pesanId: data?.id, draf, tanpaKuota: true });
}
