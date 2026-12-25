"use client";

import { useEffect, useState } from "react";
import { FolderSearch, Loader2 } from "lucide-react";
import { Button } from "@/components/notion/ui";
import type { PilihanDrive, StatusDrive } from "@/lib/drive";
import { ambilStatusDriveKlien, bukaGooglePicker } from "@/lib/drive-picker-client";

export interface TombolPickerDriveProps {
  mode: "folder" | "file";
  onPilih: (pilihan: PilihanDrive) => void;
  statusAwal?: StatusDrive | null;
  label?: string;
  disabled?: boolean;
  onGalat?: (pesan: string) => void;
  className?: string;
}

/** Tombol untuk membuka Google Drive Picker jika pengguna sudah menautkan akun Drive dan API key Picker aktif. */
export function TombolPickerDrive({
  mode,
  onPilih,
  statusAwal,
  label,
  disabled = false,
  onGalat,
  className = "",
}: TombolPickerDriveProps) {
  const [statusFetch, setStatusFetch] = useState<StatusDrive | null>(null);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    if (statusAwal !== undefined) return;
    let aktif = true;
    ambilStatusDriveKlien().then((hasil) => {
      if (aktif && hasil) setStatusFetch(hasil);
    });
    return () => {
      aktif = false;
    };
  }, [statusAwal]);

  const status = statusAwal !== undefined ? statusAwal : statusFetch;

  if (!status?.terhubung || !status?.pickerTersedia) return null;

  async function buka() {
    setSibuk(true);
    try {
      const pilihan = await bukaGooglePicker(mode);
      if (pilihan) onPilih(pilihan);
    } catch (err) {
      onGalat?.(err instanceof Error ? err.message : "Gagal membuka Google Drive Picker.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <Button
      type="button"
      variant="primary"
      size="sm"
      onClick={buka}
      disabled={disabled || sibuk}
      className={className}
    >
      {sibuk ? <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden="true" /> : <FolderSearch className="size-3.5" aria-hidden="true" />}
      <span>{label ?? (mode === "folder" ? "Pilih dari Drive" : "Ambil dari Drive")}</span>
    </Button>
  );
}
