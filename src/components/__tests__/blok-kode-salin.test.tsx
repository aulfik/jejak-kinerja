// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { BlokKodeSalin } from "../blok-kode-salin";

describe("BlokKodeSalin", () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    writeTextMock.mockClear();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("merender blok prompt dengan label khusus dan menyalin isi saat tombol diklik", async () => {
    const promptIsi = "Pasang MCP Jejak Kinerja lalu uji cek_saldo_kredit.";
    render(<BlokKodeSalin isi={promptIsi} bahasa="prompt" />);

    expect(screen.getByText("Prompt untuk agen AI")).toBeTruthy();
    expect(screen.getByText(promptIsi)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Salin prompt" }));

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(promptIsi);
      expect(screen.getByRole("button", { name: "Tersalin" })).toBeTruthy();
    });
  });

  it("merender label bahasa perintah dan JSON untuk blok kode non-prompt", async () => {
    const { rerender } = render(<BlokKodeSalin isi="agy mcp list" bahasa="bash" />);
    expect(screen.getByText("Perintah")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Salin" }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith("agy mcp list");
    });

    rerender(<BlokKodeSalin isi='{"mcpServers":{}}' bahasa="json" />);
    expect(screen.getByText("JSON")).toBeTruthy();
  });

  it("menjaga tombol Salin prompt satu baris dan membungkus header pada layar 320px (UI-T01)", () => {
    render(<BlokKodeSalin isi="uji" bahasa="prompt" />);
    const tombol = screen.getByRole("button", { name: "Salin prompt" });
    const kelasTombol = tombol.className.split(/\s+/);
    expect(kelasTombol).toContain("shrink-0");
    expect(kelasTombol).toContain("whitespace-nowrap");

    const barisHeader = tombol.parentElement!;
    expect(barisHeader.className.split(/\s+/)).toContain("flex-wrap");

    const labelKiri = screen.getByText("Prompt untuk agen AI").parentElement!;
    expect(labelKiri.className.split(/\s+/)).toContain("min-w-0");
  });
});
