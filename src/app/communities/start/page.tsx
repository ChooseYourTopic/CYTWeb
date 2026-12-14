"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LockedNotice } from "@/components/access/LockedNotice";
import { isGuestMode } from "@/lib/access";
import { formatPrice } from "@/components/community/CommunityCover";
import { parseJoinPrice } from "@/lib/communityPrice";
import {
  ApiError,
  cytapi,
  type CommunityPlan,
  type CommunityPlanId,
} from "@/lib/api";

// Shown when the plans endpoint is unreachable, so the picker never renders empty.
const FALLBACK_PLANS: CommunityPlan[] = [
  { id: "fun", name: "For Fun", price_cents: 899, interval: "month", max_courses: 3, staff_roles: false, analytics: false, link_topic: false },
  { id: "business", name: "For Business", price_cents: 5999, interval: "month", max_courses: null, staff_roles: true, analytics: true, link_topic: true },
];

const PLAN_COPY: Record<CommunityPlanId, { pitch: string; perks: string[]; soon?: string }> = {
  fun: {
    pitch: "A hobby, a fan club, a group of friends.",
    perks: [
      "Community feed, Calendar, Members, Leaderboard",
      "Classroom with up to 3 courses",
      "Public or private",
      "Members join free",
    ],
  },
  business: {
    pitch: "Teach, coach or support customers.",
    perks: [
      "Everything in For Fun",
      "Unlimited courses",
      "Add admins and moderators",
      "Member analytics",
      "Link a ChooseYourTopic topic's research to your Classroom",
      "Charge members a monthly price to join",
    ],
  },
};

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

type SlugState = { checking: boolean; available: boolean | null; reason: string | null };

const SLUG_REASONS: Record<string, string> = {
  taken: "That URL is taken.",
  reserved: "That URL is reserved.",
  too_short: "Use at least 3 letters or numbers.",
};

/**
 * Start a community: sign in → pick a plan → community details → pay (Stripe
 * Checkout). Signed-out visitors are sent to /signin and returned here.
 */
export default function StartCommunityPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  // Guest mode ("Continue as Guest"): plans are visible, creating one is locked.
  const [guest, setGuest] = useState(false);
  const [guestLock, setGuestLock] = useState(false);
  const [plans, setPlans] = useState<CommunityPlan[]>(FALLBACK_PLANS);
  // Payments are stubbed while billing isn't live: no card, the community opens at once.
  const [billingLive, setBillingLive] = useState(true);
  const [plan, setPlan] = useState<CommunityPlanId | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<SlugState>({ checking: false, available: null, reason: null });
  const [description, setDescription] = useState("");
  const [topic, setTopic] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [joinPrice, setJoinPrice] = useState("");
  const parsedJoinPrice = parseJoinPrice(joinPrice);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Gate on sign-in, read ?plan= / ?resume=, load the plan catalog.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("plan");
    if (wanted === "fun" || wanted === "business") setPlan(wanted);

    cytapi
      .me()
      .then(async () => {
        setAuthed(true);
        const resume = params.get("resume");
        if (resume) {
          try {
            const { checkout } = await cytapi.resumeCommunityCheckout(resume);
            window.location.href = checkout.url;
          } catch {
            setError("We couldn't reopen checkout for that community. Start again below.");
          }
        }
      })
      .catch(() => {
        setAuthed(false);
        if (isGuestMode()) {
          setGuest(true);
          setPlan(null);
          return;
        }
        const back = `/communities/start${window.location.search}`;
        window.location.href = `/signin?next=${encodeURIComponent(back)}`;
      });

    cytapi
      .communityPlans()
      .then((r) => {
        if (r.plans?.length) setPlans(r.plans);
        setBillingLive(r.billing_live !== false);
      })
      .catch(() => undefined);
  }, []);

  // Keep the URL slug following the name until the user edits it by hand.
  useEffect(() => {
    if (!slugTouched) setSlug(slugify(name));
  }, [name, slugTouched]);

  // Debounced availability check.
  useEffect(() => {
    const value = slugify(slug);
    if (value.length < 3) {
      setSlugState({ checking: false, available: value ? false : null, reason: value ? "too_short" : null });
      return;
    }
    setSlugState((s) => ({ ...s, checking: true }));
    const id = window.setTimeout(() => {
      cytapi
        .communitySlugAvailable(value)
        .then((r) => setSlugState({ checking: false, available: r.available, reason: r.reason }))
        .catch(() => setSlugState({ checking: false, available: null, reason: null }));
    }, 350);
    return () => window.clearTimeout(id);
  }, [slug]);

  const chosen = useMemo(() => plans.find((p) => p.id === plan) ?? null, [plans, plan]);
  const paidJoins = chosen?.paid_joins ?? chosen?.id === "business";
  const joinPriceCents = paidJoins ? parsedJoinPrice : 0;
  const canSubmit =
    !!chosen && name.trim().length >= 3 && joinPriceCents !== null && slugState.available === true && !slugState.checking && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen || !canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const { checkout } = await cytapi.createCommunity({
        plan: chosen.id,
        name: name.trim(),
        slug: slugify(slug),
        description: description.trim() || undefined,
        topic: topic.trim() || undefined,
        cover_url: coverUrl.trim() || undefined,
        visibility,
        join_price_cents: joinPriceCents ?? 0,
      });
      window.location.href = checkout.url;
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.status === 422) {
        setError(
          err.message.includes("slug")
            ? "That URL was just taken. Try another."
            : "Please check the details (a cover image must be an https:// link).",
        );
      } else if (err instanceof ApiError && err.status === 429) {
        setError("Too many tries in a row. Please wait a minute.");
      } else if (err instanceof ApiError && err.status === 401) {
        window.location.href = `/signin?next=${encodeURIComponent("/communities/start")}`;
      } else {
        setError("We couldn't start checkout just now. Your details are saved here; please try again.");
      }
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6 pb-16">
      <SiteHeader />

      {authed === null ? (
        <p className="mt-16 flex items-center justify-center gap-2 text-mut">
          <Loader2 className="animate-spin" size={16} aria-hidden /> Checking your account…
        </p>
      ) : authed === false && !guest ? (
        <p className="mt-16 text-center text-mut">Taking you to sign in…</p>
      ) : (
        <>
          <div className="mt-8 text-center">
            <p className="text-[12px] font-bold uppercase tracking-[2px] text-mut">
              Step {plan ? 2 : 1} of {billingLive ? 3 : 2}
            </p>
            <h1 className="mt-2 text-[34px] font-bold leading-tight tracking-[-0.8px]">
              {plan ? (
                <>
                  Set up your <span className="cyt-gradient-text">community</span>
                </>
              ) : (
                <>
                  Pick a <span className="cyt-gradient-text">plan</span>
                </>
              )}
            </h1>
            <p className="mt-2 text-mut">
              {plan
                ? "You can change all of this later in Settings."
                : billingLive
                  ? "One plan, one community. Members always join free. Cancel any time."
                  : "Free during beta: no card needed. Members always join free."}
            </p>
          </div>

          {error && (
            <p role="alert" className="mx-auto mt-5 max-w-xl rounded-xl border border-line bg-panel2 px-4 py-3 text-center text-[14px] text-warn">
              {error}
            </p>
          )}

          {guest &&
            (guestLock ? (
              <div className="mx-auto mt-6 max-w-xl">
                <LockedNotice feature="community_create" compact />
              </div>
            ) : (
              <p className="mx-auto mt-5 max-w-xl rounded-xl border border-line bg-panel2 px-4 py-3 text-center text-[13.5px] text-mut">
                You&apos;re browsing as a guest. Compare the plans here; sign in to start your community.
              </p>
            ))}

          {!plan || !chosen ? (
            <div className="mx-auto mt-8 grid max-w-3xl grid-cols-1 gap-5 md:grid-cols-2">
              {plans.map((p) => {
                const copy = PLAN_COPY[p.id];
                const featured = p.id === "business";
                return (
                  <div
                    key={p.id}
                    className={`flex flex-col rounded-[18px] border bg-panel p-6 ${featured ? "border-brand2" : "border-line"}`}
                  >
                    <h2 className="text-[20px] font-bold">{p.name}</h2>
                    <p className="mt-1 text-[14px] text-mut">{copy?.pitch}</p>
                    <p className="mt-4">
                      <span className="text-[34px] font-bold">{formatPrice(p.price_cents)}</span>
                      <span className="text-mut"> / {p.interval}</span>
                    </p>
                    <ul className="mt-4 flex-1 space-y-2 text-[14px]">
                      {copy?.perks.map((perk) => (
                        <li key={perk} className="flex items-start gap-2">
                          <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-good" />
                          {perk}
                        </li>
                      ))}
                      {copy?.soon && <li className="pl-6 text-[13px] text-dim">{copy.soon}</li>}
                    </ul>
                    <button
                      type="button"
                      onClick={() => (guest ? setGuestLock(true) : setPlan(p.id))}
                      className={`mt-6 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 py-3 text-[15px] font-bold ${
                        featured ? "cyt-gradient-bg text-bg" : "border border-line bg-panel2 text-ink hover:border-[#31384c]"
                      }`}
                    >
                      Choose {p.name}
                      <ArrowRight aria-hidden size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <form onSubmit={submit} className="mx-auto mt-8 max-w-xl rounded-[18px] border border-line bg-panel p-6">
              <div className="mb-5 flex items-center justify-between rounded-xl border border-line bg-panel2 px-4 py-3 text-[14px]">
                <span>
                  <b>{chosen.name}</b> · {formatPrice(chosen.price_cents)}/{chosen.interval}
                </span>
                <button type="button" onClick={() => setPlan(null)} className="inline-flex items-center gap-1 text-mut hover:text-ink">
                  <ArrowLeft aria-hidden size={14} /> Change plan
                </button>
              </div>

              <label htmlFor="c-name" className="mb-1 block text-[13px] font-semibold">Community name</label>
              <input id="c-name" required minLength={3} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="cyt-input mb-4" placeholder="e.g. Sourdough Starters" />

              <label htmlFor="c-slug" className="mb-1 block text-[13px] font-semibold">Web address</label>
              <div className="flex items-center rounded-xl border border-line bg-panel2 pl-3 text-[14px] focus-within:border-[#31384c]">
                <span className="shrink-0 text-dim">chooseyourtopic.com/c/</span>
                <input
                  id="c-slug"
                  required
                  maxLength={60}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                  aria-describedby="c-slug-status"
                  className="w-full bg-transparent px-1 py-2.5 text-ink outline-none"
                />
              </div>
              <p id="c-slug-status" aria-live="polite" className="mb-4 mt-1 min-h-[18px] text-[12.5px]">
                {slugState.checking ? (
                  <span className="text-dim">Checking…</span>
                ) : slugState.available ? (
                  <span className="text-good">Available</span>
                ) : slugState.reason ? (
                  <span className="text-warn">{SLUG_REASONS[slugState.reason] ?? "Not available."}</span>
                ) : null}
              </p>

              <label htmlFor="c-desc" className="mb-1 block text-[13px] font-semibold">
                Short description <span className="font-normal text-dim">(optional)</span>
              </label>
              <textarea id="c-desc" rows={3} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} className="cyt-input mb-4 resize-none" placeholder="Who it's for and what members get." />

              <label htmlFor="c-topic" className="mb-1 block text-[13px] font-semibold">
                Topic <span className="font-normal text-dim">(optional)</span>
              </label>
              <input id="c-topic" maxLength={240} value={topic} onChange={(e) => setTopic(e.target.value)} className="cyt-input mb-4" placeholder="e.g. Home baking" />

              <label htmlFor="c-cover" className="mb-1 block text-[13px] font-semibold">
                Cover image link <span className="font-normal text-dim">(optional, https://)</span>
              </label>
              <input id="c-cover" type="url" maxLength={500} value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} className="cyt-input mb-4" placeholder="https://…" />

              {paidJoins && (
                <>
                  <label htmlFor="c-price" className="mb-1 block text-[13px] font-semibold">
                    Price for members to join <span className="font-normal text-dim">(USD per month, blank = free)</span>
                  </label>
                  <input id="c-price" inputMode="decimal" maxLength={7} value={joinPrice} onChange={(e) => setJoinPrice(e.target.value)} className="cyt-input mb-1" placeholder="Free" aria-invalid={joinPriceCents === null} />
                  <p className={`mb-4 text-[12px] ${joinPriceCents === null ? "text-warn" : "text-dim"}`}>
                    {joinPriceCents === null
                      ? "Use a price between $1 and $999, or leave it blank for free."
                      : "Members pay this when they find your community and join. You can change it later in About."}
                  </p>
                </>
              )}

              <fieldset className="mb-6">
                <legend className="mb-2 text-[13px] font-semibold">Who can see it?</legend>
                {(["public", "private"] as const).map((v) => (
                  <label key={v} className="mb-2 flex cursor-pointer items-start gap-2 text-[14px]">
                    <input type="radio" name="visibility" value={v} checked={visibility === v} onChange={() => setVisibility(v)} className="mt-1" />
                    <span>
                      <b className="capitalize">{v}</b>
                      <span className="block text-[13px] text-mut">
                        {v === "public"
                          ? "Anyone can read it and it's listed on Browse communities."
                          : "Only members see posts, courses and events. Not listed."}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <button
                type="submit"
                disabled={!canSubmit}
                className="cyt-gradient-bg inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy
                  ? billingLive
                    ? "Opening checkout…"
                    : "Creating your community…"
                  : billingLive
                    ? `Continue to payment · ${formatPrice(chosen.price_cents)}/${chosen.interval}`
                    : "Create community · free during beta"}
              </button>
              <p className="mt-3 text-center text-[12.5px] text-dim">
                {billingLive
                  ? "Step 3 is secure checkout with Stripe. Your community goes live as soon as payment clears."
                  : `Free during beta. Billing (${formatPrice(chosen.price_cents)}/${chosen.interval}) starts later, and you'll confirm payment yourself before any charge.`}
              </p>
            </form>
          )}

          <p className="mt-8 text-center text-[13px] text-dim">
            Just looking? <Link href="/communities" className="text-mut hover:text-ink">Browse communities</Link>
          </p>
        </>
      )}
    </main>
  );
}
