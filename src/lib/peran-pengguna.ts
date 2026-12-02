import { amanXml } from "@/lib/privasi";

export type RumpunPeran = "dosen" | "asn_umum" | "netral";

const POLA_DOSEN = /\b(dosen|lektor|asisten ahli|guru besar|profesor|kaprodi|wakil dekan|dekan|fakultas|prodi|program studi)\b/i;

export interface ProfilPeranInput {
  jabatan?: string | null;
  unit_kerja?: string | null;
  instansi?: string | null;
}

export function deteksiRumpunPeran(jabatan?: string | null, unitKerja?: string | null): RumpunPeran {
  const gabungan = `${jabatan ?? ""} ${unitKerja ?? ""}`.trim();
  if (!gabungan) return "netral";
  if (POLA_DOSEN.test(gabungan)) return "dosen";
  return "asn_umum";
}

export function susunBlokProfilPeran(profil: ProfilPeranInput | null | undefined): string {
  if (!profil) return "";
  const jabatan = profil.jabatan?.trim() || "";
  const unitKerja = profil.unit_kerja?.trim() || "";
  const instansi = profil.instansi?.trim() || "";

  if (!jabatan && !unitKerja && !instansi) return "";

  const rumpun = deteksiRumpunPeran(jabatan, unitKerja);
  const catatanPeran =
    rumpun === "dosen"
      ? "Fokus konteks jabatan dosen / Tridharma perguruan tinggi."
      : rumpun === "asn_umum"
        ? "Fokus konteks ASN / pegawai non-dosen (sesuaikan diksi dengan jabatan dan RHK aktif; jangan mengasumsikan perkuliahan kecuali disebut pengguna)."
        : "Sesuaikan konteks kerja dengan RHK aktif pengguna.";

  const baris = [
    jabatan ? `- Jabatan: ${amanXml(jabatan)}` : null,
    unitKerja ? `- Unit kerja: ${amanXml(unitKerja)}` : null,
    instansi ? `- Instansi: ${amanXml(instansi)}` : null,
    `- Catatan konteks peran: ${catatanPeran}`,
  ].filter(Boolean);

  return `<profil_peran>\n${baris.join("\n")}\n</profil_peran>`;
}
