// Licensing gate for the whole portal, in ONE place.
//
// Tiers, lowest to highest. "guest" is a visitor who chose "Continue as Guest":
// no account, read-only public data. The other four are the existing license types
// (standard | expert | support | admin). A feature opens for its minimum tier and
// every tier above it.
//
// This is the UI half. The API enforces the same lines on its own: a guest has no
// session, so every write and every private read answers 401/404 there regardless
// of what this file says.

import type { MeProfile } from "./api";

export const TIERS = ["guest", "standard", "expert", "support", "admin"] as const;
export type Tier = (typeof TIERS)[number];

/** Feature → the lowest tier that may use it. Change gating here, nowhere else. */
export const FEATURE_MIN_TIER = {
  // Public, read-only: open to guests.
  home: "guest",
  communities_browse: "guest",
  community_about: "guest",
  pricing: "guest",
  roadmap: "guest",
  releases: "guest",
  how_it_works: "guest",
  // Starting a topic from the home page works signed out today (the API's
  // onboarding/topic accepts anonymous visitors), so guests keep it. Set this to
  // "standard" to require an account.
  start_topic: "guest",

  // Need a free account (standard license).
  community_content: "standard", // posts, classroom, calendar, members, leaderboard tabs
  community_join: "standard",
  community_post: "standard",
  community_create: "standard",
  leaderboard: "standard",
  partners: "standard",
  dashboard: "standard",
  settings: "standard",
  billing: "standard",

  // Licensed tiers.
  expert_view: "expert",
  support_desk: "support",
  admin_portal: "admin",
} as const satisfies Record<string, Tier>;

export type Feature = keyof typeof FEATURE_MIN_TIER;

/** Plain-language names used on lock prompts. */
export const FEATURE_LABEL: Record<Feature, string> = {
  home: "Home",
  communities_browse: "Communities",
  community_about: "Community details",
  pricing: "Pricing",
  roadmap: "Roadmap",
  releases: "What's new",
  how_it_works: "How it works",
  start_topic: "Starting a topic",
  community_content: "Community posts, courses and events",
  community_join: "Joining a community",
  community_post: "Posting in a community",
  community_create: "Starting a community",
  leaderboard: "The leaderboard",
  partners: "Partners",
  dashboard: "Your dashboard",
  settings: "Settings",
  billing: "Billing",
  expert_view: "The Expert view",
  support_desk: "The support desk",
  admin_portal: "The admin portal",
};

export function tierRank(tier: Tier): number {
  return TIERS.indexOf(tier);
}

export function minTier(feature: Feature): Tier {
  return FEATURE_MIN_TIER[feature];
}

export function can(tier: Tier, feature: Feature): boolean {
  return tierRank(tier) >= tierRank(minTier(feature));
}

/** The viewer's tier: no profile = guest; staff flags win over the license type. */
export function tierOf(me: Pick<MeProfile, "is_admin" | "is_support" | "license"> | null | undefined): Tier {
  if (!me) return "guest";
  if (me.is_admin) return "admin";
  if (me.is_support) return "support";
  const type = String(me.license?.type ?? "standard").toLowerCase();
  if (type === "admin" || type === "support" || type === "expert") return type;
  return "standard";
}

/* ------------------------------ guest mode ------------------------------ */

const GUEST_KEY = "cyt_guest";

export function isGuestMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(GUEST_KEY) === "1";
  } catch {
    return false;
  }
}

export function enterGuestMode(): void {
  try {
    window.localStorage.setItem(GUEST_KEY, "1");
  } catch {
    /* private mode: guest browsing still works for this page load */
  }
}

export function exitGuestMode(): void {
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    /* nothing to clear */
  }
}

/**
 * A same-site path from `?next=` ("/x", never "//host", "/\host" or a full URL), so a
 * crafted link can't bounce someone to another site.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

/** Sign-in link that brings the visitor back to where they are. */
export function signInHref(next?: string): string {
  const path =
    next ?? (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/");
  return `/signin?next=${encodeURIComponent(path)}`;
}
