import * as Sentry from "@sentry/nextjs";
import { opsiSentry } from "./src/lib/sentry";

// Inisialisasi Sentry untuk runtime Node.js (server components, route handler, server action).
// Tanpa SENTRY_DSN/NEXT_PUBLIC_SENTRY_DSN, SDK non-aktif dan aplikasi berjalan normal.
Sentry.init({
  ...opsiSentry(process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN),
  // Menandai setup Sentry sudah ditinjau manual (panduan agen tidak perlu ditampilkan lagi).
  _experiments: { agentSetupComplete: true },
});
