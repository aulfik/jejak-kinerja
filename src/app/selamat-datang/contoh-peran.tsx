"use client";

import { useState } from "react";

type KunciPeran = "asn" | "dosen";

const DATA_CONTOH: Record<
  KunciPeran,
  {
    label: string;
    cerita: string;
    draf: { rhk: string; aktivitas: string; ringkas: string }[];
  }
> = {
  asn: {
    label: "ASN Fungsional & Pelaksana",
    cerita:
      "tadi pagi menyelesaikan 2 telaahan staf usulan tata kelola layanan, terus siang rapat koordinasi pemutakhiran SOP dengan bagian organisasi",
    draf: [
      {
        rhk: "[U-1] Layanan Analis & Tata Kelola",
        aktivitas: "Menyusun telaahan staf usulan peningkatan tata kelola layanan unit",
        ringkas: "Volume: 2 Dokumen · Bukti: Naskah Telaahan Staf & Nota Dinas",
      },
      {
        rhk: "[T-1] Tim Pemutakhiran SOP Unit",
        aktivitas: "Rapat koordinasi pembahasan revisi SOP layanan bersama Bagian Organisasi",
        ringkas: "Volume: 1 Kegiatan · Bukti: Daftar Hadir & Notula Rapat",
      },
    ],
  },
  dosen: {
    label: "Dosen ASN",
    cerita:
      "tadi pagi mengajar Pengantar Statistika kelas B, terus siang rapat tim akreditasi bahas perbaikan LED kriteria 4",
    draf: [
      {
        rhk: "[U-1] Pembelajaran Mata Kuliah",
        aktivitas: "Melaksanakan perkuliahan tatap muka Pengantar Statistika Kelas B",
        ringkas: "Volume: 1 Pertemuan · Bukti: Presensi & BAP di sistem akademik",
      },
      {
        rhk: "[T-1] Tim Task Force Akreditasi",
        aktivitas: "Rapat Tim Akreditasi: pemutakhiran data LED Kriteria 4",
        ringkas: "Volume: 1 Dokumen Draf · Bukti: Notula Rapat & Draf LED",
      },
    ],
  },
};

export function ContohPeranPublik() {
  const [aktif, setAktif] = useState<KunciPeran>("asn");
  const contoh = DATA_CONTOH[aktif];

  return (
    <div className="space-y-5">
      <div className="flex justify-center">
        <div role="tablist" aria-label="Pilih contoh peran ASN" className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(["asn", "dosen"] as const).map((kunci) => (
            <button
              key={kunci}
              type="button"
              role="tab"
              aria-selected={aktif === kunci}
              onClick={() => setAktif(kunci)}
              className={`rounded-md px-3.5 py-1.5 text-[13px] transition-colors ${
                aktif === kunci
                  ? "bg-blue-600 font-semibold text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {DATA_CONTOH[kunci].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <span className="inline-block rounded-md bg-amber-100 px-2.5 py-0.5 text-[12px] font-semibold text-amber-800">
            Yang Anda ketik (chat santai)
          </span>
          <div className="rounded-lg bg-slate-50 p-4 font-mono text-[13px] leading-relaxed text-slate-700 border border-slate-200/80">
            &ldquo;{contoh.cerita}&rdquo;
          </div>
          <p className="text-[12px] text-slate-500">
            Anda hanya perlu bercerita apa adanya lewat ponsel atau Telegram saat kegiatan selesai.
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 shadow-xs space-y-3">
          <span className="inline-block rounded-md bg-blue-600 px-2.5 py-0.5 text-[12px] font-semibold text-white">
            Hasil susunan AI
          </span>
          <div className="space-y-2.5 text-[12px]">
            {contoh.draf.map((item) => (
              <div key={item.rhk} className="rounded-md border border-slate-200 bg-white p-3">
                <div className="font-semibold text-blue-900">{item.rhk}</div>
                <div className="text-slate-700 mt-1">
                  <strong>Aktivitas:</strong> {item.aktivitas}
                </div>
                <div className="text-slate-500 text-[11px] mt-0.5">{item.ringkas}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
