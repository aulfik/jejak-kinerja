import { afterEach, describe, expect, it } from "vitest";
import {
  URL_GITHUB_BAWAAN,
  bacaTautanSosial,
  bersihkanUrlSosial,
  tautanGithubIsu,
} from "@/lib/sosial";

describe("tautan sosial publik", () => {
  const envAsli = {
    github: process.env.NEXT_PUBLIC_URL_GITHUB,
    instagram: process.env.NEXT_PUBLIC_URL_INSTAGRAM,
    facebook: process.env.NEXT_PUBLIC_URL_FACEBOOK,
    youtube: process.env.NEXT_PUBLIC_URL_YOUTUBE,
    x: process.env.NEXT_PUBLIC_URL_X,
    linkedin: process.env.NEXT_PUBLIC_URL_LINKEDIN,
    tiktok: process.env.NEXT_PUBLIC_URL_TIKTOK,
  };

  afterEach(() => {
    const map: Array<[keyof typeof envAsli, string]> = [
      ["github", "NEXT_PUBLIC_URL_GITHUB"],
      ["instagram", "NEXT_PUBLIC_URL_INSTAGRAM"],
      ["facebook", "NEXT_PUBLIC_URL_FACEBOOK"],
      ["youtube", "NEXT_PUBLIC_URL_YOUTUBE"],
      ["x", "NEXT_PUBLIC_URL_X"],
      ["linkedin", "NEXT_PUBLIC_URL_LINKEDIN"],
      ["tiktok", "NEXT_PUBLIC_URL_TIKTOK"],
    ];
    for (const [k, nama] of map) {
      if (envAsli[k] === undefined) delete process.env[nama];
      else process.env[nama] = envAsli[k];
    }
  });

  it("menormalkan URL valid dan menolak skema berbahaya", () => {
    expect(bersihkanUrlSosial("https://instagram.com/jejakkinerja/")).toBe("https://instagram.com/jejakkinerja");
    expect(bersihkanUrlSosial("javascript:alert(1)")).toBeNull();
    expect(bersihkanUrlSosial("bukan-url")).toBeNull();
    expect(bersihkanUrlSosial("off", URL_GITHUB_BAWAAN)).toBeNull();
    expect(bersihkanUrlSosial("-", URL_GITHUB_BAWAAN)).toBeNull();
    expect(bersihkanUrlSosial("", URL_GITHUB_BAWAAN)).toBe(URL_GITHUB_BAWAAN);
  });

  it("menyertakan GitHub bawaan dan platform sosial yang diisi di env", () => {
    delete process.env.NEXT_PUBLIC_URL_GITHUB;
    process.env.NEXT_PUBLIC_URL_INSTAGRAM = "https://instagram.com/jejakkinerja";
    process.env.NEXT_PUBLIC_URL_FACEBOOK = "https://facebook.com/jejakkinerja";
    delete process.env.NEXT_PUBLIC_URL_YOUTUBE;

    const daftar = bacaTautanSosial();
    expect(daftar.map((x) => x.id)).toEqual(["github", "instagram", "facebook"]);
    expect(daftar[0]?.url).toBe(URL_GITHUB_BAWAAN);
    expect(tautanGithubIsu(daftar)).toBe(`${URL_GITHUB_BAWAAN}/issues`);
  });

  it("menghormati penonaktifan GitHub lewat env 'off'", () => {
    process.env.NEXT_PUBLIC_URL_GITHUB = "off";
    const daftar = bacaTautanSosial();
    expect(daftar.find((x) => x.id === "github")).toBeUndefined();
    expect(tautanGithubIsu(daftar)).toBeNull();
  });
});
