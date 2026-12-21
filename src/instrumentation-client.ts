import * as Sentry from "@sentry/nextjs";
import { opsiSentry } from "./lib/sentry";

// Inisialisasi Sentry di browser. Tanpa NEXT_PUBLIC_SENTRY_DSN, SDK non-aktif.
Sentry.init(opsiSentry(process.env.NEXT_PUBLIC_SENTRY_DSN));

// Beri nama transisi halaman App Router di tracing Sentry.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
