import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SignInPage from "@/app/signin/page";
import { GoogleLink } from "@/components/settings/GoogleLink";
import { ApiError, cytapi, type MeProfile } from "@/lib/api";

// Like Next's hook: the same object until the URL changes.
jest.mock("next/navigation", () => {
  let last: { url: string; params: URLSearchParams } | null = null;
  return {
    useSearchParams: () => {
      const url = window.location.search;
      if (last?.url !== url) last = { url, params: new URLSearchParams(url) };
      return last!.params;
    },
  };
});
jest.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  cytapi: {
    me: jest.fn(),
    auth: { oauthProviders: jest.fn(), google: jest.fn() },
    googleLink: { link: jest.fn(), unlink: jest.fn() },
  },
}));

const api = cytapi as unknown as {
  me: jest.Mock;
  auth: { oauthProviders: jest.Mock; google: jest.Mock };
  googleLink: { link: jest.Mock; unlink: jest.Mock };
};
const refusal = (status: number, body: object) => new ApiError(status, `API ${status}: ${JSON.stringify(body)}`);

// Google's script, stubbed: pick() plays the person choosing an account in the popup.
const gsi = { initialize: jest.fn(), renderButton: jest.fn() };
async function pick(idToken = "google-id-token") {
  await waitFor(() => expect(gsi.renderButton).toHaveBeenCalled());
  await act(async () => gsi.initialize.mock.lastCall[0].callback({ credential: idToken }));
}

beforeEach(() => {
  [api.me, ...Object.values(api.auth), ...Object.values(api.googleLink), gsi.initialize, gsi.renderButton].forEach((m) =>
    m.mockReset(),
  );
  window.google = { accounts: { id: gsi } };
  window.history.replaceState(null, "", "/signin");
  api.auth.oauthProviders.mockResolvedValue({ providers: [{ id: "google", label: "Google", client_id: "cid" }] });
  // Two roles → afterAuth shows the chooser, which proves sign-in finished.
  api.me.mockResolvedValue({ is_admin: true, is_support: false });
});

describe("sign-in tabs", () => {
  it("opens on Sign in with Google, email and forgot password; Phone has no Google button", async () => {
    render(<SignInPage />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Sign in", "Create account", "Phone"]);
    expect(screen.getByRole("tab", { name: "Sign in" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByTestId("google-button")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("you@example.com or nickname")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /forgot password/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Phone" }));
    expect(screen.queryByTestId("google-button")).toBeNull();
    expect(screen.getByLabelText("Country code")).toBeInTheDocument();
  });

  it.each([["register", "Create account"], ["phone", "Phone"]])("?mode=%s opens %s", (mode, label) => {
    window.history.replaceState(null, "", `/signin?mode=${mode}`);
    render(<SignInPage />);
    expect(screen.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
  });

  it("shows no Google button while CYTAPI has Google switched off", async () => {
    api.auth.oauthProviders.mockResolvedValue({ providers: [] });
    render(<SignInPage />);
    await act(async () => {});
    expect(screen.queryByTestId("google-button")).toBeNull();
  });
});

describe("Google on the sign-in page", () => {
  it("signs in from Sign in, signs up from Create account", async () => {
    api.auth.google.mockResolvedValue({ authenticated: true, created: false });
    const first = render(<SignInPage />);
    await pick();
    expect(api.auth.google).toHaveBeenLastCalledWith("google-id-token", "signin");
    expect(await screen.findByText("Welcome back")).toBeInTheDocument();
    first.unmount();

    render(<SignInPage />);
    fireEvent.click(screen.getByRole("tab", { name: "Create account" }));
    await pick();
    expect(api.auth.google).toHaveBeenLastCalledWith("google-id-token", "signup");
  });

  it("asks before creating an account for an unknown Google email", async () => {
    api.auth.google.mockRejectedValueOnce(refusal(404, { error: "account_not_found", email: "pat@gmail.com" }));
    render(<SignInPage />);
    await pick();
    expect(await screen.findByText("pat@gmail.com")).toBeInTheDocument();
    expect(api.auth.google).toHaveBeenCalledTimes(1);

    api.auth.google.mockResolvedValue({ authenticated: true, created: true });
    fireEvent.click(screen.getByRole("button", { name: /create a new account/i }));
    expect(await screen.findByText("Welcome back")).toBeInTheDocument();
    expect(api.auth.google).toHaveBeenLastCalledWith("google-id-token", "signup");
  });

  it("explains other refusals", async () => {
    api.auth.google.mockRejectedValue(refusal(409, { error: "link_required" }));
    render(<SignInPage />);
    await pick();
    expect(await screen.findByText(/link Google in Settings/)).toBeInTheDocument();
  });
});

describe("Settings → Google sign-in", () => {
  const me = { identities: [] } as unknown as MeProfile;

  it("links, then unlinks", async () => {
    api.googleLink.link.mockResolvedValue({ provider: "google", email: "pat@gmail.com" });
    api.googleLink.unlink.mockResolvedValue({ ok: true });
    render(<GoogleLink me={me} />);
    await pick();
    expect(await screen.findByText("Linked: pat@gmail.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Unlink" }));
    expect(await screen.findByText("Google unlinked.")).toBeInTheDocument();
  });

  it("says so while Google is switched off", async () => {
    api.auth.oauthProviders.mockResolvedValue({ providers: [] });
    render(<GoogleLink me={me} />);
    expect(await screen.findByText(/isn't available yet/)).toBeInTheDocument();
  });

  it("keeps the link when it is the only way in", async () => {
    api.googleLink.unlink.mockRejectedValue(refusal(409, { error: "only_sign_in_method" }));
    render(<GoogleLink me={{ ...me, identities: [{ provider: "google", email: "pat@gmail.com" }] }} />);
    fireEvent.click(screen.getByRole("button", { name: "Unlink" }));
    expect(await screen.findByText(/only way into this account/i)).toBeInTheDocument();
    expect(screen.getByText("Linked: pat@gmail.com")).toBeInTheDocument();
  });
});
