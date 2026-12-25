"use client";

import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";
import { useState } from "react";
import { Tag } from "@/components/notion/ui";
import {
  EVENT_WEBHOOK,
  LABEL_EVENT_WEBHOOK,
  type BarisWebhookDelivery,
  type BarisWebhookEndpoint,
  type EventWebhook,
} from "@/lib/webhook";

interface KartuWebhookProps {
  endpointsAwal: BarisWebhookEndpoint[];
  deliveriesAwal: BarisWebhookDelivery[];
}

function formatWaktuSingkat(iso: string | null): string {
  if (!iso) return "Belum pernah dikirim";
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

const CONTOH_VERIFIKASI_NODE = `import crypto from "node:crypto";

// Header yang dikirim Jejak Kinerja:
// X-Jejak-Event: log.tersimpan | log.diperbarui | realisasi.tersimpan
// X-Jejak-Signature: t=1796227200,v1=<hex_hmac_sha256>
function verifikasiJejakWebhook(secret, headerSig, rawBody) {
  const bagian = Object.fromEntries(headerSig.split(",").map((p) => p.split("=")));
  const expected = crypto
    .createHmac("sha256", secret)
    .update(\`\${bagian.t}.\${rawBody}\`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(bagian.v1, "hex"), Buffer.from(expected, "hex"));
}`;

export function KartuWebhook({ endpointsAwal, deliveriesAwal }: KartuWebhookProps) {
  const [endpoints, setEndpoints] = useState<BarisWebhookEndpoint[]>(endpointsAwal);
  const [deliveries, setDeliveries] = useState<BarisWebhookDelivery[]>(deliveriesAwal);
  const [nama, setNama] = useState("");
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<EventWebhook[]>(["log.tersimpan", "realisasi.tersimpan"]);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [memuatRiwayat, setMemuatRiwayat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [secretBaru, setSecretBaru] = useState<string | null>(null);
  const [salinStatus, setSalinStatus] = useState<"secret" | "snippet" | null>(null);

  async function segarkan() {
    setMemuatRiwayat(true);
    try {
      const res = await fetch("/api/integrasi/webhook");
      const json = (await res.json().catch(() => ({}))) as {
        endpoints?: BarisWebhookEndpoint[];
        deliveries?: BarisWebhookDelivery[];
      };
      if (res.ok) {
        if (json.endpoints) setEndpoints(json.endpoints);
        if (json.deliveries) setDeliveries(json.deliveries);
      }
    } finally {
      setMemuatRiwayat(false);
    }
  }

  function toggleEvent(ev: EventWebhook) {
    setEvents((prev) =>
      prev.includes(ev) ? (prev.length > 1 ? prev.filter((x) => x !== ev) : prev) : [...prev, ev],
    );
  }

  async function buatEndpoint(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setInfo(null);
    setSibuk("buat");
    try {
      const res = await fetch("/api/integrasi/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama, url, events }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        endpoint?: BarisWebhookEndpoint;
        secretBaru?: string;
        galat?: string;
      };
      if (!res.ok || !json.endpoint) {
        setGalat(json.galat ?? "Gagal menambahkan endpoint webhook.");
        return;
      }
      setEndpoints((prev) => [json.endpoint!, ...prev]);
      setSecretBaru(json.secretBaru ?? null);
      setNama("");
      setUrl("");
      setInfo(`Endpoint "${json.endpoint.nama}" berhasil ditambahkan.`);
    } finally {
      setSibuk(null);
    }
  }

  async function toggleAktif(ep: BarisWebhookEndpoint) {
    setGalat(null);
    setInfo(null);
    setSibuk(`aktif:${ep.id}`);
    try {
      const res = await fetch("/api/integrasi/webhook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ep.id, aktif: !ep.aktif }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        endpoint?: BarisWebhookEndpoint;
        galat?: string;
      };
      if (!res.ok || !json.endpoint) {
        setGalat(json.galat ?? "Gagal mengubah status endpoint webhook.");
        return;
      }
      setEndpoints((prev) => prev.map((x) => (x.id === ep.id ? json.endpoint! : x)));
    } finally {
      setSibuk(null);
    }
  }

  async function putarRahasia(ep: BarisWebhookEndpoint) {
    setGalat(null);
    setInfo(null);
    setSibuk(`putar:${ep.id}`);
    try {
      const res = await fetch("/api/integrasi/webhook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ep.id, putarRahasia: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        endpoint?: BarisWebhookEndpoint;
        secretBaru?: string;
        galat?: string;
      };
      if (!res.ok || !json.endpoint) {
        setGalat(json.galat ?? "Gagal memutar signing secret webhook.");
        return;
      }
      setEndpoints((prev) => prev.map((x) => (x.id === ep.id ? json.endpoint! : x)));
      setSecretBaru(json.secretBaru ?? null);
      setInfo(`Signing secret untuk "${ep.nama}" diperbarui.`);
    } finally {
      setSibuk(null);
    }
  }

  async function ujiKirim(ep: BarisWebhookEndpoint) {
    setGalat(null);
    setInfo(null);
    setSibuk(`uji:${ep.id}`);
    try {
      const res = await fetch("/api/integrasi/webhook/uji", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ep.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        statusHttp?: number | null;
        durasiMs?: number;
        galat?: string | null;
      };
      if (!res.ok && json.galat) {
        setGalat(json.galat);
      } else if (json.ok) {
        setInfo(`Uji kirim ke "${ep.nama}" berhasil (HTTP ${json.statusHttp ?? 200}, ${json.durasiMs ?? 0} ms).`);
      } else {
        setGalat(json.galat ?? `Endpoint membalas HTTP ${json.statusHttp ?? "-"} saat diuji.`);
      }
      await segarkan();
    } finally {
      setSibuk(null);
    }
  }

  async function hapusEndpoint(ep: BarisWebhookEndpoint) {
    setGalat(null);
    setInfo(null);
    setSibuk(`hapus:${ep.id}`);
    try {
      const res = await fetch(`/api/integrasi/webhook?id=${encodeURIComponent(ep.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { galat?: string };
        setGalat(json.galat ?? "Gagal menghapus endpoint webhook.");
        return;
      }
      setEndpoints((prev) => prev.filter((x) => x.id !== ep.id));
      setDeliveries((prev) => prev.filter((d) => d.endpointId !== ep.id));
      setInfo(`Endpoint "${ep.nama}" dihapus.`);
    } finally {
      setSibuk(null);
    }
  }

  async function salinTeks(teks: string, tipe: "secret" | "snippet") {
    try {
      await navigator.clipboard.writeText(teks);
      setSalinStatus(tipe);
      setTimeout(() => setSalinStatus(null), 2000);
    } catch {
      setGalat("Gagal menyalin ke papan klip.");
    }
  }

  const namaEndpointMap = new Map(endpoints.map((ep) => [ep.id, ep.nama]));

  return (
    <section className="space-y-4 rounded-[4px] border border-[var(--line)] bg-[var(--paper)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[15px] font-semibold">Outbound Webhook (Otomasi n8n / Zapier / Agen Lokal)</h2>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-soft)]">
            Kirim notifikasi HTTP POST bertanda tangan HMAC-SHA256 (<code className="text-[12px]">X-Jejak-Signature</code>)
            secara otomatis setiap kali log atau realisasi disetujui dan tersimpan.
          </p>
        </div>
        <Tag color={endpoints.some((e) => e.aktif) ? "green" : "gray"}>
          {endpoints.filter((e) => e.aktif).length} aktif
        </Tag>
      </div>

      {galat && (
        <div className="flex items-start gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{galat}</span>
        </div>
      )}

      {info && (
        <div className="rounded-[4px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12.5px] text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
          {info}
        </div>
      )}

      {secretBaru && (
        <div className="space-y-2 rounded-[4px] border border-amber-300 bg-amber-50 p-3 dark:border-amber-800/50 dark:bg-amber-950/30">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-semibold text-amber-900 dark:text-amber-200">
              Signing Secret baru (hanya ditampilkan satu kali)
            </p>
            <button
              type="button"
              onClick={() => setSecretBaru(null)}
              className="text-[11.5px] text-amber-800 underline dark:text-amber-300"
            >
              Tutup
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded-[4px] border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[12px] text-neutral-900 dark:border-amber-800/40 dark:bg-neutral-900 dark:text-neutral-100">
              {secretBaru}
            </code>
            <button
              type="button"
              onClick={() => void salinTeks(secretBaru, "secret")}
              className="inline-flex items-center gap-1 rounded-[4px] bg-amber-700 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-amber-800"
            >
              {salinStatus === "secret" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {salinStatus === "secret" ? "Disalin" : "Salin secret"}
            </button>
          </div>
        </div>
      )}

      <form onSubmit={buatEndpoint} className="space-y-3 rounded-[4px] border border-[var(--line)] bg-[var(--paper-soft)] p-3.5">
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Label (mis. n8n Rekap Harian)"
            maxLength={80}
            required
            className="rounded-[4px] border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-[13px] outline-none focus:border-[var(--accent)]"
          />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://workflow.contoh.id/webhook/..."
            maxLength={500}
            required
            className="sm:col-span-2 rounded-[4px] border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-[13px] outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
            {EVENT_WEBHOOK.map((ev) => (
              <label key={ev} className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={events.includes(ev)}
                  onChange={() => toggleEvent(ev)}
                  className="rounded border-[var(--line)] accent-[var(--accent)]"
                />
                <span>{LABEL_EVENT_WEBHOOK[ev]}</span>
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={sibuk === "buat"}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-[var(--accent-strong)] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {sibuk === "buat" ? "Menyimpan…" : "Tambah webhook"}
          </button>
        </div>
      </form>

      {endpoints.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-[var(--ink-soft)]">
            Daftar endpoint ({endpoints.length}/5)
          </h3>
          <div className="divide-y divide-[var(--line)] rounded-[4px] border border-[var(--line)]">
            {endpoints.map((ep) => (
              <div key={ep.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-medium">{ep.nama}</span>
                    <Tag color={ep.aktif ? "green" : "gray"}>{ep.aktif ? "Aktif" : "Dijeda"}</Tag>
                    <code className="text-[11.5px] text-[var(--ink-soft)]">{ep.secretHint}</code>
                    {ep.statusTerakhir !== null && (
                      <Tag color={ep.statusTerakhir >= 200 && ep.statusTerakhir < 300 ? "blue" : "red"}>
                        HTTP {ep.statusTerakhir}
                      </Tag>
                    )}
                  </div>
                  <p className="truncate font-mono text-[11.5px] text-[var(--ink-soft)]">{ep.url}</p>
                  <p className="text-[11.5px] text-[var(--ink-soft)]">
                    Event: {ep.events.join(", ")} · Terakhir kirim: {formatWaktuSingkat(ep.terakhirKirimAt)}
                  </p>
                  {ep.galatTerakhir && (
                    <p className="text-[11.5px] text-red-600 dark:text-red-400">Galat: {ep.galatTerakhir}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={sibuk === `uji:${ep.id}`}
                    onClick={() => void ujiKirim(ep)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] px-2.5 py-1 text-[12px] hover:bg-[var(--paper-soft)] disabled:opacity-50"
                  >
                    <Send className="h-3 w-3" />
                    {sibuk === `uji:${ep.id}` ? "Mengirim…" : "Uji kirim"}
                  </button>
                  <button
                    type="button"
                    disabled={sibuk === `aktif:${ep.id}`}
                    onClick={() => void toggleAktif(ep)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] px-2.5 py-1 text-[12px] hover:bg-[var(--paper-soft)] disabled:opacity-50"
                  >
                    {ep.aktif ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {ep.aktif ? "Jeda" : "Aktifkan"}
                  </button>
                  <button
                    type="button"
                    disabled={sibuk === `putar:${ep.id}`}
                    onClick={() => void putarRahasia(ep)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] px-2.5 py-1 text-[12px] hover:bg-[var(--paper-soft)] disabled:opacity-50"
                  >
                    <KeyRound className="h-3 w-3" />
                    Putar secret
                  </button>
                  <button
                    type="button"
                    disabled={sibuk === `hapus:${ep.id}`}
                    onClick={() => void hapusEndpoint(ep)}
                    aria-label={`Hapus webhook ${ep.nama}`}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-red-200 px-2 py-1 text-[12px] text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <details className="rounded-[4px] border border-[var(--line)] bg-[var(--paper-soft)] p-3">
        <summary className="cursor-pointer text-[12.5px] font-medium">
          Cara memverifikasi tanda tangan HMAC-SHA256 di penerima (n8n / Node.js)
        </summary>
        <div className="mt-2 space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void salinTeks(CONTOH_VERIFIKASI_NODE, "snippet")}
              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 text-[11.5px]"
            >
              {salinStatus === "snippet" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {salinStatus === "snippet" ? "Disalin" : "Salin contoh kode"}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-[4px] border border-[var(--line)] bg-[var(--paper)] p-2.5 font-mono text-[11.5px] leading-relaxed">
            {CONTOH_VERIFIKASI_NODE}
          </pre>
        </div>
      </details>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-[var(--ink-soft)]">
            Riwayat pengiriman webhook ({deliveries.length} terakhir)
          </h3>
          <button
            type="button"
            disabled={memuatRiwayat}
            onClick={() => void segarkan()}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] px-2.5 py-1 text-[11.5px] hover:bg-[var(--paper-soft)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${memuatRiwayat ? "animate-spin" : ""}`} />
            Muat ulang
          </button>
        </div>
        {deliveries.length === 0 ? (
          <p className="text-[12.5px] text-[var(--ink-soft)]">
            Belum ada pengiriman webhook tercatat.
          </p>
        ) : (
          <div className="divide-y divide-[var(--line)] rounded-[4px] border border-[var(--line)] text-[12px]">
            {deliveries.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag color={d.berhasil ? "green" : "red"}>
                      {d.berhasil ? `HTTP ${d.statusHttp ?? 200}` : d.statusHttp ? `HTTP ${d.statusHttp}` : "Gagal"}
                    </Tag>
                    <span className="font-medium">{d.event}</span>
                    <span className="text-[var(--ink-soft)]">
                      → {namaEndpointMap.get(d.endpointId) ?? "Endpoint terhapus"}
                    </span>
                  </div>
                  {(d.ringkasan || d.galat) && (
                    <p className="truncate text-[11.5px] text-[var(--ink-soft)]">
                      {d.galat ? `Galat: ${d.galat}` : d.ringkasan}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-[11.5px] text-[var(--ink-soft)]">
                  {formatWaktuSingkat(d.createdAt)} · {d.durasiMs ?? 0} ms
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
