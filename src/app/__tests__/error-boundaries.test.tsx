// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { captureExceptionMock } = vi.hoisted(() => ({
  captureExceptionMock: vi.fn(),
}));

vi.mock("@sentry/nextjs", () => ({
  captureException: (...args: unknown[]) => captureExceptionMock(...args),
}));

import RootError from "@/app/error";
import AppError from "@/app/(app)/error";
import GlobalError from "@/app/global-error";

describe("error boundaries Next.js", () => {
  beforeEach(() => {
    captureExceptionMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("src/app/error.tsx melapor ke Sentry, menampilkan pesan Indonesia, dan memanggil reset", () => {
    const reset = vi.fn();
    const err = new Error("galat-root");
    render(<RootError error={err} reset={reset} />);

    expect(captureExceptionMock).toHaveBeenCalledWith(err);
    expect(screen.getByText(/Terjadi gangguan/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Coba lagi/i }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /Ke Beranda/i }).getAttribute("href")).toBe("/");
  });

  it("src/app/(app)/error.tsx melapor ke Sentry, menampilkan pesan Indonesia, dan memanggil reset", () => {
    const reset = vi.fn();
    const err = new Error("galat-app");
    render(<AppError error={err} reset={reset} />);

    expect(captureExceptionMock).toHaveBeenCalledWith(err);
    expect(screen.getByText(/Terjadi gangguan/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Coba lagi/i }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /Ke Beranda/i }).getAttribute("href")).toBe("/");
  });

  it("src/app/global-error.tsx melapor ke Sentry, menampilkan pesan Indonesia, dan memanggil reset", () => {
    const reset = vi.fn();
    const err = new Error("galat-global");
    render(<GlobalError error={err} reset={reset} />);

    expect(captureExceptionMock).toHaveBeenCalledWith(err);
    expect(screen.getByText(/Terjadi gangguan/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Coba lagi/i }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /Ke Beranda/i }).getAttribute("href")).toBe("/");
  });
});
