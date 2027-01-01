import { test, expect } from "./uji";
import { buatEmailUji, kepalaAsal, loginLewatUI, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 27 — Produksi AI/MCP & Jalur A (Voice, .ics, Ekstensi)", () => {
  test("endpoint discovery OAuth 2.1, /llms.txt, /api/health, dan proteksi /api/mcp serta transkrip", async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const resHealth = await ctx.request.get("/api/health");
    expect(resHealth.status()).toBe(200);
    const jsonHealth = await resHealth.json();
    expect(jsonHealth.ok).toBe(true);
    expect(jsonHealth.db).toBe("ok");

    const resLlms = await ctx.request.get("/llms.txt");
    expect(resLlms.status()).toBe(200);
    expect(await resLlms.text()).toContain("/api/mcp");

    const resPrm = await ctx.request.get("/.well-known/oauth-protected-resource");
    expect(resPrm.status()).toBe(200);
    const jsonPrm = await resPrm.json();
    expect(jsonPrm.resource).toContain("/api/mcp");

    const resAs = await ctx.request.get("/.well-known/oauth-authorization-server");
    expect(resAs.status()).toBe(200);
    const jsonAs = await resAs.json();
    expect(jsonAs.code_challenge_methods_supported).toContain("S256");

    const resTranskripCsrf = await ctx.request.post("/api/catat/transkrip");
    expect(resTranskripCsrf.status()).toBe(403);
    const resTranskrip = await ctx.request.post("/api/catat/transkrip", {
      headers: kepalaAsal(test.info().project.use.baseURL),
    });
    expect(resTranskrip.status()).toBe(401);

    const resEkstensiCatatCsrf = await ctx.request.post("/api/ekstensi/catat", {
      data: { pesan: "uji tanpa token" },
    });
    expect(resEkstensiCatatCsrf.status()).toBe(403);
    const resEkstensiCatat = await ctx.request.post("/api/ekstensi/catat", {
      headers: kepalaAsal(test.info().project.use.baseURL),
      data: { pesan: "uji tanpa token" },
    });
    expect(resEkstensiCatat.status()).toBe(401);
    await ctx.close();
  });

  test("impor file kalender .ics di /integrasi meneruskan saran draf ke /catat dan menampilkan tombol mikrofon", async ({
    page,
  }) => {
    const email = buatEmailUji("jalura");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);

    await page.goto("/integrasi", { waitUntil: "networkidle" });
    const contohIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:e2e-ics-1",
      "DTSTART:20261201T080000",
      "DTEND:20261201T100000",
      "SUMMARY:Rapat Evaluasi Kurikulum",
      "LOCATION:Ruang Sidang",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    await page.setInputFiles('input[aria-label="Impor berkas kalender .ics"]', {
      name: "agenda-uji.ics",
      mimeType: "text/calendar",
      buffer: Buffer.from(contohIcs, "utf8"),
    });

    await expect(page.getByText("Rapat Evaluasi Kurikulum")).toBeVisible();
    await page.getByRole("button", { name: /Susun draf di Catat/ }).click();

    await page.waitForURL(/\/catat\?isian=/);
    const area = page.getByLabel("Cerita kegiatan", { exact: true });
    await expect(area).toHaveValue(/Rapat Evaluasi Kurikulum/);
    await expect(page.getByRole("button", { name: "Rekam suara untuk cerita kegiatan" })).toBeVisible();
  });
});
