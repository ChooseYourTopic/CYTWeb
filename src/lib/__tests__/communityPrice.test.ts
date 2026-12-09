import { centsToInput, formatJoinPrice, parseJoinPrice } from "@/lib/communityPrice";

describe("community join price", () => {
  it("formats free and paid prices", () => {
    expect(formatJoinPrice(0)).toBe("Free");
    expect(formatJoinPrice(undefined)).toBe("Free");
    expect(formatJoinPrice(900)).toBe("$9/mo");
    expect(formatJoinPrice(999)).toBe("$9.99/mo");
  });

  it("parses owner input into cents", () => {
    expect(parseJoinPrice("")).toBe(0);
    expect(parseJoinPrice("0")).toBe(0);
    expect(parseJoinPrice("$9.99")).toBe(999);
    expect(parseJoinPrice("25")).toBe(2500);
    expect(parseJoinPrice("999")).toBe(99900);
  });

  it("rejects prices outside $1 to $999", () => {
    expect(parseJoinPrice("0.50")).toBeNull();
    expect(parseJoinPrice("1000")).toBeNull();
    expect(parseJoinPrice("abc")).toBeNull();
    expect(parseJoinPrice("9.999")).toBeNull();
  });

  it("round-trips to the input box", () => {
    expect(centsToInput(0)).toBe("");
    expect(centsToInput(999)).toBe("9.99");
  });
});
