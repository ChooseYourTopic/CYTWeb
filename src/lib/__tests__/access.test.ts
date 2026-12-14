import {
  FEATURE_MIN_TIER,
  TIERS,
  can,
  enterGuestMode,
  exitGuestMode,
  isGuestMode,
  safeNextPath,
  tierOf,
  type Feature,
} from "@/lib/access";

describe("licensing matrix", () => {
  it("gives every feature a known minimum tier", () => {
    for (const tier of Object.values(FEATURE_MIN_TIER)) {
      expect(TIERS).toContain(tier);
    }
  });

  it("lets guests browse public pages only", () => {
    const open: Feature[] = ["home", "communities_browse", "community_about", "pricing", "roadmap", "start_topic"];
    const locked: Feature[] = ["community_content", "community_join", "community_post", "community_create", "dashboard", "settings", "billing", "leaderboard", "partners"];
    for (const f of open) expect(can("guest", f)).toBe(true);
    for (const f of locked) expect(can("guest", f)).toBe(false);
  });

  it("opens account features to standard and licensed tiers to their owners", () => {
    expect(can("standard", "community_create")).toBe(true);
    expect(can("standard", "expert_view")).toBe(false);
    expect(can("expert", "expert_view")).toBe(true);
    expect(can("expert", "support_desk")).toBe(false);
    expect(can("support", "support_desk")).toBe(true);
    expect(can("support", "admin_portal")).toBe(false);
    expect(can("admin", "admin_portal")).toBe(true);
  });

  it("is monotonic: a higher tier never loses a feature", () => {
    for (const f of Object.keys(FEATURE_MIN_TIER) as Feature[]) {
      let seen = false;
      for (const t of TIERS) {
        if (can(t, f)) seen = true;
        else expect(seen).toBe(false);
      }
    }
  });
});

describe("tierOf", () => {
  it("maps profiles to tiers", () => {
    expect(tierOf(null)).toBe("guest");
    expect(tierOf({ is_admin: false, license: { id: null, type: "standard", status: "active", since: null } })).toBe("standard");
    expect(tierOf({ is_admin: false, license: { id: null, type: "expert", status: "active", since: null } })).toBe("expert");
    expect(tierOf({ is_admin: false, is_support: true })).toBe("support");
    expect(tierOf({ is_admin: true })).toBe("admin");
    expect(tierOf({ is_admin: false })).toBe("standard");
  });
});

describe("guest mode + next", () => {
  it("toggles the guest flag", () => {
    exitGuestMode();
    expect(isGuestMode()).toBe(false);
    enterGuestMode();
    expect(isGuestMode()).toBe(true);
    exitGuestMode();
    expect(isGuestMode()).toBe(false);
  });

  it("only accepts same-site next paths", () => {
    expect(safeNextPath("/communities/start")).toBe("/communities/start");
    expect(safeNextPath("//evil.com")).toBeNull();
    expect(safeNextPath("/\\evil.com")).toBeNull();
    expect(safeNextPath("https://evil.com")).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });
});
