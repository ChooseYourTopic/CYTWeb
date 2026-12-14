import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SignInPage from "@/app/signin/page";
import TwoFactorReleasePage from "@/app/2fa-release/page";
import { TwoFactorCard } from "@/components/security/TwoFactor";
import { ApiError, cytapi } from "@/lib/api";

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
    updatePreferences: jest.fn(),
    auth: {
      oauthProviders: jest.fn(),
      passwordLogin: jest.fn(),
      twoFactorChallenge: jest.fn(),
      requestTwoFactorRelease: jest.fn(),
      confirmTwoFactorRelease: jest.fn(),
    },
    twoFactor: { status: jest.fn(), newRecoveryCodes: jest.fn(), disable: jest.fn() },
  },
}));

const api = cytapi as unknown as {
  me: jest.Mock;
  updatePreferences: jest.Mock;
  auth: Record<"oauthProviders" | "passwordLogin" | "twoFactorChallenge" | "requestTwoFactorRelease" | "confirmTwoFactorRelease", jest.Mock>;
  twoFactor: Record<"status" | "newRecoveryCodes" | "disable", jest.Mock>;
};

beforeEach(() => {
  [api.me, api.updatePreferences, ...Object.values(api.auth), ...Object.values(api.twoFactor)].forEach((m) => m.mockReset());
  window.history.replaceState(null, "", "/signin");
  api.auth.oauthProviders.mockResolvedValue({ providers: [] });
  api.me.mockResolvedValue({ is_admin: true, is_support: false, preferences: { default_role: null } });
  api.updatePreferences.mockResolvedValue({});
});

function signInWithPassword() {
  fireEvent.change(screen.getByPlaceholderText("you@example.com or nickname"), { target: { value: "pat@example.com" } });
  fireEvent.change(screen.getByPlaceholderText("••••••••"), { target: { value: "A12345678a" } });
  fireEvent.keyDown(screen.getByPlaceholderText("••••••••"), { key: "Enter" });
}
async function enterCode(code: string) {
  fireEvent.change(await screen.findByLabelText("Code"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: /verify & sign in/i }));
}

describe("two-factor at sign-in", () => {
  it("asks for the authenticator code, then finishes the sign-in", async () => {
    api.auth.passwordLogin.mockResolvedValue({ authenticated: false, two_factor_required: true });
    api.auth.twoFactorChallenge
      .mockRejectedValueOnce(new ApiError(422, "API 422: {}"))
      .mockResolvedValueOnce({ authenticated: true });
    render(<SignInPage />);
    signInWithPassword();

    await enterCode("000000");
    expect(await screen.findByText(/didn't match/)).toBeInTheDocument();
    expect(api.me).not.toHaveBeenCalled();

    await enterCode("123456");
    expect(await screen.findByText("Welcome back")).toBeInTheDocument();
  });

  it("opens on the code for an emailed sign-in link, and starts over once it expired", async () => {
    window.history.replaceState(null, "", "/signin?step=2fa");
    api.auth.twoFactorChallenge.mockRejectedValue(new ApiError(401, "API 401: {}"));
    render(<SignInPage />);
    await enterCode("123456");
    expect(await screen.findByText(/took too long/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("role chooser", () => {
  it("remembers the choice when asked to", async () => {
    api.auth.passwordLogin.mockResolvedValue({ authenticated: true });
    render(<SignInPage />);
    signInWithPassword();
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /admin portal/i }));
    await waitFor(() => expect(api.updatePreferences).toHaveBeenCalledWith({ default_role: "admin" }));
  });

  it("skips the chooser for a remembered role", async () => {
    api.me.mockResolvedValue({ is_admin: true, is_support: false, preferences: { default_role: "user" } });
    api.auth.passwordLogin.mockResolvedValue({ authenticated: true });
    render(<SignInPage />);
    signInWithPassword();
    await waitFor(() => expect(window.localStorage.getItem("cyt_active_role")).toBe("user"));
    expect(screen.queryByText("Welcome back")).toBeNull();
  });
});

describe("lost authenticator", () => {
  it("emails a link, with the same answer for every address", async () => {
    window.history.replaceState(null, "", "/2fa-release");
    api.auth.requestTwoFactorRelease.mockResolvedValue({ sent: true });
    render(<TwoFactorReleasePage />);
    fireEvent.change(screen.getByLabelText("Account email"), { target: { value: "pat@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /email me a link/i }));
    expect(await screen.findByText(/If that email belongs to an account/)).toBeInTheDocument();
  });

  it("confirms the emailed link and shows the ticket", async () => {
    window.history.replaceState(null, "", "/2fa-release?token=abc");
    api.auth.confirmTwoFactorRelease.mockResolvedValue({ confirmed: true, ticket_id: 12 });
    render(<TwoFactorReleasePage />);
    expect(await screen.findByText(/Your ticket is #12/)).toBeInTheDocument();
    expect(api.auth.confirmTwoFactorRelease).toHaveBeenCalledWith("abc");
  });
});

it("Settings gives new recovery codes after a code check", async () => {
  api.twoFactor.status.mockResolvedValue({ enabled: true, pending: false, verified_this_session: true, recovery_codes_remaining: 1 });
  api.twoFactor.newRecoveryCodes.mockResolvedValue({ recovery_codes: ["AAAAA-11111", "BBBBB-22222"] });
  render(<TwoFactorCard />);
  fireEvent.click(await screen.findByRole("button", { name: /new recovery codes/i }));
  fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: /get new codes/i }));
  expect(await screen.findByText("AAAAA-11111")).toBeInTheDocument();
  expect(api.twoFactor.disable).not.toHaveBeenCalled();
});
