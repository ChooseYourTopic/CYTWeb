"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";
import { cytapi } from "@/lib/api";
import { ThemeSwitch } from "./ThemeSwitch";

/**
 * Site-wide header, two tiers like LeadInterlink's (Dec 9 2026): a thin dark
 * strip on top (secondary pages + account links) over the main bar (logo,
 * primary page links, one call to action). It runs edge to edge and sticks to
 * the top while scrolling, even though pages render it inside their centered
 * <main>. On phones the page links fold into a Menu button.
 *
 * The strip also holds the light/dark switch (see lib/theme.ts).
 *
 * Signed out: strip ends in "Sign in"; CTA "Start free" opens account creation.
 * Signed in: strip ends in Settings (+ Admin for staff); CTA "Open dashboard",
 * and the logo returns to the dashboard.
 */

type NavLink = { href: string; label: string };

// Main bar: the product's primary pages (LI: Plans · Roadmap · What's new · Blog).
const PRIMARY: NavLink[] = [
  { href: "/start", label: "How it works" },
  { href: "/communities", label: "Communities" },
  { href: "/pricing", label: "Pricing" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/releases", label: "What's new" },
];

// Top strip: secondary pages that used to sit in the single-row header.
const SECONDARY: NavLink[] = [
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/partners", label: "Partners" },
  { href: "/integrations", label: "Integrations" },
  { href: "/support", label: "Support" },
];

export function SiteHeader() {
  // null = unknown (don't flash the wrong nav, e.g. "Sign in" on the dashboard).
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [staff, setStaff] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    let cancelled = false;
    cytapi
      .me()
      .then((me) => {
        if (!cancelled) {
          setAuthed(true);
          setStaff(Boolean(me?.is_staff));
        }
      })
      .catch(() => {
        if (!cancelled) setAuthed(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Close the phone menu after navigating.
  useEffect(() => setMenuOpen(false), [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const account: NavLink[] =
    authed === null
      ? []
      : authed
        ? [{ href: "/settings", label: "Settings" }, ...(staff ? [{ href: "/admin", label: "Admin" }] : [])]
        : [{ href: "/signin", label: "Sign in" }];

  const cta: NavLink | null =
    authed === null
      ? null
      : authed
        ? { href: "/dashboard", label: "Open dashboard" }
        : { href: "/signin?mode=register", label: "Start free" };

  return (
    <header className="cyt-site-header sticky top-0 z-40 mb-4">
      {/* Top strip */}
      <div className="cyt-header-top">
        <div className="mx-auto flex h-10 max-w-[1180px] items-center justify-end gap-4 px-6 text-[13px]">
          <ThemeSwitch />
          <nav aria-label="More pages" className="hidden items-center gap-4 sm:flex">
            {SECONDARY.map((l) => (
              <Link key={l.href} href={l.href} className="cyt-strip-link" aria-current={isActive(l.href) ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>
          {account.length > 0 && <span className="hidden h-4 w-px bg-white/20 sm:block" aria-hidden />}
          {account.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`cyt-strip-link font-semibold ${l.href === "/admin" ? "!text-brand" : ""}`}
              aria-current={isActive(l.href) ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Main bar */}
      <div className="cyt-header-main">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-6">
          <Link
            href={authed ? "/dashboard" : "/"}
            className="flex items-center gap-3 text-[19px] font-bold tracking-tight"
            aria-label={`${BRAND.APP_NAME} home`}
          >
            <div className="cyt-gradient-bg grid h-[30px] w-[30px] place-items-center rounded-[9px] font-extrabold text-bg">
              {BRAND.MARK}
            </div>
            {BRAND.APP_NAME}
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            {PRIMARY.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`cyt-nav-link hidden md:inline-flex ${isActive(l.href) ? "is-active" : ""}`}
              >
                {l.label}
              </Link>
            ))}
            {cta && (
              <Link
                href={cta.href}
                className="cyt-gradient-bg ml-2 whitespace-nowrap rounded-lg px-4 py-2 text-[13.5px] font-bold text-bg transition hover:brightness-110"
              >
                {cta.label}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="cyt-mobile-menu"
              className="ml-1 rounded-lg border border-line px-3 py-2 text-[13px] font-semibold text-mut hover:text-ink md:hidden"
            >
              Menu
            </button>
          </nav>
        </div>

        {menuOpen && (
          <nav id="cyt-mobile-menu" aria-label="Menu" className="border-t border-line md:hidden">
            <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-1 px-6 py-3 text-[14px]">
              {[...PRIMARY, ...SECONDARY, ...account].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={`cyt-nav-link ${isActive(l.href) ? "is-active" : ""}`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
