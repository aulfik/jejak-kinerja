import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SkemaDrafRencana } from "@/lib/ai/impor";
import { bersihkanNipDraf } from "@/lib/privasi";

// Simpan draf Rencana SKP yang sudah dikonfirmasi pengguna sebagai versi aktif.
// Versi aktif lama untuk tahun yang sama diarsipkan, tidak dihapus.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const hasil = SkemaDrafRencana.safeParse(body);
  if (!hasil.success) {
    return NextResponse.json({ galat: "Data Rencana SKP tidak lengkap." }, { status: 400 });
  }
  const draf = hasil.data;
  if (draf.rhk.length > 100 || JSON.stringify(draf).length > 150_000) {
    return NextResponse.json({ galat: "Draf Rencana SKP terlalu besar." }, { status: 400 });
  }
  if (!draf.tahun) {
    return NextResponse.json({ galat: "Tahun Rencana SKP belum diisi." }, { status: 400 });
  }
  if (draf.rhk.length === 0) {
    return NextResponse.json({ galat: "Belum ada RHK untuk disimpan." }, { status: 400 });
  }

  const { data: lama } = await supabase
    .from("rencana_skp")
    .select("id, versi")
    .eq("tahun", draf.tahun)
    .eq("status", "aktif")
    .maybeSingle();

  if (lama) {
    const { error } = await supabase
      .from("rencana_skp")
      .update({ status: "arsip" })
      .eq("id", lama.id);
    if (error) return NextResponse.json({ galat: "Gagal mengarsipkan versi lama." }, { status: 500 });
  }

  const { rhk, ...dokumen } = draf;
  const { data: rencana, error: galatRencana } = await supabase
    .from("rencana_skp")
    .insert({
      user_id: user.id,
      tahun: draf.tahun,
      versi: (lama?.versi ?? 0) + 1,
      periode_evaluasi: draf.periodeEvaluasi,
      dokumen,
    })
    .select("id")
    .single();

  if (galatRencana || !rencana) {
    // Kembalikan versi lama bila penyimpanan versi baru gagal.
    if (lama) await supabase.from("rencana_skp").update({ status: "aktif" }).eq("id", lama.id);
    return NextResponse.json({ galat: "Gagal menyimpan Rencana SKP." }, { status: 500 });
  }

  // Folder bukti yang sudah diisi di versi lama ikut ke versi baru (dicocokkan lewat kode RHK).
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
      user_id: user.id,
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

  // Tanda "tidak aktif per TW" dari versi lama ikut ke RHK berkode sama di versi baru.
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
          user_id: user.id,
        }))
        .filter((n) => n.rhk_id);
      if (salinan.length) await supabase.from("rhk_nonaktif").insert(salinan);
    }
  }

  if (galatRhk) {
    await supabase.from("rencana_skp").delete().eq("id", rencana.id);
    if (lama) await supabase.from("rencana_skp").update({ status: "aktif" }).eq("id", lama.id);
    return NextResponse.json({ galat: "Gagal menyimpan daftar RHK." }, { status: 500 });
  }

  // Revisi di tahun yang sama: log dan realisasi pindah ke RHK versi baru berkode sama; log yang RHK-nya
  // dihapus menjadi "menunggu RHK". Rencana SKP tahun lain tidak disentuh (tiap tahun RHK baru).
  let pindah: { log: number; menunggu: number; realisasi: number } | null = null;
  if (lama) {
    const { data, error } = await supabase.rpc("pindahkan_ke_versi_baru", { p_lama: lama.id, p_baru: rencana.id });
    if (error) console.error("memindahkan log ke versi baru gagal", error);
    else pindah = data;
  }

  const nipBersih = bersihkanNipDraf(draf.pegawai.nip);
  await supabase
    .from("profiles")
    .update({
      nama: draf.pegawai.nama?.slice(0, 150) ?? null,
      ...(nipBersih ? { nip: nipBersih.slice(0, 30) } : {}),
      jabatan: draf.pegawai.jabatan?.slice(0, 150) ?? null,
      unit_kerja: draf.pegawai.unitKerja?.slice(0, 200) ?? null,
      instansi: draf.instansi?.slice(0, 200) ?? null,
    })
    .eq("id", user.id);

  return NextResponse.json({ id: rencana.id, jumlahRhk: rhk.length, pindah });
}
