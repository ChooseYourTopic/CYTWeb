import { render, screen } from "@testing-library/react";
import { StartCommunitySection } from "@/components/community/StartCommunitySection";

describe("StartCommunitySection", () => {
  it("renders the headline, perks and an example-labelled preview", () => {
    render(<StartCommunitySection />);
    expect(screen.getByRole("heading", { name: /start a community around your topic/i })).toBeInTheDocument();
    for (const perk of ["Discussions", "Classroom", "Live calendar", "Leaderboard"]) {
      expect(screen.getAllByText(perk).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/example community, for illustration only/i)).toBeInTheDocument();
  });

  it("sends Start to the plan picker and Browse to the directory", () => {
    render(<StartCommunitySection />);
    expect(screen.getByRole("link", { name: /^start a community/i })).toHaveAttribute("href", "/communities/start");
    expect(screen.getByRole("link", { name: /browse communities/i })).toHaveAttribute("href", "/communities");
  });

  it("links the live sample communities", () => {
    render(<StartCommunitySection />);
    expect(screen.getByRole("link", { name: "Clipping Lab" })).toHaveAttribute("href", "/c/clipping");
    expect(screen.getByRole("link", { name: "Fantasy Sports Tracker" })).toHaveAttribute("href", "/c/fantasy-sports");
  });
});
