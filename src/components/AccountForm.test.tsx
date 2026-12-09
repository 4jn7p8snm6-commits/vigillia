import { fireEvent, render, screen, cleanup, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountForm } from "./AccountForm";

const auth = vi.hoisted(() => ({ signUp: vi.fn(), signInWithPassword: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));

function fill(email = "member@vigillia.test", password = "StrongPass9!") {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: password } });
}

function submitSignup() {
  const button = screen.getByRole("button", { name: "Créer un compte" });
  const form = button.closest("form");
  if (!form) throw new Error("Missing account form");
  // jsdom 20 does not populate SubmitEvent.submitter on a button click.
  const event = new Event("submit", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "submitter", { value: button });
  fireEvent(form, event);
}

describe("Account submission", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("does not send an empty or invalid email signup", () => {
    render(<AccountForm onDone={vi.fn()} />);
    submitSignup();
    fill("invalid-email");
    submitSignup();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("sends the signup credentials with a same-origin confirmation URL", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AccountForm onDone={vi.fn()} />);
    fill();
    submitSignup();
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledWith({ email: "member@vigillia.test", password: "StrongPass9!", options: { emailRedirectTo: window.location.origin } }));
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("does not sign a user in before email confirmation", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const done = vi.fn();
    render(<AccountForm onDone={done} />);
    fill();
    submitSignup();
    await waitFor(() => expect(screen.getByRole("button", { name: "Créer un compte" })).toBeEnabled());
    expect(auth.signUp).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
  });

  it("completes sign-in only when authentication succeeds", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { session: { access_token: "test" } }, error: null });
    const done = vi.fn();
    render(<AccountForm onDone={done} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("allows another attempt after a network failure without signing in", async () => {
    auth.signUp.mockRejectedValue(new Error("Network unavailable"));
    const done = vi.fn();
    render(<AccountForm onDone={done} />);
    fill();
    submitSignup();
    await waitFor(() => expect(screen.getByRole("button", { name: "Créer un compte" })).toBeEnabled());
    submitSignup();
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledTimes(2));
    expect(done).not.toHaveBeenCalled();
  });

  it("does not complete sign-in without a session", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: null });
    const done = vi.fn();
    render(<AccountForm onDone={done} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled());
    expect(done).not.toHaveBeenCalled();
  });
});