import "server-only";
import zlib from "node:zlib";
import { ambilResolusiPenyediaAdmin } from "@/lib/ai-penyedia-server";
import { bacaBodyTerbatas } from "@/lib/stream-terbatas";

const RIVER_CONSOLE_BASE = "https://console.river.ai";

export interface SaldoWalletRiver {
  ok: true;
  balanceUsd: number;
  availableUsd: number;
  creditLimitUsd: number;
  heldUsd: number;
  status: string;
  teamId: string | null;
  balanceUpdatedAt: string | null;
}

export interface TarifPublikRiverItem {
  model: string;
  input: number;
  cached_input: number;
  output: number;
}

export interface RingkasLiveRiver {
  ok: true;
  totalInputTokens: number;
  totalCachedTokens: number;
  totalOutputTokens: number;
  errors: {
    success: number;
    rateLimited: number;
    clientError: number;
    serverError: number;
    timeout: number;
  };
  perModel: {
    model: string;
    inputTokens: number;
    cachedTokens: number;
    outputTokens: number;
  }[];
}

export interface EksporRiverItem {
  id: string;
  status: "pending" | "running" | "ready" | "failed" | "cancelled" | string;
  start: string;
  end: string;
  not_before?: string | null;
  created_at?: string | null;
  estimated_requests?: number | null;
  requests_written?: number | null;
  error?: string | null;
  file?: {
    url: string;
    url_expires_at: string;
    requests: number;
    bytes: number;
  } | null;
}

export async function ambilKunciRiverAktif(): Promise<string | null> {
  try {
    const { daftar } = await ambilResolusiPenyediaAdmin();
    const dariDb = daftar.find((d) => d.penyedia === "river" && d.apiKey);
    if (dariDb?.apiKey) return dariDb.apiKey;
  } catch {
    // Fallback ke environment variable bila resolusi DB belum siap.
  }
  const envKey = process.env.RIVER_API_KEY?.trim();
  return envKey || null;
}

async function fetchRiverJson<T>(
  path: string,
  apiKey: string | null,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; status: number; galat: string }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    const res = await fetch(`${RIVER_CONSOLE_BASE}${path}`, {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        (json && typeof json === "object" && "message" in json ? String(json.message) : null) ||
        `HTTP ${res.status} dari River Console`;
      return { ok: false, status: res.status, galat: msg };
    }
    return { ok: true, data: json as T };
  } catch (e) {
    return {
      ok: false,
      status: 502,
      galat: e instanceof Error ? e.message : "Gagal menghubungi River Console.",
    };
  }
}

function angkaUsdDari(raw: Record<string, unknown>, kunciUsd: string, kunciMicro: string): number {
  const u = raw[kunciUsd];
  if (typeof u === "number" && Number.isFinite(u)) return u;
  if (typeof u === "string" && u.trim() !== "" && Number.isFinite(Number(u))) return Number(u);
  const m = raw[kunciMicro];
  if (typeof m === "number" && Number.isFinite(m)) return m / 1_000_000;
  return 0;
}

export async function tarikSaldoRiver(apiKeyParam?: string | null): Promise<SaldoWalletRiver | { ok: false; galat: string }> {
  const apiKey = apiKeyParam ?? (await ambilKunciRiverAktif());
  if (!apiKey) return { ok: false, galat: "Kunci API River belum diatur." };

  const res = await fetchRiverJson<Record<string, unknown>>("/api/billing/balance", apiKey);
  if (!res.ok) return { ok: false, galat: res.galat };

  const d = res.data;
  return {
    ok: true,
    balanceUsd: angkaUsdDari(d, "balance_usd", "balance_micro_usd"),
    availableUsd: angkaUsdDari(d, "available_usd", "available_micro_usd"),
    creditLimitUsd: angkaUsdDari(d, "credit_limit_usd", "credit_limit_micro_usd"),
    heldUsd: angkaUsdDari(d, "held_usd", "held_micro_usd"),
    status: String(d.status ?? "unknown"),
    teamId: d.team_id ? String(d.team_id) : null,
    balanceUpdatedAt: d.balance_updated_at ? String(d.balance_updated_at) : null,
  };
}

export async function tarikTarifPublikRiver(): Promise<
  { ok: true; inference: TarifPublikRiverItem[] } | { ok: false; galat: string }
> {
  const res = await fetchRiverJson<{ inference?: TarifPublikRiverItem[] }>("/api/public/pricing", null);
  if (!res.ok) return { ok: false, galat: res.galat };
  const list = Array.isArray(res.data?.inference) ? res.data.inference : [];
  return { ok: true, inference: list };
}

export async function tarikUsageLiveRiver(
  lookbackSeconds = 86_400,
  stepSeconds = 3_600,
  apiKeyParam?: string | null,
): Promise<RingkasLiveRiver | { ok: false; galat: string }> {
  const apiKey = apiKeyParam ?? (await ambilKunciRiverAktif());
  if (!apiKey) return { ok: false, galat: "Kunci API River belum diatur." };

  const q = `lookback_seconds=${lookbackSeconds}&step_seconds=${stepSeconds}`;
  const [liveRes, errRes] = await Promise.all([
    fetchRiverJson<{
      series?: {
        model: string;
        buckets?: { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number }[];
      }[];
    }>(`/api/usage/live?${q}`, apiKey),
    fetchRiverJson<{
      all_models?: {
        success?: number;
        rate_limited?: number;
        client_error?: number;
        server_error?: number;
        timeout?: number;
      }[];
    }>(`/api/usage/errors?${q}`, apiKey),
  ]);

  if (!liveRes.ok) return { ok: false, galat: liveRes.galat };

  let totalInputTokens = 0;
  let totalCachedTokens = 0;
  let totalOutputTokens = 0;
  const perModel: RingkasLiveRiver["perModel"] = [];

  for (const s of liveRes.data.series ?? []) {
    let inp = 0;
    let cac = 0;
    let out = 0;
    for (const b of s.buckets ?? []) {
      inp += Number(b.input_tokens ?? 0);
      cac += Number(b.cached_input_tokens ?? 0);
      out += Number(b.output_tokens ?? 0);
    }
    totalInputTokens += inp;
    totalCachedTokens += cac;
    totalOutputTokens += out;
    if (inp + out > 0) {
      perModel.push({ model: s.model, inputTokens: inp, cachedTokens: cac, outputTokens: out });
    }
  }

  const errors = { success: 0, rateLimited: 0, clientError: 0, serverError: 0, timeout: 0 };
  if (errRes.ok) {
    for (const b of errRes.data.all_models ?? []) {
      errors.success += Number(b.success ?? 0);
      errors.rateLimited += Number(b.rate_limited ?? 0);
      errors.clientError += Number(b.client_error ?? 0);
      errors.serverError += Number(b.server_error ?? 0);
      errors.timeout += Number(b.timeout ?? 0);
    }
  }

  return {
    ok: true,
    totalInputTokens,
    totalCachedTokens,
    totalOutputTokens,
    errors,
    perModel,
  };
}

export async function daftarEksporRiver(
  apiKeyParam?: string | null,
): Promise<{ ok: true; exports: EksporRiverItem[] } | { ok: false; galat: string }> {
  const apiKey = apiKeyParam ?? (await ambilKunciRiverAktif());
  if (!apiKey) return { ok: false, galat: "Kunci API River belum diatur." };
  const res = await fetchRiverJson<{ exports?: EksporRiverItem[] }>("/api/usage/requests/exports", apiKey);
  if (!res.ok) return { ok: false, galat: res.galat };
  return { ok: true, exports: Array.isArray(res.data?.exports) ? res.data.exports : [] };
}

export async function buatEksporRiver(
  startIso: string,
  endIso: string,
  apiKeyParam?: string | null,
): Promise<{ ok: true; ekspor: EksporRiverItem } | { ok: false; galat: string }> {
  const apiKey = apiKeyParam ?? (await ambilKunciRiverAktif());
  if (!apiKey) return { ok: false, galat: "Kunci API River belum diatur." };
  const res = await fetchRiverJson<EksporRiverItem>("/api/usage/requests/exports", apiKey, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ start: startIso, end: endIso }),
  });
  if (!res.ok) return { ok: false, galat: res.galat };
  return { ok: true, ekspor: res.data };
}

export async function cekDanUnduhEksporRiver(
  exportId: string,
  apiKeyParam?: string | null,
): Promise<{ ok: true; ekspor: EksporRiverItem; csvTeks?: string } | { ok: false; galat: string }> {
  const apiKey = apiKeyParam ?? (await ambilKunciRiverAktif());
  if (!apiKey) return { ok: false, galat: "Kunci API River belum diatur." };

  const res = await fetchRiverJson<EksporRiverItem>(`/api/usage/requests/exports/${encodeURIComponent(exportId)}`, apiKey);
  if (!res.ok) return { ok: false, galat: res.galat };

  const ekspor = res.data;
  if (ekspor.status !== "ready" || !ekspor.file?.url) {
    return { ok: true, ekspor };
  }

  let urlUnduh: URL;
  try {
    urlUnduh = new URL(ekspor.file.url);
  } catch {
    return { ok: false, galat: "URL ekspor River tidak valid." };
  }
  if (urlUnduh.protocol !== "https:") {
    return { ok: false, galat: "URL ekspor River wajib memakai HTTPS." };
  }

  const MAKS_UNDUH_RIVER = 10 * 1024 * 1024;
  const MAKS_OUTPUT_GZIP = 20 * 1024 * 1024;

  // Sesuai dokumentasi River: unduh tautan bertanda tangan TANPA header Authorization.
  const unduh = await fetch(urlUnduh.toString(), { cache: "no-store", signal: AbortSignal.timeout(30_000) });
  if (!unduh.ok) {
    return { ok: false, galat: `Gagal mengunduh berkas ekspor River (HTTP ${unduh.status}).` };
  }
  const cl = Number(unduh.headers.get("content-length") ?? "0");
  if (Number.isFinite(cl) && cl > MAKS_UNDUH_RIVER) {
    await unduh.body?.cancel().catch(() => undefined);
    return { ok: false, galat: "Ukuran berkas ekspor River melebihi batas 10 MB." };
  }
  const hasilBody = await bacaBodyTerbatas(unduh, MAKS_UNDUH_RIVER);
  if (!hasilBody.ok) {
    return {
      ok: false,
      galat:
        hasilBody.alasan === "kosong"
          ? "Berkas ekspor River kosong."
          : "Ukuran berkas ekspor River melebihi batas 10 MB.",
    };
  }
  const buf = hasilBody.buffer;
  const isGzip = buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
  let csvTeks: string;
  try {
    csvTeks = (isGzip ? zlib.gunzipSync(buf, { maxOutputLength: MAKS_OUTPUT_GZIP }) : buf).toString("utf-8");
  } catch {
    return { ok: false, galat: "Berkas ekspor River korup atau hasil dekompresi melebihi batas 20 MB." };
  }
  return { ok: true, ekspor, csvTeks };
}
