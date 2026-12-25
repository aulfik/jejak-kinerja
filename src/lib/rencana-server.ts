import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DrafRencana } from "@/lib/ai/impor";
import { bersihkanNipDraf } from "@/lib/privasi";

export type HasilSimpanRencana =
  | { ok: true; id: string; jumlahRhk: number; pindah: { log: number; menunggu: number; realisasi: number } | null; diarsipkan: boolean }
  | { ok: false; status: 400 | 500; galat: string };

/**
 * Simpan Rencana SKP terkonfirmasi sebagai versi aktif tahun terkait.
 * Versi aktif lama diarsipkan, log/realisasi dipindahkan lewat RPC, dan profil diperbarui.
 */
export async function simpanRencanaDariDraf(
  supabase: SupabaseClient,
  userId: string,
  draf: DrafRencana,
): Promise<HasilSimpanRencana> {
  if (!draf.tahun) return { ok: false, status: 400, galat: "Tahun Rencana SKP belum diisi." };
  if (draf.rhk.length === 0) return { ok: false, status: 400, galat: "Belum ada RHK untuk disimpan." };

  const { data: lama } = await supabase
    .from("rencana_skp")
    .select("id, versi")
    .eq("tahun", draf.tahun)
    .eq("status", "aktif")
    .maybeSingle();

  if (lama) {
    const { error } = await supabase.from("rencana_skp").update({ status: "arsip" }).eq("id", lama.id);
    if (error) return { ok: false, status: 500, galat: "Gagal mengarsipkan versi lama." };
  }

  const { rhk, ...dokumen } = draf;
  const { data: rencana, error: galatRencana } = await supabase
    .from("rencana_skp")
    .insert({
      user_id: userId,
      tahun: draf.tahun,
      versi: (lama?.versi ?? 0) + 1,
      periode_evaluasi: draf.periodeEvaluasi,
      dokumen,
    })
    .select("id")
    .single();

  if (galatRencana || !rencana) {
    if (lama) await supabase.from("rencana_skp").update({ status: "aktif" }).eq("id", lama.id);
    return { ok: false, status: 500, galat: "Gagal menyimpan Rencana SKP." };
  }

  const folderLama = new Map<string, string>();
  if (lama) {
    const { data: rhkLama } = await supabase
      .from("rhk")
      .select("code, link_bukti")
      .eq("rencana_id", lama.id)
      .not("link_bukti", "is", null);
    for (const r of rhkLama ?? []) folderLama.set(r.code, r.link_bukti as string);
  }

  const { error: galatRhk } = await supabase.from("rhk").insert(
    rhk.map((r, i) => ({
      user_id: userId,
      rencana_id: rencana.id,
      urutan: i + 1,
      code: r.code,
      jenis: r.jenis,
      title: r.title,
      short_title: r.shortTitle.slice(0, 60),
      penugasan_dari: r.penugasanDari,
      indikator: r.indikator.map((x) => x.teks),
      indikator_terstruktur: r.indikator,
      target_deskripsi: r.targetDeskripsi,
      default_satuan: r.defaultSatuan,
      link_bukti: folderLama.get(r.code) ?? null,
    })),
  );

  if (!galatRhk && lama) {
    const { data: nonaktifLama } = await supabase
      .from("rhk_nonaktif")
      .select("periode, alasan, rhk!inner(code, rencana_id)")
      .eq("rhk.rencana_id", lama.id);
    if (nonaktifLama?.length) {
      const { data: rhkBaru } = await supabase.from("rhk").select("id, code").eq("rencana_id", rencana.id);
      const idBaru = new Map((rhkBaru ?? []).map((r) => [r.code, r.id]));
      const salinan = nonaktifLama
        .map((n) => ({
          rhk_id: idBaru.get((n.rhk as unknown as { code: string }).code),
          periode: n.periode,
          alasan: n.alasan,
          user_id: userId,
        }))
        .filter((n) => n.rhk_id);
      if (salinan.length) await supabase.from("rhk_nonaktif").insert(salinan);
    }
  }

  if (galatRhk) {
    await supabase.from("rencana_skp").delete().eq("id", rencana.id);
    if (lama) await supabase.from("rencana_skp").update({ status: "aktif" }).eq("id", lama.id);
    return { ok: false, status: 500, galat: "Gagal menyimpan daftar RHK." };
  }

  let pindah: { log: number; menunggu: number; realisasi: number } | null = null;
  if (lama) {
    const { data, error } = await supabase.rpc("pindahkan_ke_versi_baru", { p_lama: lama.id, p_baru: rencana.id });
    if (error) {
      console.error("memindahkan log ke versi baru gagal", error);
      return {
        ok: false,
        status: 500,
        galat: "Rencana tersimpan sebagian, tetapi pemindahan log ke versi baru gagal. Silakan coba lagi atau periksa log.",
      };
    }
    pindah = data;
  }

  const nipBersih = bersihkanNipDraf(draf.pegawai.nip);
  const pembaruanProfil = {
    ...(draf.pegawai.nama ? { nama: draf.pegawai.nama.slice(0, 150) } : {}),
    ...(nipBersih ? { nip: nipBersih.slice(0, 30) } : {}),
    ...(draf.pegawai.jabatan ? { jabatan: draf.pegawai.jabatan.slice(0, 150) } : {}),
    ...(draf.pegawai.unitKerja ? { unit_kerja: draf.pegawai.unitKerja.slice(0, 200) } : {}),
    ...(draf.instansi ? { instansi: draf.instansi.slice(0, 200) } : {}),
  };
  if (Object.keys(pembaruanProfil).length > 0) {
    await supabase.from("profiles").update(pembaruanProfil).eq("id", userId);
  }

  return { ok: true, id: rencana.id, jumlahRhk: rhk.length, pindah, diarsipkan: Boolean(lama) };
}
