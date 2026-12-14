import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { UsersTab } from "@/components/admin/UsersTab";
import { ViewAsBanner } from "@/components/admin/ViewAsBanner";
import { ApiError, cytapi } from "@/lib/api";

jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  cytapi: { admin: { users: jest.fn(), viewAs: jest.fn(), startViewAs: jest.fn(), stopViewAs: jest.fn() } },
}));
const api = cytapi.admin as unknown as Record<"users" | "viewAs" | "startViewAs" | "stopViewAs", jest.Mock>;

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  window.localStorage.clear();
});

it("ordinary visitors get no banner and no request", async () => {
  const { container } = render(<ViewAsBanner />);
  await act(async () => {});
  expect(container).toBeEmptyDOMElement();
  expect(api.viewAs).not.toHaveBeenCalled();
});

it("shows who is being viewed, and goes away once the API says it ended", async () => {
  window.localStorage.setItem("cyt_viewing_as", "Pat");
  api.viewAs.mockResolvedValueOnce({ user: { id: 2, name: "Pat" } }).mockResolvedValueOnce({ user: null });
  const { container, unmount } = render(<ViewAsBanner />);
  expect(await screen.findByText(/viewing as Pat/)).toBeInTheDocument();
  expect(container).not.toBeEmptyDOMElement();
  unmount();

  const second = render(<ViewAsBanner />);
  await waitFor(() => expect(window.localStorage.getItem("cyt_viewing_as")).toBeNull());
  expect(second.container).toBeEmptyDOMElement();
});

it("keeps warning when the API can't be reached", async () => {
  window.localStorage.setItem("cyt_viewing_as", "Pat");
  api.viewAs.mockRejectedValue(new ApiError(500, "API 500: {}"));
  render(<ViewAsBanner />);
  expect(await screen.findByText(/viewing as Pat/)).toBeInTheDocument();
});

it("starts from the Users tab with a reason, never for staff", async () => {
  const base = { account_number: "x", email: null, phone: null, is_support: false, license: { type: "standard", status: "active" }, companies: 0, created_at: null };
  api.users.mockResolvedValue({
    data: [{ ...base, id: 2, name: "Pat", is_admin: false }, { ...base, id: 3, name: "Agent", is_admin: false, is_support: true }],
    meta: { total: 2, page: 1, last_page: 1 },
  });
  api.startViewAs.mockResolvedValue({ user: { id: 2, name: "Pat" } });
  jest.spyOn(window, "prompt").mockReturnValue("Ticket 12");
  render(<UsersTab isAdmin currentUserId={1} />);
  fireEvent.click(await screen.findByRole("button", { name: "View as Pat" }));
  await waitFor(() => expect(api.startViewAs).toHaveBeenCalledWith(2, "Ticket 12"));
  expect(window.localStorage.getItem("cyt_viewing_as")).toBe("Pat");
  expect(screen.queryByRole("button", { name: "View as Agent" })).toBeNull();
});
