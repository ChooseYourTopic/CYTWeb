"use client";

// Named roles per topic and "ask to join" (VenueTool's pattern), used by CollaboratorManager.
// `run` is the manager's one action path: it handles the two-factor prompt, shows the result
// and reloads the lists.

import { useState } from "react";
import { ModuleChecklist } from "@/components/collaborators/ModuleChecklist";
import { cytapi, type JoinRequest, type ModuleCatalogItem, type TopicAccessRole } from "@/lib/api";

export type Access = { roleId: number | null; modules: string[] };
export type Run = (action: () => Promise<unknown>, done: string) => Promise<boolean>;

export const NO_ACCESS: Access = { roleId: null, modules: [] };
export const accessPayload = (a: Access) => (a.roleId ? { role_id: a.roleId } : { modules: a.modules });

const BUTTON = "rounded-xl border border-line bg-panel px-3 py-1.5 text-[13px] font-semibold text-ink disabled:opacity-60";
const PRIMARY = "cyt-gradient-bg rounded-xl px-3.5 py-1.5 text-[13px] font-bold text-bg disabled:opacity-60";
const LABEL = "mb-1 block text-[12px] uppercase tracking-wider text-dim";

const toggle = (list: string[], slug: string) => (list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]);
const tabNames = (modules: string[], catalog: ModuleCatalogItem[]) =>
  modules.map((m) => catalog.find((c) => c.slug === m)?.label ?? m).join(", ");

/** Choose a role, or hand-pick tabs. */
export function AccessPicker({
  who,
  roles,
  catalog,
  value,
  onChange,
  disabled,
}: {
  /** Names the field for screen readers, e.g. "Access for Pat". */
  who: string;
  roles: TopicAccessRole[];
  catalog: ModuleCatalogItem[];
  value: Access;
  onChange: (a: Access) => void;
  disabled?: boolean;
}) {
  const role = roles.find((r) => r.id === value.roleId);
  return (
    <div>
      {roles.length > 0 && (
        <select
          aria-label={who}
          className="cyt-input mb-2"
          disabled={disabled}
          value={value.roleId ?? ""}
          // Going back to "custom" starts from the tabs the role had.
          onChange={(e) =>
            onChange(e.target.value ? { roleId: Number(e.target.value), modules: [] } : { roleId: null, modules: role?.modules ?? value.modules })
          }
        >
          <option value="">Custom tabs</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
      {role ? (
        <p className="text-[12.5px] text-mut">Opens: {tabNames(role.modules, catalog)}</p>
      ) : (
        <ModuleChecklist
          catalog={catalog}
          selected={value.modules}
          disabled={disabled}
          onToggle={(slug) => onChange({ roleId: null, modules: toggle(value.modules, slug) })}
        />
      )}
    </div>
  );
}

/** The topic's roles: add, edit (everyone holding it follows), delete. */
export function RolesPanel({
  topicId,
  roles,
  catalog,
  inUse,
  busy,
  run,
}: {
  topicId: number;
  roles: TopicAccessRole[];
  catalog: ModuleCatalogItem[];
  /** How many people hold each role, by role id. */
  inUse: Record<number, number>;
  busy: boolean;
  run: Run;
}) {
  // id null = a new role.
  const [draft, setDraft] = useState<{ id: number | null; name: string; modules: string[] } | null>(null);

  async function save() {
    if (!draft) return;
    const body = { name: draft.name.trim(), modules: draft.modules };
    const ok = await run(
      () => (draft.id ? cytapi.topicAccess.updateRole(topicId, draft.id, body) : cytapi.topicAccess.createRole(topicId, body)),
      "Role saved.",
    );
    if (ok) setDraft(null);
  }

  return (
    <section className="mb-5">
      <div className={LABEL}>Roles on this topic</div>
      {roles.length === 0 && !draft && (
        <p className="mb-2 text-[13px] text-mut">
          A role is a named set of tabs, like &ldquo;Writer&rdquo;. Change the role and everyone who has it follows.
        </p>
      )}
      <ul className="grid gap-2">
        {roles.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-panel2 px-3.5 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-ink">
                {r.name}{" "}
                <span className="text-[12px] font-normal text-dim">
                  {inUse[r.id] ? `${inUse[r.id]} ${inUse[r.id] === 1 ? "person" : "people"}` : "not used yet"}
                </span>
              </div>
              <div className="text-[12px] text-mut">{tabNames(r.modules, catalog)}</div>
            </div>
            <button type="button" aria-label={`Edit role ${r.name}`} disabled={busy} className={BUTTON} onClick={() => setDraft({ ...r })}>
              Edit
            </button>
            <button
              type="button"
              aria-label={`Delete role ${r.name}`}
              disabled={busy || Boolean(inUse[r.id])}
              title={inUse[r.id] ? "Give these people another role first" : undefined}
              className={BUTTON}
              onClick={() => run(() => cytapi.topicAccess.deleteRole(topicId, r.id), "Role deleted.")}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>

      {draft ? (
        <div className="mt-2 rounded-xl border border-line bg-panel2 p-3.5">
          <label className="block">
            <span className={LABEL}>Role name</span>
            <input
              className="cyt-input mb-3"
              maxLength={60}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <ModuleChecklist
            catalog={catalog}
            selected={draft.modules}
            disabled={busy}
            onToggle={(slug) => setDraft({ ...draft, modules: toggle(draft.modules, slug) })}
          />
          <div className="mt-3 flex items-center gap-2">
            <button type="button" className={PRIMARY} disabled={busy || !draft.name.trim() || draft.modules.length === 0} onClick={save}>
              Save role
            </button>
            <button type="button" className={BUTTON} onClick={() => setDraft(null)}>
              Cancel
            </button>
            {draft.id && inUse[draft.id] ? <span className="text-[12px] text-dim">Changes apply to everyone with this role.</span> : null}
          </div>
        </div>
      ) : (
        <button type="button" className={`${BUTTON} mt-2`} disabled={busy} onClick={() => setDraft({ id: null, name: "", modules: [] })}>
          New role
        </button>
      )}
    </section>
  );
}

/** The "ask to join" link, and the people waiting for an answer. */
export function JoinPanel({
  topicId,
  joinCode,
  requests,
  roles,
  catalog,
  busy,
  run,
}: {
  topicId: number;
  joinCode: string | null;
  requests: JoinRequest[];
  roles: TopicAccessRole[];
  catalog: ModuleCatalogItem[];
  busy: boolean;
  run: Run;
}) {
  const [picked, setPicked] = useState<Record<number, Access>>({});
  const [copied, setCopied] = useState(false);
  const link = joinCode ? `${window.location.origin}/join/${joinCode}` : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      /* The link is on screen to copy by hand. */
    }
  }

  return (
    <section className="mb-5">
      {requests.length > 0 && (
        <div className="mb-5">
          <div className={LABEL}>Waiting for your answer</div>
          <ul className="grid gap-2">
            {requests.map((r) => {
              const name = r.name || r.email || "Someone";
              const access = picked[r.id] ?? NO_ACCESS;
              return (
                <li key={r.id} className="rounded-xl border border-line bg-panel2 p-3.5">
                  <div className="text-[13.5px] font-semibold text-ink">
                    {name} {r.name && r.email && <span className="text-[12px] font-normal text-dim">{r.email}</span>}
                  </div>
                  {r.note && <p className="mt-1 whitespace-pre-wrap break-words text-[13px] text-mut">&ldquo;{r.note}&rdquo;</p>}
                  <div className="mt-3">
                    <AccessPicker
                      who={`Access for ${name}`}
                      roles={roles}
                      catalog={catalog}
                      value={access}
                      disabled={busy}
                      onChange={(a) => setPicked((p) => ({ ...p, [r.id]: a }))}
                    />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      className={PRIMARY}
                      disabled={busy || (!access.roleId && access.modules.length === 0)}
                      onClick={() => run(() => cytapi.topicAccess.approve(topicId, r.id, accessPayload(access)), `${name} can now open this topic.`)}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className={BUTTON}
                      disabled={busy}
                      onClick={() => run(() => cytapi.topicAccess.decline(topicId, r.id), `${name}'s request was declined.`)}
                    >
                      Decline
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className={LABEL}>Ask-to-join link</div>
      {joinCode ? (
        <>
          <p className="mb-2 text-[13px] text-mut">Anyone with this link can ask to join. Nobody gets in until you approve them.</p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              readOnly
              aria-label="Ask-to-join link"
              className="cyt-input min-w-[220px] flex-1 font-mono text-[12px]"
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <button type="button" className={BUTTON} onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className={BUTTON}
              disabled={busy}
              onClick={() => {
                setCopied(false);
                run(() => cytapi.topicAccess.renewLink(topicId), "New link ready. The old one no longer works.");
              }}
            >
              Replace
            </button>
            <button
              type="button"
              className={BUTTON}
              disabled={busy}
              onClick={() => run(() => cytapi.topicAccess.dropLink(topicId), "The link is off.")}
            >
              Turn off
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mb-2 text-[13px] text-mut">Share a link so people can ask to join this topic. You approve each person.</p>
          <button
            type="button"
            className={BUTTON}
            disabled={busy}
            onClick={() => run(() => cytapi.topicAccess.renewLink(topicId), "The link is on.")}
          >
            Create link
          </button>
        </>
      )}
    </section>
  );
}
