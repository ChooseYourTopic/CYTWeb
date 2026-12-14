import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { UsersTab } from "@/components/admin/UsersTab";
import { ApiError, cytapi, type AdminUserRow } from "@/lib/api";

jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  cytapi: { admin: { users: jest.fn(), accessChanges: jest.fn(), setAdmin: jest.fn(), setSupport: jest.fn(), setLicense: jest.fn(), setSuspension: jest.fn() } },
}));
const api = cytapi.admin as unknown as Record<"users" | "accessChanges" | "setAdmin" | "setSupport" | "setLicense" | "setSuspension", jest.Mock>;

const row = (id: number, over: Partial<AdminUserRow> = {}) =>
  ({
    id, account_number: `CYT-00000${id}`, name: `Person ${id}`, email: `p${id}@example.com`, phone: null,
    is_admin: false, is_support: false, license: { type: "standard", status: "active" }, companies: 0,
    created_at: "2026-12-01T00:00:00Z", ...over,
  }) as unknown as AdminUserRow;

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  api.users.mockResolvedValue({ data: [row(1, { is_admin: true }), row(2)], meta: { total: 120, page: 1, last_page: 3 } });
  window.history.replaceState(null, "", "/admin?tab=users");
  jest.spyOn(window, "confirm").mockReturnValue(true);
});

it("searches, filters and pages, keeping the filters in the URL", async () => {
  render(<UsersTab isAdmin currentUserId={1} />);
  await screen.findByText("Person 2");
  fireEvent.click(screen.getByRole("button", { name: /next/i }));
  await waitFor(() => expect(api.users).toHaveBeenLastCalledWith({ q: "", role: "", license: "", state: "", page: 2 }));

  fireEvent.change(screen.getByLabelText("Role filter"), { target: { value: "admin" } });
  fireEvent.change(screen.getByLabelText("Search users"), { target: { value: "pat" } });
  await waitFor(() => expect(api.users).toHaveBeenLastCalledWith({ q: "pat", role: "admin", license: "", state: "", page: 1 }));
  expect(Object.fromEntries(new URLSearchParams(window.location.search))).toEqual({ tab: "users", q: "pat", role: "admin" });
});

it("starts from the filters in the URL", async () => {
  window.history.replaceState(null, "", "/admin?tab=users&role=support&page=2");
  render(<UsersTab isAdmin currentUserId={1} />);
  await screen.findByText("Person 2");
  expect(api.users).toHaveBeenCalledWith({ q: "", role: "support", license: "", state: "", page: 2 });
});

it("locks your own row, and every row for support", async () => {
  const { unmount } = render(<UsersTab isAdmin currentUserId={1} />);
  expect(await screen.findByLabelText("Admin: Person 1")).toBeDisabled();
  expect(screen.getByLabelText("License for Person 1")).toBeDisabled();
  expect(screen.getByLabelText("Admin: Person 2")).toBeEnabled();
  unmount();

  render(<UsersTab isAdmin={false} currentUserId={9} />);
  expect(await screen.findByLabelText("Admin: Person 2")).toBeDisabled();
});

it("asks first, and explains a refusal", async () => {
  render(<UsersTab isAdmin currentUserId={9} />);
  const box = await screen.findByLabelText("Admin: Person 1");
  (window.confirm as jest.Mock).mockReturnValueOnce(false);
  fireEvent.click(box);
  expect(api.setAdmin).not.toHaveBeenCalled();

  api.setAdmin.mockRejectedValue(new ApiError(409, 'API 409: {"error":"last_admin"}'));
  fireEvent.click(box);
  expect(await screen.findByText(/Person 1 is the last admin/)).toBeInTheDocument();
  expect(api.setAdmin).toHaveBeenCalledWith(1, false);
});

it("shows who changed someone's access", async () => {
  api.accessChanges.mockResolvedValue({
    data: [{ id: 5, field: "support", old_value: "off", new_value: "on", changed_by: "Boss", created_at: "2026-12-14T00:00:00Z" }],
  });
  render(<UsersTab isAdmin currentUserId={9} />);
  fireEvent.click(await screen.findByRole("button", { name: "Access history for Person 2" }));
  expect(await screen.findByText("Support: off → on")).toBeInTheDocument();
  expect(screen.getByText(/by Boss/)).toBeInTheDocument();
});

it("suspends with a reason, and lifts it again", async () => {
  const prompt = jest.spyOn(window, "prompt").mockReturnValueOnce("").mockReturnValueOnce(" Spam ");
  api.setSuspension.mockResolvedValue({});
  const { unmount } = render(<UsersTab isAdmin currentUserId={1} />);
  expect(await screen.findByText("Person 1")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Suspend Person 1" })).toBeNull(); // you
  fireEvent.click(screen.getByRole("button", { name: "Suspend Person 2" }));
  expect(api.setSuspension).not.toHaveBeenCalled(); // no reason, no suspension
  fireEvent.click(screen.getByRole("button", { name: "Suspend Person 2" }));
  await waitFor(() => expect(api.setSuspension).toHaveBeenCalledWith(2, true, "Spam"));
  expect(prompt).toHaveBeenCalledTimes(2);
  unmount();

  api.users.mockResolvedValue({ data: [row(2, { suspended_at: "2026-12-14T00:00:00Z", suspended_reason: "Spam" })], meta: { total: 1, page: 1, last_page: 1 } });
  render(<UsersTab isAdmin currentUserId={1} />);
  expect(await screen.findByText("Suspended: Spam")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Lift suspension for Person 2" }));
  await waitFor(() => expect(api.setSuspension).toHaveBeenLastCalledWith(2, false));
});
