"use client";

import React, { useState } from "react";
import { BookMarked, Check, Send, Sparkles } from "lucide-react";
import { Button, Callout, PageHeader, Tag } from "@/components/notion/ui";
import { useDemo } from "@/components/demo/demo-provider";
import { useToast } from "@/components/toast";
import { BATAS_SIMULASI_CATAT } from "@/lib/demo-data";

export default function HalamanCatatDemo() {
  const { dataset, sisaSimulasiCatat, saldoDemo, kirimCatatDemo, setujuiDrafDemo } = useDemo();
  const { tampilToast } = useToast();
  const [masukan, setMasukan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);

  function kirim(teks: string) {
    setGalat(null);
    const hasil = kirimCatatDemo(teks);
    if (!hasil.ok) {
      setGalat(hasil.galat ?? "Gagal menyusun simulasi draf.");
      return;
    }
    setMasukan("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    kirim(masukan);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="✨"
        title="Catat Kegiatan (Simulasi AI)"
        description="Ceritakan kegiatan Anda atau pilih contoh di bawah. Simulasi demo tidak memanggil server AI berbayar."
      />

      <Callout icon="💡" tone="blue">
        <p className="text-[13px] text-slate-700">
          Saldo simulasi: <strong>{saldoDemo} kredit</strong> · Sisa simulasi penyusunan draf sesi ini:{" "}
          <strong>
            {sisaSimulasiCatat}/{BATAS_SIMULASI_CATAT}
          </strong>
          . Ketik awalan <code className="rounded bg-blue-100 px-1 text-blue-900">ingat: ...</code> untuk menambah
          ingatan kebiasaan kerja secara gratis.
        </p>
      </Callout>

      <div data-tur-demo="kotak-catat" className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="space-y-1.5">
          <p className="text-[12px] font-medium text-slate-600">Contoh cerita siap klik:</p>
          <div className="flex flex-wrap gap-1.5">
            {dataset.contohCerita.map((c) => (
              <button
                key={c.judul}
                type="button"
                onClick={() => kirim(c.cerita)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[12px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
              >
                <Sparkles className="size-3 text-blue-600" />
                <span>{c.judul}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => kirim("ingat: setiap rapat unit wajib menyertakan notula dan daftar hadir")}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[12px] font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <BookMarked className="size-3" />
              <span>Coba perintah ingat:</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <label htmlFor="demo-input-catat" className="sr-only">
            Ceritakan kegiatan harian Anda
          </label>
          <textarea
            id="demo-input-catat"
            rows={3}
            value={masukan}
            onChange={(e) => setMasukan(e.target.value)}
            placeholder="Contoh: tadi pagi menyelesaikan 2 telaahan staf atau mengajar kelas B..."
            className="min-h-[72px] max-h-[50vh] w-full resize-y overflow-y-auto rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          {galat && <p className="text-[12px] text-red-700">{galat}</p>}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] text-slate-500">
              AI hanya membuat draf; Anda tetap meninjau sebelum masuk ke Log Harian.
            </span>
            <Button type="submit" variant="blue" size="sm">
              <Send className="size-3.5" />
              <span>Susun draf (simulasi)</span>
            </Button>
          </div>
        </form>
      </div>

      <div data-tur-demo="kartu-draf" className="space-y-3">
        {dataset.chatAwal.map((pesan) => (
          <div
            key={pesan.id}
            className={`rounded-lg border p-4 ${
              pesan.peran === "pengguna"
                ? "ml-auto max-w-2xl border-blue-200 bg-blue-50/70"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
              <span className="font-semibold text-slate-700">
                {pesan.peran === "pengguna" ? dataset.profil.nama : "Asisten Jejak Kinerja (Simulasi)"}
              </span>
              {typeof pesan.perkiraanKredit === "number" && (
                <span>
                  {pesan.perkiraanKredit === 0 ? "0 kredit (gratis)" : `Simulasi ~${pesan.perkiraanKredit} kredit`}
                </span>
              )}
            </div>
            <p className="mt-1 text-[13.5px] leading-relaxed text-slate-800">{pesan.teks}</p>

            {pesan.entri && pesan.entri.length > 0 && (
              <div className="mt-3 space-y-2.5">
                {pesan.entri.map((e, idx) => (
                  <div key={`${pesan.id}-${idx}`} className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Tag color="blue">{e.rhkCode || "Menunggu RHK"}</Tag>
                        <span className="text-[12px] font-medium text-slate-600">{e.tanggal}</span>
                      </div>
                      {!e.isHoliday && e.kuantitas != null && (
                        <span className="text-[12px] font-semibold text-slate-700">
                          {e.kuantitas} {e.satuan}
                        </span>
                      )}
                    </div>
                    <p className="text-[13.5px] font-semibold text-slate-900">{e.namaAktivitas}</p>
                    <p className="text-[12.5px] text-slate-600">{e.deskripsi}</p>
                    {e.dokumenPendukung.length > 0 && (
                      <p className="text-[11.5px] text-slate-500">
                        Bukti dukung: {e.dokumenPendukung.join(", ")}
                      </p>
                    )}
                    <div className="pt-1">
                      {e.tersimpan ? (
                        <span className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 text-[12px] font-medium text-green-800">
                          <Check className="size-3.5" />
                          <span>Tersimpan ke Log Demo</span>
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="blue"
                          size="sm"
                          onClick={() => {
                            setujuiDrafDemo(pesan.id, idx);
                            tampilToast("Draf ditambahkan ke Log Harian demo.");
                          }}
                        >
                          <Check className="size-3.5" />
                          <span>Setujui &amp; Simpan ke Log</span>
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-slate-900">Ingatan Asisten Aktif ({dataset.ingatan.length})</h2>
          <span className="text-[11.5px] text-slate-500">Memakai perintah ingat: tidak memotong kredit</span>
        </div>
        <ul className="space-y-1.5 text-[12.5px] text-slate-700">
          {dataset.ingatan.map((item) => (
            <li key={item.id} className="flex items-start gap-2 rounded bg-slate-50 px-2.5 py-1.5">
              <Tag color="default">{item.kategori}</Tag>
              <span>{item.fakta}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
