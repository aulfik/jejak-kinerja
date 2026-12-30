"use client";

import Link from "next/link";
import { AlertCircle, Check, Copy, KeyRound, Plus, RefreshCw, ShieldOff, Terminal, Trash2 } from "lucide-react";
import { useState } from "react";
import { Tag } from "@/components/notion/ui";
import {
  LABEL_SCOPE_MCP,
  SCOPE_MCP,
  type BarisAuditMcp,
  type BarisTokenMcp,
  type ScopeMcp,
  type StatusAuditMcp,
} from "@/lib/mcp-token";

interface KartuMcpProps {
  tokensAwal: BarisTokenMcp[];
  auditAwal?: BarisAuditMcp[];
  appUrl: string;
}

function warnaStatusAudit(status: StatusAuditMcp): "green" | "blue" | "yellow" | "red" {
  if (status === "sukses") return "green";
  if (status === "duplikat") return "blue";
  if (status === "ditolak_scope") return "yellow";
  return "red";
}

function formatWaktuAudit(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatTanggalPendek(iso: string | null): string {
  if (!iso) return "Belum pernah dipakai";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function sudahKedaluwarsa(berlakuSampai: string | null, sekarangMs: number): boolean {
  if (!berlakuSampai) return false;
  return new Date(berlakuSampai).getTime() <= sekarangMs;
}

export function KartuMcp({ tokensAwal, auditAwal = [], appUrl }: KartuMcpProps) {
  const [sekarangMs] = useState(() => Date.now());
  const [tokens, setTokens] = useState<BarisTokenMcp[]>(tokensAwal);
  const [audit, setAudit] = useState<BarisAuditMcp[]>(auditAwal);
  const [memuatAudit, setMemuatAudit] = useState(false);
  const [nama, setNama] = useState("");
  const [scope, setScope] = useState<ScopeMcp>("tulis");
  const [hariBerlaku, setHariBerlaku] = useState<string>("90");
  const [memuat, setMemuat] = useState(false);
  const [prosesId, setProsesId] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tokenBaru, setTokenBaru] = useState<string | null>(null);
  const [tabKonfig, setTabKonfig] = useState<"http" | "stdio">("http");
  const [salinStatus, setSalinStatus] = useState<"token" | "konfig" | null>(null);

  const baseUrl = appUrl.replace(/\/$/, "");
  const endpointMcp = `${baseUrl}/api/mcp`;
  const tokenUntukSnippet = tokenBaru ?? "<TEMPEL_TOKEN_JK_MCP_ANDA>";

  const snippetHttp = JSON.stringify(
    {
      mcpServers: {
        "jejak-kinerja": {
          type: "http",
          url: endpointMcp,
          headers: {
            Authorization: `Bearer ${tokenUntukSnippet}`,
          },
        },
      },
    },
    null,
    2,
  );

  const snippetStdio = JSON.stringify(
    {
      mcpServers: {
        "jejak-kinerja": {
          command: "node",
          args: ["/path/ke/jejak-kinerja/scripts/mcp-server.cjs"],
          env: {
            JEJAK_MCP_URL: endpointMcp,
            JEJAK_MCP_TOKEN: tokenUntukSnippet,
          },
        },
      },
    },
    null,
    2,
  );

  async function salinTeks(teks: string, jenis: "token" | "konfig") {
    try {
      await navigator.clipboard.writeText(teks);
      setSalinStatus(jenis);
      setTimeout(() => setSalinStatus((prev) => (prev === jenis ? null : prev)), 2000);
    } catch {
      setGalat("Gagal menyalin ke clipboard. Salin teks secara manual.");
    }
  }

  async function buatToken(e: React.FormEvent) {
    e.preventDefault();
    if (memuat) return;
    setGalat(null);
    setMemuat(true);

    try {
      const payload = {
        nama: nama.trim(),
        scope,
        hariBerlaku: hariBerlaku === "tanpa_batas" ? null : Number(hariBerlaku),
      };
      const res = await fetch("/api/integrasi/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        baris?: BarisTokenMcp;
        galat?: string;
      };
      if (!res.ok || !json.token || !json.baris) {
        setGalat(json.galat ?? "Gagal membuat token MCP.");
        return;
      }

      setTokenBaru(json.token);
      setTokens((prev) => [json.baris!, ...prev]);
      setNama("");
    } catch {
      setGalat("Gangguan jaringan saat membuat token MCP.");
    } finally {
      setMemuat(false);
    }
  }

  async function kelolaToken(id: string, hapusPermanen: boolean) {
    if (prosesId) return;
    setGalat(null);
    setProsesId(id);

    try {
      const url = `/api/integrasi/mcp?id=${encodeURIComponent(id)}${hapusPermanen ? "&hapus=1" : ""}`;
      const res = await fetch(url, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { galat?: string };
      if (!res.ok) {
        setGalat(json.galat ?? "Gagal memperbarui status token MCP.");
        return;
      }

      if (hapusPermanen) {
        setTokens((prev) => prev.filter((item) => item.id !== id));
      } else {
        const waktuCabut = new Date().toISOString();
        setTokens((prev) =>
          prev.map((item) => (item.id === id ? { ...item, revokedAt: waktuCabut } : item)),
        );
      }
    } catch {
      setGalat("Gangguan jaringan saat memperbarui token MCP.");
    } finally {
      setProsesId(null);
    }
  }

  async function segarkanAudit() {
    if (memuatAudit) return;
    setMemuatAudit(true);
    try {
      const res = await fetch("/api/integrasi/mcp");
      const json = (await res.json().catch(() => ({}))) as {
        tokens?: BarisTokenMcp[];
        audit?: BarisAuditMcp[];
      };
      if (res.ok) {
        if (json.tokens) setTokens(json.tokens);
        if (json.audit) setAudit(json.audit);
      }
    } finally {
      setMemuatAudit(false);
    }
  }

  const jumlahAktif = tokens.filter((t) => !t.revokedAt && !sudahKedaluwarsa(t.berlakuSampai, sekarangMs)).length;

  return (
    <section
      id="mcp"
      aria-labelledby="judul-mcp"
      className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Terminal className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
          <h2 id="judul-mcp" className="text-[15px] font-semibold text-slate-900">
            Server MCP untuk AI Harness
          </h2>
        </div>
        <Tag color={jumlahAktif > 0 ? "green" : "gray"} className="shrink-0">
          {jumlahAktif > 0 ? `${jumlahAktif} token aktif` : "Belum ada token"}
        </Tag>
      </div>

      <p className="text-[13px] leading-relaxed text-slate-600">
        Hubungkan Jejak Kinerja langsung ke Claude Code, Cursor, atau Antigravity lewat Model Context Protocol (MCP).
        Asisten AI bisa membaca rencana SKP dan catatan ingatan, menyusun draf log harian, lalu meminta persetujuan
        Anda sebelum menyimpan apa pun ke akun.
      </p>

      {galat && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700"
        >
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{galat}</span>
        </div>
      )}

      {tokenBaru && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-emerald-900">
              Token MCP berhasil dibuat. Simpan sekarang karena hanya tampil satu kali.
            </p>
            <button
              type="button"
              onClick={() => salinTeks(tokenBaru, "token")}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] bg-emerald-700 px-2.5 text-[12px] font-medium text-white hover:bg-emerald-800"
            >
              {salinStatus === "token" ? (
                <>
                  <Check className="size-3.5" aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden="true" />
                  <span>Salin token</span>
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto rounded border border-emerald-200 bg-white px-2.5 py-2 font-mono text-[12px] text-slate-800">
            {tokenBaru}
          </pre>
        </div>
      )}

      <form onSubmit={buatToken} className="grid gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label htmlFor="mcp-nama" className="mb-1 block text-[11px] font-medium text-slate-700">
            Nama perangkat atau harness
          </label>
          <input
            id="mcp-nama"
            type="text"
            required
            maxLength={80}
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Misalnya: Claude Code Laptop Kerja"
            className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="mcp-scope" className="mb-1 block text-[11px] font-medium text-slate-700">
            Hak akses
          </label>
          <select
            id="mcp-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as ScopeMcp)}
            className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2 text-[12px] text-slate-900 focus:border-blue-500 focus:outline-none"
          >
            {SCOPE_MCP.map((pilihan) => (
              <option key={pilihan} value={pilihan}>
                {LABEL_SCOPE_MCP[pilihan]}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="mcp-masa" className="mb-1 block text-[11px] font-medium text-slate-700">
            Masa berlaku
          </label>
          <select
            id="mcp-masa"
            value={hariBerlaku}
            onChange={(e) => setHariBerlaku(e.target.value)}
            className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2 text-[12px] text-slate-900 focus:border-blue-500 focus:outline-none"
          >
            <option value="30">30 hari</option>
            <option value="90">90 hari</option>
            <option value="365">1 tahun</option>
            <option value="tanpa_batas">Tanpa batas</option>
          </select>
        </div>

        <div className="flex flex-col items-stretch gap-2 pt-0.5 sm:col-span-12 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 break-words text-[11px] text-slate-500">
            Endpoint server: <code className="break-all rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">{endpointMcp}</code>
          </p>
          <button
            type="submit"
            disabled={memuat || !nama.trim()}
            className="inline-flex h-8 w-full shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-[5px] bg-blue-600 px-3 text-[12px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>{memuat ? "Membuat..." : "Buat token MCP"}</span>
          </button>
        </div>
      </form>

      {/* Daftar Token */}
      {tokens.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[12px] font-semibold text-slate-700">Daftar token akses</h3>
          <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
            {tokens.map((item) => {
              const dicabut = Boolean(item.revokedAt);
              const kedaluwarsa = sudahKedaluwarsa(item.berlakuSampai, sekarangMs);
              const sedangDiproses = prosesId === item.id;

              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <KeyRound className="size-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="text-[13px] font-medium text-slate-900">{item.nama}</span>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {item.prefix}...
                      </code>
                      <Tag color={item.scope === "tulis" ? "blue" : "gray"}>
                        {item.scope === "tulis" ? "Baca & tulis" : "Baca saja"}
                      </Tag>
                      {dicabut ? (
                        <Tag color="red">Dicabut</Tag>
                      ) : kedaluwarsa ? (
                        <Tag color="yellow">Kedaluwarsa</Tag>
                      ) : (
                        <Tag color="green">Aktif</Tag>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Dipakai: {formatTanggalPendek(item.terakhirDipakaiAt)}
                      {" · "}
                      {item.berlakuSampai
                        ? `Berlaku s.d. ${formatTanggalPendek(item.berlakuSampai)}`
                        : "Tanpa batas waktu"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!dicabut && !kedaluwarsa && (
                      <button
                        type="button"
                        disabled={sedangDiproses}
                        onClick={() => kelolaToken(item.id, false)}
                        className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-amber-200 bg-amber-50 px-2 text-[11px] font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <ShieldOff className="size-3" aria-hidden="true" />
                        <span>Cabut</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={sedangDiproses}
                      onClick={() => kelolaToken(item.id, true)}
                      className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      title="Hapus permanen"
                    >
                      <Trash2 className="size-3" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Panduan Konfigurasi JSON */}
      <details open={Boolean(tokenBaru)} className="rounded-md border border-slate-200 bg-slate-50/50 p-3">
        <summary className="cursor-pointer select-none text-[12px] font-semibold text-slate-700">
          Contoh konfigurasi untuk AI harness (Claude Code, Cursor, Antigravity)
        </summary>
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-[5px] border border-slate-200 bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setTabKonfig("http")}
                className={`rounded px-2 py-1 font-medium ${
                  tabKonfig === "http" ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Streamable HTTP (Jarak jauh)
              </button>
              <button
                type="button"
                onClick={() => setTabKonfig("stdio")}
                className={`rounded px-2 py-1 font-medium ${
                  tabKonfig === "stdio" ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Stdio Lokal (Node wrapper)
              </button>
            </div>

            <button
              type="button"
              onClick={() => salinTeks(tabKonfig === "http" ? snippetHttp : snippetStdio, "konfig")}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              {salinStatus === "konfig" ? (
                <>
                  <Check className="size-3" aria-hidden="true" />
                  <span>Konfigurasi tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" aria-hidden="true" />
                  <span>Salin JSON</span>
                </>
              )}
            </button>
          </div>

          <pre className="overflow-x-auto rounded border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
            {tabKonfig === "http" ? snippetHttp : snippetStdio}
          </pre>

          <p className="text-[11px] text-slate-500">
            Aturan keselamatan: AI hanya menyusun draf dan meminta persetujuan Anda sebelum memanggil{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">simpan_log_terverifikasi</code>,{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">ubah_log_terverifikasi</code>,{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">simpan_realisasi_terverifikasi</code>, atau{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">simpan_rencana_aksi_terverifikasi</code>.{" "}
            Untuk membaca dan menyusun Rencana Aksi tersedia{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">ambil_rencana_aksi</code> dan{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">susun_draf_rencana_aksi</code>.
            Klien MCP modern juga mendukung login satu klik OAuth 2.1 + PKCE lewat{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-slate-700">{endpointMcp}</code> (
            <Link href="/bantuan/18-panduan-mcp-asisten-ai" className="text-blue-600 underline">
              panduan pemasangan per agen AI
            </Link>
            {" · "}dokumentasi teknis:{" "}
            <a href="/llms.txt" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
              /llms.txt
            </a>
            ). Pemanggilan fitur AI lewat server MCP memotong kredit sesuai tarif fitur.
          </p>
        </div>
      </details>

      {/* Riwayat Aktivitas MCP */}
      <details className="rounded-md border border-slate-200 bg-slate-50/50 p-3">
        <summary className="cursor-pointer select-none text-[12px] font-semibold text-slate-700">
          Riwayat aktivitas agen MCP terbaru ({audit.length})
        </summary>
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              Menampilkan 25 pemanggilan tool MCP terakhir pada akun Anda beserta status dan durasinya.
            </p>
            <button
              type="button"
              onClick={() => void segarkanAudit()}
              disabled={memuatAudit}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`size-3 ${memuatAudit ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Muat ulang</span>
            </button>
          </div>

          {audit.length === 0 ? (
            <p className="text-[12px] text-slate-500">Belum ada aktivitas tool MCP yang tercatat.</p>
          ) : (
            <div className="max-h-64 overflow-auto rounded border border-slate-200 bg-white">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="px-2.5 py-1.5">Waktu</th>
                    <th className="px-2.5 py-1.5">Token</th>
                    <th className="px-2.5 py-1.5">Tool</th>
                    <th className="px-2.5 py-1.5">Status</th>
                    <th className="px-2.5 py-1.5 text-right">Durasi</th>
                    <th className="px-2.5 py-1.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {audit.map((a) => (
                    <tr key={a.id}>
                      <td className="px-2.5 py-1.5 whitespace-nowrap text-slate-600">{formatWaktuAudit(a.createdAt)}</td>
                      <td className="px-2.5 py-1.5 text-slate-700">{a.tokenNama ?? "-"}</td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-800">{a.tool}</td>
                      <td className="px-2.5 py-1.5">
                        <Tag color={warnaStatusAudit(a.status)}>{a.status}</Tag>
                      </td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums text-slate-600">
                        {a.durasiMs != null ? `${a.durasiMs} ms` : "-"}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-500">{a.ringkasan ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
