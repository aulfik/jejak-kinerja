import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { signOut } })),
}));

import { daftarCookieSesi, POST } from "../route";

/** Peta nama cookie -> atribut Set-Cookie. */
function petaCookie(res: Response): Record<string, string> {
  const hasil: Record<string, string> = {};
  for (const baris of res.headers.getSetCookie()) {
    const [pasangan, ...atribut] = baris.split(";");
    const i = pasangan.indexOf("=");
    hasil[pasangan.slice(0, i).trim()] = atribut.join(";").trim();
  }
  return hasil;
}

function terhapus(atribut: string | undefined): boolean {
  return (
    !!atribut &&
    /Path=\//i.test(atribut) &&
    (/Max-Age=0/i.test(atribut) || /Expires=Thu, 01 Jan 1970/i.test(atribut))
  );
}

describe("POST /auth/keluar", () => {
  beforeEach(() => {
    signOut.mockReset();
    signOut.mockResolvedValue({ error: null });
  });

  it("menghapus semua cookie sesi Supabase (termasuk potongan .0/.1 dan verifier PKCE) lalu 303 ke /masuk", async () => {
    const req = new Request("http://localhost:3939/auth/keluar", {
      method: "POST",
      headers: {
        cookie:
          "sb-127-auth-token.0=aaa; sb-127-auth-token.1=bbb; sb-127-auth-token-code-verifier=ccc; jk_drive_oauth=ddd; tema=gelap",
      },
    });

    const res = await POST(req);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("http://localhost:3939/masuk");
    expect(res.headers.get("clear-site-data")).toBe('"storage", "cache"');

    const cookie = petaCookie(res);
    for (const nama of [
      "sb-127-auth-token.0",
      "sb-127-auth-token.1",
      "sb-127-auth-token-code-verifier",
    ]) {
      expect(terhapus(cookie[nama]), `cookie ${nama} harus dihapus: ${cookie[nama]}`).toBe(true);
    }
    expect(terhapus(cookie["jk_drive_oauth"])).toBe(true);
    expect(cookie["tema"]).toBeUndefined();
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("memakai scope global saat ?semua=1", async () => {
    const req = new Request("http://localhost:3939/auth/keluar?semua=1", { method: "POST" });
    const res = await POST(req);
    expect(res.status).toBe(303);
    expect(signOut).toHaveBeenCalledWith({ scope: "global" });
  });

  it("tetap menghapus cookie dan mengalihkan walau signOut melempar galat (mis. refresh token sudah dicabut)", async () => {
    signOut.mockRejectedValue(new Error("Invalid Refresh Token: Refresh Token Not Found"));
    const catatGalat = vi.spyOn(console, "error").mockImplementation(() => {});

    const req = new Request("https://jejakkinerja.id/auth/keluar", {
      method: "POST",
      headers: {
        cookie:
          "sb-jzjlpumtyqavjundqned-auth-token.0=aaa; sb-jzjlpumtyqavjundqned-auth-token.1=bbb",
      },
    });

    const res = await POST(req);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://jejakkinerja.id/masuk");
    const cookie = petaCookie(res);
    expect(terhapus(cookie["sb-jzjlpumtyqavjundqned-auth-token.0"])).toBe(true);
    expect(terhapus(cookie["sb-jzjlpumtyqavjundqned-auth-token.1"])).toBe(true);
    expect(catatGalat).toHaveBeenCalled();
    catatGalat.mockRestore();
  });

  it("tidak meneruskan nilai cookie ke log", async () => {
    signOut.mockRejectedValue(new Error("boom"));
    const catatGalat = vi.spyOn(console, "error").mockImplementation(() => {});
    const rahasia = "nilai-rahasia-sesi-123";
    const req = new Request("http://localhost:3939/auth/keluar", {
      method: "POST",
      headers: { cookie: `sb-127-auth-token.0=${rahasia}` },
    });
    await POST(req);
    const teks = catatGalat.mock.calls.flat().map(String).join(" ");
    expect(teks).not.toContain(rahasia);
    catatGalat.mockRestore();
  });

  it("daftarCookieSesi hanya mengenali cookie sesi Supabase", () => {
    expect(
      daftarCookieSesi(
        "sb-127-auth-token=abc; tema=gelap; sb-127-auth-token.1=xyz; jk_drive_oauth=q; sb-127-auth-token-code-verifier=v",
      ),
    ).toEqual(["sb-127-auth-token", "sb-127-auth-token.1", "sb-127-auth-token-code-verifier"]);
    expect(daftarCookieSesi("")).toEqual([]);
  });
});
