"use client";

import { useEffect, useRef, useState } from "react";
import { cytapi } from "@/lib/api";
import { loadGoogle } from "@/lib/oauth";

/**
 * Google's own button (Google Identity Services popup). Hands the id_token to onCredential.
 * Renders nothing while CYTAPI has no Google client id, so the page is unchanged while Google
 * sign-in is off. `divider` adds the "or" line under it on the sign-in card.
 */
export function GoogleButton({
  onCredential,
  text = "signin_with",
  divider = false,
  whenOff = null,
}: {
  onCredential: (idToken: string) => void;
  text?: "signin_with" | "signup_with" | "continue_with";
  divider?: boolean;
  /** Shown instead of the button once we know Google sign-in is not available. */
  whenOff?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  // undefined = still asking CYTAPI; null = off or unavailable.
  const [clientId, setClientId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    cytapi.auth
      .oauthProviders()
      .then((d) => {
        const google = d.providers.find((p) => p.id === "google");
        if (live) setClientId(google?.client_id ?? null);
      })
      // Phone and email still work, so a missing button must not block the page.
      .catch((e) => {
        console.warn("Google sign-in unavailable", e);
        if (live) setClientId(null);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let live = true;
    loadGoogle()
      .then((google) => {
        const el = ref.current;
        if (!live || !el) return;
        google.initialize({
          client_id: clientId,
          callback: (r) => r.credential && callback.current(r.credential),
          ux_mode: "popup",
          auto_select: false,
        });
        el.replaceChildren();
        google.renderButton(el, {
          type: "standard",
          theme: document.documentElement.dataset.theme === "light" ? "outline" : "filled_black",
          size: "large",
          shape: "rectangular",
          text,
          logo_alignment: "center",
          width: Math.min(el.offsetWidth || 360, 400),
        });
      })
      .catch((e) => {
        console.warn("Google sign-in unavailable", e);
        if (live) setClientId(null);
      });
    return () => {
      live = false;
    };
  }, [clientId, text]);

  if (clientId === undefined) return null;
  if (clientId === null) return <>{whenOff}</>;

  return (
    <div className={divider ? "mt-6" : undefined}>
      {/* Light colour scheme: otherwise the browser paints Google's frame white on dark pages. */}
      <div
        ref={ref}
        data-testid="google-button"
        style={{ colorScheme: "light" }}
        className="flex min-h-[40px] w-full justify-center"
      />
      {divider && (
        <div className="mt-5 flex items-center gap-3 text-[12px] text-dim">
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
      )}
    </div>
  );
}
