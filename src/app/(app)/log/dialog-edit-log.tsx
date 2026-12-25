"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/notion/dialog";
import { Button, inputClass, selectClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { TombolPickerDrive } from "@/components/tombol-picker-drive";

export interface LogItem {
  id: string;
  tanggal: string;
  rhk_id: string | null;
  indikator_teks?: string | null;
  nama_aktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[] | null;
  link_bukti?: string | null;
  is_holiday: boolean;
  menunggu_rhk?: boolean;
  diinput_portal_at?: string | null;
}

export interface RhkOption {
  id: string;
  code: string;
  short_title: string;
  title: string;
  indikator?: string[];
  default_satuan?: string | null;
  link_bukti?: string | null;
}

function gabungBuktiAwal(log: LogItem): string {
  const unik: string[] = [];
  for (const s of [...(log.dokumen_pendukung ?? []), ...(log.link_bukti ? [log.link_bukti] : [])]) {
    const t = s.trim();
    if (t && !unik.includes(t)) unik.push(t);
  }
  return unik.join("; ");
}

function pisahBukti(input: string): { urlUtama: string | null; sisaDokumen: string[] } {
  const unik: string[] = [];
  for (const s of input.split(/[;,]/)) {
    const t = s.trim();
    if (t && !unik.includes(t)) unik.push(t);
  }
  let urlUtama: string | null = null;
  for (const item of unik) {
    if (/^https:\/\//i.test(item) && item.length <= 500) {
      try {
        const u = new URL(item);
        if (u.protocol === "https:") {
          urlUtama = item;
          break;
        }
      } catch {
        // bukan URL https sah
      }
    }
  }
  const sisaDokumen = urlUtama ? unik.filter((x) => x !== urlUtama) : unik;
  return { urlUtama, sisaDokumen };
}

export interface DialogEditLogProps {
  log: LogItem | null;
  rhkList: RhkOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function DialogEditLog({
  log,
  rhkList,
  open,
  onOpenChange,
  onSaved,
}: DialogEditLogProps) {
  if (!open || !log) return null;
  return (
    <DialogEditLogIsi
      key={log.id}
      log={log}
      rhkList={rhkList}
      open={open}
      onOpenChange={onOpenChange}
      onSaved={onSaved}
    />
  );
}

function DialogEditLogIsi({
  log,
  rhkList,
  open,
  onOpenChange,
  onSaved,
}: Omit<DialogEditLogProps, "log"> & { log: LogItem }) {
  const [tanggal, setTanggal] = useState(() => log.tanggal || "");
  // Log tanpa RHK (menunggu) tidak boleh diam-diam diberi RHK pertama; pengguna memilih sendiri.
  const [rhkId, setRhkId] = useState(() => log.rhk_id || "");
  const [indikatorTeks, setIndikatorTeks] = useState(() => log.indikator_teks || "");
  const [namaAktivitas, setNamaAktivitas] = useState(() => log.nama_aktivitas || "");
  const [deskripsi, setDeskripsi] = useState(() => log.deskripsi || "");
  const [kuantitas, setKuantitas] = useState<number>(() => log.kuantitas ?? 1);
  const [satuan, setSatuan] = useState(() => log.satuan || "Kegiatan");
  const [linkBukti, setLinkBukti] = useState(() => gabungBuktiAwal(log));
  const [isHoliday, setIsHoliday] = useState(() => Boolean(log.is_holiday));
  const [saving, setSaving] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [konfirmasiTutup, setKonfirmasiTutup] = useState(false);

  const adaPerubahan = Boolean(
    log &&
      open &&
      (tanggal !== (log.tanggal || "") ||
        rhkId !== (log.rhk_id || "") ||
        indikatorTeks !== (log.indikator_teks || "") ||
        namaAktivitas !== (log.nama_aktivitas || "") ||
        deskripsi !== (log.deskripsi || "") ||
        Number(kuantitas) !== (log.kuantitas ?? 1) ||
        satuan !== (log.satuan || "Kegiatan") ||
        linkBukti !== gabungBuktiAwal(log) ||
        isHoliday !== Boolean(log.is_holiday)),
  );

  usePenjagaPerubahan({
    aktif: adaPerubahan,
    judul: "Perubahan log belum disimpan",
    pesan: "Anda sedang menyunting log kegiatan. Tutup atau simpan perubahan terlebih dahulu.",
  });

  const mintaTutup = (terbuka: boolean) => {
    if (terbuka) {
      setKonfirmasiTutup(false);
      onOpenChange(true);
      return;
    }
    if (saving) return;
    if (adaPerubahan) {
      setKonfirmasiTutup(true);
      return;
    }
    setKonfirmasiTutup(false);
    onOpenChange(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!log) return;
    setSaving(true);
    setGalat(null);

    const { urlUtama, sisaDokumen } = pisahBukti(linkBukti);

    try {
      const res = await fetch(`/api/log/${log.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal,
          rhkId: isHoliday ? null : rhkId || null,
          indikatorTeks: isHoliday ? null : indikatorTeks.trim() || null,
          namaAktivitas,
          deskripsi,
          kuantitas: isHoliday ? null : Number(kuantitas),
          satuan: isHoliday ? null : satuan,
          dokumenPendukung: isHoliday ? [] : sisaDokumen,
          linkBukti: isHoliday ? null : urlUtama,
          isHoliday,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.galat || "Gagal memperbarui log kegiatan.");
      }

      onOpenChange(false);
      onSaved();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Log belum tersimpan. Periksa isian dan koneksi, lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  if (!log) return null;

  return (
    <Dialog open={open} onOpenChange={mintaTutup}>
      <DialogContent className="max-w-[calc(100%-2rem)] p-6 md:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-semibold text-slate-800">
            Ubah Log Kegiatan
          </DialogTitle>
          <DialogDescription className="text-[13px] text-slate-500">
            Perbarui data kegiatan harian Anda sebelum disalin ke e-Kinerja.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {galat && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
              {galat}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-tanggal">
                Tanggal
              </label>
              <input
                id="edit-tanggal"
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 text-[13px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHoliday}
                  onChange={(e) => setIsHoliday(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Hari Libur / Cuti Bersama</span>
              </label>
            </div>
          </div>

          {!isHoliday && rhkList.length === 0 && (
            <p className="rounded-md border border-blue-200 bg-blue-50/60 px-3 py-2 text-[13px] text-slate-700">
              <strong>Menunggu RHK.</strong> Rencana SKP tahun ini belum dimasukkan; RHK dipilih setelah Rencana SKP-nya ada.
            </p>
          )}

          {!isHoliday && rhkList.length > 0 && (
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-rhk">
                Rencana Hasil Kerja (RHK)
              </label>
              <select
                id="edit-rhk"
                value={rhkId}
                onChange={(e) => {
                  setRhkId(e.target.value);
                  const selectedRhk = rhkList.find((r) => r.id === e.target.value);
                  if (selectedRhk?.default_satuan) {
                    setSatuan(selectedRhk.default_satuan);
                  }
                }}
                className={`${selectClass} w-full`}
                required={!isHoliday}
              >
                <option value="" disabled>
                  {log.menunggu_rhk ? "— pilih RHK (log ini menunggu RHK) —" : "— pilih RHK —"}
                </option>
                {rhkList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.short_title || r.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isHoliday && (
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-indikator">
                Output / Indikator SKP (opsional)
              </label>
              <input
                id="edit-indikator"
                type="text"
                maxLength={500}
                list="daftar-indikator-edit"
                value={indikatorTeks}
                onChange={(e) => setIndikatorTeks(e.target.value)}
                placeholder="Contoh: Laporan Kegiatan, SK Penugasan..."
                className={inputClass}
              />
              <datalist id="daftar-indikator-edit">
                {(rhkList.find((r) => r.id === rhkId)?.indikator ?? []).map((ind) => (
                  <option key={ind} value={ind} />
                ))}
              </datalist>
            </div>
          )}

          <div>
            <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-aktivitas">
              Nama Aktivitas / Kegiatan
            </label>
            <input
              id="edit-aktivitas"
              type="text"
              required
              value={namaAktivitas}
              onChange={(e) => setNamaAktivitas(e.target.value)}
              placeholder="Contoh: Perkuliahan Teori Kelas B Pertemuan 1..."
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-deskripsi">
              Deskripsi Rincian Kegiatan
            </label>
            <textarea
              id="edit-deskripsi"
              rows={3}
              required
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan secara terperinci apa yang dikerjakan..."
              className="w-full rounded-md border border-slate-200 bg-slate-50/60 p-2.5 text-[14px] text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {!isHoliday && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-volume">
                  Kuantitas / Volume
                </label>
                <input
                  id="edit-volume"
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={kuantitas}
                  onChange={(e) => setKuantitas(Number(e.target.value))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-slate-600 mb-1" htmlFor="edit-satuan">
                  Satuan
                </label>
                <input
                  id="edit-satuan"
                  type="text"
                  required
                  value={satuan}
                  onChange={(e) => setSatuan(e.target.value)}
                  placeholder="Kegiatan, Pertemuan, Dokumen..."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="block text-[12px] font-medium text-slate-600" htmlFor="edit-bukti">
                Tautan Bukti Dukung / Dokumen
              </label>
              <TombolPickerDrive
                mode="file"
                label="Ambil dari Drive"
                disabled={saving}
                onPilih={(pilihan) => {
                  const daftar = linkBukti
                    .split(/[;,]/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  if (!daftar.includes(pilihan.url)) daftar.push(pilihan.url);
                  setLinkBukti(daftar.join("; "));
                  setGalat(null);
                }}
                onGalat={setGalat}
              />
            </div>
            <input
              id="edit-bukti"
              type="text"
              value={linkBukti}
              onChange={(e) => setLinkBukti(e.target.value)}
              placeholder="Tautan Google Drive atau nama berkas bukti..."
              className={inputClass}
            />
          </div>

          {konfirmasiTutup ? (
            <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-950">
              <p className="font-medium">Perubahan pada log ini belum disimpan. Tutup dan buang perubahan?</p>
              <div className="mt-2.5 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="h-8 bg-white text-[13px]"
                  onClick={() => setKonfirmasiTutup(false)}
                >
                  Kembali edit
                </Button>
                <Button
                  type="button"
                  variant="red"
                  size="sm"
                  className="h-8 text-[13px]"
                  onClick={() => {
                    setKonfirmasiTutup(false);
                    onOpenChange(false);
                  }}
                >
                  Buang perubahan
                </Button>
              </div>
            </div>
          ) : (
            <DialogFooter className="mt-6 flex-row justify-end gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="h-8 text-[13px]"
                onClick={() => mintaTutup(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button type="submit" variant="blue" size="sm" className="h-8 text-[13px]" disabled={saving}>
                {saving ? "Menyimpan…" : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
