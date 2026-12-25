import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";
import { opsiSentry } from "./lib/sentry";
import { bersihkanEventPostHog, pasangPengirimAnalitik } from "./lib/analitik";

// Inisialisasi Sentry di browser. Tanpa NEXT_PUBLIC_SENTRY_DSN, SDK non-aktif.
Sentry.init(opsiSentry(process.env.NEXT_PUBLIC_SENTRY_DSN));

// Inisialisasi PostHog (analytics produk). Tanpa project token tidak ada yang dikirim.
const kunciPostHog = (
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN || process.env.NEXT_PUBLIC_POSTHOG_KEY
)?.trim();
if (kunciPostHog) {
  posthog.init(kunciPostHog, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com",
    capture_pageview: true,
    persistence: "localStorage",
    // Profil orang hanya dibuat bila aplikasi memanggil identify (saat ini tidak pernah).
    person_profiles: "identified_only",
    autocapture: false,
    // PRIVASI: rekaman sesi dimatikan, dan setiap event dibersihkan dari PII/kredensial sebelum dikirim.
    disable_session_recording: true,
    before_send: (event) => (event ? bersihkanEventPostHog(event) : event),
  });
  pasangPengirimAnalitik((event, properti) => posthog.capture(event, properti));
}

// Beri nama transisi halaman App Router di tracing Sentry.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
