// Sign in with Google through Google Identity Services, the same way VenueTool does it: Google
// draws its own button, opens its own popup, and hands the page an id_token. CYTAPI verifies
// that token. Only the (public) client id is involved, and CYTAPI serves it, so the web needs
// no secret, no redirect page and no environment variable.

import { ApiError } from "./api";

export type OAuthProvider = { id: string; label: string; client_id: string };

/** "signin" never creates an account; only "signup" may. */
export type GoogleIntent = "signin" | "signup";

type GoogleId = {
  initialize: (opts: {
    client_id: string;
    callback: (r: { credential?: string }) => void;
    ux_mode?: "popup";
    auto_select?: boolean;
  }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let loading: Promise<GoogleId> | null = null;

/** Load Google's script once per page; a failed load can be retried. */
export function loadGoogle(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error("gsi_unavailable"));
    };
    s.onerror = () => {
      s.remove();
      reject(new Error("gsi_load_failed"));
    };
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

/** CYTAPI's JSON refusal, out of an ApiError message ("API 404: {...}"). */
export function oauthRefusal(e: unknown): { error: string | null; email: string | null } {
  if (e instanceof ApiError) {
    try {
      const body = JSON.parse(e.message.replace(/^API \d+:\s*/, "")) as { error?: string; email?: string };
      return { error: body.error ?? null, email: body.email ?? null };
    } catch {
      /* not JSON */
    }
  }
  return { error: null, email: null };
}

/** Every sign-in door can answer this, once the person has proved who they are. */
export const SUSPENDED = "This account is suspended. Contact support if you think that's a mistake.";

/** Plain-language message for a refusal. */
export function oauthErrorMessage(code: string | null): string {
  switch (code) {
    case "account_exists_unverified_email":
    case "link_required":
      return "An account with this email already exists. Sign in with your phone or password, then link Google in Settings.";
    case "account_suspended":
      return SUSPENDED;
    case "email_unconfirmed":
      return "Someone signed up with this email but never confirmed it. Use \"Forgot password?\" to prove it's yours, then try Google again.";
    case "account_mismatch":
      return "This account is linked to a different Google account. Choose that one, or sign in with your phone or password.";
    case "email_not_verified":
      return "Your Google email isn't verified yet, so we can't use it to sign in.";
    case "signup_disabled":
      return "New accounts with Google are switched off right now. Create one with your phone or email.";
    case "identity_in_use":
      return "That Google account is already linked to another ChooseYourTopic account.";
    case "already_linked":
      return "A Google account is already linked. Unlink it first.";
    case "only_sign_in_method":
      return "Google is the only way into this account. Set a password or add a phone number first.";
    default:
      return "Google sign-in didn't work. Please try again.";
  }
}
