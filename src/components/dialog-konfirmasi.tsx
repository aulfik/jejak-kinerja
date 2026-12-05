"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { Button } from "@/components/notion/ui";

export interface DialogKonfirmasiProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  judul: string;
  pesan: React.ReactNode;
  labelKonfirmasi?: string;
  labelBatal?: string;
  varianKonfirmasi?: "red" | "blue";
  sibuk?: boolean;
  onKonfirmasi: () => void | Promise<void>;
}

/** Dialog konfirmasi terpadu pengganti window.confirm() agar selaras dengan gaya aplikasi. */
export function DialogKonfirmasi({
  open,
  onOpenChange,
  judul,
  pesan,
  labelKonfirmasi = "Konfirmasi",
  labelBatal = "Batal",
  varianKonfirmasi = "red",
  sibuk = false,
  onKonfirmasi,
}: DialogKonfirmasiProps) {
  const ikonWarna =
    varianKonfirmasi === "blue"
      ? "bg-blue-50 text-blue-700"
      : "bg-red-50 text-red-700";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!sibuk) onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-[calc(100%-2rem)] p-5 sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2">
            <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${ikonWarna}`}>
              <AlertTriangle className="size-4" aria-hidden="true" />
            </span>
            <DialogTitle className="text-[16px] font-semibold text-slate-900">
              {judul}
            </DialogTitle>
          </div>
          <DialogDescription className="text-[13px] leading-relaxed text-slate-600">
            {pesan}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-5">
          <Button
            type="button"
            variant="white"
            size="sm"
            disabled={sibuk}
            onClick={() => onOpenChange(false)}
          >
            {labelBatal}
          </Button>
          <Button
            type="button"
            variant={varianKonfirmasi}
            size="sm"
            loading={sibuk}
            disabled={sibuk}
            onClick={() => void onKonfirmasi()}
          >
            {labelKonfirmasi}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
