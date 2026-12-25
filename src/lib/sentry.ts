import {
  bersihkanBreadcrumb,
  bersihkanEvent,
  bersihkanSatuSpan,
  type DataBreadcrumb,
  type DataEvent,
} from "./sentry-privasi";

/**
 * Opsi init Sentry bersama untuk klien, server, dan edge.
 *
 * - Tanpa DSN, SDK non-aktif (`enabled: false`) sehingga dev/build tetap jalan normal.
 * - `sendDefaultPii: false` dan seluruh event dibersihkan lewat `beforeSend`,
 *   `beforeBreadcrumb`, serta `beforeSendSpan` (lihat `sentry-privasi.ts`).
 * - Tracing: 10% di produksi, 100% di pengembangan, 0 bila DSN kosong.
 */
export interface OpsiSentry {
  dsn?: string;
  enabled: boolean;
  sendDefaultPii: boolean;
  tracesSampleRate: number;
  beforeSend: <T extends DataEvent>(event: T) => T;
  beforeBreadcrumb: <T extends DataBreadcrumb>(breadcrumb: T) => T;
  beforeSendSpan: <T>(span: T) => T;
}

export function opsiSentry(dsn: string | undefined): OpsiSentry {
  const dsnAktif = dsn?.trim() || undefined;
  const aktif = Boolean(dsnAktif);
  return {
    dsn: dsnAktif,
    enabled: aktif,
    sendDefaultPii: false,
    tracesSampleRate: aktif ? (process.env.NODE_ENV === "production" ? 0.1 : 1.0) : 0,
    beforeSend(event) {
      return bersihkanEvent(event);
    },
    beforeBreadcrumb(breadcrumb) {
      return bersihkanBreadcrumb(breadcrumb);
    },
    beforeSendSpan(span) {
      return bersihkanSatuSpan(
        span as { description?: string; data?: Record<string, unknown> },
      ) as typeof span;
    },
  };
}
