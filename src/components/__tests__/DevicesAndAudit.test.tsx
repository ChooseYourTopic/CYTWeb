import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuditTab } from "@/components/admin/AuditTab";
import { deviceName, SignedInDevices } from "@/components/settings/SignedInDevices";
import { cytapi } from "@/lib/api";

jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  cytapi: { endOtherSessions: jest.fn(), devices: { list: jest.fn(), signOut: jest.fn() }, admin: { audit: jest.fn() } },
}));
const api = cytapi as unknown as { devices: Record<"list" | "signOut", jest.Mock>; admin: { audit: jest.Mock } };

const CHROME_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
const SAFARI_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";

it.each([
  [CHROME_WINDOWS, "Chrome on Windows"],
  [`${CHROME_WINDOWS} Edg/142.0`, "Edge on Windows"],
  [SAFARI_IPHONE, "Safari on iPhone"],
  ["curl/8.0", "Unknown device"],
  [null, "Unknown device"],
])("names a device", (ua, name) => expect(deviceName(ua)).toBe(name));

it("lists devices and signs one out, never this one", async () => {
  api.devices.list
    .mockResolvedValueOnce({
      data: [
        { id: "a", user_agent: CHROME_WINDOWS, ip: "203.0.113.5", current: true, last_seen_at: null, signed_in_at: null },
        { id: "b", user_agent: SAFARI_IPHONE, ip: null, current: false, last_seen_at: "2026-12-14T00:00:00Z", signed_in_at: null },
      ],
    })
    .mockResolvedValue({ data: [] });
  api.devices.signOut.mockResolvedValue({ ok: true });
  render(<SignedInDevices />);
  expect(await screen.findByText(/This device/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Sign out Chrome on Windows" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Sign out Safari on iPhone" }));
  expect(await screen.findByText("Safari on iPhone was signed out.")).toBeInTheDocument();
  expect(api.devices.signOut).toHaveBeenCalledWith("b");
});

it("shows who did what, and narrows to one person or type", async () => {
  const boss = { id: 1, name: "Boss" };
  const pat = { id: 2, name: "Pat" };
  api.admin.audit.mockResolvedValue({
    data: [
      { id: 2, action: "access.changed", actor: boss, user: pat, detail: { suspended: "off → on", reason: "Spam" }, ip: "203.0.113.5", created_at: "2026-12-14T00:00:00Z" },
      { id: 1, action: "sign_in", actor: null, user: null, detail: { with: "password" }, ip: null, created_at: "2026-12-14T00:00:00Z" },
    ],
    meta: { total: 2, page: 1, last_page: 1 },
  });
  render(<AuditTab />);
  expect(await screen.findByText("suspended: off → on · reason: Spam")).toBeInTheDocument();
  expect(screen.getAllByText("Deleted user").length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole("button", { name: "Pat" }));
  await waitFor(() => expect(api.admin.audit).toHaveBeenLastCalledWith({ action: "", user: 2, page: 1 }));
  fireEvent.change(screen.getByLabelText("Type of event"), { target: { value: "access" } });
  await waitFor(() => expect(api.admin.audit).toHaveBeenLastCalledWith({ action: "access", user: 2, page: 1 }));
});
