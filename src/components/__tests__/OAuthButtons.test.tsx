import { render, screen } from "@testing-library/react";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { cytapi } from "@/lib/api";

jest.mock("@/lib/api", () => ({
  cytapi: { auth: { oauthProviders: jest.fn() } },
}));

const oauthProviders = cytapi.auth.oauthProviders as jest.Mock;

describe("OAuthButtons", () => {
  afterEach(() => oauthProviders.mockReset());

  it("shows Continue with Google when CYTAPI has Google configured for the web", async () => {
    oauthProviders.mockResolvedValue({
      providers: [
        {
          id: "google",
          label: "Google",
          client_id: "web-client.apps.googleusercontent.com",
          authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
          scopes: "openid email profile",
          web: true,
        },
      ],
    });
    render(<OAuthButtons next={null} />);
    expect(await screen.findByRole("button", { name: /continue with google/i })).toBeInTheDocument();
  });

  it("renders nothing while no provider is configured (phone sign-in unchanged)", async () => {
    oauthProviders.mockResolvedValue({ providers: [] });
    const { container } = render(<OAuthButtons next={null} />);
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
