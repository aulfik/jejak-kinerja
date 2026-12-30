import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DrafRencana } from "@/lib/ai/impor";
import type { JenisPortal } from "@/lib/portal";
import { normalisasiStatusPortal } from "@/lib/rencana";
import { bersihkanNipDraf } from "@/lib/privasi";

export type OpsiSimpanRencana = {
  modeSimpan?: "revisi" | "skp_baru";
  rencanaIdTarget?: string | null;
  portal?: JenisPortal;
  eksternalId?: string | null;
  periodeMulai?: string | null;
  periodeAkhir?: string | null;
  labelPeriode?: string | null;
  statusPortal?: string | null;
};

export type HasilSimpanRencana =
  | { ok: true; id: string; jumlahRhk: number; pindah: { log: number; menunggu: number; realisasi: number; rencana_aksi?: number; bukti_dukung?: number } | null; diarsipkan: boolean }
  | { ok: false; status: 400 | 500; galat: string };

type RhkDenganEkstensi = DrafRencana["rhk"][number] & {
  eksternalId?: string | null;
  rhkPimpinan?: string | null;
  indikator: (DrafRencana["rhk"][number]["indikator"][number] & {
    eksternalId?: string | null;
    indikatorKunci?: string | null;
    targetTeks?: string | null;
    perspektif?: string | null;
  })[];
};

type DrafDenganEkstensi = Omit<DrafRencana, "rhk"> & {
  portal?: JenisPortal | null;
  eksternalId?: string | null;
  periodeMulai?: string | null;
  periodeAkhir?: string | null;
  labelPeriode?: string | null;
  statusPortal?: string | null;
  rhk: RhkDenganEkstensi[];
};

/**
 * Simpan Rencana SKP terkonfirmasi.
 * - Mode `revisi` (bawaan): mengarsipkan SKP target (atau SKP aktif terakhir pada tahun & portal yang sama),
 *   menambah `versi`, lalu memindahkan log/realisasi/rencana_aksi/bukti_dukung lewat RPC.
 * - Mode `skp_baru`: tidak mengarsipkan SKP aktif lain, memulai `versi = 1`, dan memeriksa duplikasi
 *   aplikasi untuk SKP BKN tanpa `eksternal_id`.
 */
export async function simpanRencanaDariDraf(
  supabase: SupabaseClient,
  userId: string,
  draf: DrafRencana,
  opsi?: OpsiSimpanRencana,
): Promise<HasilSimpanRencana> {
  if (!draf.tahun) return { ok: false, status: 400, galat: "Tahun Rencana SKP belum diisi." };
  if (draf.rhk.length === 0) return { ok: false, status: 400, galat: "Belum ada RHK untuk disimpan." };

  const drafExt = draf as DrafDenganEkstensi;
  const portal: JenisPortal = opsi?.portal ?? (drafExt.portal === "bkn" ? "bkn" : "osdm");
  const eksternalId = (opsi?.eksternalId ?? drafExt.eksternalId ?? "").trim() || null;
  const periodeMulai = (opsi?.periodeMulai ?? drafExt.periodeMulai ?? "").trim() || null;
  const periodeAkhir = (opsi?.periodeAkhir ?? drafExt.periodeAkhir ?? "").trim() || null;
  const labelPeriode = (opsi?.labelPeriode ?? drafExt.labelPeriode ?? draf.periode ?? "").trim().slice(0, 120) || null;
  const statusPortal = normalisasiStatusPortal(opsi?.statusPortal ?? drafExt.statusPortal);
  const modeSimpan: "revisi" | "skp_baru" = opsi?.modeSimpan ?? "revisi";

  let lama: { id: string; versi: number } | null = null;
  if (modeSimpan === "revisi") {
    if (opsi?.rencanaIdTarget) {
      const { data: targetRow } = await supabase
        .from("rencana_skp")
        .select("id, versi")
        .eq("id", opsi.rencanaIdTarget)
        .maybeSingle();
      lama = (targetRow as { id: string; versi: number } | null) ?? null;
    } else {
      let qLama = supabase
        .from("rencana_skp")
        .select("id, versi")
        .eq("tahun", draf.tahun)
        .eq("status", "aktif");
      if (eksternalId) {
        qLama = qLama.eq("portal", portal).eq("eksternal_id", eksternalId);
      } else {
        qLama = qLama.eq("portal", portal).order("created_at", { ascending: false });
      }
      const resLama = await qLama.limit(1);
      const d = resLama.data;
      lama = Array.isArray(d)
        ? ((d[0] as { id: string; versi: number } | undefined) ?? null)
        : ((d as { id: string; versi: number } | null) ?? null);
    }
  } else if (portal === "bkn" && !eksternalId) {
    // Pencegahan duplikasi aplikasi untuk SKP BKN tanpa eksternal_id.
    const { data: adaBkn } = await supabase
      .from("rencana_skp")
      .select("id, periode_mulai, periode_akhir, label_periode")
      .eq("tahun", draf.tahun)
      .eq("status", "aktif")
      .eq("portal", "bkn");
    const duplikat = ((adaBkn ?? []) as { id: string; periode_mulai: string | null; periode_akhir: string | null; label_periode: string | null }[]).some(
      (r) => {
        if (periodeMulai && periodeAkhir && r.periode_mulai === periodeMulai && r.periode_akhir === periodeAkhir) {
          return true;
        }
        return Boolean(labelPeriode && r.label_periode && r.label_periode.toLowerCase() === labelPeriode.toLowerCase());
      },
    );
    if (duplikat) {
      return {
        ok: false,
        status: 400,
        galat: "SKP e-Kinerja BKN dengan periode yang sama sudah ada pada tahun ini. Gunakan mode revisi atau ubah label periode.",
      };
    }
  }

  if (lama) {
    const { error } = await supabase.from("rencana_skp").update({ status: "arsip" }).eq("id", lama.id);
    if (error) return { ok: false, status: 500, galat: "Gagal mengarsipkan versi lama." };
  }

  const { rhk, ...dokumen } = drafExt;
  const versiBaru = modeSimpan === "skp_baru" ? 1 : (lama?.versi ?? 0) + 1;
  const { data: rencana, error: galatRencana } = await supabase
    .from("rencana_skp")
    .insert({
      user_id: userId,
      tahun: draf.tahun,
      versi: versiBaru,
      portal,
      eksternal_id: eksternalId,
      periode_mulai: periodeMulai,
      periode_akhir: periodeAkhir,
      label_periode: labelPeriode,
      status_portal: statusPortal,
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

  const daftarRhk: RhkDenganEkstensi[] = rhk;
  const { error: galatRhk } = await supabase.from("rhk").insert(
    daftarRhk.map((r, i) => ({
      user_id: userId,
      rencana_id: rencana.id,
      urutan: i + 1,
      code: r.code,
      jenis: r.jenis,
      title: r.title,
      short_title: r.shortTitle.slice(0, 60),
      penugasan_dari: r.penugasanDari,
      eksternal_id: r.eksternalId ?? null,
      rhk_pimpinan: r.rhkPimpinan ?? null,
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

  let pindah: { log: number; menunggu: number; realisasi: number; rencana_aksi?: number; bukti_dukung?: number } | null = null;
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
  // Isi portal_bawaan hanya bila belum pernah ditetapkan pengguna (masih null).
  await supabase.from("profiles").update({ portal_bawaan: portal }).eq("id", userId).is("portal_bawaan", null);

  return { ok: true, id: rencana.id, jumlahRhk: rhk.length, pindah, diarsipkan: Boolean(lama) };
}
