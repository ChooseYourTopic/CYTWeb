"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  LayoutDashboard,
  LifeBuoy,
  Users,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi, type DefaultRole, type SignInResult, type SmsAccountChoice } from "@/lib/api";
import { oauthErrorMessage, oauthRefusal, SUSPENDED, type GoogleIntent } from "@/lib/oauth";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { TwoFactorPrompt } from "@/components/auth/TwoFactorPrompt";

/**
 * Country dialing codes for the sign-in selector. Kept short and NANP-first
 * (the primary audience) with common internationals; "+" always yields E.164.
 */
const COUNTRY_CODES: { code: string; label: string; flag: string }[] = [
  { code: "+1", label: "US/Canada", flag: "🇺🇸" },
  { code: "+44", label: "UK", flag: "🇬🇧" },
  { code: "+61", label: "Australia", flag: "🇦🇺" },
  { code: "+52", label: "Mexico", flag: "🇲🇽" },
  { code: "+91", label: "India", flag: "🇮🇳" },
  { code: "+49", label: "Germany", flag: "🇩🇪" },
  { code: "+33", label: "France", flag: "🇫🇷" },
  { code: "+81", label: "Japan", flag: "🇯🇵" },
  { code: "+55", label: "Brazil", flag: "🇧🇷" },
  { code: "+63", label: "Philippines", flag: "🇵🇭" },
];

/**
 * Combine a selected dialing code with the national digits into E.164. If the
 * user typed their own "+…" we trust that verbatim and ignore the selector.
 */
function toE164(dialCode: string, raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("+")) return "+" + trimmed.replace(/\D/g, "");
  const national = trimmed.replace(/\D/g, "");
  return dialCode + national;
}
function isValidPhone(e164: string): boolean {
  const d = e164.replace(/\D/g, "");
  return d.length >= 8 && d.length <= 15;
}

/**
 * A "door" an account can enter after signing in. One account can hold several
 * roles at once (a support agent who also runs their own topics; an admin who is
 * all three), so a login can offer more than one destination.
 */
type RoleOption = {
  key: DefaultRole;
  label: string;
  desc: string;
  href: string;
  Icon: typeof ShieldCheck;
};

/**
 * Derive the role doors for an account from its /me flags. Every account is a
 * user (their own topics); `is_support` adds the support desk and `is_admin` adds
 * the admin portal. Order: user → support → admin. When only one door exists the
 * caller routes straight there; two or more triggers the chooser.
 */
function rolesFor(me: { is_admin?: boolean; is_support?: boolean }): RoleOption[] {
  const opts: RoleOption[] = [
    {
      key: "user",
      label: "Home",
      desc: "Start on the home page. Your dashboard is one click away.",
      href: "/",
      Icon: LayoutDashboard,
    },
  ];
  if (me.is_support) {
    opts.push({
      key: "support",
      label: "Support desk",
      desc: "Work the support queue and help other users.",
      href: "/admin?tab=support",
      Icon: LifeBuoy,
    });
  }
  if (me.is_admin) {
    opts.push({
      key: "admin",
      label: "Admin portal",
      desc: "The full operator console — users, companies, activity.",
      href: "/admin?tab=overview",
      Icon: ShieldCheck,
    });
  }
  return opts;
}

/**
 * `?next=` from the URL, only when it is a same-site path ("/x", never "//host" or a
 * full URL), so a crafted link can't bounce a fresh sign-in to another site.
 */
function safeNext(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** The three doors, in VenueTool's order. `?mode=` in the URL opens a specific one. */
type Tab = "signin" | "register" | "phone";
const TABS: { key: Tab; label: string }[] = [
  { key: "signin", label: "Sign in" },
  { key: "register", label: "Create account" },
  { key: "phone", label: "Phone" },
];
/** The tab /signin opens on. */
const DEFAULT_TAB: Tab = "signin";

/**
 * One card, three tabs (VenueTool's flow): Sign in and Create account offer Google, then email
 * + password; Phone is the SMS code:
 *   1) enter mobile number → POST /auth/sms/request → code texted
 *   2) enter the 6-digit code → POST /auth/sms/verify → session
 *   3) only if the number is on several accounts: pick one → POST /auth/sms/choose
 * Fail-soft: if the backend auth isn't live yet, the flow still advances so it
 * can be reviewed end-to-end against the live UI.
 */
function isSuspended(e: unknown): boolean {
  return oauthRefusal(e).error === "account_suspended";
}

/** Reports the URL's query now and whenever a link changes it on this same page. */
function OnQuery({ run }: { run: (q: URLSearchParams) => void }) {
  const query = useSearchParams();
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => latest.current(new URLSearchParams(query.toString())), [query]);
  return null;
}

export default function SignInPage() {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [dialCode, setDialCode] = useState("+1");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(DEFAULT_TAB);
  const registering = tab === "register";
  // "Sign in" with a Google account nobody uses here: say which one, and let them choose.
  const [googleNoAccount, setGoogleNoAccount] = useState<{ email: string; idToken: string } | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  // Multi-role chooser: after login we read the account's roles and, when it holds
  // more than one, prompt which view to enter. A single-role account routes straight.
  const [roleOptions, setRoleOptions] = useState<RoleOption[] | null>(null);
  const [rememberRole, setRememberRole] = useState(false);
  // The first step checked out, but the account has an authenticator: ask for its code.
  const [needsCode, setNeedsCode] = useState(false);
  // A number can be on several accounts: after the code checks out, pick one.
  const [accountChoices, setAccountChoices] = useState<SmsAccountChoice[] | null>(null);

  // "Start free" in the site header links here with ?mode=register, also from this very page.
  function readQuery(q: URLSearchParams) {
    if (q.get("error") === "account_suspended") setError(SUSPENDED);
    // An emailed sign-in link lands here when the account still owes its authenticator code.
    if (q.get("step") === "2fa") setNeedsCode(true);
    const mode = q.get("mode");
    const wanted = TABS.find((t) => t.key === mode);
    if (wanted) setTab(wanted.key);
  }

  function chooseTab(next: Tab) {
    setTab(next);
    setError(null);
    setGoogleNoAccount(null);
  }

  // Every door ends here: the authenticator code first if the account has one, then on.
  async function finishSignIn(res: SignInResult) {
    if (res.two_factor_required) {
      setAccountChoices(null);
      setNeedsCode(true);
      setBusy(false);
      return;
    }
    await afterAuth();
  }

  // After any successful sign-in, read the account's roles. More than one door →
  // show the chooser; exactly one → go straight there. Signed-in users land on the home page.
  async function afterAuth() {
    // Came from a flow that needs sign-in (e.g. /communities/start)? Go back there.
    const next = safeNext();
    if (next) {
      window.location.href = next;
      return;
    }
    try {
      const me = await cytapi.me();
      const options = rolesFor(me);
      const preferred = options.find((o) => o.key === me.preferences?.default_role);
      if (preferred && options.length > 1) {
        enterRole(preferred);
        return;
      }
      if (options.length > 1) {
        setNeedsCode(false);
        setRoleOptions(options);
        setBusy(false);
        return;
      }
      enterRole(options[0]);
    } catch {
      window.location.href = "/";
    }
  }

  // Enter a chosen role: remember it (so the app can reflect the active view and
  // offer a later "switch role") and navigate to that door.
  async function chooseRole(opt: RoleOption) {
    if (rememberRole) {
      // Not worth blocking the sign-in over: they just get asked again next time.
      await cytapi.updatePreferences({ default_role: opt.key }).catch((e) => console.warn("Role not remembered", e));
    }
    enterRole(opt);
  }

  function enterRole(opt: RoleOption) {
    try {
      window.localStorage.setItem("cyt_active_role", opt.key);
    } catch {
      /* non-fatal — routing still works without the persisted hint */
    }
    window.location.href = opt.href;
  }

  // "Sign in" never quietly creates an account; only "Create account" (or the explicit
  // button in the notice) sends intent=signup.
  async function googleSignIn(idToken: string, intent: GoogleIntent) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setGoogleNoAccount(null);
    try {
      await finishSignIn(await cytapi.auth.google(idToken, intent));
    } catch (e) {
      const { error: code, email } = oauthRefusal(e);
      if (code === "account_not_found") setGoogleNoAccount({ email: email ?? "this Google account", idToken });
      else setError(oauthErrorMessage(code));
      setBusy(false);
    }
  }

  async function passwordSignIn() {
    if (busy) return;
    if (!identifier.trim() || !password) {
      setError("Enter your email or nickname and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await finishSignIn(await cytapi.auth.passwordLogin(identifier.trim(), password));
    } catch (e) {
      setError(
        isSuspended(e)
          ? SUSPENDED
          : e instanceof ApiError && e.status === 401
          ? "Wrong email/nickname or password."
          : "We couldn't sign you in right now. Please try again shortly.",
      );
      setBusy(false);
    }
  }

  async function registerAccount() {
    if (busy) return;
    if (!identifier.trim() || password.length < 8) {
      setError("Enter an email and a password of at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await cytapi.auth.register({
        email: identifier.trim(),
        password,
        nickname: nickname.trim() || undefined,
      });
      await afterAuth();
    } catch {
      setError("Couldn't create the account — that email may already be in use.");
      setBusy(false);
    }
  }

  async function sendCode() {
    const value = toE164(dialCode, phone);
    if (busy) return;
    if (!isValidPhone(value)) {
      setError("Enter a valid mobile number for the selected country.");
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await cytapi.auth.requestSmsCode(value);
      if (res && res.sent === false) {
        setError("We couldn't send the text right now. Check the number or try again shortly.");
        setBusy(false);
        return;
      }
      setNote("We texted a 6-digit code to your phone.");
      setStep("code");
    } catch {
      setError("We couldn't send the text right now. Please try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (busy) return;
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await cytapi.auth.verifySmsCode(toE164(dialCode, phone), code);
      if (res?.choose_account && res.accounts?.length) {
        setAccountChoices(res.accounts);
        return;
      }
      setNote("Verified. Signing you in…");
      await finishSignIn(res);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      setError(
        isSuspended(e)
          ? SUSPENDED
          : status === 401
            ? "That code didn't match. Check it and try again."
            : status === 429
              ? "Too many wrong codes. Wait a few minutes, then send a new one."
              : "We couldn't check the code right now. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function chooseAccount(id: number) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await finishSignIn(await cytapi.auth.chooseSmsAccount(id));
    } catch (e) {
      if (isSuspended(e)) {
        setError(SUSPENDED);
        setBusy(false);
        return;
      }
      // The verified code expired (10 minutes) or the list changed: start over.
      setAccountChoices(null);
      setStep("code");
      setCode("");
      setError("That sign-in timed out. Send a new code and try again.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      {/* Only this needs the boundary, so the page itself stays prerendered. */}
      <Suspense>
        <OnQuery run={readQuery} />
      </Suspense>
      <SiteHeader />

      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 shadow-[0_20px_60px_-30px_#000]">
          {roleOptions ? (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <ShieldCheck size={20} className="text-brand" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">
                Welcome back
              </h1>
              <p className="mt-2 text-[14px] text-mut">
                This account has more than one role. Which view are you here for?
              </p>
              <div className="mt-6 space-y-3">
                {roleOptions.map((opt, i) => (
                  <button
                    key={opt.key}
                    onClick={() => chooseRole(opt)}
                    className={
                      i === 0
                        ? "flex w-full items-center justify-between rounded-xl border border-line bg-panel2 px-5 py-4 text-left transition-colors hover:border-[#31384c]"
                        : "cyt-gradient-bg flex w-full items-center justify-between rounded-xl px-5 py-4 text-left text-bg"
                    }
                  >
                    <span className="flex items-center gap-3">
                      <opt.Icon
                        size={20}
                        className={i === 0 ? "shrink-0 text-brand" : "shrink-0"}
                      />
                      <span>
                        <span
                          className={`block text-[15px] font-bold ${i === 0 ? "text-ink" : ""}`}
                        >
                          {opt.label}
                        </span>
                        <span
                          className={`block text-[12.5px] ${i === 0 ? "text-mut" : "opacity-80"}`}
                        >
                          {opt.desc}
                        </span>
                      </span>
                    </span>
                    <ArrowRight size={18} className={i === 0 ? "text-mut" : ""} />
                  </button>
                ))}
              </div>
              <label className="mt-4 flex items-center gap-2 text-[13px] text-mut">
                <input type="checkbox" checked={rememberRole} onChange={(e) => setRememberRole(e.target.checked)} />
                Open this one every time. You can change it in Settings.
              </label>
            </>
          ) : needsCode ? (
            <TwoFactorPrompt
              onVerified={afterAuth}
              onRestart={(reason) => {
                setNeedsCode(false);
                setStep("phone");
                setCode("");
                setPassword("");
                setError(reason);
              }}
            />
          ) : accountChoices ? (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <Users size={20} className="text-brand" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">
                Choose an account
              </h1>
              <p className="mt-2 text-[14px] text-mut">
                <span className="text-ink">{toE164(dialCode, phone)}</span> is on more
                than one account. Which one do you want to open?
              </p>
              <div className="mt-6 space-y-3">
                {accountChoices.map((acct) => (
                  <button
                    key={acct.id}
                    onClick={() => chooseAccount(acct.id)}
                    disabled={busy}
                    className="flex w-full items-center justify-between rounded-xl border border-line bg-panel2 px-5 py-4 text-left transition-colors hover:border-[#31384c] disabled:opacity-60"
                  >
                    <span>
                      <span className="block text-[15px] font-bold text-ink">
                        {acct.display_name || "Unnamed account"}
                      </span>
                      <span className="block text-[12.5px] text-mut">
                        {[acct.email, acct.account_number && `Account ${acct.account_number}`]
                          .filter(Boolean)
                          .join(" · ") || "No email on file"}
                      </span>
                    </span>
                    <ArrowRight size={18} className="text-mut" />
                  </button>
                ))}
              </div>
              {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
            </>
          ) : tab !== "phone" ? (
            <>
              <h1 className="sr-only">{registering ? "Create account" : "Sign in"}</h1>
              <SignInTabs active={tab} onSelect={chooseTab} />

              <GoogleButton
                divider
                text={registering ? "signup_with" : "signin_with"}
                onCredential={(t) => googleSignIn(t, registering ? "signup" : "signin")}
              />
              {googleNoAccount && (
                <div role="alert" className="mt-5 rounded-xl border border-line bg-panel2 p-4 text-[13.5px] text-mut">
                  <p>
                    No ChooseYourTopic account uses{" "}
                    <strong className="break-all text-ink">{googleNoAccount.email}</strong> yet. If you signed up
                    with a different Google account, choose that one. If you signed up with your phone, use the
                    Phone tab, then link Google in Settings.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => googleSignIn(googleNoAccount.idToken, "signup")}
                      className="cyt-gradient-bg rounded-xl px-4 py-2 text-[13.5px] font-bold text-bg disabled:opacity-60"
                    >
                      Create a new account
                    </button>
                    <button
                      type="button"
                      onClick={() => setGoogleNoAccount(null)}
                      className="rounded-xl border border-line px-4 py-2 text-[13.5px] font-semibold text-ink"
                    >
                      Choose another Google account
                    </button>
                  </div>
                </div>
              )}

              <label className="mt-6 block text-[12px] uppercase tracking-wider text-dim">
                {registering ? "Email" : "Email or nickname"}
              </label>
              <input
                type={registering ? "email" : "text"}
                autoComplete={registering ? "email" : "username"}
                className="mt-2 w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-dim focus:border-[#31384c]"
                placeholder={registering ? "you@example.com" : "you@example.com or nickname"}
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setError(null);
                }}
              />

              {registering && (
                <>
                  <label className="mt-4 block text-[12px] uppercase tracking-wider text-dim">
                    Nickname (optional)
                  </label>
                  <input
                    type="text"
                    className="mt-2 w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-dim focus:border-[#31384c]"
                    placeholder="a name to go by"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                  />
                </>
              )}

              <div className="mt-4 flex items-baseline justify-between">
                <label className="block text-[12px] uppercase tracking-wider text-dim">
                  Password
                </label>
                {!registering && (
                  <Link
                    href={
                      identifier.includes("@")
                        ? `/forgot-password?email=${encodeURIComponent(identifier.trim())}`
                        : "/forgot-password"
                    }
                    className="text-[12.5px] text-brand hover:underline"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative mt-2">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={registering ? "new-password" : "current-password"}
                  className="w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 pr-12 text-[15px] text-ink outline-none placeholder:text-dim focus:border-[#31384c]"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      registering ? registerAccount() : passwordSignIn();
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center text-dim transition-colors hover:text-ink"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}

              <button
                onClick={registering ? registerAccount : passwordSignIn}
                disabled={busy}
                className="cyt-gradient-bg mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy ? "Working…" : registering ? "Create account" : "Sign in"}
                {!busy && <ArrowRight size={16} strokeWidth={2.5} />}
              </button>
            </>
          ) : step === "phone" ? (
            <>
              <h1 className="sr-only">Sign in with your phone</h1>
              <SignInTabs active={tab} onSelect={chooseTab} />

              <label
                htmlFor="phone"
                className="mt-6 block text-[12px] uppercase tracking-wider text-dim"
              >
                Mobile number
              </label>
              <div className="mt-2 flex gap-2">
                <select
                  aria-label="Country code"
                  className="rounded-xl border border-line bg-panel2 px-3 py-3.5 text-[15px] text-ink outline-none focus:border-[#31384c]"
                  value={dialCode}
                  onChange={(e) => setDialCode(e.target.value)}
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.code}
                    </option>
                  ))}
                </select>
                <input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  autoFocus
                  className="w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-dim focus:border-[#31384c]"
                  placeholder="(555) 123-4567"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendCode();
                  }}
                />
              </div>
              {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}

              <button
                onClick={sendCode}
                disabled={busy}
                className="cyt-gradient-bg mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy ? "Sending…" : "Text me a code"}
                {!busy && <ArrowRight size={16} strokeWidth={2.5} />}
              </button>

              <p className="mt-4 text-center text-[12.5px] text-dim">
                We&apos;ll text you a one-time code, no password needed. New here? The same code
                creates your account. Message &amp; data rates may apply.
              </p>
            </>
          ) : (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <ShieldCheck size={20} className="text-good" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">
                Enter your code
              </h1>
              <p className="mt-2 text-[14px] text-mut">
                {note ?? "We texted a 6-digit code to"}{" "}
                <span className="text-ink">{toE164(dialCode, phone)}</span>.
              </p>

              <label
                htmlFor="code"
                className="mt-6 block text-[12px] uppercase tracking-wider text-dim"
              >
                6-digit code
              </label>
              <input
                id="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                className="mt-2 w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-center text-[24px] font-semibold tracking-[0.5em] text-ink outline-none placeholder:tracking-normal placeholder:text-dim focus:border-[#31384c]"
                placeholder="••••••"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") verify();
                }}
              />
              {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}

              <button
                onClick={verify}
                disabled={busy}
                className="cyt-gradient-bg mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy ? "Verifying…" : "Verify & sign in"}
                {!busy && <ArrowRight size={16} strokeWidth={2.5} />}
              </button>

              <div className="mt-4 flex items-center justify-between text-[13px]">
                <button
                  onClick={() => {
                    setStep("phone");
                    setCode("");
                    setError(null);
                    setNote(null);
                  }}
                  className="text-mut transition-colors hover:text-ink"
                >
                  ← Change number
                </button>
                <button
                  onClick={sendCode}
                  disabled={busy}
                  className="text-brand hover:underline disabled:opacity-60"
                >
                  Resend code
                </button>
              </div>
            </>
          )}
        </div>

        <p className="mx-auto mt-5 max-w-md text-center text-[12px] text-dim">
          By continuing you agree to the ChooseYourTopic Terms and Privacy
          Policy, and to receive a verification text.
        </p>
        <p className="mt-3 text-center text-[13px]">
          <Link href="/" className="text-mut transition-colors hover:text-ink">
            ← Back to home
          </Link>
        </p>
      </section>
    </main>
  );
}

/** Equal-width tabs at the top of the card, the active one filled with the brand colour. */
function SignInTabs({ active, onSelect }: { active: Tab; onSelect: (t: Tab) => void }) {
  return (
    <div role="tablist" aria-label="Ways to sign in" className="grid grid-cols-3 gap-2">
      {TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={t.key === active}
          onClick={() => onSelect(t.key)}
          className={
            t.key === active
              ? "cyt-gradient-bg rounded-xl px-2 py-2.5 text-[13.5px] font-bold text-bg"
              : "rounded-xl border border-line bg-panel2 px-2 py-2.5 text-[13.5px] font-semibold text-mut transition-colors hover:text-ink"
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
