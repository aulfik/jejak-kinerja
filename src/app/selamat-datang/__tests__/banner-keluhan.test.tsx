// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { BannerKeluhan, KELUHAN_BERULANG, LABEL_BANNER_KELUHAN } from "../banner-keluhan";

afterEach(() => {
  cleanup();
});

describe("BannerKeluhan", () => {
  it("merender landmark section dengan aria-label yang jelas", () => {
    render(<BannerKeluhan />);

    const section = screen.getByRole("region", { name: "Keluhan yang paling sering berulang" });
    expect(section.tagName).toBe("SECTION");
  });

  it("merender label dan kelima keluhan termasuk ejaan baku telanjur", () => {
    render(<BannerKeluhan />);

    const section = screen.getByRole("region", { name: "Keluhan yang paling sering berulang" });
    expect(section.textContent).toContain(LABEL_BANNER_KELUHAN);

    for (const keluhan of KELUHAN_BERULANG) {
      expect(section.textContent).toContain(keluhan);
    }

    expect(section.textContent).toContain("data pribadi telanjur diunggah ke AI");
    expect(section.textContent).not.toContain("terlanjur");
  });

  it("bersifat pasif murni tanpa tautan maupun tombol", () => {
    const { container } = render(<BannerKeluhan />);

    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.querySelectorAll("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("merender 4 pemisah titik tengah dengan aria-hidden=true", () => {
    const { container } = render(<BannerKeluhan />);

    const pemisah = Array.from(container.querySelectorAll("span")).filter(
      (el) => el.textContent === "·",
    );
    expect(pemisah).toHaveLength(4);
    for (const el of pemisah) {
      expect(el.getAttribute("aria-hidden")).toBe("true");
    }
  });
});
