import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/notion/ui";
import { ambilKredit } from "@/lib/kredit-server";
import { rupiah, uraiHargaLayanan } from "@/lib/kredit";
import { DaftarPaket } from "@/components/kredit-habis";
import { bacaEmailKontak } from "@/lib/kontak";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { mayarCheckoutApiAktif } from "@/lib/mayar";
import { FileDown } from "lucide-react";
import { NavPengaturan } from "../pengaturan/nav-pengaturan";
import { RiwayatKredit, type ItemMutasiKredit, type TarifPublikItem } from "./riwayat-kredit";

export const metadata = { title: "Kredit & Paket · Jejak Kinerja" };

const waktu = (t: string) =>
  new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function HalamanLangganan({
  searchParams,
}: {
  searchParams?: Promise<{ bayar?: string }>;
}) {
  const supabase = await createClient();
  const params = searchParams ? await searchParams : {};

  // Klaim otomatis pembayaran Mayar yang sempat tertunda karena pengguna baru mendaftar belakangan.
  const hasilKlaim = await supabase.rpc("klaim_pembayaran_tertunda_saya").then(
    ({ data }) => (data && typeof data === "object" ? (data as { diklaim?: number; totalKredit?: number }) : null),
    () => null,
  );
  const baruDiklaim = Number(hasilKlaim?.diklaim ?? 0);
  const kreditDiklaim = Number(hasilKlaim?.totalKredit ?? 0);

  const [
    kredit,
    { data: mutasi },
    { data: bayar },
    { data: pemakaianAi },
    { data: hargaRow },
    { data: tarifPublikRaw },
    kontakAdmin,
  ] = await Promise.all([
    ambilKredit(supabase),
    supabase
      .from("kredit_mutasi")
      .select("id, jumlah, jenis, fitur, keterangan, permintaan_id, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("pembayaran")
      .select("id, nomor, paket, kredit, nominal, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("ai_usage")
      .select("permintaan_id, fitur, model, input_tokens, cache_read_tokens, output_tokens, biaya_dasar_idr, biaya_layanan_idr")
      .eq("tagih", true)
      .neq("model", "reservasi")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("pengaturan_aplikasi").select("nilai").eq("kunci", "harga_layanan_kredit").maybeSingle(),
    supabase.rpc("daftar_tarif_publik"),
    ambilKontakAdmin(),
  ]);
  const saldo = kredit?.saldo ?? 0;
  const hargaLayanan = uraiHargaLayanan(hargaRow?.nilai);
  const tarifPublik = Array.isArray(tarifPublikRaw) ? (tarifPublikRaw as TarifPublikItem[]) : [];

  const petaToken = new Map<
    string,
    {
      model: string;
      inputBaru: number;
      cacheRead: number;
      output: number;
      biayaDasarIdr: number | null;
      biayaLayananIdr: number | null;
    }
  >();
  for (const a of pemakaianAi ?? []) {
    if (!a.permintaan_id) continue;
    const kunci = `${a.permintaan_id}:${a.fitur}`;
    const model = String(a.model ?? "");
    const isClaude = model.toLowerCase().startsWith("claude");
    const cacheRead = Number(a.cache_read_tokens ?? 0);
    const inputBaru = Math.max(Number(a.input_tokens ?? 0) - (isClaude ? 0 : cacheRead), 0);
    const output = Number(a.output_tokens ?? 0);
    const dasar = a.biaya_dasar_idr != null ? Number(a.biaya_dasar_idr) : null;
    const layanan = a.biaya_layanan_idr != null ? Number(a.biaya_layanan_idr) : null;
    const ada = petaToken.get(kunci);
    if (ada) {
      ada.inputBaru += inputBaru;
      ada.cacheRead += cacheRead;
      ada.output += output;
      if (dasar != null) ada.biayaDasarIdr = (ada.biayaDasarIdr ?? 0) + dasar;
      if (layanan != null) ada.biayaLayananIdr = (ada.biayaLayananIdr ?? 0) + layanan;
    } else {
      petaToken.set(kunci, {
        model,
        inputBaru,
        cacheRead,
        output,
        biayaDasarIdr: dasar,
        biayaLayananIdr: layanan,
      });
    }
  }

  const daftarMutasi: ItemMutasiKredit[] = (mutasi ?? []).map((m) => ({
    id: m.id as string,
    jumlah: Number(m.jumlah),
    jenis: m.jenis as string,
    fitur: (m.fitur as string | null) ?? null,
    keterangan: (m.keterangan as string | null) ?? null,
    createdAt: m.created_at as string,
    waktuTeks: waktu(m.created_at as string),
    token:
      m.jenis === "pakai" && m.permintaan_id
        ? (petaToken.get(`${m.permintaan_id}:${m.fitur ?? ""}`) ?? null)
        : null,
  }));

  return (
    <div className="jk-wadah-app mx-auto max-w-2xl space-y-6 py-2">
      <NavPengaturan />
      <PageHeader
        icon="🪙"
        title="Kredit & Paket"
        description="Fitur AI memakai kredit sesuai pemakaiannya. Kredit tidak hangus dan tidak ada langganan berulang."
      />

      {baruDiklaim > 0 && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
          Pembayaran Mayar Anda berhasil dicocokkan: <strong>+{kreditDiklaim.toLocaleString("id-ID")} kredit</strong> telah
          ditambahkan dan akses ekstensi Chrome aktif.
        </div>
      )}

      {params.bayar === "selesai" && baruDiklaim === 0 && (
        <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-900">
          Pembayaran Mayar sedang diproses. Jika saldo belum bertambah dalam beberapa menit, muat ulang halaman ini atau
          hubungi <code>halo@jejakkinerja.id</code> dengan bukti bayar Anda.
        </div>
      )}

      <section id="kredit" aria-labelledby="judul-saldo" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="judul-saldo" className="text-[15px] font-semibold text-slate-800">
            Saldo
          </h2>
          <p className="text-[13px] text-slate-600">
            <strong className={`text-[24px] tabular-nums ${saldo <= 0 ? "text-red-700" : "text-slate-900"}`}>
              {saldo.toLocaleString("id-ID")}
            </strong>{" "}
            kredit
          </p>
        </div>
        <p className="text-[13px] text-slate-600">
          Perkiraan pemakaian: satu catatan 1–3 kredit, realisasi satu RHK ±8 kredit, impor Rencana SKP ±18 kredit. Melihat,
          mengubah, mengekspor, dan menghapus data tidak memakai kredit.
        </p>
        <DaftarPaket
          waAdmin={kontakAdmin.wa}
          telegramAdmin={kontakAdmin.telegram}
          emailAdmin={bacaEmailKontak()}
          pakaiCheckoutApi={mayarCheckoutApiAktif()}
        />
        <p className="text-[12px] text-slate-600">
          Gunakan alamat email yang sama dengan akun Jejak Kinerja Anda saat membayar lewat Mayar. Setelah pembayaran diterima, pengelola menambahkan kredit ke akun Anda dan kuitansi elektronik PDF (penerbit perorangan non-PKP) muncul di bawah. Pengembalian dana penuh berlaku 7 hari kalender bila saldo paket belum dipakai.
        </p>
      </section>

      <section aria-labelledby="judul-bayar" className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 id="judul-bayar" className="text-[15px] font-semibold text-slate-800">
          Pembayaran
        </h2>
        {bayar?.length ? (
          <ul className="mt-2 divide-y divide-slate-100 text-[13px]">
            {bayar.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="font-medium text-slate-800">{b.paket}</span>{" "}
                  <span className="text-slate-600">
                    · {b.kredit.toLocaleString("id-ID")} kredit · {rupiah(b.nominal)}
                  </span>
                  <span className="block text-[12px] text-slate-600">
                    {b.nomor} · {waktu(b.created_at)}
                  </span>
                </span>
                <a
                  href={`/api/kuitansi/${b.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileDown className="size-3.5" />
                  Kuitansi PDF
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[13px] text-slate-600">Belum ada pembayaran.</p>
        )}
      </section>

      <section aria-labelledby="judul-riwayat" className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 id="judul-riwayat" className="text-[15px] font-semibold text-slate-800">
          Riwayat kredit
        </h2>
        <RiwayatKredit daftar={daftarMutasi} hargaLayanan={hargaLayanan} tarifPublik={tarifPublik} />
      </section>
    </div>
  );
}
