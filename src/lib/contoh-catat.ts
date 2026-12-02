import type { RumpunPeran } from "@/lib/peran-pengguna";

export const CONTOH_CATAT_DOSEN = [
  "Tadi pagi mengajar Pengantar Statistika kelas B pertemuan ke-5, presensi dan BAP sudah diisi di sistem akademik",
  "Kemarin membimbing 2 mahasiswa tugas akhir, bab 3 disetujui",
  "Rekap minggu ini: rapat tim akreditasi Senin membahas LED kriteria 4, ada notulanya",
  "Jumat ikut webinar penulisan artikel ilmiah, dapat sertifikat",
] as const;

export const CONTOH_CATAT_ASN_UMUM = [
  "Tadi pagi menyelesaikan 2 telaahan staf usulan pemutakhiran SOP layanan unit, bukti nota dinas terlampir",
  "Kemarin memverifikasi 14 berkas pengajuan layanan administrasi kepegawaian sesuai antrean sistem",
  "Rekap minggu ini: Senin rapat koordinasi lintas bidang membahas evaluasi kinerja triwulan, ada daftar hadir dan notulanya",
  "Kamis mengikuti bimbingan teknis sistem aplikasi instansi dan menerima sertifikat keikutsertaan",
] as const;

export const CONTOH_CATAT_NETRAL = [
  CONTOH_CATAT_ASN_UMUM[0],
  CONTOH_CATAT_ASN_UMUM[2],
  CONTOH_CATAT_DOSEN[0],
  CONTOH_CATAT_DOSEN[1],
] as const;

export function ambilContohCatat(rumpun: RumpunPeran): readonly string[] {
  if (rumpun === "dosen") return CONTOH_CATAT_DOSEN;
  if (rumpun === "asn_umum") return CONTOH_CATAT_ASN_UMUM;
  return CONTOH_CATAT_NETRAL;
}
