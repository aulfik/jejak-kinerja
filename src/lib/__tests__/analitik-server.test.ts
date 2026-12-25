import { afterEach, describe, expect, it, vi } from "vitest";
import { catatPembayaranSukses, kunciPostHog } from "../analitik-server";

describe("catatPembayaranSukses", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("tanpa NEXT_PUBLIC_POSTHOG_KEY atau NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN tidak mengirim apa pun", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "");
    await expect(catatPembayaranSukses({ paket: "Hemat", kredit: 5000 })).resolves.toBe(false);
    expect(kunciPostHog()).toBeNull();
  });

  it("membaca alias NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN saat NEXT_PUBLIC_POSTHOG_KEY kosong", () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "phc_token_alias_uji");
    expect(kunciPostHog()).toBe("phc_token_alias_uji");
  });
});
