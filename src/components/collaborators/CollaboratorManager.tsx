"use client";

// Shared per-module COLLABORATOR management UI for ONE license (topic) — the single
// source of truth for the "list collaborators · add-by-email · grant/revoke modules"
// surface (#5). Used by BOTH:
//   • the licensee's Settings › Collaborators card (a topic they OWN), and
//   • the staff (admin/support) ACL console in the admin portal (any FOREIGN license
//     they're authorized to manage).
// It drives entirely off the existing `/me/topics/{id}/collaborators` endpoints, which
// authorize the caller server-side via TopicCollaboratorController::manageableLicense()
// (owner OR admin OR support) and enforce the no-privilege-escalation cap
// (User::canGrantRole) fail-closed — so this component is presentation only; the API is
// the authority. Adding a collaborator and editing grants are 2FA step-up gated (the
// guard runs enroll/verify on a 403 challenge and retries once cleared); revoking is
// not gated (it only removes access).

import { useCallback, useEffect, useState } from "react";
import { Loader2, SlidersHorizontal, Trash2, Users, Check, X, Lock } from "lucide-react";
import {
  useStepUpGuard,
  STEP_UP_CANCELLED,
} from "@/components/security/TwoFactor";
import {
  cytapi,
  ApiError,
  type Collaborator,
  type CollaboratorsResponse,
} from "@/lib/api";
import { AccessPicker, accessPayload, JoinPanel, NO_ACCESS, RolesPanel, type Access } from "@/components/collaborators/TopicAccess";

// Pull the friendliest message out of a 422 validation error (falls back to a
// generic line for anything else).
function grantErrorText(e: unknown): string {
  if (e instanceof ApiError && e.status === 422) {
    const body = e.message.replace(/^API \d+: /, "");
    try {
      const j = JSON.parse(body);
      const first = (Object.values(j?.errors ?? {}) as string[][])[0]?.[0] ?? j?.message;
      if (typeof first === "string" && first) return first;
    } catch {
      /* not JSON — fall through */
    }
    return "Check the email and modules, then try again.";
  }
  if (e instanceof ApiError && e.status === 403) {
    // The no-escalation cap (or ACL authority) blocked this grant fail-closed.
    return "You can't grant access above your own level on this license.";
  }
  return "Couldn't save that. Please try again.";
}

/**
 * Manage the collaborators of ONE license (topic). `topicId` null renders nothing
 * (the parent hasn't selected a license yet). `ceilingNote`, when provided, is shown
 * above the add form to reflect the no-escalation rule in the UI (e.g. "this grants
 * collaborator-level module access only"). The whole surface is empty-safe and
 * fail-closed: a topic the caller can't manage 404s server-side and shows the error.
 */
export function CollaboratorManager({
  topicId,
  ceilingNote,
}: {
  topicId: number | null;
  ceilingNote?: React.ReactNode;
}) {
  const [data, setData] = useState<CollaboratorsResponse | null>(null);
  const catalog = data?.modules_catalog ?? [];
  const roles = data?.roles ?? [];
  const collabs = data?.collaborators ?? null;
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [newAccess, setNewAccess] = useState<Access>(NO_ACCESS);
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<number | null>(null);
  const [editAccess, setEditAccess] = useState<Access>(NO_ACCESS);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Grant/edit is 2FA-gated — guard() prompts enroll/verify + retries once cleared.
  const { guard, modal: stepUpModal } = useStepUpGuard();

  const load = useCallback(async (id: number) => {
    try {
      setData(await cytapi.collaborators.list(id));
      setLoadErr(null);
    } catch (e) {
      setData(null);
      setLoadErr(
        e instanceof ApiError && e.status === 404
          ? "You're not authorized to manage this license, or it no longer exists."
          : "Couldn't load collaborators for this license.",
      );
    }
  }, []);

  // Another license: start clean, then load it.
  useEffect(() => {
    setData(null);
    setLoadErr(null);
    setEditing(null);
    setEmail("");
    setNewAccess(NO_ACCESS);
    setMsg(null);
    if (topicId != null) load(topicId);
  }, [topicId, load]);

  // Every change goes through here: two-factor prompt if the API asks for one, then the
  // result, then fresh lists. True when it went through.
  async function run(action: () => Promise<unknown>, done: string): Promise<boolean> {
    if (topicId == null || busy) return false;
    setBusy(true);
    setMsg(null);
    try {
      await guard(action);
      await load(topicId);
      setMsg({ ok: true, text: done });
      return true;
    } catch (e) {
      if (!(e instanceof Error && e.message === STEP_UP_CANCELLED)) setMsg({ ok: false, text: grantErrorText(e) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function grant() {
    if (topicId == null || !email.trim()) return;
    const to = email.trim();
    let outcome: Awaited<ReturnType<typeof cytapi.collaborators.grant>> = {};
    const ok = await run(async () => {
      outcome = await cytapi.collaborators.grant(topicId, { email: to, ...accessPayload(newAccess) });
    }, "Collaborator added.");
    if (ok) {
      if (outcome.invited)
        setMsg(
          outcome.sent
            ? { ok: true, text: `${to} has no account yet. We emailed ${to} an invitation that works for 14 days.` }
            : { ok: false, text: `We couldn't email ${to}. Add them again to retry.` },
        );
      setEmail("");
      setNewAccess(NO_ACCESS);
    }
  }

  function startEdit(c: Collaborator) {
    setEditing(c.id);
    setEditAccess({ roleId: c.role_id, modules: c.role_id ? [] : c.modules });
    setMsg(null);
  }

  async function saveEdit(id: number) {
    if (topicId == null) return;
    if (await run(() => cytapi.collaborators.setAccess(topicId, id, accessPayload(editAccess)), "Access updated.")) setEditing(null);
  }

  const inUse: Record<number, number> = {};
  for (const c of collabs ?? []) if (c.active && c.role_id) inUse[c.role_id] = (inUse[c.role_id] ?? 0) + 1;

  if (topicId == null) return null;

  return (
    <>
      {msg && (
        <p role="status" className={`mb-4 text-[13px] ${msg.ok ? "text-good" : "text-bad"}`}>
          {msg.text}
        </p>
      )}

      {data && (
        <>
          <JoinPanel
            topicId={topicId}
            joinCode={data.join_code}
            requests={data.join_requests}
            roles={roles}
            catalog={catalog}
            busy={busy}
            run={run}
          />
          {data.invites && data.invites.length > 0 && (
            <section className="mb-5">
              <div className="mb-1 text-[12px] uppercase tracking-wider text-dim">Invited, not joined yet</div>
              <ul className="grid gap-2">
                {data.invites.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel2 px-3.5 py-2.5 text-[12.5px] text-mut">
                    <div className="min-w-0 flex-1">
                      <div className="break-all text-[13.5px] font-semibold text-ink">{i.email}</div>
                      {roles.find((r) => r.id === i.role_id)?.name ?? "Custom tabs"} · until {new Date(i.expires_at).toLocaleDateString()}
                    </div>
                    <button
                      type="button"
                      aria-label={`Cancel invitation for ${i.email}`}
                      disabled={busy}
                      className="text-[13px] font-semibold text-bad hover:underline disabled:opacity-60"
                      onClick={() => run(() => cytapi.topicAccess.cancelInvite(topicId, i.id), "Invitation cancelled.")}
                    >
                      Cancel
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <RolesPanel topicId={topicId} roles={roles} catalog={catalog} inUse={inUse} busy={busy} run={run} />
        </>
      )}

      {/* Current collaborators */}
      <div className="mb-5">
        <div className="mb-2 text-[12px] uppercase tracking-wider text-dim">
          Collaborators on this license
        </div>
        {loadErr ? (
          <p className="rounded-xl border border-line bg-panel2 px-3 py-3 text-[13px] text-bad">{loadErr}</p>
        ) : collabs == null ? (
          <div className="flex items-center gap-2 text-[13px] text-mut">
            <Loader2 size={14} className="animate-spin" /> Loading collaborators…
          </div>
        ) : collabs.length === 0 ? (
          <p className="rounded-xl border border-line bg-panel2 px-3 py-3 text-[13px] text-mut">
            No collaborators yet. Add one below, or share the ask-to-join link.
          </p>
        ) : (
          <ul className="grid gap-2">
            {collabs.map((c) => (
              <li
                key={c.id}
                className="rounded-xl border border-line bg-panel2 px-3.5 py-3"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-ink">
                        {c.name || c.email || `User #${c.user_id}`}
                      </span>
                      {c.email && c.name && (
                        <span className="text-[12px] text-dim">{c.email}</span>
                      )}
                      {!c.active && (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] uppercase tracking-wide text-dim">
                          Revoked
                        </span>
                      )}
                    </div>
                    {editing !== c.id && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {c.role_id && (
                          <span className="text-[12px] font-semibold text-mut">{roles.find((r) => r.id === c.role_id)?.name}:</span>
                        )}
                        {c.modules.length === 0 ? (
                          <span className="text-[11.5px] text-dim">
                            No modules granted
                          </span>
                        ) : (
                          c.modules.map((m) => (
                            <span
                              key={m}
                              className="rounded-full border border-line px-2 py-0.5 text-[10.5px] text-mut"
                            >
                              {catalog.find((x) => x.slug === m)?.label ?? m}
                            </span>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  {editing !== c.id && c.active && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        className="flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:border-[#31384c]"
                      >
                        <SlidersHorizontal size={14} /> Edit access
                      </button>
                      <button
                        type="button"
                        onClick={() => run(() => cytapi.collaborators.revoke(topicId, c.id), "Collaborator revoked.")}
                        disabled={busy}
                        className="flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-1.5 text-[13px] font-semibold text-bad transition-colors hover:border-[#3a1a1a] disabled:opacity-60"
                      >
                        <Trash2 size={14} />
                        Revoke
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline per-module editor (2FA-gated on save). */}
                {editing === c.id && (
                  <div className="mt-3 rounded-lg border border-line bg-panel p-3">
                    <div className="mb-2 text-[11.5px] uppercase tracking-wider text-dim">
                      What {c.name || c.email} may open
                    </div>
                    <AccessPicker
                      who={`Access for ${c.name || c.email}`}
                      roles={roles}
                      catalog={catalog}
                      value={editAccess}
                      onChange={setEditAccess}
                      disabled={busy}
                    />
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(c.id)}
                        disabled={busy}
                        className="cyt-gradient-bg flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-[13px] font-bold text-bg disabled:opacity-60"
                      >
                        {busy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Check size={14} />
                        )}
                        Save grants
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        disabled={busy}
                        className="flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-1.5 text-[13px] font-semibold text-mut transition-colors hover:text-ink disabled:opacity-60"
                      >
                        <X size={14} /> Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Add a collaborator */}
      <div className="rounded-xl border border-line bg-panel2 p-4">
        <div className="mb-3 text-[13px] font-semibold text-ink">
          Add a collaborator
        </div>
        {ceilingNote && <div className="mb-3">{ceilingNote}</div>}
        <div className="grid gap-3">
          <label className="block">
            <span className="mb-1 block text-[12px] uppercase tracking-wider text-dim">
              Their email
            </span>
            <input
              className="cyt-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="collaborator@example.com"
            />
          </label>
          <div>
            <span className="mb-1 block text-[12px] uppercase tracking-wider text-dim">
              What they may open
            </span>
            <AccessPicker
              who="Access for the new collaborator"
              roles={roles}
              catalog={catalog}
              value={newAccess}
              onChange={setNewAccess}
              disabled={busy}
            />
            <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-dim">
              <Lock size={11} /> Fail-closed — a collaborator can only touch the
              modules you check here, and nothing on any other license.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={grant}
              disabled={busy || !email.trim()}
              className="cyt-gradient-bg flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold text-bg disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Users size={15} />
              )}
              Add collaborator
            </button>
          </div>
        </div>
      </div>

      {/* Fresh-2FA step-up prompt (shown when adding/editing grants needs verification). */}
      {stepUpModal}
    </>
  );
}
