"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, inputClass, selectClass } from "@/components/notion/ui";
import { LABEL_METODE_BAYAR, METODE_BAYAR, type MetodeBayar } from "@/lib/admin";
import { PAKET_KREDIT, rupiah } from "@/lib/kredit";

export function FormPembayaranAdmin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pilihanPaket, setPilihanPaket] = useState<string>(PAKET_KREDIT[0].nama);
  const [paket, setPaket] = useState<string>(PAKET_KREDIT[0].nama);
  const [kredit, setKredit] = useState<string>(String(PAKET_KREDIT[0].kredit));
  const [nominal, setNominal] = useState<string>(String(PAKET_KREDIT[0].harga));
  const [metode, setMetode] = useState<MetodeBayar>("transfer");
  const [referensi, setReferensi] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);
  const kunciIdemRef = useRef<string | null>(null);
  const sidikRef = useRef<string>("");

  function ubahPaketPreset(nama: string) {
    setPilihanPaket(nama);
    const ditemukan = PAKET_KREDIT.find((p) => p.nama === nama);
    if (ditemukan) {
      setPaket(ditemukan.nama);
      setKredit(String(ditemukan.kredit));
      setNominal(String(ditemukan.harga));
    } else {
      setPaket("");
    }
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setSibuk(true);
    setGalat(null);
    setSukses(null);
    try {
      const sidik = `${email.trim().toLowerCase()}|${paket.trim()}|${kredit}|${nominal}|${metode}|${referensi.trim()}`;
      if (!kunciIdemRef.current || sidikRef.current !== sidik) {
        kunciIdemRef.current = crypto.randomUUID();
        sidikRef.current = sidik;
      }
      const res = await fetch("/api/admin/pembayaran", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          paket,
          kredit: Number(kredit),
          nominal: Number(nominal),
          metode,
          referensi: referensi.trim() || null,
          idempotencyKey: kunciIdemRef.current,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal mencatat pembayaran.");
      setSukses(
        `Tercatat kuitansi ${json.nomor}: saldo ${email} kini ${Number(json.saldo ?? 0).toLocaleString("id-ID")} kredit.`,
      );
      kunciIdemRef.current = null;
      sidikRef.current = "";
      setReferensi("");
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mencatat pembayaran.");
    } finally {
      setSibuk(false);
    }
  }

  const modeKustom = pilihanPaket === "kustom";

  return (
    <form onSubmit={kirim} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[12px] font-medium text-slate-700">
          Email pengguna
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="dosen@kampus.ac.id"
            className={`${inputClass} mt-1`}
          />
        </label>

        <label className="block text-[12px] font-medium text-slate-700">
          Paket kredit
          <select
            value={pilihanPaket}
            onChange={(e) => ubahPaketPreset(e.target.value)}
            className={`${selectClass} mt-1 block w-full`}
          >
            {PAKET_KREDIT.map((p) => (
              <option key={p.nama} value={p.nama}>
                {p.nama} ({p.kredit.toLocaleString("id-ID")} kredit · {rupiah(p.harga)})
              </option>
            ))}
            <option value="kustom">Paket Kustom…</option>
          </select>
        </label>

        {modeKustom && (
          <label className="block text-[12px] font-medium text-slate-700 sm:col-span-2">
            Nama paket kustom
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={paket}
              onChange={(e) => setPaket(e.target.value)}
              placeholder="Mis. Paket Khusus Prodi"
              className={`${inputClass} mt-1`}
            />
          </label>
        )}

        <label className="block text-[12px] font-medium text-slate-700">
          Jumlah kredit
          <input
            type="number"
            required
            min={1}
            value={kredit}
            onChange={(e) => setKredit(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </label>

        <label className="block text-[12px] font-medium text-slate-700">
          Nominal (Rp)
          <input
            type="number"
            required
            min={0}
            value={nominal}
            onChange={(e) => setNominal(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </label>

        <label className="block text-[12px] font-medium text-slate-700">
          Metode pembayaran
          <select
            value={metode}
            onChange={(e) => setMetode(e.target.value as MetodeBayar)}
            className={`${selectClass} mt-1 block w-full`}
          >
            {METODE_BAYAR.map((m) => (
              <option key={m} value={m}>
                {LABEL_METODE_BAYAR[m]}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-[12px] font-medium text-slate-700">
          Nomor referensi (opsional)
          <input
            type="text"
            maxLength={100}
            value={referensi}
            onChange={(e) => setReferensi(e.target.value)}
            placeholder="Mis. BRI-20261128-01"
            className={`${inputClass} mt-1`}
          />
        </label>
      </div>

      {sukses && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3.5 py-2.5 text-[13px] text-green-900">
          {sukses}
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-900">
          {galat}
        </p>
      )}

      <Button type="submit" variant="blue" size="sm" disabled={sibuk}>
        {sibuk ? "Mencatat…" : "Catat pembayaran & tambah kredit"}
      </Button>
    </form>
  );
}
