import * as Sentry from "@sentry/nextjs";
import { opsiSentry } from "./src/lib/sentry";

// Inisialisasi Sentry untuk runtime Edge (proxy/middleware & route handler edge).
// Tanpa SENTRY_DSN/NEXT_PUBLIC_SENTRY_DSN, SDK non-aktif dan aplikasi berjalan normal.
Sentry.init(
  opsiSentry(process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN),
);
