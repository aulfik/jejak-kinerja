"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarArrowDown, CalendarPlus, Check, Copy, ExternalLink, FolderCheck, Link2Off, Puzzle, Send } from "lucide-react";
import { Button, Tag, inputClass, selectClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { TombolPickerDrive } from "@/components/tombol-picker-drive";
import type { PilihanDrive, StatusDrive } from "@/lib/drive";
import { resetCacheStatusDriveKlien } from "@/lib/drive-picker-client";
import { susunCeritaDariAcara, uraiIcal, type AcaraKalenderIcs } from "@/lib/ical-impor";
import { hariIniJakarta, LABEL_PERIODE, PERIODE } from "@/lib/periode";

const PERIODE_TW = PERIODE.filter((p) => p !== "Tahunan");

export interface StatusTelegramIntegrasi {
  botUsername: string | null;
  terhubung: boolean;
  username: string | null;
  kodeAktif: string | null;
  berlakuSampai: string | null;
  pengingatHarianAktif?: boolean;
}

export interface KartuIntegrasiProps {
  folderAwal: string;
  driveAwal?: StatusDrive;
  pesanDriveAwal?: { jenis: "sukses" | "galat"; teks: string } | null;
  tahunAktif: number;
  pilihanTahun: number[];
  jumlahLogTahun: number;
  jumlahLogPortal: number;
  pernahBeli: boolean;
  urlEkstensi?: string | null;
  telegramAdmin: string | null;
  telegramAwal: StatusTelegramIntegrasi;
}

export function KartuIntegrasi({
  folderAwal,
  driveAwal,
  pesanDriveAwal = null,
  tahunAktif,
  pilihanTahun,
  jumlahLogTahun,
  jumlahLogPortal,
  pernahBeli,
  urlEkstensi = null,
  telegramAdmin,
  telegramAwal,
}: KartuIntegrasiProps) {
  const router = useRouter();
  const [drive, setDrive] = useState<StatusDrive>(
    driveAwal ?? {
      tersedia: false,
      pickerTersedia: false,
      terhubung: false,
      email: null,
      folderUtamaId: null,
      folderUtamaUrl: null,
      folderUtamaNama: null,
    },
  );
  const [folder, setFolder] = useState(folderAwal || drive.folderUtamaUrl || "");
  const [folderTersimpan, setFolderTersimpan] = useState(folderAwal || drive.folderUtamaUrl || "");
  const [sibukFolder, setSibukFolder] = useState(false);
  const [sibukPutusDrive, setSibukPutusDrive] = useState(false);
  const [statusFolder, setStatusFolder] = useState<string | null>(
    pesanDriveAwal?.jenis === "sukses" ? pesanDriveAwal.teks : null,
  );
  const [galatFolder, setGalatFolder] = useState<string | null>(
    pesanDriveAwal?.jenis === "galat" ? pesanDriveAwal.teks : null,
  );

  usePenjagaPerubahan({
    aktif: folder.trim() !== folderTersimpan.trim(),
    judul: "Tautan folder Google Drive belum disimpan",
    pesan: "Perubahan tautan folder Google Drive utama belum disimpan.",
  });

  const [tahunIcal, setTahunIcal] = useState(String(tahunAktif));
  const [periodeIcal, setPeriodeIcal] = useState("semua");
  const [sertakanLibur, setSertakanLibur] = useState(true);
  const [acaraIcal, setAcaraIcal] = useState<AcaraKalenderIcs[]>([]);
  const [pilihIcal, setPilihIcal] = useState<Record<string, boolean>>({});
  const [hanyaLewatIcal, setHanyaLewatIcal] = useState(true);
  const [galatIcalImpor, setGalatIcalImpor] = useState<string | null>(null);
  const [namaFileIcal, setNamaFileIcal] = useState<string | null>(null);

  async function bacaFileIcal(file: File | undefined) {
    if (!file) return;
    setGalatIcalImpor(null);
    if (file.size > 5 * 1024 * 1024) {
      setGalatIcalImpor("Ukuran berkas kalender maksimal 5 MB.");
      return;
    }
    try {
      const isi = await file.text();
      const daftar = uraiIcal(isi, hariIniJakarta(), { maksAcara: 150 });
      setNamaFileIcal(file.name);
      setAcaraIcal(daftar);
      const awalDipilih: Record<string, boolean> = {};
      daftar
        .filter((a) => a.sudahLewat)
        .slice(0, 5)
        .forEach((a) => {
          awalDipilih[a.uid] = true;
        });
      setPilihIcal(awalDipilih);
      if (daftar.length === 0) {
        setGalatIcalImpor("Tidak ada agenda VEVENT yang terbaca dari berkas .ics tersebut.");
      }
    } catch {
      setGalatIcalImpor("Berkas kalender .ics tidak dapat dibaca.");
    }
  }

  function kirimAcaraKeCatat() {
    const dipilih = acaraIcal.filter((a) => pilihIcal[a.uid]).slice(0, 10);
    const cerita = susunCeritaDariAcara(dipilih);
    if (!cerita) return;
    router.push(`/catat?isian=${encodeURIComponent(cerita)}`);
  }

  const [telegram, setTelegram] = useState<StatusTelegramIntegrasi>(telegramAwal);
  const [sibukTelegram, setSibukTelegram] = useState(false);
  const [sibukPengingatTelegram, setSibukPengingatTelegram] = useState(false);
  const [galatTelegram, setGalatTelegram] = useState<string | null>(null);
  const [statusTelegram, setStatusTelegram] = useState<string | null>(null);
  const [salinKode, setSalinKode] = useState(false);

  async function ubahPengingatTelegram(aktif: boolean) {
    setSibukPengingatTelegram(true);
    setGalatTelegram(null);
    setStatusTelegram(null);
    try {
      const res = await fetch("/api/integrasi/telegram", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pengingatHarianAktif: aktif }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan pengaturan pengingat Telegram.");
      setTelegram((prev) => ({
        ...prev,
        pengingatHarianAktif: Boolean(json.pengingatHarianAktif),
      }));
      setStatusTelegram(
        aktif
          ? "Pengingat harian lewat Telegram diaktifkan."
          : "Pengingat harian lewat Telegram dimatikan.",
      );
      router.refresh();
    } catch (err) {
      setGalatTelegram(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan pengingat Telegram.",
      );
    } finally {
      setSibukPengingatTelegram(false);
    }
  }

  async function buatKodeTelegram() {
    setSibukTelegram(true);
    setGalatTelegram(null);
    try {
      const res = await fetch("/api/integrasi/telegram", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal membuat kode tautan.");
      setTelegram((prev) => ({
        ...prev,
        kodeAktif: json.kode as string,
        berlakuSampai: json.berlakuSampai as string,
      }));
      router.refresh();
    } catch (err) {
      setGalatTelegram(err instanceof Error ? err.message : "Gagal membuat kode tautan.");
    } finally {
      setSibukTelegram(false);
    }
  }

  async function putusTautanTelegram() {
    setSibukTelegram(true);
    setGalatTelegram(null);
    try {
      const res = await fetch("/api/integrasi/telegram", { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal memutus tautan Telegram.");
      setTelegram((prev) => ({
        ...prev,
        terhubung: false,
        username: null,
        kodeAktif: null,
        berlakuSampai: null,
      }));
      router.refresh();
    } catch (err) {
      setGalatTelegram(err instanceof Error ? err.message : "Gagal memutus tautan Telegram.");
    } finally {
      setSibukTelegram(false);
    }
  }

  async function simpanFolder(e: React.FormEvent) {
    e.preventDefault();
    setSibukFolder(true);
    setStatusFolder(null);
    setGalatFolder(null);
    try {
      const res = await fetch("/api/pengguna/folder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderDriveUtama: folder.trim() || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan folder Google Drive.");
      const nilai = (json.folderDriveUtama as string | null) ?? "";
      setFolder(nilai);
      setFolderTersimpan(nilai);
      resetCacheStatusDriveKlien();
      setStatusFolder(nilai ? "Folder Google Drive utama tersimpan." : "Tautan folder Google Drive dikosongkan.");
      router.refresh();
    } catch (err) {
      setGalatFolder(err instanceof Error ? err.message : "Gagal menyimpan folder.");
    } finally {
      setSibukFolder(false);
    }
  }

  async function pilihDariDrive(pilihan: PilihanDrive) {
    setSibukFolder(true);
    setStatusFolder(null);
    setGalatFolder(null);
    try {
      const res = await fetch("/api/integrasi/drive", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderId: pilihan.id,
          folderUrl: pilihan.url,
          folderNama: pilihan.nama,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan folder dari Google Drive.");
      const url = (json.folderUtamaUrl as string | null) ?? pilihan.url;
      setFolder(url);
      setFolderTersimpan(url);
      setDrive((d) => ({
        ...d,
        folderUtamaId: pilihan.id,
        folderUtamaUrl: url,
        folderUtamaNama: pilihan.nama,
      }));
      resetCacheStatusDriveKlien();
      setStatusFolder(`Folder "${pilihan.nama}" terpilih sebagai folder utama Google Drive.`);
      router.refresh();
    } catch (err) {
      setGalatFolder(err instanceof Error ? err.message : "Gagal menyimpan pilihan Google Drive.");
    } finally {
      setSibukFolder(false);
    }
  }

  async function putusAkunDrive() {
    setSibukPutusDrive(true);
    setStatusFolder(null);
    setGalatFolder(null);
    try {
      const res = await fetch("/api/integrasi/drive", { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal memutuskan akun Google Drive.");
      setDrive((d) => ({
        ...d,
        terhubung: false,
        email: null,
        folderUtamaId: null,
        folderUtamaNama: null,
      }));
      resetCacheStatusDriveKlien();
      setStatusFolder("Tautan akun Google Drive diputuskan. Tautan URL manual tetap tersimpan.");
      router.refresh();
    } catch (err) {
      setGalatFolder(err instanceof Error ? err.message : "Gagal memutuskan akun Google Drive.");
    } finally {
      setSibukPutusDrive(false);
    }
  }

  const urlIcal = `/api/integrasi/ical?tahun=${encodeURIComponent(tahunIcal)}&periode=${encodeURIComponent(periodeIcal)}&libur=${sertakanLibur ? "1" : "0"}`;
  const driveTerhubung = drive.terhubung || Boolean(folderTersimpan.trim());

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* 1. Google Drive */}
      <section aria-labelledby="judul-drive" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FolderCheck className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 id="judul-drive" className="text-[15px] font-semibold text-slate-900">
              Google Drive (Folder Bukti)
            </h2>
          </div>
          <Tag color={driveTerhubung ? "green" : "gray"} className="shrink-0">
            {driveTerhubung ? "Terhubung" : "Belum diatur"}
          </Tag>
        </div>
        <p className="text-[13px] leading-relaxed text-slate-600">
          Hubungkan akun Google Drive (izin terbatas <code>drive.file</code>) untuk memilih folder lewat Picker dan
          mengunggah lampiran dari Catat Kegiatan, atau tempel tautan folder manual.
        </p>

        {drive.terhubung ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-950 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Terhubung{drive.email ? <> ke <strong>{drive.email}</strong></> : ""}.
                {drive.folderUtamaNama && (
                  <span className="block text-[11px] text-emerald-800">Folder terpilih: {drive.folderUtamaNama}</span>
                )}
              </span>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={putusAkunDrive}
                disabled={sibukPutusDrive}
                className="h-7 text-[11px]"
              >
                <Link2Off className="size-3" aria-hidden="true" />
                <span>{sibukPutusDrive ? "Memutus…" : "Putuskan akun"}</span>
              </Button>
            </div>
          </div>
        ) : drive.tersedia ? (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/integrasi/drive/hubungkan?dari=/integrasi"
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-medium text-blue-800 hover:bg-blue-100 transition-colors"
            >
              Hubungkan Google Drive
            </a>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">
            OAuth Google Drive belum diaktifkan di server ini; Anda tetap dapat menempelkan tautan folder secara manual.
          </p>
        )}

        <form onSubmit={simpanFolder} className="space-y-2.5">
          <label className="block text-[12px] font-medium text-slate-700">
            Tautan folder Google Drive utama
            <input
              type="url"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              aria-label="Tautan folder Google Drive utama"
              className={`${inputClass} mt-1 block w-full`}
            />
          </label>
          {statusFolder && (
            <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-[12px] text-green-900">
              {statusFolder}
            </p>
          )}
          {galatFolder && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-900">
              {galatFolder}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="blue" size="sm" disabled={sibukFolder}>
              {sibukFolder ? "Menyimpan…" : "Simpan folder"}
            </Button>
            <TombolPickerDrive
              mode="folder"
              statusAwal={drive}
              onPilih={pilihDariDrive}
              onGalat={setGalatFolder}
              disabled={sibukFolder}
            />
          </div>
        </form>
      </section>

      {/* 2. Ekspor Kalender (iCal) */}
      <section aria-labelledby="judul-ical" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <CalendarArrowDown className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 id="judul-ical" className="text-[15px] font-semibold text-slate-900">
              Kalender iCal (.ics): Ekspor &amp; Saran Log
            </h2>
          </div>
          <Tag color="blue" className="shrink-0">
            Siap dipakai
          </Tag>
        </div>
        <p className="text-[13px] leading-relaxed text-slate-600">
          Unduh jadwal log kegiatan SKP ({jumlahLogTahun} log pada {tahunAktif}) dalam format <code>.ics</code> untuk
          diimpor ke Google Calendar, Apple Calendar, atau Outlook.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="block text-[12px] font-medium text-slate-700">
            Tahun
            <select
              aria-label="Tahun ekspor kalender"
              value={tahunIcal}
              onChange={(e) => setTahunIcal(e.target.value)}
              className={`${selectClass} mt-1 block w-full`}
            >
              {pilihanTahun.map((t) => (
                <option key={t} value={String(t)}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[12px] font-medium text-slate-700">
            Periode
            <select
              aria-label="Periode ekspor kalender"
              value={periodeIcal}
              onChange={(e) => setPeriodeIcal(e.target.value)}
              className={`${selectClass} mt-1 block w-full`}
            >
              <option value="semua">Satu tahun penuh</option>
              {PERIODE_TW.map((p) => (
                <option key={p} value={p}>
                  {LABEL_PERIODE[p]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2 text-[12px] text-slate-700 select-none">
          <input
            type="checkbox"
            checked={sertakanLibur}
            onChange={(e) => setSertakanLibur(e.target.checked)}
            className="size-3.5 rounded border-slate-300"
          />
          <span>Sertakan hari libur nasional &amp; cuti bersama (SKB)</span>
        </label>
        <div>
          <a
            href={urlIcal}
            download={`jejak-kinerja-${tahunIcal}${periodeIcal !== "semua" ? `-${periodeIcal}` : ""}.ics`}
            className="inline-flex h-7 items-center gap-1.5 rounded-[5px] bg-blue-600 px-3 text-[13px] font-medium text-white shadow-xs hover:bg-blue-700 transition-colors"
          >
            <CalendarArrowDown className="size-3.5" aria-hidden="true" />
            <span>Unduh berkas .ics</span>
          </a>
        </div>

        <div className="border-t border-slate-200 pt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[13px] font-semibold text-slate-800">Impor jadwal .ics menjadi saran draf log</h3>
              <p className="text-[11px] text-slate-500">
                Berkas dibaca langsung di browser Anda (tidak diunggah ke server). Pilih agenda yang sudah terlaksana
                untuk dijadikan draf di Catat.
              </p>
            </div>
            <label className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[5px] border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
              <CalendarPlus className="size-3.5 text-blue-600" aria-hidden="true" />
              <span>{namaFileIcal ? "Ganti berkas .ics" : "Pilih berkas .ics"}</span>
              <input
                type="file"
                accept=".ics,text/calendar"
                aria-label="Impor berkas kalender .ics"
                className="hidden"
                onChange={(e) => {
                  void bacaFileIcal(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {galatIcalImpor && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-1.5 text-[12px] text-red-800">
              {galatIcalImpor}
            </p>
          )}

          {acaraIcal.length > 0 && (() => {
            const daftarTampil = acaraIcal.filter((a) => !hanyaLewatIcal || a.sudahLewat);
            const jumlahDipilih = acaraIcal.filter((a) => pilihIcal[a.uid]).length;
            return (
              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-slate-700">
                    {namaFileIcal} · {daftarTampil.length} agenda ditampilkan ({jumlahDipilih} dipilih, maks. 10)
                  </span>
                  <label className="flex items-center gap-1.5 text-slate-600 select-none">
                    <input
                      type="checkbox"
                      checked={hanyaLewatIcal}
                      onChange={(e) => setHanyaLewatIcal(e.target.checked)}
                      className="size-3.5 rounded border-slate-300"
                    />
                    <span>Hanya acara s.d. hari ini</span>
                  </label>
                </div>

                {daftarTampil.length === 0 ? (
                  <p className="text-[12px] text-slate-500">Tidak ada agenda sesuai filter tanggal.</p>
                ) : (
                  <div className="max-h-48 space-y-1 overflow-y-auto rounded border border-slate-200 bg-white p-2">
                    {daftarTampil.slice(0, 40).map((a) => {
                      const dicentang = Boolean(pilihIcal[a.uid]);
                      return (
                        <label
                          key={a.uid}
                          className="flex cursor-pointer items-start gap-2 rounded px-2 py-1 text-[12px] hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={dicentang}
                            disabled={!dicentang && jumlahDipilih >= 10}
                            onChange={(e) =>
                              setPilihIcal((prev) => ({ ...prev, [a.uid]: e.target.checked }))
                            }
                            className="mt-0.5 size-3.5 rounded border-slate-300"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="font-medium text-slate-800">{a.judul}</span>
                            <span className="block text-[11px] text-slate-500">
                              {a.tanggal}
                              {a.jamMulai ? ` · ${a.jamMulai}${a.jamSelesai ? `-${a.jamSelesai}` : ""}` : ""}
                              {a.lokasi ? ` · ${a.lokasi}` : ""}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="blue"
                    size="xs"
                    disabled={jumlahDipilih === 0}
                    onClick={kirimAcaraKeCatat}
                  >
                    Susun draf di Catat ({jumlahDipilih})
                  </Button>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 3. Ekstensi Portal e-Kinerja */}
      <section id="ekstensi" aria-labelledby="judul-ekstensi" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Puzzle className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 id="judul-ekstensi" className="text-[15px] font-semibold text-slate-900">
              Ekstensi Pengisi Portal e-Kinerja
            </h2>
          </div>
          <Tag color={pernahBeli ? "green" : "yellow"} className="shrink-0">
            {pernahBeli ? "Aktif" : "Perlu paket kredit"}
          </Tag>
        </div>
        <p className="text-[13px] leading-relaxed text-slate-600">
          Mengisi kolom formulir log harian, realisasi, rencana aksi, bukti dukung, dan progress harian langsung di portal OSDM maupun e-Kinerja BKN tanpa salin satu per satu. Saat ini
          tercatat <strong>{jumlahLogPortal}</strong> log sudah ditandai masuk ke portal.
        </p>
        {pernahBeli && (
          <ol className="list-decimal pl-4 space-y-1 text-[12px] text-slate-600">
            <li>
              {urlEkstensi
                ? "Pasang ekstensi dari Chrome Web Store melalui tombol di bawah."
                : "Buka chrome://extensions, aktifkan Mode pengembang, lalu muat folder ekstensi."}
            </li>
            <li>Klik ikon Jejak Kinerja di toolbar browser dan masuk dengan OTP email Anda.</li>
            <li>
              Buka portal OSDM atau e-Kinerja BKN lalu tekan tombol panel atau pintasan <code>Alt+F</code>; Anda tetap menekan Simpan sendiri.
            </li>
          </ol>
        )}
        <div className="flex flex-wrap gap-2">
          {pernahBeli &&
            (urlEkstensi ? (
              <a
                href={urlEkstensi}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 items-center gap-1 rounded-[5px] bg-blue-600 px-2.5 text-[12px] font-medium text-white hover:bg-blue-700"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>Pasang ekstensi</span>
              </a>
            ) : (
              <Link
                href="/bantuan/07-ekstensi-portal"
                className="inline-flex h-7 items-center gap-1 rounded-[5px] bg-blue-600 px-2.5 text-[12px] font-medium text-white hover:bg-blue-700"
              >
                <Puzzle className="size-3.5" aria-hidden="true" />
                <span>Pasang ekstensi</span>
              </Link>
            ))}
          <Link
            href="/fitur/ekstensi"
            className="inline-flex h-7 items-center rounded-[5px] border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Lihat cara kerja ekstensi
          </Link>
          {!pernahBeli && (
            <Link
              href="/langganan"
              className="inline-flex h-7 items-center rounded-[5px] bg-blue-600 px-2.5 text-[12px] font-medium text-white hover:bg-blue-700"
            >
              Lihat paket kredit
            </Link>
          )}
        </div>
        <p className="text-[12px] text-slate-600">
          Ketersediaan fungsi ekstensi bergantung pada struktur situs portal OSDM dan e-Kinerja BKN dan dapat berubah sewaktu-waktu. Lihat{" "}
          <Link href="/syarat#ekstensi" className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900">
            Syarat Penggunaan Ekstensi
          </Link>
          .
        </p>
      </section>

      {/* 4. Bot Telegram */}
      <section aria-labelledby="judul-telegram" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Send className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 id="judul-telegram" className="text-[15px] font-semibold text-slate-900">
              Bot Telegram Pencatat Log
            </h2>
          </div>
          <Tag
            color={telegram.terhubung ? "green" : telegram.botUsername ? "blue" : "gray"}
            className="shrink-0"
          >
            {telegram.terhubung
              ? `Terhubung${telegram.username ? ` (@${telegram.username})` : ""}`
              : telegram.botUsername
                ? "Siap ditautkan"
                : "Menunggu rilis cloud"}
          </Tag>
        </div>
        <p className="text-[13px] leading-relaxed text-slate-600">
          Catat kegiatan lewat chat Telegram dengan menautkan akun menggunakan kode sekali pakai (berlaku 15 menit).
          {!telegram.botUsername && " Webhook bot aktif setelah domain publik cloud terpasang."}
        </p>

        {telegram.kodeAktif && !telegram.terhubung && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1.5">
            <div className="text-[12px] text-slate-600">
              Kirim perintah ini ke {telegram.botUsername ? `@${telegram.botUsername}` : "Bot Telegram Jejak Kinerja"}:
            </div>
            <div className="flex items-center justify-between gap-2">
              <code className="font-mono text-[13px] font-semibold text-slate-900">/start {telegram.kodeAktif}</code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(`/start ${telegram.kodeAktif}`);
                  setSalinKode(true);
                  setTimeout(() => setSalinKode(false), 1800);
                }}
                aria-label="Salin perintah tautan Telegram"
                className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-slate-200 bg-white px-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
              >
                {salinKode ? <Check className="size-3.5 text-green-600" /> : <Copy className="size-3.5" />}
                <span>{salinKode ? "Disalin" : "Salin"}</span>
              </button>
            </div>
          </div>
        )}

        {telegram.terhubung && (
          <label className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={telegram.pengingatHarianAktif !== false}
              disabled={sibukPengingatTelegram}
              onChange={(e) => void ubahPengingatTelegram(e.target.checked)}
              className="mt-0.5 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="leading-snug">
              <strong className="font-medium text-slate-900 block">
                Pengingat harian hari kerja kosong lewat Telegram (Senin–Jumat)
              </strong>
              <span className="text-[11px] text-slate-600">
                Bot mengirim ringkasan saat ada hari kerja minggu ini yang belum terisi log, dan otomatis berhenti pada hari libur atau cuti.
              </span>
            </span>
          </label>
        )}

        {statusTelegram && (
          <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-900">
            {statusTelegram}
          </p>
        )}

        {galatTelegram && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-900">
            {galatTelegram}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {!telegram.terhubung && (
            <Button type="button" variant="blue" size="sm" disabled={sibukTelegram} onClick={buatKodeTelegram}>
              {sibukTelegram ? "Membuat kode…" : telegram.kodeAktif ? "Buat ulang kode" : "Buat kode tautan"}
            </Button>
          )}
          {(telegram.terhubung || telegram.kodeAktif) && (
            <Button type="button" variant="white" size="sm" disabled={sibukTelegram} onClick={putusTautanTelegram}>
              {telegram.terhubung ? "Putus tautan" : "Batalkan kode"}
            </Button>
          )}
          {telegramAdmin && (
            <a
              href={`https://t.me/${telegramAdmin.replace(/^@/, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-[5px] border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Hubungi CS Telegram
            </a>
          )}
        </div>
      </section>
    </div>
  );
}
