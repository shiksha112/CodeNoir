import { useState } from "react";
import { api } from "../../api";
import { useAuthStore } from "../../store/useAuthStore";
import Dialog from "../ui/Dialog";
import Avatar from "./Avatar";
export default function EditProfile({ profile: p, close, saved }) {
  const [name, setName] = useState(p.name),
    [seed, pick] = useState(p.avatarSeed),
    [visible, toggle] = useState(p.leaderboardVisible),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (name.trim().length < 2 || name.trim().length > 30)
      return fail("Enter a name with 2 to 30 characters.");
    setBusy(true);
    try {
      await api.patch("/users/me", {
        name: name.trim(),
        avatarSeed: seed,
        leaderboardVisible: visible,
      });
      await useAuthStore.getState().restore();
      saved();
      close();
    } catch (e) {
      fail(e.message);
      setBusy(false);
    }
  }
  return (
    <Dialog label="Edit profile" close={() => !busy && close()}>
      <form onSubmit={submit}>
        <h2>Edit profile</h2>
        <label>
          Detective name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset className="my-4">
          <legend>Choose a portrait</legend>
          <div className="picker">
            {p.avatarSeeds.map((s, i) => (
              <button
                type="button"
                key={s}
                aria-label={"Portrait " + (i + 1)}
                aria-pressed={s === seed}
                onClick={() => pick(s)}
              >
                <Avatar seed={s} />
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          <input
            type="checkbox"
            className="!w-auto mr-2"
            checked={visible}
            onChange={(e) => toggle(e.target.checked)}
          />
          Show me on leaderboards
        </label>
        <p>
          Turn this off to hide your scores and activity. Other people can still
          see your name, portrait and rank.
        </p>
        {error && <div role="alert">{error}</div>}
        <button type="button" disabled={busy} onClick={close}>
          Cancel
        </button>
        <button className="btn" disabled={busy}>
          Save profile
        </button>
      </form>
    </Dialog>
  );
}
