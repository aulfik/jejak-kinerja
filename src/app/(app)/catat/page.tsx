import { ambilSemuaRencanaAktifCached } from "@/lib/data";
import { ambilStatusDrive } from "@/lib/drive-server";
import { ambilKreditCached, ambilProfilCached, ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import type { DrafLog } from "@/lib/ai/log";
import { Chat, type PesanChat } from "./chat";
import { tanggalPanjang } from "@/lib/kalender";
import { hariIniJakarta } from "@/lib/periode";
import { deteksiRumpunPeran } from "@/lib/peran-pengguna";
import { ambilPersona } from "@/lib/persona-server";
import { tahunDari } from "@/lib/tahun";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { KiatHalaman } from "@/components/onboarding";

export const metadata = { title: "Catat · Jejak Kinerja" };

export default async function HalamanCatat({
  searchParams,
}: {
  searchParams: Promise<{ tanggal?: string; isian?: string }>;
}) {
  const { tanggal, isian } = await searchParams;
  // Dari Kalender (.ics) atau sel tanggal Kalender: isi awal cerita.
  const hariIni = hariIniJakarta();
  const isianDariQuery = isian?.trim() ? isian.trim().slice(0, 3500) : undefined;
  const isianAwal =
    isianDariQuery ??
    (tanggal && /^\d{4}-\d{2}-\d{2}$/.test(tanggal) && tanggal <= hariIni
      ? `Pada ${tanggalPanjang(tanggal)}: `
      : undefined);
  const tahunIni = tahunDari(hariIni);

  const [supabase, user, semuaRencana] = await Promise.all([
    serverSupabase(),
    ambilUserCached(),
    ambilSemuaRencanaAktifCached(),
  ]);

  const terbaru = semuaRencana[0] ?? null;
  // Pengguna baru tanpa Rencana SKP sama sekali: impor dulu.
  if (!terbaru) {
    return <RencanaBelumAda icon="✨" judul="Catat Kegiatan" tahun={tahunIni} tahunLain={[]} />;
  }

  const rencanaIni = semuaRencana.find((r) => r.tahun === tahunIni) ?? null;
  const rencanaLalu = semuaRencana.find((r) => r.tahun === tahunIni - 1) ?? null;

  const keRhkPilihan = (r: (typeof terbaru)["rhk"][number]) => ({
    id: r.id,
    code: r.code,
    shortTitle: r.short_title,
    defaultSatuan: r.default_satuan,
  });
  const rhkPerTahun: Record<number, ReturnType<typeof keRhkPilihan>[]> = {};
  for (const r of [rencanaLalu, rencanaIni]) if (r) rhkPerTahun[r.tahun] = r.rhk.map(keRhkPilihan);

  const [{ data }, kredit, profil, persona, statusDrive, kontakAdmin] = await Promise.all([
    supabase
      .from("chat_messages")
      .select("id, role, content, draf, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    ambilKreditCached(),
    ambilProfilCached(),
    user ? ambilPersona(supabase, user.id).catch(() => null) : null,
    user ? ambilStatusDrive(supabase, user.id) : null,
    ambilKontakAdmin(),
  ]);

  const rumpun = deteksiRumpunPeran(profil?.jabatan, profil?.unit_kerja);

  const awal: PesanChat[] = (data ?? []).reverse().map((m) => ({
    id: m.id,
    role: m.role as "user" | "assistant",
    content: m.content,
    draf: m.draf as (DrafLog & { tersimpan?: Record<number, string> }) | null,
  }));

  return (
    <>
      <KiatHalaman kunci="kiat:catat" judul="Cara mencatat">
        <p>Ceritakan kegiatan seperti mengirim pesan, boleh beberapa sekaligus dan boleh menyebut tanggal. Periksa kartu draf, ubah bila perlu, lalu tekan <strong>Setujui</strong>.</p>
        <p>
          Ketik <code>ingat: …</code> untuk menyimpan fakta yang sering dipakai, misalnya{" "}
          {rumpun === "dosen"
            ? "mata kuliah atau kelas yang Anda ampu"
            : "nama layanan, proyek sistem, atau nomor SK penugasan"}
          .
        </p>
      </KiatHalaman>
      <Chat
        awal={awal}
        isianAwal={isianAwal}
        rumpunPeran={rumpun}
        namaAsisten={persona?.namaAsisten ?? "Jejak"}
        rhkPerTahun={rhkPerTahun}
        hariIni={hariIni}
        waAdmin={kontakAdmin.wa}
        telegramAdmin={kontakAdmin.telegram}
        kredit={kredit?.saldo ?? null}
        driveTerhubung={Boolean(statusDrive?.terhubung)}
      />
    </>
  );
}
