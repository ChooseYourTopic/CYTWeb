import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SignInPage from "@/app/signin/page";
import { cytapi } from "@/lib/api";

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

jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    cytapi: {
      me: jest.fn(),
      auth: {
        requestSmsCode: jest.fn(),
        verifySmsCode: jest.fn(),
        chooseSmsAccount: jest.fn(),
        oauthProviders: jest.fn(),
      },
    },
  };
});

const api = cytapi as unknown as {
  me: jest.Mock;
  auth: { requestSmsCode: jest.Mock; verifySmsCode: jest.Mock; chooseSmsAccount: jest.Mock; oauthProviders: jest.Mock };
};

async function enterCode() {
  render(<SignInPage />);
  fireEvent.click(screen.getByRole("tab", { name: "Phone" }));
  fireEvent.change(screen.getByPlaceholderText("(555) 123-4567"), {
    target: { value: "5551234567" },
  });
  fireEvent.click(screen.getByRole("button", { name: /text me a code/i }));
  fireEvent.change(await screen.findByPlaceholderText("••••••"), { target: { value: "000000" } });
  fireEvent.click(screen.getByRole("button", { name: /verify & sign in/i }));
}

describe("SMS sign-in account picker", () => {
  beforeEach(() => {
    api.me.mockReset();
    Object.values(api.auth).forEach((m) => m.mockReset());
    api.auth.requestSmsCode.mockResolvedValue({ sent: true });
    // Google sign-in switched off: no button, phone flow as before.
    api.auth.oauthProviders.mockResolvedValue({ providers: [] });
    // Only the user role → afterAuth navigates; jsdom ignores the href change.
    api.me.mockResolvedValue({ is_admin: false, is_support: false });
  });

  it("lists the accounts that share the number and signs into the one picked", async () => {
    api.auth.verifySmsCode.mockResolvedValue({
      authenticated: false,
      choose_account: true,
      accounts: [
        { id: 7, display_name: "Jane", email: "j***@example.com", account_number: "CYT-0007" },
        { id: 9, display_name: null, email: null, account_number: "CYT-0009" },
      ],
    });
    api.auth.chooseSmsAccount.mockResolvedValue({ authenticated: true });

    await enterCode();

    expect(await screen.findByText("Choose an account")).toBeInTheDocument();
    expect(screen.getByText("Jane")).toBeInTheDocument();
    expect(screen.getByText("j***@example.com · Account CYT-0007")).toBeInTheDocument();
    expect(screen.getByText("Unnamed account")).toBeInTheDocument();
    expect(api.me).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Unnamed account"));
    await waitFor(() => expect(api.auth.chooseSmsAccount).toHaveBeenCalledWith(9));
    await waitFor(() => expect(api.me).toHaveBeenCalled());
  });

  it("signs straight in when the number is on one account", async () => {
    api.auth.verifySmsCode.mockResolvedValue({ authenticated: true });

    await enterCode();

    await waitFor(() => expect(api.me).toHaveBeenCalled());
    expect(screen.queryByText("Choose an account")).not.toBeInTheDocument();
    expect(api.auth.chooseSmsAccount).not.toHaveBeenCalled();
  });

  it("sends the person back to the code step if the choice is refused", async () => {
    api.auth.verifySmsCode.mockResolvedValue({
      authenticated: false,
      choose_account: true,
      accounts: [{ id: 7, display_name: "Jane", email: null, account_number: null }],
    });
    api.auth.chooseSmsAccount.mockRejectedValue(new Error("API 401"));

    await enterCode();
    fireEvent.click(await screen.findByText("Jane"));

    expect(await screen.findByText(/timed out/i)).toBeInTheDocument();
    expect(screen.getByText("Enter your code")).toBeInTheDocument();
  });
});
