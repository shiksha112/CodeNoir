import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import Dialog from "./ui/Dialog";
import Input from "./ui/Input";
export function GuestButton() {
  const { submit, notify } = useAuthStore(),
    go = useNavigate(),
    [busy, set] = useState(false);
  return (
    <button
      type="button"
      className="btn outlineBtn"
      disabled={busy}
      onClick={async () => {
        set(true);
        try {
          await submit("guest", {});
          go("/cases");
        } catch (e) {
          notify(e.message);
          set(false);
        }
      }}
    >
      Try as Guest
    </button>
  );
}
export function GuestBanner() {
  const { user, submit } = useAuthStore(),
    [open, show] = useState(false),
    [busy, set] = useState(false),
    [error, fail] = useState("");
  if (!user?.isGuest) return null;
  return (
    <aside className="guestStrip">
      You're playing as a guest.{" "}
      <button className="underline" onClick={() => show(true)}>
        Create an account
      </button>{" "}
      to keep your progress.{" "}
      {open && (
        <Dialog label="Keep your progress" close={() => show(false)}>
          <form
            className="grid gap-3 text-left"
            onSubmit={async (e) => {
              e.preventDefault();
              set(true);
              try {
                await submit(
                  "guest/upgrade",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                show(false);
              } catch (e) {
                fail(e.message);
              } finally {
                set(false);
              }
            }}
          >
            <h2>Keep your progress</h2>
            <Input label="Name" name="name" required maxLength={60} />
            <Input
              label="Email"
              name="email"
              type="email"
              required
              aria-describedby="upgradeError"
            />
            <Input
              label="Password"
              name="password"
              autoComplete="new-password"
              type="password"
              required
              minLength={8}
            />
            <div id="upgradeError" role="alert">
              {error}
            </div>
            <button disabled={busy} className="btn">
              Create account
            </button>
            <button type="button" onClick={() => show(false)}>
              Cancel
            </button>
          </form>
        </Dialog>
      )}
    </aside>
  );
}
