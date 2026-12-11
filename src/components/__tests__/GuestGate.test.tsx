import { render, screen } from "@testing-library/react";
import { GuestGate } from "@/components/access/GuestGate";
import { enterGuestMode, exitGuestMode } from "@/lib/access";
import { ApiError, cytapi } from "@/lib/api";

jest.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, cytapi: { ...actual.cytapi, me: jest.fn() } };
});
const me = cytapi.me as jest.Mock;

describe("GuestGate", () => {
  afterEach(() => {
    exitGuestMode();
    me.mockReset();
  });

  it("renders the page as before outside guest mode", async () => {
    render(<GuestGate feature="dashboard"><p>dashboard body</p></GuestGate>);
    expect(await screen.findByText("dashboard body")).toBeInTheDocument();
    expect(me).not.toHaveBeenCalled();
  });

  it("shows a lock with sign-in/upgrade for a guest on a gated page", async () => {
    enterGuestMode();
    me.mockRejectedValue(new ApiError(401, "API 401"));
    render(<GuestGate feature="dashboard"><p>dashboard body</p></GuestGate>);
    expect(await screen.findByRole("link", { name: /sign in \/ upgrade to unlock/i })).toHaveAttribute(
      "href",
      expect.stringContaining("/signin?next="),
    );
    expect(screen.queryByText("dashboard body")).not.toBeInTheDocument();
  });

  it("lets a guest through to public pages", async () => {
    enterGuestMode();
    me.mockRejectedValue(new ApiError(401, "API 401"));
    render(<GuestGate feature="pricing"><p>pricing body</p></GuestGate>);
    expect(await screen.findByText("pricing body")).toBeInTheDocument();
  });

  it("opens the page once a guest has actually signed in", async () => {
    enterGuestMode();
    me.mockResolvedValue({ id: 1, is_admin: false, license: { id: null, type: "standard", status: "active", since: null } });
    render(<GuestGate feature="dashboard"><p>dashboard body</p></GuestGate>);
    expect(await screen.findByText("dashboard body")).toBeInTheDocument();
  });
});
