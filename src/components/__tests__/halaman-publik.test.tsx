// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import React from "react";
import { HalamanPublik } from "../halaman-publik";

vi.mock("server-only", () => ({}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe("HalamanPublik tautan Blog", () => {
  it("menampilkan tautan Blog di menu utama dan tautan kaki", () => {
    render(
      <HalamanPublik>
        <p>Isi</p>
      </HalamanPublik>,
    );

    const navUtama = screen.getByRole("navigation", { name: "Menu utama" });
    const navKaki = screen.getByRole("navigation", { name: "Tautan kaki" });

    for (const nav of [navUtama, navKaki]) {
      const link = within(nav).getByRole("link", { name: "Blog" });
      expect(link.getAttribute("href")).toBe("https://blog.jejakkinerja.id");
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });
});
