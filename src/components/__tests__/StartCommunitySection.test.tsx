import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StartCommunitySection } from "@/components/community/StartCommunitySection";
import { ApiError, cytapi } from "@/lib/api";

jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    cytapi: { ...actual.cytapi, joinCommunityWaitlist: jest.fn() },
  };
});

const join = cytapi.joinCommunityWaitlist as jest.Mock;

describe("StartCommunitySection", () => {
  beforeEach(() => join.mockReset());

  it("renders the headline, perks and an example-labelled preview", () => {
    render(<StartCommunitySection />);
    expect(screen.getByRole("heading", { name: /start a community around your topic/i })).toBeInTheDocument();
    for (const perk of ["Discussions", "Classroom", "Live calendar", "Leaderboard"]) {
      expect(screen.getAllByText(perk).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/example community, for illustration only/i)).toBeInTheDocument();
  });

  it("opens the waitlist and shows the success state after submit", async () => {
    join.mockResolvedValue({ status: "ok", already: false });
    const user = userEvent.setup();
    render(<StartCommunitySection />);

    await user.click(screen.getByRole("button", { name: /^start a community/i }));
    await user.type(screen.getByLabelText(/email/i), "ada@example.com");
    await user.type(screen.getByLabelText(/topic or idea/i), "AI for bakeries");
    await user.click(screen.getByRole("button", { name: /join the waitlist/i }));

    expect(join).toHaveBeenCalledWith({
      email: "ada@example.com",
      name: undefined,
      topic: "AI for bakeries",
      source: "homepage_start",
    });
    expect(await screen.findByText(/you're on the list/i)).toBeInTheDocument();
  });

  it("shows a coming-soon note for Browse communities", async () => {
    const user = userEvent.setup();
    render(<StartCommunitySection />);
    await user.click(screen.getByRole("button", { name: /browse communities/i }));
    expect(screen.getByText(/browsing communities is coming soon/i)).toBeInTheDocument();
  });

  it("keeps the form open with a friendly message when the API fails", async () => {
    join.mockRejectedValue(new ApiError(500, "API 500: boom"));
    const user = userEvent.setup();
    render(<StartCommunitySection />);

    await user.click(screen.getByRole("button", { name: /^start a community/i }));
    await user.type(screen.getByLabelText(/email/i), "ada@example.com");
    await user.click(screen.getByRole("button", { name: /join the waitlist/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't save your spot/i);
    expect(screen.getByLabelText(/email/i)).toHaveValue("ada@example.com");
  });
});
