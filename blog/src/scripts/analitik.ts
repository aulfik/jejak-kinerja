import { buatOpsiPostHog } from "../lib/opsi-analitik";

const konfig = buatOpsiPostHog(
  import.meta.env.PUBLIC_POSTHOG_KEY,
  import.meta.env.PUBLIC_POSTHOG_HOST,
);

if (konfig) {
  import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(konfig.kunci, konfig.opsi);
    })
    .catch(() => {
      // Analitik tidak boleh mengganggu pembacaan artikel.
    });
}
