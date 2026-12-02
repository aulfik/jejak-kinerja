import { describe, expect, it } from "vitest";
import { SkemaTambahLedger, SkemaTarifModel, formatUsd, uraiCsvRiverConsole } from "../token-admin";

describe("token-admin", () => {
  it("memformat angka USD dengan presisi sesuai besaran", () => {
    expect(formatUsd(12.345)).toBe("$12.35");
    expect(formatUsd(0.01234)).toBe("$0.0123");
    expect(formatUsd(-0.5, 2)).toBe("-$0.50");
    expect(formatUsd(null)).toBe("-");
  });

  it("mengurai CSV usage dari River Console dengan kolom standar", () => {
    const csv = [
      "date,model,prompt_tokens,completion_tokens,cached_tokens,cost_usd",
      "2026-12-01T10:00:00Z,deepseek-ai/DeepSeek-V4.1-Flash,2000,400,1500,0.0006",
      "2026-12-02T11:30:00Z,deepseek-ai/DeepSeek-V4.1-Flash,3000,500,2000,0.0009",
    ].join("\n");

    const res = uraiCsvRiverConsole(csv);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data).toEqual({
      jumlahBaris: 2,
      dariTanggal: "2026-12-01",
      sampaiTanggal: "2026-12-02",
      totalUsd: 0.0015,
      totalInputTokens: 5000,
      totalOutputTokens: 900,
      totalCacheTokens: 3500,
      perRequest: [],
    });
  });

  it("mengurai format ekspor resmi River Console per request_id", () => {
    const csv = [
      "request_id,created_at,model,api_key_id,api_key_name,type,input_tokens,cached_input_tokens,output_tokens,training_tokens,billing,cost_usd",
      "rv_req_1,2026-12-02T01:00:00Z,deepseek-ai/DeepSeek-V4.1-Flash,k1,utama,inference,4000,3000,500,0,rated,0.000367",
    ].join("\n");

    const res = uraiCsvRiverConsole(csv);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.perRequest).toEqual([
      { requestId: "rv_req_1", costUsd: 0.000367, billing: "rated" },
    ]);
    expect(res.data.totalCacheTokens).toBe(3000);
  });

  it("menolak CSV kosong atau tanpa kolom token/biaya", () => {
    expect(uraiCsvRiverConsole("foo,bar\n1,2").ok).toBe(false);
    expect(uraiCsvRiverConsole("date,cost_usd").ok).toBe(false);
  });

  it("memvalidasi skema tarif model dan ledger penyedia", () => {
    expect(
      SkemaTarifModel.safeParse({
        penyedia: "river",
        model: "deepseek-ai/DeepSeek-V4.1-Flash",
        hargaInput1m: 0.27,
        hargaCache1m: 0.07,
        hargaOutput1m: 1.1,
      }).success,
    ).toBe(true);

    expect(
      SkemaTambahLedger.safeParse({
        penyedia: "river",
        jenis: "topup",
        jumlahUsd: 25,
        kursIdr: 16200,
        tanggal: "2026-12-02",
      }).success,
    ).toBe(true);

    expect(
      SkemaTambahLedger.safeParse({
        penyedia: "river",
        jenis: "topup",
        jumlahUsd: 0,
      }).success,
    ).toBe(false);
  });
});
