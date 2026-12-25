// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { KartuMcp } from "../kartu-mcp";

afterEach(() => {
  cleanup();
});

describe("KartuMcp — tata letak responsif tombol Buat token MCP (UI-02)", () => {
  it("menumpuk baris endpoint & tombol pada layar sempit dan menjaga label tombol tetap satu baris", () => {
    render(<KartuMcp tokensAwal={[]} appUrl="https://jejakkinerja.id" />);

    const tombol = screen.getByRole("button", { name: "Buat token MCP" });
    expect((tombol as HTMLButtonElement).disabled).toBe(true);
    expect(tombol.className).toContain("shrink-0");
    expect(tombol.className).toContain("whitespace-nowrap");

    const baris = tombol.parentElement!;
    expect(baris.className).toContain("flex-col");
    expect(baris.className).toContain("sm:flex-row");

    const endpointP = baris.querySelector("p")!;
    expect(endpointP.className).toContain("min-w-0");
    const endpointCode = endpointP.querySelector("code")!;
    expect(endpointCode.className).toMatch(/break-all|break-words/);

    const inputNama = screen.getByLabelText("Nama perangkat atau harness");
    fireEvent.change(inputNama, { target: { value: "Laptop Kerja" } });
    expect((tombol as HTMLButtonElement).disabled).toBe(false);
  });
});
