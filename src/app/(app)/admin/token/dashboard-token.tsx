"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, RefreshCw, Trash2, Upload } from "lucide-react";
import { inputClass, Tag } from "@/components/notion/ui";
import { rupiah } from "@/lib/kredit";
import {
  PENYEDIA_TARIF,
  formatUsd,
  type DataTokenAdmin,
  type JenisLedger,
  type PenyediaTarif,
} from "@/lib/token-admin";

function waktuSingkat(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

function statusWarna(status: string): "green" | "yellow" | "red" | "gray" {
  if (status === "sukses") return "green";
  if (status === "macet" || status === "gagal_skema") return "yellow";
  if (status === "gagal_api") return "red";
  return "gray";
}

export function DashboardToken({ awal }: { awal: DataTokenAdmin }) {
  const router = useRouter();
  const [data, setData] = useState<DataTokenAdmin>(awal);
  const [hari, setHari] = useState<number>(awal.ringkasan.hari || 30);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [pesan, setPesan] = useState<{ jenis: "sukses" | "galat"; teks: string } | null>(null);

  // Form Tarif Model
  const [tarifPenyedia, setTarifPenyedia] = useState<PenyediaTarif>("river");
  const [tarifModel, setTarifModel] = useState("");
  const [tarifInput, setTarifInput] = useState("0.27");
  const [tarifCache, setTarifCache] = useState("0.07");
  const [tarifOutput, setTarifOutput] = useState("1.10");
  const [tarifCatatan, setTarifCatatan] = useState("");

  // Form Ledger Top-Up / Rekonsiliasi
  const [ledgerPenyedia, setLedgerPenyedia] = useState<PenyediaTarif>("river");
  const [ledgerJenis, setLedgerJenis] = useState<JenisLedger>("topup");
  const [ledgerUsd, setLedgerUsd] = useState("");
  const [ledgerKurs, setLedgerKurs] = useState(String(Math.round(awal.saldoRiver.kursIdr || 16000)));
  const [ledgerTanggal, setLedgerTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [ledgerRef, setLedgerRef] = useState("");
  const [ledgerCatatan, setLedgerCatatan] = useState("");

  // Impor CSV River Console
  const [csvTeks, setCsvTeks] = useState("");
  const [hasilCsv, setHasilCsv] = useState<{
    rentang: { dari: string; sampai: string };
    csv: { jumlahBaris: number; totalUsd: number; totalInputTokens: number; totalOutputTokens: number; totalCacheTokens: number };
    server: { panggilan: number; biayaUsd: number; inputTokens: number; outputTokens: number; cacheTokens: number };
    selisihSaldoUsd: number;
  } | null>(null);

  async function muatUlang(h = hari) {
    setSibuk("muat");
    try {
      const res = await fetch(`/api/admin/token?hari=${h}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (res.ok && json) {
        setData(json as DataTokenAdmin);
        setHari(h);
      }
      router.refresh();
    } finally {
      setSibuk(null);
    }
  }

  async function simpanTarif(e: React.FormEvent) {
    e.preventDefault();
    setSibuk("tarif");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/tarif", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          penyedia: tarifPenyedia,
          model: tarifModel,
          hargaInput1m: Number(tarifInput),
          hargaCache1m: Number(tarifCache),
          hargaOutput1m: Number(tarifOutput),
          catatan: tarifCatatan || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan tarif model.");
      setTarifModel("");
      setTarifCatatan("");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: "Tarif model tersimpan." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan tarif." });
    } finally {
      setSibuk(null);
    }
  }

  async function hitungUlangBiaya() {
    setSibuk("hitung-ulang");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/tarif", { method: "PUT" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghitung ulang biaya.");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: `${json.terubah ?? 0} baris riwayat pemakaian diperbarui.` });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menghitung ulang." });
    } finally {
      setSibuk(null);
    }
  }

  async function hapusTarif(id: string, model: string) {
    if (!window.confirm(`Hapus tarif model "${model}"?`)) return;
    setSibuk(id);
    setPesan(null);
    try {
      const res = await fetch(`/api/admin/token/tarif?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus tarif.");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: `Tarif "${model}" dihapus.` });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menghapus." });
    } finally {
      setSibuk(null);
    }
  }

  async function simpanLedger(e: React.FormEvent) {
    e.preventDefault();
    setSibuk("ledger");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          penyedia: ledgerPenyedia,
          jenis: ledgerJenis,
          jumlahUsd: Number(ledgerUsd),
          kursIdr: ledgerKurs ? Number(ledgerKurs) : null,
          referensi: ledgerRef || null,
          catatan: ledgerCatatan || null,
          tanggal: ledgerTanggal,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal mencatat ledger.");
      setLedgerUsd("");
      setLedgerRef("");
      setLedgerCatatan("");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: "Transaksi ledger penyedia tercatat." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal mencatat ledger." });
    } finally {
      setSibuk(null);
    }
  }

  async function hapusLedger(id: string) {
    if (!window.confirm("Hapus entri ledger ini?")) return;
    setSibuk(id);
    setPesan(null);
    try {
      const res = await fetch(`/api/admin/token/ledger?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus entri ledger.");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: "Entri ledger dihapus." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menghapus." });
    } finally {
      setSibuk(null);
    }
  }

  async function periksaCsv(e: React.FormEvent) {
    e.preventDefault();
    setSibuk("csv");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ penyedia: "river", csv: csvTeks }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal membandingkan CSV.");
      setHasilCsv(json);
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal memeriksa CSV." });
    } finally {
      setSibuk(null);
    }
  }

  async function catatSelisihCsv() {
    if (!hasilCsv || hasilCsv.selisihSaldoUsd === 0) return;
    setSibuk("catat-csv");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          penyedia: "river",
          jenis: "impor_csv",
          jumlahUsd: hasilCsv.selisihSaldoUsd,
          kursIdr: data.saldoRiver.kursIdr || 16000,
          referensi: `CSV ${hasilCsv.rentang.dari}..${hasilCsv.rentang.sampai}`,
          catatan: `Rekonsiliasi CSV (${hasilCsv.csv.jumlahBaris} baris): CSV $${hasilCsv.csv.totalUsd} vs server $${hasilCsv.server.biayaUsd}`,
          tanggal: hasilCsv.rentang.sampai,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan penyesuaian CSV.");
      setHasilCsv(null);
      setCsvTeks("");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: "Selisih rekonsiliasi CSV dicatat ke ledger." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal mencatat selisih." });
    } finally {
      setSibuk(null);
    }
  }

  const saldo = data.saldoRiver;
  const r = data.ringkasan;
  const kurs = saldo.kursIdr || 16000;
  const estimasiSaldoRp = Math.round(saldo.sisaSaldoUsd * kurs);
  const estimasiPendapatanKreditRp = Math.round(r.kreditTerpakai * r.hargaRataPerKreditIdr);
  const totalBiayaRp = Math.round(r.totalBiayaUsd * kurs);
  const marginKotorRp = estimasiPendapatanKreditRp - totalBiayaRp;
  const maxTrenBiaya = Math.max(...data.trenHarian.map((t) => t.biayaUsd), 0.0001);

  const statusSaldo =
    saldo.totalLedgerUsd <= 0
      ? { warna: "yellow" as const, label: "Belum ada top-up tercatat" }
      : saldo.sisaSaldoUsd <= 1 || (saldo.runwayHari !== null && saldo.runwayHari <= 5)
        ? { warna: "red" as const, label: "Saldo kritis — segera top-up" }
        : saldo.runwayHari !== null && saldo.runwayHari <= 14
          ? { warna: "yellow" as const, label: "Perlu perhatian" }
          : { warna: "green" as const, label: "Sehat" };

  return (
    <div className="space-y-6 text-[13px]">
      {pesan && (
        <div
          role={pesan.jenis === "galat" ? "alert" : "status"}
          className={`rounded-md border px-3.5 py-2.5 ${
            pesan.jenis === "galat"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {pesan.teks}
        </div>
      )}

      {/* Filter rentang & tombol segarkan */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] text-slate-600">Rentang analisis:</span>
          {[7, 30, 90].map((h) => (
            <button
              key={h}
              type="button"
              disabled={sibuk === "muat"}
              onClick={() => void muatUlang(h)}
              className={`rounded-md border px-2.5 py-1 text-[12px] font-medium ${
                hari === h
                  ? "border-blue-600 bg-blue-50 text-blue-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {h} hari
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={sibuk === "muat"}
          onClick={() => void muatUlang()}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1 text-[12px] text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`size-3.5 ${sibuk === "muat" ? "animate-spin" : ""}`} />
          Segarkan
        </button>
      </div>

      {/* 1. Panel Kesehatan Saldo River AI */}
      <section aria-labelledby="judul-saldo-river" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="judul-saldo-river" className="text-[15px] font-semibold text-slate-900">
              Kesehatan Saldo River AI
            </h2>
            <p className="text-[12px] text-slate-600">
              Total top-up + penyesuaian ledger dikurangi akumulasi biaya terhitung River AI (kurs acuan {rupiah(Math.round(kurs))}/USD).
            </p>
          </div>
          <Tag color={statusSaldo.warna}>{statusSaldo.label}</Tag>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Estimasi Sisa Saldo River</p>
            <p className="mt-1 text-[22px] font-bold text-slate-900 tabular-nums">{formatUsd(saldo.sisaSaldoUsd, 2)}</p>
            <p className="text-[12px] text-slate-600 tabular-nums">≈ {rupiah(estimasiSaldoRp)}</p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Ledger vs Pemakaian</p>
            <p className="mt-1 font-semibold text-slate-900 tabular-nums">
              Masuk {formatUsd(saldo.totalLedgerUsd, 2)} · Terpakai {formatUsd(saldo.totalBiayaRiverUsd, 4)}
            </p>
            <p className="text-[12px] text-slate-600 tabular-nums">
              Top-up {formatUsd(saldo.totalTopupUsd, 2)} · Penyesuaian {formatUsd(saldo.totalPenyesuaianUsd, 2)}
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Rata-rata Pemakaian Harian</p>
            <p className="mt-1 font-semibold text-slate-900 tabular-nums">
              7h: {formatUsd(saldo.rataHarian7Usd, 4)}/hari
            </p>
            <p className="text-[12px] text-slate-600 tabular-nums">
              30h: {formatUsd(saldo.rataHarian30Usd, 4)}/hari
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Proyeksi Runway</p>
            <p className="mt-1 text-[22px] font-bold text-slate-900 tabular-nums">
              {saldo.runwayHari !== null ? `${saldo.runwayHari} hari` : "—"}
            </p>
            <p className="text-[12px] text-slate-600">Berdasarkan laju 7 hari terakhir</p>
          </div>
        </div>
      </section>

      {/* 2. Ringkasan Token, Cache Hit, Overhead & Margin */}
      <section aria-label="Metrik token dan margin" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Total Panggilan ({hari} hari)</p>
          <p className="text-[22px] font-bold text-slate-900 tabular-nums">{r.totalPanggilan.toLocaleString("id-ID")}</p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            {r.panggilanSukses} sukses · {r.panggilanOverhead} overhead/gagal
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Cache Hit Efficiency</p>
          <p className="text-[22px] font-bold text-slate-900 tabular-nums">{r.cacheHitPersen}%</p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            Cache {r.cacheRead.toLocaleString("id-ID")} · Input baru {r.inputBaru.toLocaleString("id-ID")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Biaya Aktual vs Overhead</p>
          <p className="text-[22px] font-bold text-slate-900 tabular-nums">{rupiah(totalBiayaRp)}</p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            {formatUsd(r.totalBiayaUsd, 4)} (terbuang: {formatUsd(r.biayaTerbuangUsd, 4)})
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Pendapatan Kredit vs Biaya Token</p>
          <p className={`text-[22px] font-bold tabular-nums ${marginKotorRp >= 0 ? "text-emerald-700" : "text-red-700"}`}>
            {rupiah(marginKotorRp)}
          </p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            {r.kreditTerpakai.toLocaleString("id-ID")} kredit (~{rupiah(estimasiPendapatanKreditRp)})
          </p>
        </div>
      </section>

      {/* 3. Tren Harian */}
      <section aria-labelledby="judul-tren" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-tren" className="text-[15px] font-semibold text-slate-900">
            Tren Pemakaian Harian ({hari} Hari Terakhir)
          </h2>
          <p className="text-[12px] text-slate-600">Distribusi token (Input Baru, Cache Hit, Output) dan estimasi biaya harian.</p>
        </div>
        {data.trenHarian.length === 0 ? (
          <p className="text-slate-600">Belum ada pemakaian AI pada rentang waktu ini.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex h-36 items-end gap-1 overflow-x-auto rounded-md border border-slate-100 bg-slate-50/70 p-3">
              {data.trenHarian.map((t) => {
                const tinggi = Math.max(6, Math.round((t.biayaUsd / maxTrenBiaya) * 100));
                return (
                  <div
                    key={t.tanggal}
                    title={`${t.tanggal}: ${t.panggilan} panggilan · ${formatUsd(t.biayaUsd, 4)} (${rupiah(Math.round(t.biayaUsd * kurs))})`}
                    className="flex min-w-[14px] flex-1 flex-col items-center justify-end gap-1 h-full"
                  >
                    <div
                      className={`w-full rounded-t ${t.overhead > 0 ? "bg-amber-500" : "bg-blue-600"}`}
                      style={{ height: `${tinggi}%` }}
                    />
                    <span className="text-[9px] text-slate-500">{t.tanggal.slice(5)}</span>
                  </div>
                );
              })}
            </div>

            <div tabIndex={0} role="region" aria-label="Tabel tren harian" className="max-h-60 overflow-auto rounded border border-slate-100">
              <table className="w-full text-left text-[12px]">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="px-2.5 py-1.5">Tanggal</th>
                    <th className="px-2.5 py-1.5 text-right">Panggilan</th>
                    <th className="px-2.5 py-1.5 text-right">Input Baru</th>
                    <th className="px-2.5 py-1.5 text-right">Cache Hit</th>
                    <th className="px-2.5 py-1.5 text-right">Output</th>
                    <th className="px-2.5 py-1.5 text-right">Biaya USD</th>
                    <th className="px-2.5 py-1.5 text-right">Estimasi IDR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {[...data.trenHarian].reverse().map((t) => (
                    <tr key={t.tanggal}>
                      <td className="px-2.5 py-1.5 font-mono text-slate-700">{t.tanggal}</td>
                      <td className="px-2.5 py-1.5 text-right text-slate-700">
                        {t.sukses}
                        {t.overhead > 0 && <span className="text-amber-700"> (+{t.overhead})</span>}
                      </td>
                      <td className="px-2.5 py-1.5 text-right text-slate-700">{t.inputBaru.toLocaleString("id-ID")}</td>
                      <td className="px-2.5 py-1.5 text-right text-emerald-700">{t.cacheRead.toLocaleString("id-ID")}</td>
                      <td className="px-2.5 py-1.5 text-right text-slate-700">{t.outputTokens.toLocaleString("id-ID")}</td>
                      <td className="px-2.5 py-1.5 text-right font-medium text-slate-900">{formatUsd(t.biayaUsd, 4)}</td>
                      <td className="px-2.5 py-1.5 text-right text-slate-700">{rupiah(Math.round(t.biayaUsd * kurs))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 4. Margin per Fitur/Model & Perbandingan Konfig Penyedia */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="judul-per-fitur" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 id="judul-per-fitur" className="text-[15px] font-semibold text-slate-900">
            Margin per Fitur &amp; Model
          </h2>
          {data.perFitur.length === 0 ? (
            <p className="text-slate-600">Belum ada data fitur.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-1.5 pr-2">Fitur / Model</th>
                    <th className="py-1.5 pr-2 text-right">Panggilan</th>
                    <th className="py-1.5 pr-2 text-right">Biaya</th>
                    <th className="py-1.5 pr-2 text-right">Kredit</th>
                    <th className="py-1.5 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.perFitur.map((f) => {
                    const biayaRp = Math.round(f.biayaUsd * kurs);
                    const masukRp = Math.round(f.kreditTertagih * r.hargaRataPerKreditIdr);
                    const margin = masukRp - biayaRp;
                    return (
                      <tr key={`${f.fitur}-${f.model}-${f.penyedia}`}>
                        <td className="py-1.5 pr-2">
                          <span className="font-medium text-slate-900">{f.fitur}</span>
                          <span className="block font-mono text-[11px] text-slate-500">
                            {f.penyedia} · {f.model}
                          </span>
                        </td>
                        <td className="py-1.5 pr-2 text-right text-slate-700">
                          {f.sukses}
                          {f.overhead > 0 && <span className="text-amber-700"> (+{f.overhead})</span>}
                        </td>
                        <td className="py-1.5 pr-2 text-right text-slate-700">{formatUsd(f.biayaUsd, 4)}</td>
                        <td className="py-1.5 pr-2 text-right text-slate-700">{f.kreditTertagih}</td>
                        <td className={`py-1.5 text-right font-medium ${margin >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                          {rupiah(margin)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="judul-per-konfig" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 id="judul-per-konfig" className="text-[15px] font-semibold text-slate-900">
            Performa Key Utama vs Cadangan
          </h2>
          {data.perKonfig.length === 0 ? (
            <p className="text-slate-600">Belum ada data perbandingan kunci penyedia.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-1.5 pr-2">Konfigurasi</th>
                    <th className="py-1.5 pr-2 text-right">Sukses / Gagal</th>
                    <th className="py-1.5 pr-2 text-right">Rata Durasi</th>
                    <th className="py-1.5 text-right">Biaya USD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.perKonfig.map((k) => (
                    <tr key={`${k.label}-${k.peran}-${k.penyedia}`}>
                      <td className="py-1.5 pr-2">
                        <span className="font-medium text-slate-900">{k.label}</span>
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                          {k.peran}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2 text-right text-slate-700">
                        <span className="text-emerald-700">{k.sukses}</span> /{" "}
                        <span className={k.gagal > 0 ? "text-red-700" : "text-slate-500"}>{k.gagal}</span>
                      </td>
                      <td className="py-1.5 pr-2 text-right text-slate-700">{k.rataDurasiMs} ms</td>
                      <td className="py-1.5 text-right font-medium text-slate-900">{formatUsd(k.biayaUsd, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 5. Log Audit Request (tanpa teks pribadi pengguna) */}
      <section aria-labelledby="judul-log-audit" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-log-audit" className="text-[15px] font-semibold text-slate-900">
            Log Audit Request AI Terbaru
          </h2>
          <p className="text-[12px] text-slate-600">
            Menampilkan ID pelacakan penyedia (<code className="rounded bg-slate-100 px-1">x-river-request-id</code>) tanpa isi chat atau log pribadi pengguna.
          </p>
        </div>
        {data.logTerbaru.length === 0 ? (
          <p className="text-slate-600">Belum ada panggilan model yang tercatat.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Log audit request AI" className="max-h-96 overflow-auto rounded border border-slate-100">
            <table className="w-full text-left text-[12px]">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr className="border-b border-slate-200">
                  <th className="px-2.5 py-2">Waktu</th>
                  <th className="px-2.5 py-2">Fitur &amp; Model</th>
                  <th className="px-2.5 py-2">Penyedia</th>
                  <th className="px-2.5 py-2">Request ID</th>
                  <th className="px-2.5 py-2 text-right">Token (In / Cache / Out)</th>
                  <th className="px-2.5 py-2 text-right">Biaya USD</th>
                  <th className="px-2.5 py-2 text-right">Kredit</th>
                  <th className="px-2.5 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.logTerbaru.map((l) => (
                  <tr key={l.id}>
                    <td className="px-2.5 py-1.5 whitespace-nowrap text-slate-600">
                      {waktuSingkat(l.createdAt)}
                      {l.durasiMs != null && <span className="block text-[10px] text-slate-400">{l.durasiMs} ms</span>}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <span className="font-medium text-slate-900">{l.fitur}</span>
                      <span className="block font-mono text-[11px] text-slate-500">{l.model}</span>
                    </td>
                    <td className="px-2.5 py-1.5 text-slate-700">
                      {l.konfigLabel || l.penyedia}
                    </td>
                    <td className="px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                      {l.providerRequestId ? (
                        <span title={l.providerRequestId}>{l.providerRequestId.slice(0, 22)}{l.providerRequestId.length > 22 ? "…" : ""}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-2.5 py-1.5 text-right text-slate-700 whitespace-nowrap">
                      {l.inputTokens.toLocaleString("id-ID")} /{" "}
                      <span className="text-emerald-700">{l.cacheReadTokens.toLocaleString("id-ID")}</span> /{" "}
                      {l.outputTokens.toLocaleString("id-ID")}
                    </td>
                    <td className="px-2.5 py-1.5 text-right font-medium text-slate-900">{formatUsd(l.biayaUsd, 5)}</td>
                    <td className="px-2.5 py-1.5 text-right text-slate-700">
                      {l.tagih ? l.kreditTertagih : <span className="text-slate-400">0</span>}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <Tag color={statusWarna(l.statusPanggilan)}>{l.statusPanggilan}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 6. Manajemen Tarif Model */}
      <section aria-labelledby="judul-tarif" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="judul-tarif" className="text-[15px] font-semibold text-slate-900">
              Tarif Model (USD per 1 Juta Token)
            </h2>
            <p className="text-[12px] text-slate-600">
              Perbarui sesuai tarif terbaru di <code className="rounded bg-slate-100 px-1">console.river.ai → Billing → Pricing</code>.
            </p>
          </div>
          <button
            type="button"
            disabled={sibuk === "hitung-ulang"}
            onClick={() => void hitungUlangBiaya()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
          >
            <Calculator className="size-3.5" />
            {sibuk === "hitung-ulang" ? "Menghitung…" : "Hitung Ulang Biaya Riwayat"}
          </button>
        </div>

        <form onSubmit={simpanTarif} className="grid gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-6">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Penyedia</span>
            <select
              value={tarifPenyedia}
              onChange={(e) => setTarifPenyedia(e.target.value as PenyediaTarif)}
              className={inputClass}
            >
              {PENYEDIA_TARIF.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-[11px] font-medium text-slate-600">Nama Model</span>
            <input
              required
              value={tarifModel}
              onChange={(e) => setTarifModel(e.target.value)}
              placeholder="deepseek-ai/DeepSeek-V4.1-Flash"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Input / 1M ($)</span>
            <input type="number" step="0.000001" min="0" required value={tarifInput} onChange={(e) => setTarifInput(e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Cache / 1M ($)</span>
            <input type="number" step="0.000001" min="0" required value={tarifCache} onChange={(e) => setTarifCache(e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Output / 1M ($)</span>
            <input type="number" step="0.000001" min="0" required value={tarifOutput} onChange={(e) => setTarifOutput(e.target.value)} className={inputClass} />
          </label>
          <label className="block sm:col-span-4">
            <span className="text-[11px] font-medium text-slate-600">Catatan (opsional)</span>
            <input value={tarifCatatan} onChange={(e) => setTarifCatatan(e.target.value)} placeholder="Sumber tarif atau tanggal berlaku" className={inputClass} />
          </label>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={sibuk === "tarif"}
              className="w-full rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {sibuk === "tarif" ? "Menyimpan…" : "Simpan Tarif"}
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-1.5 pr-2">Penyedia &amp; Model</th>
                <th className="py-1.5 pr-2 text-right">Input / 1M</th>
                <th className="py-1.5 pr-2 text-right">Cache / 1M</th>
                <th className="py-1.5 pr-2 text-right">Output / 1M</th>
                <th className="py-1.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {data.tarif.map((t) => (
                <tr key={t.id}>
                  <td className="py-1.5 pr-2">
                    <span className="font-mono font-medium text-slate-900">{t.model}</span>
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{t.penyedia}</span>
                    {t.catatan && <span className="block text-[11px] text-slate-500">{t.catatan}</span>}
                  </td>
                  <td className="py-1.5 pr-2 text-right text-slate-700">${Number(t.hargaInput1m).toFixed(4)}</td>
                  <td className="py-1.5 pr-2 text-right text-slate-700">${Number(t.hargaCache1m).toFixed(4)}</td>
                  <td className="py-1.5 pr-2 text-right text-slate-700">${Number(t.hargaOutput1m).toFixed(4)}</td>
                  <td className="py-1.5 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTarifPenyedia(t.penyedia);
                        setTarifModel(t.model);
                        setTarifInput(String(t.hargaInput1m));
                        setTarifCache(String(t.hargaCache1m));
                        setTarifOutput(String(t.hargaOutput1m));
                        setTarifCatatan(t.catatan ?? "");
                      }}
                      className="rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={sibuk === t.id}
                      onClick={() => void hapusTarif(t.id, t.model)}
                      aria-label={`Hapus tarif ${t.model}`}
                      className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Ledger Top-Up & Rekonsiliasi CSV River Console */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="judul-ledger" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 id="judul-ledger" className="text-[15px] font-semibold text-slate-900">
            Ledger Top-Up &amp; Penyesuaian Saldo
          </h2>

          <form onSubmit={simpanLedger} className="grid gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Penyedia</span>
              <select value={ledgerPenyedia} onChange={(e) => setLedgerPenyedia(e.target.value as PenyediaTarif)} className={inputClass}>
                {PENYEDIA_TARIF.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Jenis</span>
              <select value={ledgerJenis} onChange={(e) => setLedgerJenis(e.target.value as JenisLedger)} className={inputClass}>
                <option value="topup">Top-Up Saldo</option>
                <option value="rekonsiliasi">Penyesuaian / Rekonsiliasi</option>
                <option value="impor_csv">Penyesuaian Impor CSV</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Jumlah (USD)</span>
              <input type="number" step="0.000001" required value={ledgerUsd} onChange={(e) => setLedgerUsd(e.target.value)} placeholder="Mis. 25 atau -0.15" className={inputClass} />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Kurs IDR/USD (opsional)</span>
              <input type="number" step="1" min="1" value={ledgerKurs} onChange={(e) => setLedgerKurs(e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Tanggal</span>
              <input type="date" value={ledgerTanggal} onChange={(e) => setLedgerTanggal(e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Referensi (opsional)</span>
              <input value={ledgerRef} onChange={(e) => setLedgerRef(e.target.value)} placeholder="Nomor invoice River" className={inputClass} />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[11px] font-medium text-slate-600">Catatan (opsional)</span>
              <input value={ledgerCatatan} onChange={(e) => setLedgerCatatan(e.target.value)} placeholder="Keterangan top-up atau selisih" className={inputClass} />
            </label>
            <button
              type="submit"
              disabled={sibuk === "ledger"}
              className="sm:col-span-2 rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {sibuk === "ledger" ? "Menyimpan…" : "Catat Transaksi Ledger"}
            </button>
          </form>

          {data.ledger.length > 0 && (
            <ul className="divide-y divide-slate-100 text-[12px]">
              {data.ledger.slice(0, 10).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <span className="font-medium text-slate-900">
                      {l.jenis} · {l.penyedia}
                    </span>
                    <span className="ml-2 text-slate-500">{l.tanggal}</span>
                    {(l.referensi || l.catatan) && (
                      <p className="text-[11px] text-slate-500">{[l.referensi, l.catatan].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold tabular-nums ${l.jumlahUsd >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {l.jumlahUsd >= 0 ? "+" : ""}
                      {formatUsd(l.jumlahUsd, 2)}
                    </span>
                    <button
                      type="button"
                      disabled={sibuk === l.id}
                      onClick={() => void hapusLedger(l.id)}
                      aria-label="Hapus entri ledger"
                      className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="judul-rekonsiliasi-csv" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h2 id="judul-rekonsiliasi-csv" className="text-[15px] font-semibold text-slate-900">
              Impor CSV Usage &amp; Rekonsiliasi River Console
            </h2>
            <p className="text-[12px] text-slate-600">
              Unggah atau tempel CSV ekspor dari <code className="rounded bg-slate-100 px-1">console.river.ai</code> untuk mencocokkan tagihan resmi vs hitungan server.
            </p>
          </div>

          <form onSubmit={periksaCsv} className="space-y-2.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="size-3.5" />
              Pilih berkas CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setCsvTeks(await file.text());
                }}
              />
            </label>
            <textarea
              rows={5}
              required
              value={csvTeks}
              onChange={(e) => setCsvTeks(e.target.value)}
              placeholder="Tempel isi CSV dari River Console (header mis. date,model,prompt_tokens,completion_tokens,cached_tokens,cost_usd)"
              className="w-full rounded-md border border-slate-200 bg-slate-50/60 p-2.5 font-mono text-[11px] text-slate-800"
            />
            <button
              type="submit"
              disabled={sibuk === "csv"}
              className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {sibuk === "csv" ? "Memeriksa…" : "Bandingkan dengan Server"}
            </button>
          </form>

          {hasilCsv && (
            <div className="rounded-md border border-blue-200 bg-blue-50/50 p-3.5 space-y-2 text-[12px]">
              <p className="font-semibold text-slate-900">
                Hasil Perbandingan ({hasilCsv.rentang.dari} s.d. {hasilCsv.rentang.sampai})
              </p>
              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div>
                  <p className="text-slate-600">CSV River Console ({hasilCsv.csv.jumlahBaris} baris)</p>
                  <p className="font-semibold text-slate-900">{formatUsd(hasilCsv.csv.totalUsd, 4)}</p>
                </div>
                <div>
                  <p className="text-slate-600">Catatan Server ({hasilCsv.server.panggilan} panggilan)</p>
                  <p className="font-semibold text-slate-900">{formatUsd(hasilCsv.server.biayaUsd, 4)}</p>
                </div>
              </div>
              <p className="text-slate-700">
                Penyesuaian saldo dianjurkan:{" "}
                <strong className="tabular-nums">
                  {hasilCsv.selisihSaldoUsd >= 0 ? "+" : ""}
                  {formatUsd(hasilCsv.selisihSaldoUsd, 5)}
                </strong>
              </p>
              {hasilCsv.selisihSaldoUsd !== 0 && (
                <button
                  type="button"
                  disabled={sibuk === "catat-csv"}
                  onClick={() => void catatSelisihCsv()}
                  className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700"
                >
                  {sibuk === "catat-csv" ? "Menyimpan…" : "Catat Selisih ke Ledger"}
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
