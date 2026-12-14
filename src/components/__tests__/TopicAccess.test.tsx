import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { CollaboratorManager } from "@/components/collaborators/CollaboratorManager";
import JoinTopicPage from "@/app/join/[code]/page";
import { ApiError, cytapi, type CollaboratorsResponse } from "@/lib/api";

jest.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  cytapi: {
    collaborators: { list: jest.fn(), grant: jest.fn(), setAccess: jest.fn(), revoke: jest.fn() },
    topicAccess: { createRole: jest.fn(), updateRole: jest.fn(), deleteRole: jest.fn(), renewLink: jest.fn(), dropLink: jest.fn(), approve: jest.fn(), decline: jest.fn() },
    join: { show: jest.fn(), ask: jest.fn() },
  },
}));
const api = cytapi as unknown as {
  collaborators: Record<"list" | "grant" | "setAccess" | "revoke", jest.Mock>;
  topicAccess: Record<"createRole" | "updateRole" | "deleteRole" | "renewLink" | "dropLink" | "approve" | "decline", jest.Mock>;
  join: Record<"show" | "ask", jest.Mock>;
};

const response: CollaboratorsResponse = {
  modules_catalog: [
    { slug: "overview", label: "Overview" },
    { slug: "drafts", label: "Drafts" },
    { slug: "finance", label: "Finance" },
  ],
  roles: [
    { id: 1, name: "Writer", modules: ["overview", "drafts"] },
    { id: 2, name: "Books", modules: ["finance"] },
  ],
  collaborators: [
    { id: 10, user_id: 5, name: "Sam", email: "sam@example.com", modules: ["overview", "drafts"], role_id: 1, active: true, revoked_at: null, granted_by: 1, created_at: null, updated_at: null },
  ],
  join_code: "abc",
  join_requests: [{ id: 7, name: "Pat", email: "pat@example.com", note: "I write the newsletter", asked_at: "2026-12-14T00:00:00Z" }],
};

beforeEach(() => {
  Object.values(api).forEach((group) => Object.values(group).forEach((m) => m.mockReset().mockResolvedValue({})));
  api.collaborators.list.mockResolvedValue(response);
});

describe("managing a topic's access", () => {
  it("approves a request with a role, only once one is picked", async () => {
    render(<CollaboratorManager topicId={3} />);
    expect(await screen.findByText(/I write the newsletter/)).toBeInTheDocument();
    const approve = screen.getByRole("button", { name: "Approve" });
    expect(approve).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Access for Pat"), { target: { value: "1" } });
    fireEvent.click(approve);
    expect(await screen.findByText("Pat can now open this topic.")).toBeInTheDocument();
    expect(api.topicAccess.approve).toHaveBeenCalledWith(3, 7, { role_id: 1 });
    expect(api.collaborators.list).toHaveBeenCalledTimes(2);
  });

  it("edits a role, and will not delete one in use", async () => {
    render(<CollaboratorManager topicId={3} />);
    expect(await screen.findByRole("button", { name: "Delete role Writer" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete role Books" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Edit role Writer" }));
    const editor = screen.getByLabelText("Role name").closest("div")!;
    fireEvent.click(within(editor).getByRole("checkbox", { name: "Finance" }));
    fireEvent.click(screen.getByRole("button", { name: "Save role" }));
    await waitFor(() =>
      expect(api.topicAccess.updateRole).toHaveBeenCalledWith(3, 1, { name: "Writer", modules: ["overview", "drafts", "finance"] }),
    );
  });

  it("switching someone from a role to custom starts from that role's tabs", async () => {
    render(<CollaboratorManager topicId={3} />);
    fireEvent.click(await screen.findByRole("button", { name: /edit access/i }));
    fireEvent.change(screen.getByLabelText("Access for Sam"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /save grants/i }));
    await waitFor(() => expect(api.collaborators.setAccess).toHaveBeenCalledWith(3, 10, { modules: ["overview", "drafts"] }));
  });

  it("shows a validation reason from the API", async () => {
    api.topicAccess.createRole.mockRejectedValue(
      new ApiError(422, 'API 422: {"message":"x","errors":{"name":["This topic already has a role with that name."]}}'),
    );
    render(<CollaboratorManager topicId={3} />);
    fireEvent.click(await screen.findByRole("button", { name: "New role" }));
    fireEvent.change(screen.getByLabelText("Role name"), { target: { value: "Writer" } });
    const editor = screen.getByLabelText("Role name").closest("div")!;
    fireEvent.click(within(editor).getByRole("checkbox", { name: "Drafts" }));
    fireEvent.click(screen.getByRole("button", { name: "Save role" }));
    expect(await screen.findByText("This topic already has a role with that name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Role name")).toHaveValue("Writer"); // the draft is kept
  });
});

describe("asking to join", () => {
  it("sends the request, then says it is waiting", async () => {
    api.join.show.mockResolvedValue({ topic: "Topic Co", status: "none", topic_id: null });
    api.join.ask.mockResolvedValue({ topic: "Topic Co", status: "pending", topic_id: null });
    render(<JoinTopicPage params={{ code: "abc" }} />);
    fireEvent.change(await screen.findByLabelText(/message/i), { target: { value: " hi " } });
    fireEvent.click(screen.getByRole("button", { name: "Ask to join" }));
    expect(await screen.findByText(/with the owner/)).toBeInTheDocument();
    expect(api.join.ask).toHaveBeenCalledWith("abc", "hi");
  });

  it("opens the topic for members and explains a dead link", async () => {
    api.join.show.mockResolvedValue({ topic: "Topic Co", status: "member", topic_id: 3 });
    const { unmount } = render(<JoinTopicPage params={{ code: "abc" }} />);
    expect(await screen.findByRole("link", { name: "Open it" })).toHaveAttribute("href", "/topic/3");
    unmount();

    api.join.show.mockRejectedValue(new ApiError(404, "API 404: {}"));
    render(<JoinTopicPage params={{ code: "old" }} />);
    expect(await screen.findByText(/no longer works/)).toBeInTheDocument();
  });
});
