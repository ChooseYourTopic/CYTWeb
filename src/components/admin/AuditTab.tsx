"use client";

import { useEffect, useState } from "react";
import { cytapi, type AuditEntry } from "@/lib/api";
import { deviceName } from "@/components/settings/SignedInDevices";

/** What each recorded action is called. An action missing here shows its raw name. */
const ACTIONS: Record<string, string> = {
  sign_in: "Signed in",
  "password.changed": "Changed password",
  "password.reset": "Reset password by email",
  "email.changed": "Changed email",
  "phone.added": "Added phone number",
  "google.linked": "Linked Google",
  "google.unlinked": "Unlinked Google",
  "two_factor.on": "Turned two-factor on",
  "two_factor.off": "Turned two-factor off",
  "two_factor.new_codes": "Got new recovery codes",
  "two_factor.released": "Two-factor reset by staff",
  "device.signed_out": "Signed out a device",
  "devices.signed_out": "Signed out other devices",
  "access.changed": "Role, license or suspension changed",
  "view_as.started": "Started viewing as",
  "view_as.ended": "Stopped viewing as",
  "topic_access.given": "Topic access given",
  "topic_access.changed": "Topic access changed",
  "topic_access.revoked": "Topic access removed",
};

const GROUPS = [
  { value: "access", label: "Roles, licenses, suspensions" },
  { value: "topic_access", label: "Topic access" },
  { value: "sign_in", label: "Sign-ins" },
  { value: "view_as", label: "View as" },
  { value: "two_factor", label: "Two-factor" },
  { value: "password", label: "Passwords" },
  { value: "email", label: "Email changes" },
  { value: "device", label: "Devices" },
];

function detailText(detail: AuditEntry["detail"]): string {
  return Object.entries(detail ?? {})
    .map(([key, value]) => `${key.replace(/_/g, " ")}: ${key === "device" ? deviceName(String(value)) : Array.isArray(value) ? value.join(", ") : value}`)
    .join(" · ");
}

/** Admin portal → Audit log: who did what to whose account. Admins only. */
export function AuditTab() {
  const [group, setGroup] = useState("");
  const [person, setPerson] = useState<{ id: number; name: string } | null>(null);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [meta, setMeta] = useState({ total: 0, page: 1, last_page: 1 });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    cytapi.admin
      .audit({ action: group, user: person?.id, page })
      .then((r) => {
        if (!live) return;
        setRows(r.data);
        setMeta(r.meta);
        setFailed(false);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [group, person, page]);

  const who = (p: AuditEntry["user"]) =>
    p ? (
      <button
        type="button"
        className="text-left font-semibold text-ink hover:underline"
        title={`Show only ${p.name}`}
        onClick={() => {
          setPerson(p);
          setPage(1);
        }}
      >
        {p.name}
      </button>
    ) : (
      <span className="text-dim">Deleted user</span>
    );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-[13px] text-mut">
        <select
          aria-label="Type of event"
          className="cyt-input !w-auto"
          value={group}
          onChange={(e) => {
            setGroup(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All events</option>
          {GROUPS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
        {person && (
          <span>
            Only {person.name}{" "}
            <button
              type="button"
              className="text-brand hover:underline"
              onClick={() => {
                setPerson(null);
                setPage(1);
              }}
            >
              Show everyone
            </button>
          </span>
        )}
        <span className="ml-auto text-[12.5px] text-dim">
          {meta.total.toLocaleString()} {meta.total === 1 ? "event" : "events"}
        </span>
      </div>

      {failed && (
        <p role="alert" className="mb-3 text-[13px] text-bad">
          Couldn&apos;t load the audit log.
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
        <table className="w-full min-w-[820px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase tracking-wider text-dim">
              {["When", "Who", "What", "Account", "IP address"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows?.map((e) => (
              <tr key={e.id} className="border-b border-line align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-dim">{new Date(e.created_at).toLocaleString()}</td>
                <td className="px-4 py-3">{who(e.actor)}</td>
                <td className="px-4 py-3 text-mut">
                  <div className="text-ink">{ACTIONS[e.action] ?? e.action}</div>
                  {e.detail && <div className="break-words text-[12px]">{detailText(e.detail)}</div>}
                </td>
                <td className="px-4 py-3">{e.actor && e.user && e.actor.id === e.user.id ? <span className="text-dim">Their own</span> : who(e.user)}</td>
                <td className="px-4 py-3 font-mono text-[12px] text-dim">{e.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows && !failed && <p className="p-8 text-center text-[13px] text-mut">Loading…</p>}
        {rows?.length === 0 && <p className="p-8 text-center text-[13px] text-mut">Nothing recorded here yet.</p>}
      </div>

      {meta.last_page > 1 && (
        <div className="mt-3 flex items-center justify-end gap-3 text-[13px] text-mut">
          <button type="button" className="disabled:opacity-40" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>
            ← Newer
          </button>
          Page {meta.page} of {meta.last_page}
          <button type="button" className="disabled:opacity-40" disabled={meta.page >= meta.last_page} onClick={() => setPage(meta.page + 1)}>
            Older →
          </button>
        </div>
      )}
    </div>
  );
}
