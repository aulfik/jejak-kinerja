import { ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import { PageHeader } from "@/components/notion/ui";
import { IsianFolder } from "@/components/isian-folder";
import { PemilihTema } from "@/components/pilih-tema";
import { PemilihLebar } from "@/components/pilih-lebar";
import { FormProfil } from "./form-profil";

export const metadata = { title: "Profil · Pengaturan · Jejak Kinerja" };

export default async function HalamanProfil() {
  const [supabase, user] = await Promise.all([serverSupabase(), ambilUserCached()]);
  const { data: profil } = await supabase
    .from("profiles")
    .select("nama, nip, jabatan, unit_kerja, instansi, folder_drive_utama, portal_bawaan")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  return (
    <>
      <PageHeader icon="👤" title="Profil" description="Data pegawai yang dipakai di dokumen dan ekspor Anda." />

      <section aria-labelledby="judul-profil" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-profil" className="text-[15px] font-semibold text-slate-800">Data Pegawai</h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Seluruh kolom di bawah ini bersifat <strong>opsional</strong> — boleh diisi sesuai kebutuhan atau dibiarkan kosong.
            Bila Anda mengimpor Rencana SKP, data ini terisi otomatis dan dapat diperbarui kembali pada impor berikutnya.
          </p>
        </div>
        <FormProfil
          awal={{
            nama: profil?.nama ?? null,
            nip: profil?.nip ?? null,
            jabatan: profil?.jabatan ?? null,
            unit_kerja: profil?.unit_kerja ?? null,
            instansi: profil?.instansi ?? null,
            portal_bawaan: profil?.portal_bawaan === "bkn" ? "bkn" : profil?.portal_bawaan === "osdm" ? "osdm" : null,
          }}
        />
      </section>

      <section aria-labelledby="judul-folder" className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
        <h2 id="judul-folder" className="text-[15px] font-semibold text-slate-800">Folder Bukti Utama</h2>
        <p className="text-[13px] text-slate-600">
          Dipakai sebagai tautan bukti bila log dan RHK-nya tidak punya tautan sendiri. Folder per RHK diisi di
          halaman Rencana SKP. Jejak Kinerja hanya menyimpan tautannya, bukan berkasnya.
        </p>
        <IsianFolder
          awal={profil?.folder_drive_utama ?? null}
          endpoint="/api/pengguna/folder"
          kunci="folderDriveUtama"
          label="Folder bukti utama"
          petunjukKosong="Belum diisi."
        />
      </section>

      <section aria-labelledby="judul-tampilan" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 id="judul-tampilan" className="text-[15px] font-semibold text-slate-800">Tampilan</h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Pilih tema terang, mode gelap, atau mengikuti pengaturan perangkat Anda. Disimpan di browser ini.
          </p>
        </div>
        <PemilihTema />
        <div className="border-t border-slate-100 pt-3 space-y-2">
          <p className="text-[13px] font-medium text-slate-800">Lebar Halaman</p>
          <p className="text-[12px] text-slate-600">
            Pilih tampilan layar penuh yang melebar mengikuti layar atau boxed agar konten terpusat.
          </p>
          <PemilihLebar />
        </div>
      </section>
    </>
  );
}
