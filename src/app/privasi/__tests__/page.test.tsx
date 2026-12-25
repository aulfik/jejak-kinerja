// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));
import HalamanPrivasi from "../page";

describe("HalamanPrivasi (REAUDIT-26)", () => {
  it("mencantumkan subprosesor Sentry, PostHog, Mayar, dan kebijakan retensi", () => {
    render(<HalamanPrivasi />);
    expect(screen.getByText(/Sentry/i)).toBeTruthy();
    expect(screen.getByText(/PostHog/i)).toBeTruthy();
    expect(screen.getByText(/Mayar/i)).toBeTruthy();
    expect(screen.getByText(/selama akun aktif/i)).toBeTruthy();
  });
});
