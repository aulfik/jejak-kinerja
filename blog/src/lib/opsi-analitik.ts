export const HOST_POSTHOG_BAWAAN = "https://us.i.posthog.com";

export type OpsiPostHog = {
  api_host: string;
  capture_pageview: true;
  persistence: "localStorage";
  person_profiles: "identified_only";
  autocapture: false;
  disable_session_recording: true;
};

export type KonfigPostHog = {
  kunci: string;
  opsi: OpsiPostHog;
};

/**
 * Mengembalikan konfigurasi `posthog.init()` yang selaras dengan
 * `src/instrumentation-client.ts` aplikasi utama, atau `null` bila kunci kosong.
 */
export function buatOpsiPostHog(kunci?: string, host?: string): KonfigPostHog | null {
  const kunciBersih = kunci?.trim() ?? "";
  if (!kunciBersih) return null;
  const hostBersih = host?.trim() || HOST_POSTHOG_BAWAAN;
  return {
    kunci: kunciBersih,
    opsi: {
      api_host: hostBersih,
      capture_pageview: true,
      persistence: "localStorage",
      person_profiles: "identified_only",
      autocapture: false,
      disable_session_recording: true,
    },
  };
}
