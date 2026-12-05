"use client";

import React, { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import {
  BATAS_SIMULASI_CATAT,
  HARI_INI_DEMO,
  TAHUN_DEMO,
  buatDatasetDemo,
  simulasikanCatatDemo,
  simulasikanRealisasiDemo,
  type DatasetDemo,
  type DrafEntriDemo,
  type LogDemo,
  type PeranDemo,
  type PesanChatDemo,
} from "@/lib/demo-data";

export interface BatasanDemo {
  judul: string;
  detail: string;
}

export interface KonteksDemoValue {
  peran: PeranDemo;
  sudahPilihPeran: boolean;
  dataset: DatasetDemo;
  sisaSimulasiCatat: number;
  saldoDemo: number;
  batasanAktif: BatasanDemo | null;
  turAktif: boolean;
  indeksTur: number;
  pilihPeranAwal: (peranBaru: PeranDemo, denganTur: boolean) => void;
  gantiPeran: (peranBaru: PeranDemo) => void;
  resetDemo: () => void;
  kirimCatatDemo: (teks: string) => { ok: boolean; galat?: string };
  setujuiDrafDemo: (pesanId: string, indeks: number) => void;
  hapusLogDemo: (id: string) => void;
  petakanSemuaMenungguDemo: () => number;
  simulasikanRealisasiTw4: (rhkId?: string) => { jumlahTerisi: number; kreditTerpakai: number };
  tampilkanBatasan: (judul: string, detail: string) => void;
  tutupBatasan: () => void;
  mulaiTur: (dariAwal?: boolean) => void;
  tutupTur: () => void;
  lanjutTur: () => void;
  kembaliTur: () => void;
  lompatTur: (indeks: number) => void;
}

const KonteksDemo = createContext<KonteksDemoValue | null>(null);

export const TOTAL_LANGKAH_TUR_DEMO = 10;

export function DemoProvider({ children }: { children: ReactNode }) {
  const [peran, setPeran] = useState<PeranDemo>("asn");
  const [sudahPilihPeran, setSudahPilihPeran] = useState(false);
  const [dataset, setDataset] = useState<DatasetDemo>(() => buatDatasetDemo("asn"));
  const [chat, setChat] = useState<PesanChatDemo[]>(() => buatDatasetDemo("asn").chatAwal);
  const [sisaSimulasiCatat, setSisaSimulasiCatat] = useState(BATAS_SIMULASI_CATAT);
  const [saldoDemo, setSaldoDemo] = useState(100);
  const [batasanAktif, setBatasanAktif] = useState<BatasanDemo | null>(null);
  const [turAktif, setTurAktif] = useState(false);
  const [indeksTur, setIndeksTur] = useState(0);

  const muatUlangDataset = useCallback((targetPeran: PeranDemo) => {
    const baru = buatDatasetDemo(targetPeran);
    setPeran(targetPeran);
    setDataset(baru);
    setChat(baru.chatAwal);
    setSisaSimulasiCatat(BATAS_SIMULASI_CATAT);
    setSaldoDemo(100);
    setBatasanAktif(null);
  }, []);

  const pilihPeranAwal = useCallback(
    (peranBaru: PeranDemo, denganTur: boolean) => {
      muatUlangDataset(peranBaru);
      setSudahPilihPeran(true);
      setIndeksTur(0);
      setTurAktif(denganTur);
    },
    [muatUlangDataset],
  );

  const gantiPeran = useCallback(
    (peranBaru: PeranDemo) => {
      muatUlangDataset(peranBaru);
      setSudahPilihPeran(true);
    },
    [muatUlangDataset],
  );

  const resetDemo = useCallback(() => {
    muatUlangDataset(peran);
  }, [muatUlangDataset, peran]);

  const tampilkanBatasan = useCallback((judul: string, detail: string) => {
    setBatasanAktif({ judul, detail });
  }, []);

  const tutupBatasan = useCallback(() => {
    setBatasanAktif(null);
  }, []);

  const kirimCatatDemo = useCallback(
    (teks: string): { ok: boolean; galat?: string } => {
      const bersih = teks.trim();
      if (bersih.length < 2) {
        return { ok: false, galat: "Ceritakan kegiatan minimal 2 karakter." };
      }
      const adalahIngat = /^ingat\s*:/i.test(bersih);
      if (!adalahIngat && sisaSimulasiCatat <= 0) {
        tampilkanBatasan(
          "Batas simulasi demo tercapai",
          `Di mode demo Anda dapat menyusun hingga ${BATAS_SIMULASI_CATAT} draf per sesi. Reset demo atau daftar akun gratis untuk mencoba AI sungguhan dengan 100 kredit awal.`,
        );
        return { ok: false, galat: "Batas simulasi demo tercapai." };
      }

      const hasil = simulasikanCatatDemo(peran, bersih, dataset.rhk, HARI_INI_DEMO);
      const idPengguna = `demo-user-${Date.now()}`;
      const idAsisten = `demo-ai-${Date.now() + 1}`;

      if (hasil.jenis === "ingat") {
        setDataset((prev) => ({
          ...prev,
          ingatan: [
            { id: `ing-demo-${Date.now()}`, kategori: "kebiasaan", fakta: hasil.fakta },
            ...prev.ingatan,
          ],
        }));
        setChat((prev) => [
          ...prev,
          { id: idPengguna, peran: "pengguna", teks: bersih },
          { id: idAsisten, peran: "asisten", teks: hasil.balasan, perkiraanKredit: 0 },
        ]);
        return { ok: true };
      }

      const entri: DrafEntriDemo[] = hasil.entri.map((e) => ({ ...e, tersimpan: false }));
      setSisaSimulasiCatat((n) => Math.max(0, n - 1));
      setSaldoDemo((s) => Math.max(0, s - hasil.perkiraanKredit));
      setChat((prev) => [
        ...prev,
        { id: idPengguna, peran: "pengguna", teks: bersih },
        { id: idAsisten, peran: "asisten", teks: hasil.balasan, entri, perkiraanKredit: hasil.perkiraanKredit },
      ]);
      return { ok: true };
    },
    [dataset.rhk, peran, sisaSimulasiCatat, tampilkanBatasan],
  );

  const setujuiDrafDemo = useCallback(
    (pesanId: string, indeks: number) => {
      const targetPesan = chat.find((m) => m.id === pesanId);
      const entriDipilih = targetPesan?.entri?.[indeks];
      if (!entriDipilih || entriDipilih.tersimpan) return;

      setChat((prev) =>
        prev.map((m) => {
          if (m.id !== pesanId || !m.entri || !m.entri[indeks] || m.entri[indeks].tersimpan) return m;
          const entriBaru = m.entri.map((item, idx) => (idx === indeks ? { ...item, tersimpan: true } : item));
          return { ...m, entri: entriBaru };
        }),
      );

      const logBaru: LogDemo = {
        id: `demo-log-sim-${Date.now()}-${indeks}`,
        tanggal: entriDipilih.tanggal,
        rhk_id: entriDipilih.isHoliday ? null : entriDipilih.rhkId,
        indikator_teks: null,
        nama_aktivitas: entriDipilih.namaAktivitas,
        deskripsi: entriDipilih.deskripsi,
        kuantitas: entriDipilih.isHoliday ? null : entriDipilih.kuantitas,
        satuan: entriDipilih.isHoliday ? null : entriDipilih.satuan,
        dokumen_pendukung: entriDipilih.dokumenPendukung,
        link_bukti: null,
        is_holiday: entriDipilih.isHoliday,
        menunggu_rhk: !entriDipilih.isHoliday && !entriDipilih.rhkId,
        diinput_portal_at: null,
      };
      setDataset((prev) => ({
        ...prev,
        logs: [logBaru, ...prev.logs],
      }));
    },
    [chat],
  );

  const hapusLogDemo = useCallback((id: string) => {
    setDataset((prev) => ({
      ...prev,
      logs: prev.logs.filter((l) => l.id !== id),
    }));
  }, []);

  const petakanSemuaMenungguDemo = useCallback((): number => {
    const jumlah = dataset.logs.filter((l) => l.menunggu_rhk).length;
    if (jumlah === 0) return 0;
    setDataset((prev) => {
      const targetUtama = prev.rhk[0]?.id ?? null;
      const targetTambahan = prev.rhk.find((r) => r.jenis === "Tambahan")?.id ?? targetUtama;
      const logsBaru = prev.logs.map((l, idx) => {
        if (!l.menunggu_rhk) return l;
        const rhkDipilih = idx % 2 === 0 ? targetUtama : targetTambahan;
        return {
          ...l,
          rhk_id: rhkDipilih,
          menunggu_rhk: false,
        };
      });
      return { ...prev, logs: logsBaru };
    });
    return jumlah;
  }, [dataset.logs]);

  const simulasikanRealisasiTw4 = useCallback(
    (rhkId?: string): { jumlahTerisi: number; kreditTerpakai: number } => {
      const targetRhk = rhkId ? dataset.rhk.filter((r) => r.id === rhkId) : dataset.rhk;
      const baruList: { rhk_id: string; teks: string; kredit: number }[] = [];

      for (const r of targetRhk) {
        const sim = simulasikanRealisasiDemo(r, dataset.logs, "TW4", TAHUN_DEMO);
        if (sim.jumlahLog > 0 && sim.teks) {
          baruList.push({ rhk_id: r.id, teks: sim.teks, kredit: sim.perkiraanKredit });
        }
      }

      if (baruList.length === 0) {
        return { jumlahTerisi: 0, kreditTerpakai: 0 };
      }

      const totalKredit = baruList.reduce((acc, item) => acc + item.kredit, 0);
      setSaldoDemo((s) => Math.max(0, s - totalKredit));
      setDataset((prev) => {
        const sisa = prev.realisasi.filter(
          (x) => !(x.periode === "TW4" && x.tahun === TAHUN_DEMO && baruList.some((b) => b.rhk_id === x.rhk_id)),
        );
        return {
          ...prev,
          realisasi: [
            ...sisa,
            ...baruList.map((b) => ({
              rhk_id: b.rhk_id,
              periode: "TW4" as const,
              tahun: TAHUN_DEMO,
              teks: b.teks,
              sumber: "simulasi" as const,
            })),
          ],
        };
      });

      return { jumlahTerisi: baruList.length, kreditTerpakai: totalKredit };
    },
    [dataset.logs, dataset.rhk],
  );

  const mulaiTur = useCallback((dariAwal = true) => {
    setSudahPilihPeran(true);
    if (dariAwal) setIndeksTur(0);
    setTurAktif(true);
  }, []);

  const tutupTur = useCallback(() => {
    setTurAktif(false);
  }, []);

  const lanjutTur = useCallback(() => {
    setIndeksTur((x) => {
      if (x + 1 >= TOTAL_LANGKAH_TUR_DEMO) {
        setTurAktif(false);
        return x;
      }
      return x + 1;
    });
  }, []);

  const kembaliTur = useCallback(() => {
    setIndeksTur((x) => Math.max(0, x - 1));
  }, []);

  const lompatTur = useCallback((indeks: number) => {
    setIndeksTur(Math.max(0, Math.min(indeks, TOTAL_LANGKAH_TUR_DEMO - 1)));
    setTurAktif(true);
  }, []);

  const datasetDenganChat: DatasetDemo = {
    ...dataset,
    chatAwal: chat,
  };

  return (
    <KonteksDemo.Provider
      value={{
        peran,
        sudahPilihPeran,
        dataset: datasetDenganChat,
        sisaSimulasiCatat,
        saldoDemo,
        batasanAktif,
        turAktif,
        indeksTur,
        pilihPeranAwal,
        gantiPeran,
        resetDemo,
        kirimCatatDemo,
        setujuiDrafDemo,
        hapusLogDemo,
        petakanSemuaMenungguDemo,
        simulasikanRealisasiTw4,
        tampilkanBatasan,
        tutupBatasan,
        mulaiTur,
        tutupTur,
        lanjutTur,
        kembaliTur,
        lompatTur,
      }}
    >
      {children}
    </KonteksDemo.Provider>
  );
}

export function useDemo(): KonteksDemoValue {
  const ctx = useContext(KonteksDemo);
  if (!ctx) throw new Error("useDemo harus dipanggil di dalam DemoProvider.");
  return ctx;
}
