import { PageHeader } from "@/components/notion/ui";
import { ambilUserCached } from "@/lib/sesi-server";
import { FormImpor } from "./form-impor";

export const metadata = { title: "Impor Rencana SKP · Jejak Kinerja" };

export default async function HalamanImpor() {
  const user = await ambilUserCached();
  return (
    <section className="space-y-6">
      <PageHeader
        icon="📥"
        title="Masukkan Rencana SKP"
        description="Gunakan Rencana SKP yang sudah disetujui atasan. AI menyusun daftar RHK dan indikatornya, lalu Anda periksa sebelum disimpan."
      />
      <FormImpor userId={user?.id ?? null} />
    </section>
  );
}
