import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "../route";

describe("/tahun route handler (REAUDIT-30)", () => {
  it("GET hanya mengalihkan tanpa memutasi cookie skp_tahun", () => {
    const req = new NextRequest("https://jejakkinerja.id/tahun?tahun=2025&ke=/realisasi");
    const res = GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://jejakkinerja.id/realisasi");
    expect(res.cookies.get("skp_tahun")).toBeUndefined();
  });

  it("POST memutasi cookie skp_tahun lalu mengalihkan 303 ke tujuan internal aman", async () => {
    const req = new NextRequest("https://jejakkinerja.id/tahun?tahun=2025&ke=/realisasi", {
      method: "POST",
    });
    const res = await POST(req);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://jejakkinerja.id/realisasi");
    expect(res.cookies.get("skp_tahun")?.value).toBe("2025");
  });
});
