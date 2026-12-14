"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { cytapi, type AccessChange, type AdminUserFilters, type AdminUserRow } from "@/lib/api";
import { oauthRefusal as refusal } from "@/lib/oauth";
import { startViewAs } from "@/components/admin/ViewAsBanner";

const LICENSES = [
  { value: "standard", label: "Standard user" },
  { value: "expert", label: "Expert user" },
  { value: "support", label: "Support agent" },
  { value: "admin", label: "Admin" },
];
const ROLES = [
  { value: "admin", label: "Admins" },
  { value: "support", label: "Support agents" },
  { value: "user", label: "Users only" },
];
const STATES = [
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];
const CELL = "px-4 py-3 align-middle";
const FIELD = { admin: "Admin", support: "Support", license_type: "License", license_status: "License status", suspended: "Suspended" };

/** Filters live in the URL (?q=&role=&license=&state=&page=), so a filtered list can be linked or reloaded. */
function filtersFromUrl(): Required<AdminUserFilters> {
  const q = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  return {
    q: q.get("q") ?? "",
    role: q.get("role") ?? "",
    license: q.get("license") ?? "",
    state: q.get("state") ?? "",
    page: Math.max(1, Number(q.get("page")) || 1),
  };
}

function writeFiltersToUrl(filters: Required<AdminUserFilters>) {
  const url = new URL(window.location.href);
  url.searchParams.set("tab", "users");
  for (const [k, v] of Object.entries(filters)) {
    if (v && !(k === "page" && v === 1)) url.searchParams.set(k, String(v));
    else url.searchParams.delete(k);
  }
  window.history.replaceState(null, "", url);
}

function personLabel(u: AdminUserRow) {
  return u.name || u.nickname || u.email || u.phone || `User #${u.id}`;
}

/**
 * Admin portal → Users (VenueTool's Users & Licensing): search, filter, change access, and see
 * who changed it. Support can look; only admins change, and never their own access.
 */
export function UsersTab({ isAdmin, currentUserId }: { isAdmin: boolean; currentUserId: number }) {
  const [filters, setFilters] = useState(filtersFromUrl);
  const [search, setSearch] = useState(filters.q);
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);
  const [meta, setMeta] = useState({ total: 0, page: 1, last_page: 1 });
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [historyFor, setHistoryFor] = useState<number | null>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    // Only the newest request may fill the table; a slow earlier one is dropped.
    const request = ++latest.current;
    try {
      const res = await cytapi.admin.users(filters);
      if (request !== latest.current) return;
      setRows(res.data);
      setMeta(res.meta);
      setError(null);
    } catch {
      if (request === latest.current) setError("Couldn't load users.");
    }
  }, [filters]);

  useEffect(() => {
    writeFiltersToUrl(filters);
    load();
  }, [filters, load]);

  useEffect(() => {
    if (search === filters.q) return;
    const timer = setTimeout(() => setFilters((f) => ({ ...f, q: search, page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [search, filters.q]);

  function suspend(u: AdminUserRow) {
    const name = personLabel(u);
    if (u.suspended_at) {
      change(u, `Let ${name} sign in again?`, () => cytapi.admin.setSuspension(u.id, false));
      return;
    }
    const reason = window.prompt(`Suspend ${name}? They are signed out everywhere and can't sign in. Why? (Only staff see this.)`);
    if (reason?.trim()) change(u, null, () => cytapi.admin.setSuspension(u.id, true, reason.trim()));
  }

  async function viewAs(u: AdminUserRow) {
    const name = personLabel(u);
    const reason = window.prompt(`View the app as ${name}? You can look for 30 minutes but not change anything. Why? (This is recorded.)`);
    if (!reason?.trim()) return;
    setError(null);
    try {
      await startViewAs(u.id, reason.trim());
    } catch {
      setError(`Couldn't view as ${name}. Please try again.`);
    }
  }

  /** `question` null = already confirmed. */
  async function change(u: AdminUserRow, question: string | null, action: () => Promise<unknown>) {
    if (busyId !== null || (question && !window.confirm(question))) return;
    setBusyId(u.id);
    setError(null);
    try {
      await action();
      await load();
    } catch (e) {
      const { error: code } = refusal(e);
      setError(
        code === "last_admin"
          ? `${personLabel(u)} is the last admin. Make someone else an admin first.`
          : code === "cannot_change_own_access"
            ? "You can't change your own access. Ask another admin."
            : `Couldn't change access for ${personLabel(u)}. Please try again.`,
      );
    } finally {
      setBusyId(null);
    }
  }

  const filtered = Boolean(filters.q || filters.role || filters.license || filters.state);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Search users"
          placeholder="Name, email, phone or account number"
          className="cyt-input !w-auto min-w-[260px] flex-1"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Filter label="Role" value={filters.role} options={ROLES} onChange={(role) => setFilters((f) => ({ ...f, role, page: 1 }))} />
        <Filter
          label="License"
          value={filters.license}
          options={LICENSES}
          onChange={(license) => setFilters((f) => ({ ...f, license, page: 1 }))}
        />
        <Filter label="Status" value={filters.state} options={STATES} onChange={(state) => setFilters((f) => ({ ...f, state, page: 1 }))} />
        {filtered && (
          <button
            type="button"
            className="text-[13px] text-brand hover:underline"
            onClick={() => {
              setSearch("");
              setFilters({ q: "", role: "", license: "", state: "", page: 1 });
            }}
          >
            Clear
          </button>
        )}
        <span className="ml-auto text-[12.5px] text-dim">
          {meta.total.toLocaleString()} {meta.total === 1 ? "user" : "users"}
        </span>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-[13px] text-bad">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase tracking-wider text-dim">
              {["User", "Contact", "License and role", "Companies", "Joined", ""].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows?.map((u) => {
              const self = u.id === currentUserId;
              const name = personLabel(u);
              const locked = !isAdmin || self || busyId !== null;
              return (
                <Fragment key={u.id}>
                  <tr className="border-b border-line">
                    <td className={CELL}>
                      <div className="font-semibold text-ink">
                        {name}
                        {self && <span className="ml-1.5 text-[12px] font-normal text-dim">(you)</span>}
                      </div>
                      <div className="font-mono text-[12px] text-dim">{u.account_number}</div>
                      {u.suspended_at && <div className="mt-0.5 text-[12px] text-bad">Suspended: {u.suspended_reason}</div>}
                    </td>
                    <td className={`${CELL} text-mut`}>
                      <div>
                        {u.email ?? "—"}
                        {u.email && u.email_verified === false && <span className="ml-1.5 text-[12px] text-dim">not confirmed</span>}
                      </div>
                      {u.phone && <div>{u.phone}</div>}
                    </td>
                    <td className={CELL}>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`License for ${name}`}
                          className="cyt-input h-8 !w-auto min-w-[130px] py-1 text-[12px] disabled:opacity-60"
                          value={u.license?.type ?? "standard"}
                          disabled={locked}
                          onChange={(e) => {
                            const type = e.target.value;
                            const label = LICENSES.find((l) => l.value === type)?.label;
                            change(u, `Change ${name} to "${label}"?`, () => cytapi.admin.setLicense(u.id, { type }));
                          }}
                        >
                          {LICENSES.map((l) => (
                            <option key={l.value} value={l.value}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                        <RoleBox
                          label="Admin"
                          who={name}
                          checked={u.is_admin}
                          disabled={locked}
                          onChange={(grant) =>
                            change(u, grant ? `Make ${name} an admin? Admins can change everyone's access.` : `Remove admin from ${name}?`, () =>
                              cytapi.admin.setAdmin(u.id, grant),
                            )
                          }
                        />
                        <RoleBox
                          label="Support"
                          who={name}
                          checked={u.is_support}
                          disabled={locked}
                          onChange={(grant) =>
                            change(u, grant ? `Make ${name} a support agent?` : `Remove support from ${name}?`, () =>
                              cytapi.admin.setSupport(u.id, grant),
                            )
                          }
                        />
                      </div>
                      {u.license?.status && u.license.status !== "active" && (
                        <div className="mt-1 text-[12px] text-warn">License {u.license.status}</div>
                      )}
                    </td>
                    <td className={`${CELL} text-mut`}>{u.companies.toLocaleString()}</td>
                    <td className={`${CELL} text-dim`}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</td>
                    <td className={`${CELL} whitespace-nowrap text-right`}>
                      {isAdmin && !self && !u.is_admin && !u.is_support && (
                        <button
                          type="button"
                          aria-label={`View as ${name}`}
                          className="mr-4 text-[12.5px] text-brand hover:underline"
                          onClick={() => viewAs(u)}
                        >
                          View as
                        </button>
                      )}
                      {isAdmin && !self && (
                        <button
                          type="button"
                          aria-label={`${u.suspended_at ? "Lift suspension for" : "Suspend"} ${name}`}
                          disabled={busyId !== null}
                          className={`mr-4 text-[12.5px] hover:underline disabled:opacity-60 ${u.suspended_at ? "text-brand" : "text-bad"}`}
                          onClick={() => suspend(u)}
                        >
                          {u.suspended_at ? "Lift suspension" : "Suspend"}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-expanded={historyFor === u.id}
                        aria-label={`Access history for ${name}`}
                        className="text-[12.5px] text-brand hover:underline"
                        onClick={() => setHistoryFor(historyFor === u.id ? null : u.id)}
                      >
                        History
                      </button>
                    </td>
                  </tr>
                  {historyFor === u.id && (
                    <tr className="border-b border-line bg-panel2">
                      <td colSpan={6} className="px-4 py-3">
                        {/* A new key per change reloads the list after access changes. */}
                        <History key={`${u.is_admin}-${u.is_support}-${u.license?.type}-${u.suspended_at}`} userId={u.id} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {!rows && !error && <p className="p-8 text-center text-[13px] text-mut">Loading users…</p>}
        {rows?.length === 0 && (
          <p className="p-8 text-center text-[13px] text-mut">{filtered ? "No users match." : "No users yet."}</p>
        )}
      </div>

      {meta.last_page > 1 && (
        <div className="mt-3 flex items-center justify-end gap-3 text-[13px] text-mut">
          <button
            type="button"
            disabled={meta.page <= 1}
            className="disabled:opacity-40"
            onClick={() => setFilters((f) => ({ ...f, page: meta.page - 1 }))}
          >
            ← Previous
          </button>
          Page {meta.page} of {meta.last_page}
          <button
            type="button"
            disabled={meta.page >= meta.last_page}
            className="disabled:opacity-40"
            onClick={() => setFilters((f) => ({ ...f, page: meta.page + 1 }))}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select aria-label={`${label} filter`} className="cyt-input !w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label}: all</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function RoleBox({
  label,
  who,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  who: string;
  checked: boolean;
  disabled: boolean;
  onChange: (grant: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 text-[12.5px] text-mut">
      <input
        type="checkbox"
        aria-label={`${label}: ${who}`}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

function History({ userId }: { userId: number }) {
  const [changes, setChanges] = useState<AccessChange[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    cytapi.admin
      .accessChanges(userId)
      .then((r) => live && setChanges(r.data))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [userId]);

  if (failed) return <p className="text-[13px] text-bad">Couldn&apos;t load the history.</p>;
  if (!changes) return <p className="text-[13px] text-mut">Loading…</p>;
  if (changes.length === 0) return <p className="text-[13px] text-mut">No access changes recorded.</p>;

  return (
    <ul className="space-y-1 text-[13px] text-mut">
      {changes.map((c) => (
        <li key={c.id}>
          <span className="text-ink">
            {FIELD[c.field]}: {c.old_value} → {c.new_value}
          </span>{" "}
          by {c.changed_by}, {new Date(c.created_at).toLocaleString()}
        </li>
      ))}
    </ul>
  );
}
