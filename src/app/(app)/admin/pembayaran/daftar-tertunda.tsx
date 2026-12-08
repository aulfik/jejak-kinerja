"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, inputClass } from "@/components/notion/ui";
import type { BarisPembayaranTertundaAdmin } from "@/lib/admin";
import { rupiah } from "@/lib/kredit";

function waktuRingkas(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export function DaftarPembayaranTertunda({ items }: { items: BarisPembayaranTertundaAdmin[] }) {
  const router = useRouter();
  const [emailPerBaris, setEmailPerBaris] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.email === "tidak-diketahui" ? "" : item.email])),
  );
  const [sibukId, setSibukId] = useState<string | null>(null);
  const [pesan, setPesan] = useState<{ jenis: "ok" | "galat"; teks: string } | null>(null);

  async function klaim(item: BarisPembayaranTertundaAdmin) {
    const emailTujuan = (emailPerBaris[item.id] ?? "").trim();
    if (!emailTujuan) {
      setPesan({ jenis: "galat", teks: "Isi alamat email akun Jejak Kinerja tujuan." });
      return;
    }
    setSibukId(item.id);
    setPesan(null);
    try {
      const res = await fetch("/api/admin/pembayaran/tertunda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, email: emailTujuan }),
      });
      const json = (await res.json().catch(() => ({}))) as { nomor?: string; galat?: string };
      if (!res.ok) throw new Error(json.galat ?? "Gagal mengklaim pembayaran tertunda.");
      setPesan({
        jenis: "ok",
        teks: `Diklaim ke ${emailTujuan}${json.nomor ? ` (kuitansi ${json.nomor})` : ""}.`,
      });
      router.refresh();
    } catch (err) {
      setPesan({
        jenis: "galat",
        teks: err instanceof Error ? err.message : "Gagal mengklaim pembayaran tertunda.",
      });
    } finally {
      setSibukId(null);
    }
  }

  return (
    <div className="space-y-3">
      {pesan && (
        <p
          role={pesan.jenis === "galat" ? "alert" : "status"}
          className={`rounded-md px-3 py-2 text-[13px] ${
            pesan.jenis === "galat"
              ? "border border-red-200 bg-red-50 text-red-700"
              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {pesan.teks}
        </p>
      )}
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li key={item.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5 text-[13px]">
              <p className="font-medium text-slate-900">
                {item.paket} · +{item.kredit.toLocaleString("id-ID")} kredit · {rupiah(item.nominal)}
              </p>
              <p className="text-[12px] text-slate-600">
                {item.referensi} · {item.namaPembeli || "Tanpa nama"} · {waktuRingkas(item.createdAt)}
              </p>
              {item.alasan && <p className="text-[12px] text-amber-800">{item.alasan}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                aria-label={`Email tujuan untuk ${item.referensi}`}
                value={emailPerBaris[item.id] ?? ""}
                onChange={(e) => setEmailPerBaris((prev) => ({ ...prev, [item.id]: e.target.value }))}
                placeholder="email@instansi.go.id"
                className={`${inputClass} w-56 text-[13px]`}
              />
              <Button
                type="button"
                variant="primary"
                onClick={() => klaim(item)}
                disabled={sibukId === item.id}
              >
                {sibukId === item.id ? "Memproses..." : "Klaim ke Akun"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
