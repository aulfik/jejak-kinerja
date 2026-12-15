"use client";

import { Clock, Play, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Tag } from "@/components/notion/ui";
import type { BarisCronRiwayat, TugasCron } from "@/lib/cron";

interface KartuCronAdminProps {
  cronSecretTerpasang: boolean;
  riwayatAwal: BarisCronRiwayat[];
}

function warnaStatusCron(status: BarisCronRiwayat["status"]): "green" | "yellow" | "red" {
  if (status === "sukses") return "green";
  if (status === "sebagian") return "yellow";
  return "red";
}

function formatWaktuWib(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    });
  } catch {
    return iso;
  }
}

function ringkasTeksCron(ringkasan: Record<string, unknown>): string {
  const bagian: string[] = [];
  const clean = ringkasan.pembersihan as Record<string, number> | undefined;
  if (clean) {
    const total =
      (clean.mcpOauthCodeKadaluarsa ?? 0) +
      (clean.mcpOauthCodeTerpakai ?? 0) +
      (clean.telegramKodeKadaluarsa ?? 0) +
      (clean.webhookDeliveryLama ?? 0) +
      (clean.cronRiwayatLama ?? 0);
    bagian.push(`Bersihkan ${total} baris`);
  }
  const rekon = ringkasan.rekonsiliasiRiver as
    | {
        dilewati?: boolean;
        saldoResmiUsd?: number;
        selisihUsd?: number;
        ledgerDicatat?: boolean;
        tarifTersinkron?: number;
      }
    | undefined;
  if (rekon) {
    if (rekon.dilewati) {
      bagian.push("River dilewati (kunci belum diatur)");
    } else if (rekon.saldoResmiUsd !== undefined) {
      bagian.push(
        `River $${rekon.saldoResmiUsd.toFixed(4)} (selisih $${(rekon.selisihUsd ?? 0).toFixed(4)}${
          rekon.ledgerDicatat ? ", dicatat ke ledger" : ""
        })`,
      );
      if (rekon.tarifTersinkron) {
        bagian.push(`${rekon.tarifTersinkron} tarif disinkron`);
      }
    }
  }
  const pengingat = ringkasan.pengingatHarian as
    | {
        dilewati?: boolean;
        alasan?: string;
        notifikasiDibuat?: number;
        telegramTerkirim?: number;
      }
    | undefined;
  if (pengingat) {
    if (pengingat.dilewati) {
      bagian.push(`Pengingat dilewati (${pengingat.alasan ?? "libur"})`);
    } else {
      bagian.push(
        `Pengingat: ${pengingat.notifikasiDibuat ?? 0} notif, ${pengingat.telegramTerkirim ?? 0} Telegram`,
      );
    }
  }
  return bagian.join(" · ") || "Selesai";
}

export function KartuCronAdmin({ cronSecretTerpasang, riwayatAwal }: KartuCronAdminProps) {
  const [riwayat, setRiwayat] = useState<BarisCronRiwayat[]>(riwayatAwal);
  const [sibuk, setSibuk] = useState(false);
  const [memuat, setMemuat] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: "sukses" | "galat"; teks: string } | null>(null);

  async function segarkan() {
    setMemuat(true);
    try {
      const res = await fetch("/api/admin/cron");
      const json = (await res.json().catch(() => ({}))) as { riwayat?: BarisCronRiwayat[] };
      if (res.ok && json.riwayat) setRiwayat(json.riwayat);
    } finally {
      setMemuat(false);
    }
  }

  async function jalankan(tugas: TugasCron) {
    setPesan(null);
    setSibuk(true);
    try {
      const res = await fetch("/api/admin/cron", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tugas }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        galat?: string | null;
        durasiMs?: number;
        riwayat?: BarisCronRiwayat[];
      };
      if (json.riwayat) setRiwayat(json.riwayat);
      if (!res.ok || !json.ok) {
        setPesan({ jenis: "galat", teks: json.galat ?? "Gagal menjalankan pemeliharaan cron." });
      } else {
        setPesan({
          jenis: "sukses",
          teks: `Pemeliharaan (${tugas}) selesai dengan status "${json.status}" dalam ${json.durasiMs ?? 0} ms.`,
        });
      }
    } finally {
      setSibuk(false);
    }
  }

  return (
    <section className="space-y-4 rounded-[4px] border border-[var(--line)] bg-[var(--paper)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[15px] font-semibold">Pemeliharaan Harian & Rekonsiliasi Saldo River Otomatis</h2>
          </div>
          <p className="mt-1 text-[13px] text-[var(--ink-soft)]">
            Membersihkan kode OAuth MCP kedaluwarsa, kode tautan Telegram lama, riwayat webhook &gt; 30 hari, serta
            menyelaraskan selisih saldo River Console dan tarif model harian.
          </p>
        </div>
        <Tag color={cronSecretTerpasang ? "green" : "yellow"}>
          {cronSecretTerpasang ? "CRON_SECRET aktif" : "CRON_SECRET belum diatur"}
        </Tag>
      </div>

      {pesan && (
        <div
          className={`rounded-[4px] border px-3 py-2 text-[12.5px] ${
            pesan.jenis === "sukses"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          }`}
        >
          {pesan.teks}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={sibuk}
          onClick={() => void jalankan("semua")}
          className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-[var(--accent-strong)] disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {sibuk ? "Menjalankan…" : "Jalankan pemeliharaan & rekonsiliasi sekarang"}
        </button>
        <button
          type="button"
          disabled={sibuk}
          onClick={() => void jalankan("pengingat_harian")}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--line)] px-3 py-1.5 text-[12.5px] font-medium hover:bg-[var(--paper-soft)] disabled:opacity-50"
        >
          <Clock className="h-3.5 w-3.5" />
          Kirim pengingat harian
        </button>
        <button
          type="button"
          disabled={memuat}
          onClick={() => void segarkan()}
          className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] px-3 py-1.5 text-[12.5px] hover:bg-[var(--paper-soft)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${memuat ? "animate-spin" : ""}`} />
          Muat ulang riwayat
        </button>
      </div>

      {riwayat.length === 0 ? (
        <p className="text-[12.5px] text-[var(--ink-soft)]">Belum ada riwayat pemeliharaan tercatat.</p>
      ) : (
        <div className="divide-y divide-[var(--line)] rounded-[4px] border border-[var(--line)] text-[12.5px]">
          {riwayat.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag color={warnaStatusCron(r.status)}>{r.status}</Tag>
                  <span className="font-medium">{r.tugas}</span>
                  <span className="text-[var(--ink-soft)]">{ringkasTeksCron(r.ringkasan)}</span>
                </div>
                {r.galat && <p className="text-[11.5px] text-red-600 dark:text-red-400">Galat: {r.galat}</p>}
              </div>
              <span className="shrink-0 text-[11.5px] text-[var(--ink-soft)]">
                {formatWaktuWib(r.createdAt)} WIB · {r.durasiMs ?? 0} ms
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
