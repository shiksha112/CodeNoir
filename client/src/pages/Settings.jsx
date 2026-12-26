import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFx } from "../components/FxProvider";
import { api } from "../api";
import { useAuthStore } from "../store/useAuthStore";
import Input from "../components/ui/Input";
export default function Settings() {
  const { settings, update } = useFx(),
    { user, onboard, notify } = useAuthStore(),
    go = useNavigate();
  const { sound } = settings;
  const [visible, set] = useState(null),
    [confirm, change] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    if (!user.isGuest)
      api
        .get("/users/me/profile")
        .then((p) => set(p.leaderboardVisible))
        .catch((e) => fail(e.message));
  }, [user.isGuest]);
  async function account(action, body) {
    if (
      action === "change-password" &&
      body.currentPassword === body.newPassword
    )
      return fail("Choose a different password.");
    lock(true);
    try {
      if (action === "delete") await api.delete("/users/me", { data: body });
      else await api.post("/auth/" + action, body);
      useAuthStore.setState({ user: null });
      notify(action === "delete" ? "Account deleted" : "All sessions closed");
      go("/login", { replace: true });
    } catch (e) {
      fail(e.message);
    } finally {
      lock(false);
    }
  }
  const audio = (delta) => update({ sound: { ...sound, ...delta } });
  return (
    <section className="settings wrap">
      <h1>Settings</h1>
      <article className="panel">
        <h2>Sound</h2>
        <label>
          Master volume{" "}
          <input
            type="range"
            min="0"
            max="1"
            step=".05"
            value={sound.volume}
            onChange={(e) => audio({ volume: Number(e.target.value) })}
          />
          {Math.round(sound.volume * 100)}%
        </label>
        {Object.entries({
          mute: "Mute",
          ui: "UI",
          effects: "Effects",
          ambience: "Rain ambience",
        }).map(([k, label]) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={sound[k]}
              onChange={(e) => audio({ [k]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </article>
      <article className="panel">
        <h2>Display</h2>
        <label>
          Animations
          <select
            value={settings.fx}
            onChange={(e) => update({ fx: e.target.value })}
          >
            {["Auto", "Reduced", "Full"].map((m) => (
              <option key={m} value={m.toLowerCase()}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label>
          Code font size
          <select
            value={settings.codeFontSize}
            onChange={(e) => update({ codeFontSize: e.target.value })}
          >
            {["S", "M", "L"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </article>
      {user.isGuest ? (
        <article className="panel">
          Your guest file expires after 24 hours. Use Create an account above to
          keep it.
        </article>
      ) : (
        <>
          <article className="panel">
            <h2>Privacy</h2>
            <label>
              <input
                type="checkbox"
                disabled={visible === null}
                checked={!!visible}
                onChange={async () => {
                  try {
                    await api.patch("/users/me", {
                      leaderboardVisible: !visible,
                    });
                    set(!visible);
                  } catch (e) {
                    fail(e.message);
                  }
                }}
              />
              Show me on leaderboards
            </label>
          </article>
          <article className="panel">
            <h2>Tutorial</h2>
            <button
              onClick={async () => {
                if (await onboard({ tourDone: false }))
                  go("/cases/case-000/investigate");
              }}
            >
              Replay tutorial
            </button>
          </article>
          <article className="panel">
            <h2>Account</h2>
            <p id="accountError" role="alert">
              {error}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                account(
                  "change-password",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <Input
                aria-describedby="accountError"
                label="Current password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                minLength={8}
                required
              />
              <Input
                aria-describedby="accountError"
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
              <button disabled={busy}>Change password</button>
            </form>
            <button disabled={busy} onClick={() => account("logout-all", {})}>
              Log out everywhere
            </button>
            <a className="underline" href="/api/users/me/export" download>
              Export my data
            </a>
            <details>
              <summary>Delete account</summary>
              <p>This permanently removes your account and progress.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (confirm === "DELETE")
                    account(
                      "delete",
                      Object.fromEntries(new FormData(e.currentTarget)),
                    );
                }}
              >
                <Input
                  label="Password"
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                  aria-describedby="accountError"
                />
                <Input
                  label="Type DELETE to confirm"
                  value={confirm}
                  onChange={(e) => change(e.target.value)}
                />
                <button disabled={busy || confirm !== "DELETE"}>
                  Permanently delete account
                </button>
              </form>
            </details>
          </article>
          <article className="panel">
            <h2>About</h2>CodeNoir v1.0
            {["Credits", "Privacy", "Terms"].map((t) => (
              <Link key={t} to={"/" + t.toLowerCase()}>
                {t}
              </Link>
            ))}
          </article>
        </>
      )}
    </section>
  );
}
