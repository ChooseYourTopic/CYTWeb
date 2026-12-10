"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";
import { cytapi } from "@/lib/api";
import { exitGuestMode, isGuestMode } from "@/lib/access";
import { ThemeSwitch } from "./ThemeSwitch";
import { HeaderSearch } from "./HeaderSearch";

/**
 * Site-wide header, two tiers like LeadInterlink's (Dec 9 2026), on every page:
 * - Top strip: logo on the left; on the right the light/dark switch (lib/theme.ts),
 *   secondary pages, account links (Settings, Admin for staff) and the call to
 *   action ("Open dashboard" signed in, "Sign in" + "Start free" signed out).
 * - Main bar: primary page links on the left, quick topic search on the right.
 * It runs edge to edge and sticks to the top while scrolling, even though pages
 * render it inside their centered <main>. On phones the page links fold into a
 * Menu button next to the search box.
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
  const [guest, setGuest] = useState(false);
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
        if (!cancelled) {
          setAuthed(false);
          setGuest(isGuestMode());
        }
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
      {/* Top strip: logo on the left; theme, secondary pages, account links and the call to action on the right */}
      <div className="cyt-header-top">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-4 px-6 text-[13px]">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-[17px] font-bold tracking-tight text-white"
            aria-label={`${BRAND.APP_NAME} home`}
          >
            <span className="cyt-gradient-bg grid h-[28px] w-[28px] place-items-center rounded-[8px] text-[14px] font-extrabold text-bg">
              {BRAND.MARK}
            </span>
            <span className="hidden sm:inline">{BRAND.APP_NAME}</span>
          </Link>

          <div className="flex items-center gap-4">
            <ThemeSwitch />
            <nav aria-label="More pages" className="hidden items-center gap-4 lg:flex">
              {SECONDARY.map((l) => (
                <Link key={l.href} href={l.href} className="cyt-strip-link" aria-current={isActive(l.href) ? "page" : undefined}>
                  {l.label}
                </Link>
              ))}
            </nav>
            {account.length > 0 && <span className="hidden h-4 w-px bg-white/20 lg:block" aria-hidden />}
            {account.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`cyt-strip-link hidden font-semibold sm:inline ${l.href === "/admin" ? "!text-brand" : ""}`}
                aria-current={isActive(l.href) ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
            {guest && (
              <span className="hidden items-center gap-2 sm:inline-flex">
                <span className="rounded-full border border-white/25 px-2 py-0.5 text-[11.5px] font-semibold text-white/80">Guest</span>
                <button
                  type="button"
                  onClick={() => {
                    exitGuestMode();
                    window.location.href = "/";
                  }}
                  className="cyt-strip-link text-[12.5px]"
                >
                  Exit guest
                </button>
              </span>
            )}
            {cta && (
              <Link
                href={cta.href}
                className="cyt-gradient-bg whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[13px] font-bold text-bg transition hover:brightness-110"
              >
                {cta.label}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main bar: primary pages on the left, quick topic search on the right */}
      <div className="cyt-header-main">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-4 px-6">
          <nav aria-label="Main" className="-ml-3 hidden items-center gap-1 md:flex">
            {PRIMARY.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`cyt-nav-link inline-flex ${isActive(l.href) ? "is-active" : ""}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <HeaderSearch authed={authed} />
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="cyt-mobile-menu"
              className="shrink-0 rounded-lg border border-line px-3 py-2 text-[13px] font-semibold text-mut hover:text-ink md:hidden"
            >
              Menu
            </button>
          </div>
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
