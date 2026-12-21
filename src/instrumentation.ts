import * as Sentry from "@sentry/nextjs";

// Dipanggil sekali saat instance server Next.js mulai. Impor konfigurasi sesuai runtime
// agar kode Node.js tidak ikut masuk ke bundel Edge (dan sebaliknya).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

// Laporkan error server (server component, route handler, server action, proxy) ke Sentry.
export const onRequestError = Sentry.captureRequestError;
