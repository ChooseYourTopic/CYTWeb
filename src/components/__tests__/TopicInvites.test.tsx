import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import InvitePage from "@/app/invite/[token]/page";
import { CollaboratorManager } from "@/components/collaborators/CollaboratorManager";
import { ApiError, cytapi } from "@/lib/api";

jest.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  cytapi: {
    collaborators: { list: jest.fn(), grant: jest.fn() },
    topicAccess: { cancelInvite: jest.fn() },
    invites: { show: jest.fn(), accept: jest.fn() },
  },
}));
const api = cytapi as unknown as {
  collaborators: Record<"list" | "grant", jest.Mock>;
  topicAccess: { cancelInvite: jest.Mock };
  invites: Record<"show" | "accept", jest.Mock>;
};

const list = (invites: object[]) => ({ modules_catalog: [{ slug: "drafts", label: "Drafts" }], roles: [], collaborators: [], join_code: null, join_requests: [], invites });

it("says an invitation went out, lists it and cancels it", async () => {
  api.collaborators.list
    .mockResolvedValueOnce(list([]))
    .mockResolvedValueOnce(list([{ id: 4, email: "new@example.com", modules: ["drafts"], role_id: null, expires_at: "2026-12-28T00:00:00Z" }]))
    .mockResolvedValue(list([]));
  api.collaborators.grant.mockResolvedValue({ invited: true, sent: true });
  api.topicAccess.cancelInvite.mockResolvedValue({ ok: true });
  render(<CollaboratorManager topicId={3} />);
  fireEvent.change(await screen.findByPlaceholderText("collaborator@example.com"), { target: { value: "new@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: /add collaborator/i }));
  expect(await screen.findByText(/We emailed new@example.com an invitation/)).toBeInTheDocument();

  fireEvent.click(await screen.findByRole("button", { name: "Cancel invitation for new@example.com" }));
  await waitFor(() => expect(api.topicAccess.cancelInvite).toHaveBeenCalledWith(3, 4));
});

it("admits when the invitation email did not go out", async () => {
  api.collaborators.list.mockResolvedValue(list([]));
  api.collaborators.grant.mockResolvedValue({ invited: true, sent: false });
  render(<CollaboratorManager topicId={3} />);
  fireEvent.change(await screen.findByPlaceholderText("collaborator@example.com"), { target: { value: "new@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: /add collaborator/i }));
  expect(await screen.findByText(/couldn't email/)).toBeInTheDocument();
});

it("shows the invitation, and explains one that no longer works", async () => {
  api.invites.show.mockResolvedValueOnce({ topic: "Topic Co", invited_by: "Owner" });
  api.invites.accept.mockRejectedValueOnce(new ApiError(404, "API 404: {}"));
  render(<InvitePage params={{ token: "abc" }} />);
  expect(await screen.findByText("Owner invited you to this topic.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Accept and open" }));
  expect(await screen.findByText(/already used, was cancelled or has expired/)).toBeInTheDocument();
});
