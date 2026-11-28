import { PageHeader } from "@/components/notion/ui";
import { FormImpor } from "./form-impor";

export default function HalamanImpor() {
  return (
    <section className="space-y-6">
      <PageHeader
        icon="📥"
        title="Masukkan Rencana SKP"
        description="Gunakan Rencana SKP yang sudah disetujui atasan. AI menyusun daftar RHK dan indikatornya, lalu Anda periksa sebelum disimpan."
      />
      <FormImpor />
    </section>
  );
}
