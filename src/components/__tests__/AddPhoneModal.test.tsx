import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AddPhoneModal } from "@/components/settings/AddPhoneModal";
import { cytapi, ApiError } from "@/lib/api";

jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    cytapi: { phone: { request: jest.fn(), verify: jest.fn() } },
  };
});

const phoneApi = cytapi.phone as unknown as { request: jest.Mock; verify: jest.Mock };

describe("AddPhoneModal", () => {
  beforeEach(() => {
    phoneApi.request.mockReset();
    phoneApi.verify.mockReset();
  });

  it("texts a code, then saves the number once the code checks out", async () => {
    phoneApi.request.mockResolvedValue({ sent: true });
    phoneApi.verify.mockResolvedValue({ phone: "+15551234567" });
    const onSaved = jest.fn();
    render(<AddPhoneModal onClose={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByPlaceholderText("(555) 123-4567"), {
      target: { value: "(555) 123-4567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /text me a code/i }));
    await waitFor(() => expect(phoneApi.request).toHaveBeenCalledWith("+15551234567"));

    fireEvent.change(await screen.findByPlaceholderText("••••••"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("+15551234567"));
    expect(phoneApi.verify).toHaveBeenCalledWith("+15551234567", "123456");
  });

  it("rejects a too-short number without calling the API", () => {
    render(<AddPhoneModal onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText("(555) 123-4567"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /text me a code/i }));
    expect(screen.getByText(/enter a valid mobile number/i)).toBeInTheDocument();
    expect(phoneApi.request).not.toHaveBeenCalled();
  });

  it("says when the account already has a number", async () => {
    phoneApi.request.mockRejectedValue(
      new ApiError(409, 'API 409: {"error":"phone_already_set"}'),
    );
    render(<AddPhoneModal onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText("(555) 123-4567"), {
      target: { value: "5551234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /text me a code/i }));
    expect(await screen.findByText(/already has a phone number/i)).toBeInTheDocument();
  });
});
