import { test } from "node:test";
import assert from "node:assert/strict";
import { HOST_POSTHOG_BAWAAN, buatOpsiPostHog } from "../src/lib/opsi-analitik.ts";

test("mengembalikan null saat kunci PostHog kosong atau hanya spasi", () => {
  assert.equal(buatOpsiPostHog(), null);
  assert.equal(buatOpsiPostHog(undefined), null);
  assert.equal(buatOpsiPostHog(""), null);
  assert.equal(buatOpsiPostHog("   "), null);
});

test("mengembalikan opsi PostHog dengan host bawaan saat kunci terisi", () => {
  const hasil = buatOpsiPostHog("  phc_uji_123  ");
  assert.deepEqual(hasil, {
    kunci: "phc_uji_123",
    opsi: {
      api_host: HOST_POSTHOG_BAWAAN,
      capture_pageview: true,
      persistence: "localStorage",
      person_profiles: "identified_only",
      autocapture: false,
      disable_session_recording: true,
    },
  });
});

test("memakai host kustom yang di-trim bila disediakan", () => {
  const hasil = buatOpsiPostHog("phc_uji_456", "  https://eu.i.posthog.com  ");
  assert.equal(hasil?.opsi.api_host, "https://eu.i.posthog.com");
  assert.equal(hasil?.kunci, "phc_uji_456");
});
