"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, CloudDownload, RefreshCw, Trash2, Upload } from "lucide-react";
import { inputClass, Tag } from "@/components/notion/ui";
import { hitungKreditDariBiaya, rupiah, type HargaLayananKredit } from "@/lib/kredit";
import {
  PENYEDIA_TARIF,
  formatUsd,
  type DataTokenAdmin,
  type JenisLedger,
  type PenyediaTarif,
} from "@/lib/token-admin";
import type { SnapshotRiverConsole } from "@/lib/token-admin-server";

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
  if (status === "sukses" || status === "active" || status === "ready") return "green";
  if (status === "macet" || status === "gagal_skema" || status === "pending" || status === "running") return "yellow";
  if (status === "gagal_api" || status === "frozen" || status === "closed" || status === "failed") return "red";
  return "gray";
}

export function DashboardToken({
  awal,
  riverAwal,
  hargaLayananAwal,
}: {
  awal: DataTokenAdmin;
  riverAwal: SnapshotRiverConsole;
  hargaLayananAwal: HargaLayananKredit;
}) {
  const router = useRouter();
  const [data, setData] = useState<DataTokenAdmin>(awal);
  const [river, setRiver] = useState<SnapshotRiverConsole>(riverAwal);
  const [harga, setHarga] = useState<HargaLayananKredit>(hargaLayananAwal);
  const [hari, setHari] = useState<number>(awal.ringkasan.hari || 30);
  const [filterSaluran, setFilterSaluran] = useState<string>("semua");
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [pesan, setPesan] = useState<{ jenis: "sukses" | "galat"; teks: string } | null>(null);

  // Rentang ekspor River Console API
  const [eksporDari, setEksporDari] = useState(() => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10));
  const [eksporSampai, setEksporSampai] = useState(() => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10));
  const [hasilEksporApi, setHasilEksporApi] = useState<{
    csv: { jumlahBaris: number; totalUsd: number; dariTanggal: string; sampaiTanggal: string };
    server: { panggilan: number; biayaUsd: number };
    selisihSaldoUsd: number;
    penerapan: { cocok: number; diperbarui: number };
  } | null>(null);

  // Form Tarif Model
  const [tarifPenyedia, setTarifPenyedia] = useState<PenyediaTarif>("river");
  const [tarifModel, setTarifModel] = useState("");
  const [tarifInput, setTarifInput] = useState("0.12");
  const [tarifCache, setTarifCache] = useState("0.0024");
  const [tarifOutput, setTarifOutput] = useState("0.48");
  const [tarifCatatan, setTarifCatatan] = useState("");

  // Form Ledger Top-Up / Rekonsiliasi
  const [ledgerPenyedia, setLedgerPenyedia] = useState<PenyediaTarif>("river");
  const [ledgerJenis, setLedgerJenis] = useState<JenisLedger>("topup");
  const [ledgerUsd, setLedgerUsd] = useState("");
  const [ledgerKurs, setLedgerKurs] = useState(String(Math.round(awal.saldoRiver.kursIdr || 16500)));
  const [ledgerTanggal, setLedgerTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [ledgerRef, setLedgerRef] = useState("");
  const [ledgerCatatan, setLedgerCatatan] = useState("");

  // Impor CSV Manual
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
      const [resToken, resRiver] = await Promise.all([
        fetch(`/api/admin/token?hari=${h}`, { cache: "no-store" }),
        fetch("/api/admin/token/river", { cache: "no-store" }),
      ]);
      const jsonToken = await resToken.json().catch(() => null);
      const jsonRiver = await resRiver.json().catch(() => null);
      if (resToken.ok && jsonToken) {
        setData(jsonToken as DataTokenAdmin);
        setHari(h);
      }
      if (resRiver.ok && jsonRiver) {
        setRiver(jsonRiver as SnapshotRiverConsole);
      }
      router.refresh();
    } finally {
      setSibuk(null);
    }
  }

  async function sinkronTarifRiver() {
    setSibuk("sinkron-tarif");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/river", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "sinkron_tarif", hitungUlang: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyinkronkan tarif River.");
      await muatUlang();
      setPesan({
        jenis: "sukses",
        teks: `${json.tersimpan ?? 0} model River disinkronkan dari API resmi, dan ${json.terubah ?? 0} baris riwayat diperbarui.`,
      });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyinkronkan tarif." });
    } finally {
      setSibuk(null);
    }
  }

  async function buatEksporRiverApi(e: React.FormEvent) {
    e.preventDefault();
    setSibuk("buat-ekspor");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/river", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "buat_ekspor", dariTanggal: eksporDari, sampaiTanggal: eksporSampai }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal membuat ekspor River.");
      await muatUlang();
      setPesan({
        jenis: "sukses",
        teks: `Ekspor River ${json.ekspor?.id?.slice(0, 8) ?? ""} dibuat (status: ${json.ekspor?.status ?? "pending"}).`,
      });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal membuat ekspor River." });
    } finally {
      setSibuk(null);
    }
  }

  async function tarikEksporRiverApi(exportId: string) {
    setSibuk(`tarik-${exportId}`);
    setPesan(null);
    setHasilEksporApi(null);
    try {
      const res = await fetch("/api/admin/token/river", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "tarik_ekspor", exportId, terapkanBiaya: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menarik ekspor River.");
      await muatUlang();
      if (!json.siap) {
        setPesan({
          jenis: "sukses",
          teks: `Ekspor masih berstatus "${json.ekspor?.status}". Coba tarik lagi sebentar lagi.`,
        });
      } else {
        setHasilEksporApi(json);
        setPesan({
          jenis: "sukses",
          teks: `Ekspor River ditarik (${json.csv?.jumlahBaris ?? 0} baris). ${json.penerapan?.cocok ?? 0} request cocok dengan database server.`,
        });
      }
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menarik ekspor." });
    } finally {
      setSibuk(null);
    }
  }

  async function simpanHargaLayanan(e: React.FormEvent) {
    e.preventDefault();
    setSibuk("harga-layanan");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/harga-layanan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(harga),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan harga layanan.");
      if (json.hargaLayanan) setHarga(json.hargaLayanan);
      router.refresh();
      setPesan({ jenis: "sukses", teks: "Rumus harga layanan dan konversi kredit pengguna diperbarui." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan harga layanan." });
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

  async function catatSelisihCsv(selisih: number, dari: string, sampai: string, catatan: string) {
    if (selisih === 0) return;
    setSibuk("catat-csv");
    setPesan(null);
    try {
      const res = await fetch("/api/admin/token/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          penyedia: "river",
          jenis: "impor_csv",
          jumlahUsd: selisih,
          kursIdr: harga.kursIdr || data.saldoRiver.kursIdr || 16500,
          referensi: `CSV ${dari}..${sampai}`,
          catatan,
          tanggal: sampai,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan penyesuaian CSV.");
      setHasilCsv(null);
      setHasilEksporApi(null);
      setCsvTeks("");
      await muatUlang();
      setPesan({ jenis: "sukses", teks: "Selisih rekonsiliasi dicatat ke ledger." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal mencatat selisih." });
    } finally {
      setSibuk(null);
    }
  }

  const saldo = data.saldoRiver;
  const r = data.ringkasan;
  const kurs = harga.kursIdr || saldo.kursIdr || 16500;
  const estimasiSaldoRp = Math.round(saldo.sisaSaldoUsd * kurs);
  const estimasiPendapatanKreditRp = Math.round(r.kreditTerpakai * r.hargaRataPerKreditIdr);
  const totalBiayaRp = Math.round(r.totalBiayaUsd * kurs);
  const marginKotorRp = estimasiPendapatanKreditRp - totalBiayaRp;
  const maxTrenBiaya = Math.max(...data.trenHarian.map((t) => t.biayaUsd), 0.0001);

  const riverSaldoLive = river.saldo.ok ? river.saldo : null;
  const saldoUtamaUsd = riverSaldoLive ? riverSaldoLive.balanceUsd : saldo.sisaSaldoUsd;
  const runwayLive =
    saldo.rataHarian7Usd > 0 && saldoUtamaUsd > 0 ? Math.floor(saldoUtamaUsd / saldo.rataHarian7Usd) : saldo.runwayHari;

  const statusSaldo =
    riverSaldoLive && riverSaldoLive.status !== "active"
      ? { warna: "red" as const, label: `Wallet ${riverSaldoLive.status}` }
      : !riverSaldoLive && saldo.totalLedgerUsd <= 0
        ? { warna: "yellow" as const, label: "Belum ada top-up tercatat" }
        : saldoUtamaUsd <= 1 || (runwayLive !== null && runwayLive <= 5)
          ? { warna: "red" as const, label: "Saldo kritis — segera top-up" }
          : runwayLive !== null && runwayLive <= 14
            ? { warna: "yellow" as const, label: "Perlu perhatian" }
            : { warna: "green" as const, label: "Sehat" };

  // Tarif DeepSeek-V4.1-Flash untuk kalkulator pratinjau harga layanan
  const tarifContoh =
    data.tarif.find((t) => t.penyedia === "river" && t.model.includes("DeepSeek-V4.1-Flash")) ??
    data.tarif.find((t) => t.penyedia === "river") ?? {
      model: "deepseek-ai/DeepSeek-V4.1-Flash",
      hargaInput1m: 0.12,
      hargaCache1m: 0.0024,
      hargaOutput1m: 0.48,
    };

  const contohSimulasi = [
    { nama: "Catat Log Harian", inputBaru: 2000, cache: 6000, output: 600 },
    { nama: "Realisasi 1 RHK", inputBaru: 3000, cache: 8000, output: 4000 },
    { nama: "Impor Rencana SKP", inputBaru: 4000, cache: 8000, output: 8000 },
  ].map((s) => {
    const biayaUsd =
      (s.inputBaru * tarifContoh.hargaInput1m +
        s.cache * tarifContoh.hargaCache1m +
        s.output * tarifContoh.hargaOutput1m) /
      1_000_000;
    const hasil = hitungKreditDariBiaya(biayaUsd, harga, {
      model: tarifContoh.model,
      input: s.inputBaru + s.cache,
      output: s.output,
      cache: s.cache,
    });
    return { ...s, biayaUsd, ...hasil };
  });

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

      {/* Filter rentang & tombol sinkronisasi */}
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
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={sibuk === "sinkron-tarif"}
            onClick={() => void sinkronTarifRiver()}
            className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-[12px] font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-50"
          >
            <CloudDownload className="size-3.5" />
            {sibuk === "sinkron-tarif" ? "Menyinkronkan…" : "Sinkronkan Tarif Resmi River"}
          </button>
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
      </div>

      {/* 1. Panel Live River Console API + Kesehatan Saldo */}
      <section aria-labelledby="judul-saldo-river" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="judul-saldo-river" className="text-[15px] font-semibold text-slate-900">
              Saldo &amp; Status Live River Console
            </h2>
            <p className="text-[12px] text-slate-600">
              Terhubung ke <code className="rounded bg-slate-100 px-1">console.river.ai/api/billing/balance</code> dan{" "}
              <code className="rounded bg-slate-100 px-1">/api/usage/live</code> (kurs acuan {rupiah(Math.round(kurs))}/USD).
            </p>
          </div>
          <Tag color={statusSaldo.warna}>{statusSaldo.label}</Tag>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-blue-200 bg-blue-50/40 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-600">
              {riverSaldoLive ? "Saldo Wallet River (Live)" : "Estimasi Saldo Ledger"}
            </p>
            <p className="mt-1 text-[22px] font-bold text-slate-900 tabular-nums">
              {formatUsd(saldoUtamaUsd, 4)}
            </p>
            <p className="text-[12px] text-slate-600 tabular-nums">
              ≈ {rupiah(Math.round(saldoUtamaUsd * kurs))}
              {riverSaldoLive && ` · tersedia ${formatUsd(riverSaldoLive.availableUsd, 2)}`}
            </p>
            {!river.saldo.ok && <p className="mt-1 text-[11px] text-amber-800">{river.saldo.galat}</p>}
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Ledger vs Catatan Server</p>
            <p className="mt-1 font-semibold text-slate-900 tabular-nums">
              Ledger {formatUsd(saldo.totalLedgerUsd, 2)} · Pakai {formatUsd(saldo.totalBiayaRiverUsd, 4)}
            </p>
            <p className="text-[12px] text-slate-600 tabular-nums">
              Sisa versi ledger: {formatUsd(saldo.sisaSaldoUsd, 2)} ({rupiah(estimasiSaldoRp)})
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Usage Live River (24 Jam)</p>
            {river.live.ok ? (
              <>
                <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                  {(river.live.totalInputTokens + river.live.totalOutputTokens).toLocaleString("id-ID")} token
                </p>
                <p className="text-[12px] text-slate-600 tabular-nums">
                  Sukses {river.live.errors.success} · Gagal/429{" "}
                  {river.live.errors.rateLimited + river.live.errors.clientError + river.live.errors.serverError + river.live.errors.timeout}
                </p>
              </>
            ) : (
              <p className="mt-1 text-[12px] text-amber-800">{river.live.galat}</p>
            )}
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Proyeksi Runway (Laju 7h)</p>
            <p className="mt-1 text-[22px] font-bold text-slate-900 tabular-nums">
              {runwayLive !== null ? `${runwayLive} hari` : "—"}
            </p>
            <p className="text-[12px] text-slate-600 tabular-nums">
              7h: {formatUsd(saldo.rataHarian7Usd, 4)}/hari · 30h: {formatUsd(saldo.rataHarian30Usd, 4)}/hari
            </p>
          </div>
        </div>
      </section>

      {/* 2. Harga Tambahan Layanan & Rumus Kredit Pengguna */}
      <section aria-labelledby="judul-harga-layanan" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 id="judul-harga-layanan" className="text-[15px] font-semibold text-slate-900">
            Harga Tambahan Layanan &amp; Rumus Kredit Pengguna
          </h2>
          <p className="text-[12px] text-slate-600">
            Menentukan bagaimana biaya dasar token dari tarif resmi diubah menjadi potongan kredit pengguna serta ditampilkan secara transparan di halaman <code className="rounded bg-slate-100 px-1">/langganan</code>.
          </p>
        </div>

        <form onSubmit={simpanHargaLayanan} className="grid gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Mode Perhitungan Kredit</span>
            <select
              value={harga.mode}
              onChange={(e) => setHarga({ ...harga, mode: e.target.value as HargaLayananKredit["mode"] })}
              className={inputClass}
            >
              <option value="tarif_plus_layanan">Tarif Token Resmi + Tambahan Layanan</option>
              <option value="pengali_tetap">Rumus Pengali Model Tetap (Bawaan Lama)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Kurs Acuan (IDR / USD)</span>
            <input
              type="number"
              min="1000"
              step="100"
              required
              value={harga.kursIdr}
              onChange={(e) => setHarga({ ...harga, kursIdr: Number(e.target.value) })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Nilai per 1 Kredit (IDR)</span>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={harga.nilaiPerKreditIdr}
              onChange={(e) => setHarga({ ...harga, nilaiPerKreditIdr: Number(e.target.value) })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Tambahan Layanan / Margin (%)</span>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={harga.markupPersen}
              onChange={(e) => setHarga({ ...harga, markupPersen: Number(e.target.value) })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Biaya Tetap per Panggilan (IDR)</span>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={harga.biayaTetapIdr}
              onChange={(e) => setHarga({ ...harga, biayaTetapIdr: Number(e.target.value) })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Minimal Kredit per Panggilan</span>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={harga.minimalKredit}
              onChange={(e) => setHarga({ ...harga, minimalKredit: Number(e.target.value) })}
              className={inputClass}
            />
          </label>

          <div className="sm:col-span-3 rounded-md border border-slate-200 bg-white p-3 space-y-2">
            <p className="text-[12px] font-medium text-slate-800">
              Pratinjau Perhitungan ({tarifContoh.model}: ${tarifContoh.hargaInput1m}/1M in · ${tarifContoh.hargaCache1m}/1M cache · ${tarifContoh.hargaOutput1m}/1M out)
            </p>
            <div className="grid gap-2 sm:grid-cols-3 text-[12px] tabular-nums">
              {contohSimulasi.map((s) => (
                <div key={s.nama} className="rounded border border-slate-100 bg-slate-50/70 p-2.5">
                  <p className="font-semibold text-slate-900">{s.nama}</p>
                  <p className="text-[11px] text-slate-500">
                    {s.inputBaru} in + {s.cache} cache + {s.output} out ({formatUsd(s.biayaUsd, 5)})
                  </p>
                  <p className="mt-1 text-slate-700">
                    {s.dasarIdr != null && s.layananIdr != null ? (
                      <>
                        Dasar Rp {s.dasarIdr.toFixed(1)} + Layanan Rp {s.layananIdr.toFixed(1)} →{" "}
                        <strong className="text-blue-700">{s.kredit} kredit</strong>
                      </>
                    ) : (
                      <>
                        Rumus tetap → <strong className="text-blue-700">{s.kredit} kredit</strong>
                      </>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={sibuk === "harga-layanan"}
              className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {sibuk === "harga-layanan" ? "Menyimpan…" : "Simpan Pengaturan Harga Layanan"}
            </button>
            <span className="text-[12px] text-slate-500">
              Berlaku langsung untuk panggilan AI berikutnya dan tampil di halaman /langganan.
            </span>
          </div>
        </form>
      </section>

      {/* 3. Ringkasan Token, Cache Hit, Overhead & Margin */}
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

      {/* 4. Tren Harian */}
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
                    <th className="hidden px-2.5 py-1.5 text-right sm:table-cell">Input Baru</th>
                    <th className="hidden px-2.5 py-1.5 text-right sm:table-cell">Cache Hit</th>
                    <th className="hidden px-2.5 py-1.5 text-right sm:table-cell">Output</th>
                    <th className="px-2.5 py-1.5 text-right">Biaya USD</th>
                    <th className="hidden px-2.5 py-1.5 text-right sm:table-cell">Estimasi IDR</th>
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
                      <td className="hidden px-2.5 py-1.5 text-right text-emerald-700 sm:table-cell">{t.cacheRead.toLocaleString("id-ID")}</td>
                      <td className="hidden px-2.5 py-1.5 text-right text-slate-700 sm:table-cell">{t.outputTokens.toLocaleString("id-ID")}</td>
                      <td className="px-2.5 py-1.5 text-right font-medium text-slate-900">{formatUsd(t.biayaUsd, 4)}</td>
                      <td className="hidden px-2.5 py-1.5 text-right text-slate-700 sm:table-cell">{rupiah(Math.round(t.biayaUsd * kurs))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 5. Margin per Fitur/Model & Perbandingan Konfig Penyedia */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="judul-per-fitur" className="min-w-0 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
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
                    <th className="hidden py-1.5 pr-2 text-right sm:table-cell">Panggilan</th>
                    <th className="py-1.5 pr-2 text-right">Biaya</th>
                    <th className="hidden py-1.5 pr-2 text-right sm:table-cell">Kredit</th>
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
                        <td className="py-1.5 pr-2 text-right text-slate-700 hidden sm:table-cell">
                          {f.sukses}
                          {f.overhead > 0 && <span className="text-amber-700"> (+{f.overhead})</span>}
                        </td>
                        <td className="py-1.5 pr-2 text-right text-slate-700">{formatUsd(f.biayaUsd, 4)}</td>
                        <td className="py-1.5 pr-2 text-right text-slate-700 hidden sm:table-cell">{f.kreditTertagih}</td>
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

        <section aria-labelledby="judul-per-konfig" className="min-w-0 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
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
                    <th className="hidden py-1.5 pr-2 text-right sm:table-cell">Rata Durasi</th>
                    <th className="py-1.5 text-right">Biaya USD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.perKonfig.map((k) => (
                    <tr key={`${k.label}-${k.peran}-${k.penyedia}`}>
                      <td className="py-1.5 pr-2">
                        <span className="break-all font-medium text-slate-900">{k.label}</span>
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                          {k.peran}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2 text-right text-slate-700">
                        <span className="text-emerald-700">{k.sukses}</span> /{" "}
                        <span className={k.gagal > 0 ? "text-red-700" : "text-slate-500"}>{k.gagal}</span>
                      </td>
                      <td className="py-1.5 pr-2 text-right text-slate-700 hidden sm:table-cell">{k.rataDurasiMs} ms</td>
                      <td className="py-1.5 text-right font-medium text-slate-900">{formatUsd(k.biayaUsd, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 5b. Ringkasan per Saluran (Web / Telegram / MCP) */}
      <section aria-labelledby="judul-per-saluran" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-per-saluran" className="text-[15px] font-semibold text-slate-900">
            Pemakaian per Saluran (Web / Telegram / MCP)
          </h2>
          <p className="text-[12px] text-slate-600">
            Memantau beban panggilan AI dan tingkat keberhasilan lintas saluran dalam {r.hari} hari terakhir.
          </p>
        </div>
        {(data.perSaluran?.length ?? 0) === 0 ? (
          <p className="text-slate-600">Belum ada data pemakaian per saluran.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {(data.perSaluran ?? []).map((s) => (
              <div key={s.saluran} className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-800">{s.saluran}</span>
                  <Tag color={s.gagal > 0 ? "yellow" : "green"}>
                    {s.sukses} sukses / {s.gagal} gagal
                  </Tag>
                </div>
                <p className="text-[14px] font-semibold tabular-nums text-slate-900">{formatUsd(s.biayaUsd, 4)}</p>
                <p className="text-[11px] tabular-nums text-slate-500">
                  {s.panggilan} panggilan · {s.inputBaru.toLocaleString("id-ID")} in /{" "}
                  {s.outputTokens.toLocaleString("id-ID")} out
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Log Audit Request */}
      <section aria-labelledby="judul-log-audit" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="judul-log-audit" className="text-[15px] font-semibold text-slate-900">
              Log Audit Request AI Terbaru
            </h2>
            <p className="text-[12px] text-slate-600">
              Menampilkan ID pelacakan penyedia (<code className="rounded bg-slate-100 px-1">x-river-request-id</code>) tanpa isi chat atau log pribadi pengguna.
            </p>
          </div>
          <label className="flex items-center gap-1.5 text-[12px] text-slate-600">
            <span>Saluran:</span>
            <select
              value={filterSaluran}
              onChange={(e) => setFilterSaluran(e.target.value)}
              className="h-7 rounded border border-slate-300 bg-white px-2 text-[12px] text-slate-800"
            >
              <option value="semua">Semua</option>
              <option value="web">web</option>
              <option value="telegram">telegram</option>
              <option value="mcp">mcp</option>
              <option value="ekstensi">ekstensi</option>
              <option value="skrip">skrip</option>
            </select>
          </label>
        </div>
        {data.logTerbaru.length === 0 ? (
          <p className="text-slate-600">Belum ada panggilan model yang tercatat.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Log audit request AI" className="max-h-96 overflow-auto rounded border border-slate-100">
            <table className="w-full text-left text-[12px]">
              <thead className="sticky top-0 bg-slate-50 text-slate-600 max-sm:hidden">
                <tr className="border-b border-slate-200">
                  <th className="px-1.5 py-2 sm:px-2.5">Waktu</th>
                  <th className="px-1.5 py-2 sm:px-2.5">Fitur &amp; Model</th>
                  <th className="px-1.5 py-2 sm:px-2.5">Saluran</th>
                  <th className="hidden px-2.5 py-2 sm:table-cell">Penyedia</th>
                  <th className="hidden px-2.5 py-2 sm:table-cell">Request ID</th>
                  <th className="hidden px-2.5 py-2 text-right sm:table-cell">Token (In / Cache / Out)</th>
                  <th className="px-1.5 py-2 text-right sm:px-2.5">Biaya USD</th>
                  <th className="hidden px-2.5 py-2 text-right sm:table-cell">Kredit</th>
                  <th className="px-1.5 py-2 sm:px-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.logTerbaru
                  .filter((l) => filterSaluran === "semua" || (l.saluran ?? "web") === filterSaluran)
                  .map((l) => (
                  <tr key={l.id} className="max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2">
                    <td className="px-1.5 py-1.5 text-[11px] text-slate-600 sm:px-2.5 sm:text-[12px] sm:whitespace-nowrap max-sm:order-1">
                      {waktuSingkat(l.createdAt)}
                      {l.durasiMs != null && <span className="hidden text-[10px] text-slate-600 sm:block">{l.durasiMs} ms</span>}
                    </td>
                    <td className="px-1.5 py-1.5 sm:px-2.5 max-sm:order-3 max-sm:basis-full">
                      <span className="font-medium text-slate-900">{l.fitur}</span>
                      <span className="line-clamp-1 break-all font-mono text-[10px] text-slate-500 sm:text-[11px]">{l.model}</span>
                    </td>
                    <td className="px-1.5 py-1.5 sm:px-2.5 max-sm:order-4">
                      <Tag color="gray" className="max-sm:h-4 max-sm:px-1 max-sm:text-[10px]">{l.saluran ?? "web"}</Tag>
                    </td>
                    <td className="px-2.5 py-1.5 text-slate-700 hidden sm:table-cell">{l.konfigLabel || l.penyedia}</td>
                    <td className="px-2.5 py-1.5 font-mono text-[11px] text-slate-600 hidden sm:table-cell">
                      {l.providerRequestId ? (
                        <span title={l.providerRequestId}>
                          {l.providerRequestId.slice(0, 22)}
                          {l.providerRequestId.length > 22 ? "…" : ""}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-2.5 py-1.5 text-right text-slate-700 whitespace-nowrap hidden sm:table-cell">
                      {l.inputTokens.toLocaleString("id-ID")} /{" "}
                      <span className="text-emerald-700">{l.cacheReadTokens.toLocaleString("id-ID")}</span> /{" "}
                      {l.outputTokens.toLocaleString("id-ID")}
                    </td>
                    <td className="px-1.5 py-1.5 text-right text-[11px] font-medium text-slate-900 sm:px-2.5 sm:text-[12px] max-sm:order-5 max-sm:ml-auto">{formatUsd(l.biayaUsd, 5)}</td>
                    <td className="px-2.5 py-1.5 text-right text-slate-700 hidden sm:table-cell">
                      {l.tagih ? l.kreditTertagih : <span className="text-slate-600">0</span>}
                    </td>
                    <td className="px-1.5 py-1.5 sm:px-2.5 max-sm:order-2 max-sm:ml-auto">
                      <Tag color={statusWarna(l.statusPanggilan)} className="max-sm:h-4 max-sm:px-1 max-sm:text-[10px]">{l.statusPanggilan}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 7. Manajemen Tarif Model */}
      <section aria-labelledby="judul-tarif" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="judul-tarif" className="text-[15px] font-semibold text-slate-900">
              Tarif Model (USD per 1 Juta Token)
            </h2>
            <p className="text-[12px] text-slate-600">
              Sinkron otomatis dari <code className="rounded bg-slate-100 px-1">console.river.ai/api/public/pricing</code> atau ubah manual per model.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sibuk === "sinkron-tarif"}
              onClick={() => void sinkronTarifRiver()}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-medium text-blue-800 hover:bg-blue-100"
            >
              <CloudDownload className="size-3.5" />
              Sinkron API River
            </button>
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
        </div>

        <form onSubmit={simpanTarif} className="grid gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-6">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Penyedia</span>
            <select value={tarifPenyedia} onChange={(e) => setTarifPenyedia(e.target.value as PenyediaTarif)} className={inputClass}>
              {PENYEDIA_TARIF.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-[11px] font-medium text-slate-600">Nama Model</span>
            <input required value={tarifModel} onChange={(e) => setTarifModel(e.target.value)} placeholder="deepseek-ai/DeepSeek-V4.1-Flash" className={inputClass} />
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
            <button type="submit" disabled={sibuk === "tarif"} className="w-full rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50">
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
                <th className="hidden py-1.5 pr-2 text-right sm:table-cell">Cache / 1M</th>
                <th className="py-1.5 pr-2 text-right">Output / 1M</th>
                <th className="py-1.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {data.tarif.map((t) => (
                <tr key={t.id}>
                  <td className="py-1.5 pr-2">
                    <span className="break-all font-mono font-medium text-slate-900">{t.model}</span>
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{t.penyedia}</span>
                    {t.catatan && <span className="block text-[11px] text-slate-500">{t.catatan}</span>}
                  </td>
                  <td className="py-1.5 pr-2 text-right text-slate-700">${Number(t.hargaInput1m).toFixed(4)}</td>
                  <td className="py-1.5 pr-2 text-right text-slate-700 hidden sm:table-cell">${Number(t.hargaCache1m).toFixed(4)}</td>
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

      {/* 8. Ledger Top-Up & Rekonsiliasi River Console (API Exports + CSV Manual) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="judul-ledger" className="min-w-0 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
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
            <button type="submit" disabled={sibuk === "ledger"} className="sm:col-span-2 rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50">
              {sibuk === "ledger" ? "Menyimpan…" : "Catat Transaksi Ledger"}
            </button>
          </form>

          {data.ledger.length > 0 && (
            <ul className="divide-y divide-slate-100 text-[12px]">
              {data.ledger.slice(0, 10).map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{l.jenis} · {l.penyedia}</span>
                    <span className="ml-2 text-slate-500">{l.tanggal}</span>
                    {(l.referensi || l.catatan) && (
                      <p className="line-clamp-1 text-[11px] text-slate-500" title={[l.referensi, l.catatan].filter(Boolean).join(" · ")}>{[l.referensi, l.catatan].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`font-semibold tabular-nums ${l.jumlahUsd >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {l.jumlahUsd >= 0 ? "+" : ""}
                      {formatUsd(l.jumlahUsd, 2)}
                    </span>
                    <button type="button" disabled={sibuk === l.id} onClick={() => void hapusLedger(l.id)} aria-label="Hapus entri ledger" className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50">
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="judul-rekonsiliasi-csv" className="min-w-0 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 id="judul-rekonsiliasi-csv" className="text-[15px] font-semibold text-slate-900">
              Rekonsiliasi Otomatis River Console &amp; Impor CSV
            </h2>
            <p className="text-[12px] text-slate-600">
              Tarik ekspor per-request langsung dari <code className="rounded bg-slate-100 px-1">/api/usage/requests/exports</code> atau tempel berkas CSV manual.
            </p>
          </div>

          <form onSubmit={buatEksporRiverApi} className="grid gap-2 rounded-md border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Dari Tanggal (WIB)</span>
              <input type="date" required value={eksporDari} onChange={(e) => setEksporDari(e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Sampai Tanggal (WIB)</span>
              <input type="date" required value={eksporSampai} onChange={(e) => setEksporSampai(e.target.value)} className={inputClass} />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={sibuk === "buat-ekspor"}
                className="w-full rounded-md bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {sibuk === "buat-ekspor" ? "Membuat…" : "Minta Ekspor River"}
              </button>
            </div>
          </form>

          {river.exports.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Daftar Ekspor River Terbaru</p>
              <ul className="divide-y divide-slate-100 rounded border border-slate-100 text-[12px]">
                {river.exports.slice(0, 5).map((ex) => (
                  <li key={ex.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div>
                      <span className="font-mono text-[11px] text-slate-800">{ex.start.slice(0, 10)} → {ex.end.slice(0, 10)}</span>
                      <span className="ml-2"><Tag color={statusWarna(ex.status)}>{ex.status}</Tag></span>
                      {ex.requests_written != null && <span className="ml-2 text-[11px] text-slate-500">{ex.requests_written} baris</span>}
                    </div>
                    <button
                      type="button"
                      disabled={sibuk === `tarik-${ex.id}`}
                      onClick={() => void tarikEksporRiverApi(ex.id)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {sibuk === `tarik-${ex.id}` ? "Menarik…" : "Tarik & Cocokkan"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasilEksporApi && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3 space-y-1.5 text-[12px]">
              <p className="font-semibold text-slate-900">
                Sinkronisasi Ekspor River ({hasilEksporApi.csv.dariTanggal} s.d. {hasilEksporApi.csv.sampaiTanggal})
              </p>
              <p className="text-slate-700 tabular-nums">
                CSV Resmi: <strong>{formatUsd(hasilEksporApi.csv.totalUsd, 5)}</strong> ({hasilEksporApi.csv.jumlahBaris} baris) ·
                Server: <strong>{formatUsd(hasilEksporApi.server.biayaUsd, 5)}</strong> ({hasilEksporApi.server.panggilan} panggilan)
              </p>
              <p className="text-slate-700">
                Cocok by <code className="rounded bg-white px-1">request_id</code>: {hasilEksporApi.penerapan.cocok} baris ({hasilEksporApi.penerapan.diperbarui} diperbarui).
              </p>
            </div>
          )}

          <form onSubmit={periksaCsv} className="space-y-2 border-t border-slate-100 pt-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="size-3.5" />
              Atau pilih berkas CSV manual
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
              rows={3}
              required
              value={csvTeks}
              onChange={(e) => setCsvTeks(e.target.value)}
              placeholder="Tempel isi CSV dari River Console bila ingin membandingkan secara manual"
              className="w-full rounded-md border border-slate-200 bg-slate-50/60 p-2 font-mono text-[11px] text-slate-800"
            />
            <button type="submit" disabled={sibuk === "csv"} className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50">
              {sibuk === "csv" ? "Memeriksa…" : "Bandingkan CSV Manual"}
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
                  onClick={() =>
                    void catatSelisihCsv(
                      hasilCsv.selisihSaldoUsd,
                      hasilCsv.rentang.dari,
                      hasilCsv.rentang.sampai,
                      `Rekonsiliasi CSV (${hasilCsv.csv.jumlahBaris} baris): CSV $${hasilCsv.csv.totalUsd} vs server $${hasilCsv.server.biayaUsd}`,
                    )
                  }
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
