import { describe, expect, it, vi } from "vitest";
import { readdirSync } from "node:fs";
import path from "node:path";

vi.mock("server-only", () => ({}));
const { bacaFrontmatter, muatSkill, skillDariSystem, systemBlok, systemSkill } = await import("@/lib/ai/skill");

const SKILL = readdirSync(path.join(process.cwd(), "prompts", "skills")) as Parameters<typeof muatSkill>[0][];

describe("skill", () => {
  it("membaca frontmatter sederhana", () => {
    const { data, isi } = bacaFrontmatter("---\nname: a\nreferensi: [x, y]\n---\nIsi\n");
    expect(data).toEqual({ name: "a", referensi: ["x", "y"] });
    expect(isi).toBe("Isi\n");
  });

  it("setiap folder skill punya SKILL.md yang sah dan referensinya ada", () => {
    expect(SKILL.length).toBeGreaterThanOrEqual(6);
    for (const nama of SKILL) {
      const s = muatSkill(nama);
      expect(s.deskripsi.length, nama).toBeGreaterThan(20);
      expect(s.versi, nama).toBeGreaterThanOrEqual(1);
      const sys = systemSkill(nama);
      expect(sys.startsWith("<soul>"), nama).toBe(true);
      expect(sys.match(/<soul>/g)?.length, nama).toBe(1);
      for (const r of s.referensi) expect(sys, nama).toContain(`<referensi nama="${r}">`);
      expect(skillDariSystem(sys)).toEqual({ nama, versi: s.versi });
    }
  });

  it("skill revisi memuat skill dasarnya dan terpecah dua blok untuk cache", () => {
    expect(systemSkill("revisi-rencana")).toContain(muatSkill("impor-rencana-skp").isi);
    expect(systemSkill("revisi-realisasi")).toContain(muatSkill("realisasi-periode").isi);
    expect(systemSkill("log-harian")).toContain('<referensi nama="contoh-log">');
    const blok = systemBlok(systemSkill("revisi-rencana"));
    expect(blok).toHaveLength(2);
    expect(blok[0]).toBe(systemSkill("impor-rencana-skp"));
  });
});
