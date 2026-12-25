"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Garis progres tipis 2px di tepi atas layar saat berpindah rute internal Next.js. */
export function BilahNavigasi() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const kunciRute = `${pathname}?${searchParams.toString()}`;

  const [tampil, setTampil] = useState(false);
  const [persen, setPersen] = useState(0);
  const [prevKunciRute, setPrevKunciRute] = useState(kunciRute);
  const timerMaju = useRef<number | null>(null);
  const timerSelesai = useRef<number | null>(null);

  if (prevKunciRute !== kunciRute) {
    setPrevKunciRute(kunciRute);
    if (tampil) setPersen(100);
  }

  const bersihkanTimer = () => {
    if (timerMaju.current) {
      window.clearInterval(timerMaju.current);
      timerMaju.current = null;
    }
    if (timerSelesai.current) {
      window.clearTimeout(timerSelesai.current);
      timerSelesai.current = null;
    }
  };

  // Selesaikan bilah progres ketika rute tujuan selesai dirender.
  useEffect(() => {
    if (!tampil || persen < 100) return;
    bersihkanTimer();
    timerSelesai.current = window.setTimeout(() => {
      setTampil(false);
      setPersen(0);
    }, 220);
  }, [tampil, persen]);

  // Dengarkan klik tautan internal pada fase bubble (menghormati PenjagaPerubahan di fase capture).
  useEffect(() => {
    const onKlik = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute("download")) return;
      const target = anchor.getAttribute("target");
      if (target && target !== "_self") return;
      const rawHref = anchor.getAttribute("href") ?? "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (`${url.pathname}${url.search}` === `${window.location.pathname}${window.location.search}`) return;

      bersihkanTimer();
      setTampil(true);
      setPersen(18);
      timerMaju.current = window.setInterval(() => {
        setPersen((p) => (p < 85 ? p + Math.max(1.5, (85 - p) * 0.14) : p));
      }, 150);
      // Pengaman agar bilah tidak tertinggal bila navigasi dibatalkan oleh Next.js.
      timerSelesai.current = window.setTimeout(() => {
        bersihkanTimer();
        setTampil(false);
        setPersen(0);
      }, 8000);
    };

    document.addEventListener("click", onKlik, false);
    return () => {
      document.removeEventListener("click", onKlik, false);
      bersihkanTimer();
    };
  }, []);

  if (!tampil) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2.5px] bg-transparent"
    >
      <div
        className="h-full bg-blue-600 shadow-[0_0_8px_rgba(31,116,201,0.45)] motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out"
        style={{ width: `${persen}%` }}
      />
    </div>
  );
}
