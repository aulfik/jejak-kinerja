"use client";

import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BookmarkCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { Button } from "@/components/notion/ui";

export interface OpsiPenjagaPerubahan {
  /** Aktifkan penjaga ketika ada perubahan atau draf yang belum disimpan/disetujui. */
  aktif: boolean;
  judul?: string;
  pesan?: string;
  labelTetap?: string;
  labelTinggalkan?: string;
  labelSimpanDraf?: string;
  /** Bila disediakan, tombol "Simpan sebagai draf" ditampilkan; kembalikan true bila berhasil agar navigasi dilanjutkan. */
  onSimpanDraf?: () => boolean | Promise<boolean>;
}

type PendaftaranGuard = OpsiPenjagaPerubahan & { id: string };

type PenjagaContextValue = {
  daftar: (id: string, opsi: OpsiPenjagaPerubahan) => void;
  hapus: (id: string) => void;
  bebaskanNavigasi: () => void;
  konfirmasiNavigasi: (tujuan: string) => boolean;
};

const PenjagaContext = createContext<PenjagaContextValue | null>(null);

/** Provider global di AppShell untuk mencegat navigasi & tutup tab saat ada perubahan belum disimpan. */
export function PenjagaPerubahanProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const guardsRef = useRef<Map<string, PendaftaranGuard>>(new Map());
  const bebasRef = useRef(false);
  const [tertunda, setTertunda] = useState<{ tujuan: string; guard: PendaftaranGuard } | null>(null);
  const [menyimpanDraf, setMenyimpanDraf] = useState(false);

  const ambilGuardAktif = useCallback((): PendaftaranGuard | null => {
    for (const g of guardsRef.current.values()) {
      if (g.aktif) return g;
    }
    return null;
  }, []);

  const daftar = useCallback((id: string, opsi: OpsiPenjagaPerubahan) => {
    if (opsi.aktif) {
      bebasRef.current = false;
      guardsRef.current.set(id, { ...opsi, id });
    } else {
      guardsRef.current.delete(id);
    }
  }, []);

  const hapus = useCallback((id: string) => {
    guardsRef.current.delete(id);
  }, []);

  const bebaskanNavigasi = useCallback(() => {
    bebasRef.current = true;
    guardsRef.current.clear();
  }, []);

  /** Periksa apakah ada penjaga aktif sebelum navigasi programatis; kembalikan true bila boleh langsung pindah. */
  const konfirmasiNavigasi = useCallback(
    (tujuan: string): boolean => {
      if (bebasRef.current) return true;
      const aktif = ambilGuardAktif();
      if (!aktif) return true;
      setTertunda({ tujuan, guard: aktif });
      return false;
    },
    [ambilGuardAktif],
  );

  // 1. Pencegat tutup tab / refresh / URL eksternal.
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (bebasRef.current) return;
      if (!ambilGuardAktif()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [ambilGuardAktif]);

  // 2. Pencegat klik tautan internal (<Link> / <a href>) pada fase capture.
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (bebasRef.current || e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const aktif = ambilGuardAktif();
      if (!aktif) return;

      const target = e.target as Element | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.hasAttribute("data-tanpa-penjaga")) return;
      const targetAttr = anchor.getAttribute("target");
      if (targetAttr && targetAttr !== "_self") return;

      const rawHref = anchor.getAttribute("href") ?? "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const saatIni = `${window.location.pathname}${window.location.search}`;
      const tujuan = `${url.pathname}${url.search}${url.hash}`;
      if (`${url.pathname}${url.search}` === saatIni) return;

      e.preventDefault();
      e.stopPropagation();
      setTertunda({ tujuan, guard: aktif });
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [ambilGuardAktif]);

  const tujuanTertunda = tertunda?.tujuan ?? null;
  const guardAktif = tertunda?.guard ?? null;

  const lanjutkanNavigasi = (tujuan: string) => {
    bebasRef.current = true;
    guardsRef.current.clear();
    setTertunda(null);
    router.push(tujuan);
  };

  const handleSimpanDraf = async () => {
    if (!guardAktif?.onSimpanDraf || !tujuanTertunda) return;
    setMenyimpanDraf(true);
    try {
      const berhasil = await guardAktif.onSimpanDraf();
      if (berhasil) {
        lanjutkanNavigasi(tujuanTertunda);
      } else {
        setMenyimpanDraf(false);
      }
    } catch {
      setMenyimpanDraf(false);
    }
  };

  return (
    <PenjagaContext.Provider value={{ daftar, hapus, bebaskanNavigasi, konfirmasiNavigasi }}>
      {children}
      <Dialog
        open={Boolean(tujuanTertunda && guardAktif)}
        onOpenChange={(open) => {
          if (!open && !menyimpanDraf) setTertunda(null);
        }}
      >
        <DialogContent className="max-w-md p-5">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-2 text-amber-700">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-amber-50">
                <AlertTriangle className="size-4" aria-hidden="true" />
              </span>
              <DialogTitle className="text-[16px] font-semibold text-slate-900">
                {guardAktif?.judul ?? "Perubahan belum disimpan"}
              </DialogTitle>
            </div>
            <DialogDescription className="text-[13px] leading-relaxed text-slate-600">
              {guardAktif?.pesan ??
                "Anda memiliki perubahan yang belum disimpan atau disetujui. Jika meninggalkan halaman ini sekarang, perubahan tersebut bisa hilang."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-5 flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button
              type="button"
              variant="red"
              size="sm"
              disabled={menyimpanDraf}
              onClick={() => tujuanTertunda && lanjutkanNavigasi(tujuanTertunda)}
            >
              {guardAktif?.labelTinggalkan ?? "Tinggalkan tanpa menyimpan"}
            </Button>
            {guardAktif?.onSimpanDraf && (
              <Button
                type="button"
                variant="white"
                size="sm"
                disabled={menyimpanDraf}
                onClick={handleSimpanDraf}
              >
                <BookmarkCheck className="size-3.5 text-blue-600" aria-hidden="true" />
                <span>{menyimpanDraf ? "Menyimpan draf…" : guardAktif.labelSimpanDraf ?? "Simpan sebagai draf"}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="blue"
              size="sm"
              disabled={menyimpanDraf}
              onClick={() => setTertunda(null)}
            >
              {guardAktif?.labelTetap ?? "Lanjutkan menyunting"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PenjagaContext.Provider>
  );
}

/** Hook untuk mendaftarkan penjaga perubahan belum disimpan dari halaman/formulir mana pun. */
export function usePenjagaPerubahan(opsi: OpsiPenjagaPerubahan) {
  const ctx = useContext(PenjagaContext);
  const id = useId();
  const opsiRef = useRef(opsi);
  useEffect(() => {
    opsiRef.current = opsi;
  });
  const punyaSimpanDraf = Boolean(opsi.onSimpanDraf);

  useEffect(() => {
    if (!ctx) return;
    if (opsi.aktif) {
      ctx.daftar(id, {
        aktif: opsi.aktif,
        judul: opsi.judul,
        pesan: opsi.pesan,
        labelTetap: opsi.labelTetap,
        labelTinggalkan: opsi.labelTinggalkan,
        labelSimpanDraf: opsi.labelSimpanDraf,
        onSimpanDraf: punyaSimpanDraf ? () => opsiRef.current.onSimpanDraf?.() ?? false : undefined,
      });
    } else {
      ctx.hapus(id);
    }
    return () => ctx.hapus(id);
  }, [ctx, id, opsi.aktif, opsi.judul, opsi.pesan, opsi.labelTetap, opsi.labelTinggalkan, opsi.labelSimpanDraf, punyaSimpanDraf]);

  return {
    /** Lepas penjaga secara sinkron tepat sebelum window.location.assign setelah simpan berhasil. */
    bebaskanNavigasi: () => ctx?.bebaskanNavigasi(),
    /** Jalankan navigasi programatis melalui dialog penjaga bila sedang ada perubahan belum disimpan. */
    navigasiDenganPenjaga: (tujuan: string, lakukan: () => void) => {
      if (!ctx || ctx.konfirmasiNavigasi(tujuan)) lakukan();
    },
  };
}
