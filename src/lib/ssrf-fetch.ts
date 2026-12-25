import "server-only";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import type { LookupAddress } from "node:dns";
import { adalahIpPrivat, sedangProduksi } from "@/lib/ai-penyedia";

interface DnsTersemat {
  url: URL;
  pinned: LookupAddress;
}

function deteksiLiteralIp(hostname: string): 4 | 6 | null {
  const bersih = hostname.replace(/^\[|\]$/g, "");
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(bersih)) return 4;
  if (bersih.includes(":")) return 6;
  return null;
}

export async function resolusiDnsAman(
  urlStr: string,
  opsi?: { izinkanLoopback?: boolean; izinQuery?: boolean },
): Promise<{ ok: true; hasil: DnsTersemat } | { ok: false; galat: string }> {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return { ok: false, galat: "Format URL tidak valid." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, galat: "Hanya protokol HTTP/HTTPS yang didukung." };
  }
  if (parsed.username || parsed.password || parsed.hash) {
    return { ok: false, galat: "URL tidak boleh memuat kredensial atau fragmen." };
  }
  if (!opsi?.izinQuery && parsed.search) {
    return { ok: false, galat: "Base URL tidak boleh memuat query string." };
  }

  const produksi = sedangProduksi();
  const izinkanLoopback = opsi?.izinkanLoopback ?? !produksi;
  const hostBersih = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");

  if (parsed.protocol === "http:" && (produksi || !(hostBersih === "localhost" || hostBersih === "127.0.0.1" || hostBersih === "::1"))) {
    return { ok: false, galat: "Protokol wajib HTTPS." };
  }

  if (
    hostBersih === "metadata" ||
    hostBersih === "metadata.google.internal" ||
    hostBersih.endsWith(".internal") ||
    hostBersih.endsWith(".local")
  ) {
    return { ok: false, galat: "Host internal atau metadata tidak diizinkan." };
  }

  const literal = deteksiLiteralIp(hostBersih);
  if (literal !== null) {
    if (adalahIpPrivat(hostBersih, izinkanLoopback)) {
      return { ok: false, galat: "Alamat IP privat, link-local, atau metadata tidak diizinkan." };
    }
    return { ok: true, hasil: { url: parsed, pinned: { address: hostBersih, family: literal } } };
  }

  try {
    const daftar = await dns.lookup(hostBersih, { all: true });
    if (daftar.length === 0) {
      return { ok: false, galat: "Hostname tidak menghasilkan alamat IP." };
    }
    for (const item of daftar) {
      if (adalahIpPrivat(item.address, izinkanLoopback)) {
        return { ok: false, galat: "Hostname mengarah ke alamat jaringan privat atau metadata." };
      }
    }
    return { ok: true, hasil: { url: parsed, pinned: daftar[0] } };
  } catch {
    return { ok: false, galat: "Hostname tidak dapat diresolusi DNS." };
  }
}

async function konversiBodyKeBuffer(body: RequestInit["body"]): Promise<Buffer | null> {
  if (body == null) return null;
  if (typeof body === "string") return Buffer.from(body, "utf8");
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (typeof ReadableStream !== "undefined" && body instanceof ReadableStream) {
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
  return Buffer.from(String(body), "utf8");
}

function headerKeRecord(headersInit: RequestInit["headers"]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headersInit) return out;
  new Headers(headersInit).forEach((val, key) => {
    out[key] = val;
  });
  return out;
}

/**
 * Drop-in Web `fetch` yang menyematkan hasil lookup DNS publik pada soket node:http(s),
 * memblokir pengalihan HTTP (3xx redirect), serta membatasi ukuran respons.
 */
export function buatFetchAmanTersemat(opsi?: {
  timeoutMs?: number;
  maksByteRespons?: number;
  izinQuery?: boolean;
  izinkanLoopback?: boolean;
}): typeof fetch {
  const defaultTimeoutMs = opsi?.timeoutMs ?? 30_000;
  const maksByte = opsi?.maksByteRespons ?? 8 * 1024 * 1024;
  const izinQuery = opsi?.izinQuery ?? true;

  return async (input, init) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const dnsCek = await resolusiDnsAman(rawUrl, {
      izinQuery,
      izinkanLoopback: opsi?.izinkanLoopback,
    });
    if (!dnsCek.ok) {
      throw new Error(dnsCek.galat);
    }

    const { url, pinned } = dnsCek.hasil;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    const reqHeaders = headerKeRecord(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const bodyBuf = await konversiBodyKeBuffer(init?.body);
    if (bodyBuf && !Object.keys(reqHeaders).some((k) => k.toLowerCase() === "content-length")) {
      reqHeaders["content-length"] = String(bodyBuf.byteLength);
    }

    const redirectMode = init?.redirect ?? "error";
    const isHttps = url.protocol === "https:";
    const mod = isHttps ? https : http;

    return new Promise<Response>((resolve, reject) => {
      let selesai = false;
      const onAbort = () => {
        if (selesai) return;
        selesai = true;
        req.destroy(new Error("Permintaan dibatalkan."));
        reject(new Error("Permintaan dibatalkan."));
      };

      const req = mod.request(
        {
          protocol: url.protocol,
          hostname: url.hostname.replace(/^\[|\]$/g, ""),
          port: url.port ? Number(url.port) : isHttps ? 443 : 80,
          path: `${url.pathname}${url.search}`,
          method,
          headers: reqHeaders,
          timeout: defaultTimeoutMs,
          lookup: ((_hostname: string, opts: { all?: boolean }, cb: (...args: unknown[]) => void) => {
            if (opts && opts.all) {
              cb(null, [pinned]);
              return;
            }
            cb(null, pinned.address, pinned.family);
          }) as never,
        },
        (res) => {
          const status = res.statusCode ?? 500;
          if (status >= 300 && status < 400) {
            res.resume();
            if (selesai) return;
            selesai = true;
            init?.signal?.removeEventListener("abort", onAbort);
            if (redirectMode === "manual") {
              const resHeaders = new Headers();
              for (const [k, v] of Object.entries(res.headers)) {
                if (typeof v === "string") resHeaders.set(k, v);
                else if (Array.isArray(v)) for (const item of v) resHeaders.append(k, item);
              }
              resolve(new Response(null, { status, statusText: res.statusMessage ?? "", headers: resHeaders }));
              return;
            }
            reject(new Error("Pengalihan HTTP (redirect) diblokir untuk keamanan."));
            return;
          }

          const resHeaders = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (typeof v === "string") resHeaders.set(k, v);
            else if (Array.isArray(v)) for (const item of v) resHeaders.append(k, item);
          }

          let totalBytes = 0;
          let streamDitutup = false;
          let lepasAbortBody: (() => void) | null = null;
          const tutupStream = (err?: Error) => {
            if (streamDitutup) return;
            streamDitutup = true;
            lepasAbortBody?.();
            lepasAbortBody = null;
            if (err) {
              res.destroy?.(err);
              req.destroy?.(err);
              return;
            }
          };

          const webStream = new ReadableStream<Uint8Array>({
            start(controller) {
              const onAbortBody = () => {
                if (streamDitutup) return;
                const err =
                  init?.signal?.reason instanceof Error
                    ? init.signal.reason
                    : new Error("Permintaan dibatalkan.");
                tutupStream(err);
                try {
                  controller.error(err);
                } catch {
                  // Controller mungkin sudah ditutup.
                }
              };

              if (init?.signal) {
                if (init.signal.aborted) {
                  onAbortBody();
                  return;
                }
                init.signal.addEventListener("abort", onAbortBody, { once: true });
                lepasAbortBody = () => init.signal?.removeEventListener("abort", onAbortBody);
              }

              res.on("data", (chunk: Buffer) => {
                if (streamDitutup) return;
                totalBytes += chunk.byteLength;
                if (totalBytes > maksByte) {
                  const err = new Error(`Ukuran respons melebihi batas ${maksByte} byte.`);
                  tutupStream(err);
                  try {
                    controller.error(err);
                  } catch {
                    // Abaikan bila sudah tertutup.
                  }
                  return;
                }
                try {
                  controller.enqueue(new Uint8Array(chunk));
                } catch {
                  tutupStream();
                }
              });
              res.on("end", () => {
                if (streamDitutup) return;
                tutupStream();
                try {
                  controller.close();
                } catch {
                  // Abaikan bila sudah tertutup.
                }
              });
              res.on("error", (err) => {
                if (streamDitutup) return;
                tutupStream();
                try {
                  controller.error(err);
                } catch {
                  // Abaikan bila sudah tertutup.
                }
              });
            },
            cancel() {
              tutupStream();
              res.destroy?.();
              req.destroy?.();
            },
          });

          if (!selesai) {
            selesai = true;
            init?.signal?.removeEventListener("abort", onAbort);
            resolve(new Response(webStream, { status, statusText: res.statusMessage ?? "", headers: resHeaders }));
          }
        },
      );

      if (init?.signal) {
        if (init.signal.aborted) {
          onAbort();
          return;
        }
        init.signal.addEventListener("abort", onAbort, { once: true });
      }

      req.on("timeout", () => {
        req.destroy(new Error("Waktu tunggu koneksi habis."));
      });
      req.on("error", (err) => {
        if (selesai) return;
        selesai = true;
        init?.signal?.removeEventListener("abort", onAbort);
        reject(err);
      });

      if (bodyBuf && bodyBuf.byteLength > 0) {
        req.write(bodyBuf);
      }
      req.end();
    });
  };
}
