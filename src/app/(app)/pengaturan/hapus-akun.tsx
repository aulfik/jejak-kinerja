"use client";

import { useState } from "react";
import { bersihkanSemuaDrafImporLokal } from "@/lib/draf-impor";
import { Button } from "@/components/notion/ui";
import { Trash2 } from "lucide-react";

export function HapusAkun() {
  const [buka, setBuka] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function handleHapus() {
    if (konfirmasi !== "HAPUS" || sibuk) return;
    setGalat(null);
    setSibuk(true);

    try {
      const res = await fetch("/api/pengguna/hapus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ konfirmasi }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus akun.");

      bersihkanSemuaDrafImporLokal();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Muat ulang penuh wajib setelah hapus akun agar sesi dan cache Router Next.js bersih.
      window.location.href = "/masuk";
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus akun.");
      setSibuk(false);
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-red-200 bg-red-50/50 p-5">
      <div>
        <h2 className="text-[15px] font-semibold text-red-950">Zona Bahaya: Hapus Akun</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-red-800">
          Sesuai hak Anda dalam UU No. 27/2022 tentang Pelindungan Data Pribadi (PDP), Anda berhak menghapus akun beserta seluruh data pribadi yang tersimpan di Jejak Kinerja. Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
        </p>
      </div>

      {!buka ? (
        <Button
          type="button"
          variant="red"
          size="sm"
          onClick={() => setBuka(true)}
          className="gap-1.5 text-[13px]"
        >
          <Trash2 className="size-3.5" />
          <span>Hapus Akun dan Semua Data</span>
        </Button>
      ) : (
        <div className="space-y-3 rounded-md border border-red-200 bg-white p-4">
          <p className="text-[13px] font-medium text-slate-800">
            Ketik kata <span className="font-bold text-red-700">HAPUS</span> dengan huruf besar di bawah ini untuk mengonfirmasi:
          </p>
          <input
            type="text"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            placeholder="HAPUS"
            className="w-full max-w-xs rounded-md border border-slate-300 px-3 py-1.5 text-[13px] font-mono text-slate-900 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
          />

          {galat && <p className="text-[12px] text-red-600">{galat}</p>}

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="red"
              size="sm"
              onClick={handleHapus}
              disabled={konfirmasi !== "HAPUS" || sibuk}
              className="gap-1.5 text-[13px]"
            >
              <Trash2 className="size-3.5" />
              <span>{sibuk ? "Menghapus…" : "Hapus akun permanen"}</span>
            </Button>
            <Button
              type="button"
              variant="white"
              size="sm"
              onClick={() => {
                setBuka(false);
                setKonfirmasi("");
                setGalat(null);
              }}
              disabled={sibuk}
              className="text-[13px]"
            >
              Batal
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
