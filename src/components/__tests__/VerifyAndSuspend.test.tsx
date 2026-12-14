import { fireEvent, render, screen } from "@testing-library/react";
import SignInPage from "@/app/signin/page";
import VerifyEmailPage from "@/app/verify-email/page";
import { ConfirmEmailNotice } from "@/components/settings/ConfirmEmailNotice";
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
    sendEmailVerification: jest.fn(),
    auth: { oauthProviders: jest.fn(), passwordLogin: jest.fn(), verifyEmail: jest.fn() },
  },
}));
const api = cytapi as unknown as {
  sendEmailVerification: jest.Mock;
  auth: Record<"oauthProviders" | "passwordLogin" | "verifyEmail", jest.Mock>;
};

beforeEach(() => {
  [api.sendEmailVerification, ...Object.values(api.auth)].forEach((m) => m.mockReset());
  api.auth.oauthProviders.mockResolvedValue({ providers: [] });
  window.history.replaceState(null, "", "/signin");
});

it("says a suspended account is suspended, from the form and from an emailed link", async () => {
  api.auth.passwordLogin.mockRejectedValue(new ApiError(403, 'API 403: {"authenticated":false,"error":"account_suspended"}'));
  const { unmount } = render(<SignInPage />);
  fireEvent.change(screen.getByPlaceholderText("you@example.com or nickname"), { target: { value: "pat" } });
  fireEvent.change(screen.getByPlaceholderText("••••••••"), { target: { value: "A12345678a" } });
  fireEvent.keyDown(screen.getByPlaceholderText("••••••••"), { key: "Enter" });
  expect(await screen.findByText(/account is suspended/)).toBeInTheDocument();
  unmount();

  window.history.replaceState(null, "", "/signin?error=account_suspended");
  render(<SignInPage />);
  expect(screen.getByText(/account is suspended/)).toBeInTheDocument();
});

it("reminds people with an unconfirmed email, and nobody else", async () => {
  const me = { email: "pat@example.com", email_verified: false } as MeProfile;
  for (const quiet of [{ ...me, email_verified: true }, { ...me, email_verified: undefined }, { ...me, email: null }]) {
    const { container, unmount } = render(<ConfirmEmailNotice me={quiet} />);
    expect(container).toBeEmptyDOMElement();
    unmount();
  }
  api.sendEmailVerification.mockResolvedValue({ sent: true });
  render(<ConfirmEmailNotice me={me} />);
  fireEvent.click(screen.getByRole("button", { name: "Email me a link" }));
  expect(await screen.findByText(/We sent a link/)).toBeInTheDocument();
});

it("confirms the emailed link, or explains why not", async () => {
  window.history.replaceState(null, "", "/verify-email?token=abc");
  api.auth.verifyEmail.mockResolvedValueOnce({ verified: true });
  const { unmount } = render(<VerifyEmailPage />);
  expect(await screen.findByText("Email confirmed")).toBeInTheDocument();
  expect(api.auth.verifyEmail).toHaveBeenCalledWith("abc");
  unmount();

  api.auth.verifyEmail.mockRejectedValueOnce(new ApiError(422, "API 422: {}"));
  render(<VerifyEmailPage />);
  expect(await screen.findByText("That link didn't work")).toBeInTheDocument();
});
