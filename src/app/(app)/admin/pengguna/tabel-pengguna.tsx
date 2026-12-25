"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Tag, inputClass } from "@/components/notion/ui";
import type { BarisPenggunaAdmin } from "@/lib/admin";
import { rupiah } from "@/lib/kredit";

function tanggalSingkat(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

export function TabelPenggunaAdmin({ pengguna }: { pengguna: BarisPenggunaAdmin[] }) {
  const router = useRouter();
  const [targetEmail, setTargetEmail] = useState<string | null>(null);
  const [jumlah, setJumlah] = useState("50");
  const [keterangan, setKeterangan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const kunciIdemRef = useRef<string | null>(null);
  const sidikRef = useRef<string>("");

  async function kirimKoreksi(e: React.FormEvent) {
    e.preventDefault();
    if (!targetEmail) return;
    setSibuk(true);
    setGalat(null);
    setStatus(null);
    try {
      const sidik = `${targetEmail.toLowerCase()}|${jumlah}|${keterangan.trim()}`;
      if (!kunciIdemRef.current || sidikRef.current !== sidik) {
        kunciIdemRef.current = crypto.randomUUID();
        sidikRef.current = sidik;
      }
      const res = await fetch("/api/admin/kredit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          jumlah: Number(jumlah),
          keterangan,
          idempotencyKey: kunciIdemRef.current,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal mengoreksi kredit.");
      setStatus(`Saldo ${targetEmail} diperbarui menjadi ${Number(json.saldo ?? 0).toLocaleString("id-ID")} kredit.`);
      kunciIdemRef.current = null;
      sidikRef.current = "";
      setTargetEmail(null);
      setKeterangan("");
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mengoreksi kredit.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="space-y-4">
      {status && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3.5 py-2.5 text-[13px] text-green-900">
          {status}
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-900">
          {galat}
        </p>
      )}

      {targetEmail && (
        <form
          onSubmit={kirimKoreksi}
          aria-label="Formulir koreksi kredit"
          className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-slate-900">
              Koreksi Kredit untuk <span className="font-mono">{targetEmail}</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setTargetEmail(null);
                setGalat(null);
              }}
              className="text-[12px] text-slate-600 hover:underline"
            >
              Tutup
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-[12px] font-medium text-slate-700">
              Jumlah kredit (+ tambah / - kurang)
              <input
                type="number"
                required
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                aria-label="Jumlah koreksi kredit"
                className={`${inputClass} mt-1 bg-white`}
              />
            </label>
            <label className="block text-[12px] font-medium text-slate-700 sm:col-span-2">
              Keterangan wajib
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Mis. Pengembalian kredit karena galat AI / bonus uji"
                aria-label="Keterangan koreksi"
                className={`${inputClass} mt-1 bg-white`}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="blue" size="sm" disabled={sibuk}>
              {sibuk ? "Menyimpan…" : "Simpan koreksi"}
            </Button>
          </div>
        </form>
      )}

      <div tabIndex={0} role="region" aria-label="Tabel daftar pengguna" className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
        {pengguna.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-slate-600">Tidak ada pengguna yang cocok.</p>
        ) : (
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-600">
                <th className="px-3.5 py-2.5">Akun</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Saldo Kredit</th>
                <th className="hidden px-3.5 py-2.5 text-right sm:table-cell">Total Bayar</th>
                <th className="hidden px-3.5 py-2.5 text-right sm:table-cell">Log</th>
                <th className="hidden px-3.5 py-2.5 sm:table-cell">Terakhir Masuk</th>
                <th className="px-3.5 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pengguna.map((u) => (
                <tr key={u.id}>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-slate-900">{u.email}</div>
                    {(u.nama || u.unitKerja || u.instansi) && (
                      <div className="text-[12px] text-slate-600">
                        {[u.nama, u.unitKerja, u.instansi].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {u.pernahBeli ? <Tag color="green">Pembeli</Tag> : <Tag color="gray">Gratis</Tag>}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                    {u.saldo.toLocaleString("id-ID")}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700 hidden sm:table-cell">{rupiah(u.totalBayar)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700 hidden sm:table-cell">
                    {u.jumlahLog.toLocaleString("id-ID")}
                  </td>
                  <td className="px-3.5 py-2.5 text-[12px] text-slate-600 hidden sm:table-cell">{tanggalSingkat(u.lastSignInAt)}</td>
                  <td className="px-3.5 py-2.5 text-right">
                    <Button
                      type="button"
                      variant="white"
                      size="xs"
                      onClick={() => {
                        setTargetEmail(u.email);
                        setGalat(null);
                      }}
                    >
                      Koreksi
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
