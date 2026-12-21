import { afterEach, describe, expect, it } from "vitest";
import { catatPembayaranSukses } from "../analitik-server";

describe("catatPembayaranSukses", () => {
  const kunciLama = process.env.NEXT_PUBLIC_POSTHOG_KEY;

  afterEach(() => {
    if (kunciLama === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = kunciLama;
  });

  it("tanpa NEXT_PUBLIC_POSTHOG_KEY tidak mengirim apa pun dan tidak melempar galat", async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    await expect(catatPembayaranSukses({ paket: "Hemat", kredit: 5000 })).resolves.toBe(false);
  });
});
