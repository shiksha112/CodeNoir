import { Link, useNavigate } from "react-router-dom";
import { useFx } from "../FxProvider";
import {
  Volume2,
  VolumeX,
  Fingerprint,
  ChevronDown,
  Flame,
} from "lucide-react";
import { useEffect } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
export default function Navbar() {
  const {
      settings: { sound },
      update,
    } = useFx(),
    Icon = sound.mute ? VolumeX : Volume2;
  useEffect(() => {
    try {
      if (!localStorage.soundTip && sound.mute) {
        notify("Sound is off. Turn it on for the full noir experience.");
        localStorage.soundTip = "yes";
      }
    } catch {
      /* Optional */
    }
  }, []);
  const { user, submit, notice, notify } = useAuthStore(),
    go = useNavigate();
  useEffect(() => {
    const timer = setTimeout(() => notify(""), 3200);
    return () => clearTimeout(timer);
  }, [notice, notify]);
  return (
    <header>
      <nav className="wrap flex items-center justify-between">
        <Link to="/" className="logo">
          <Fingerprint size={32} />
          CODE<em>//</em>NOIR
        </Link>
        <div className="flex items-center gap-1 sm:gap-5">
          <button
            className="speaker"
            aria-label={sound.mute ? "Turn sound on" : "Mute sound"}
            onClick={() => update({ sound: { ...sound, mute: !sound.mute } })}
          >
            <Icon size={19} />
          </button>
          {user ? (
            <>
              <div className="hidden lg:flex gap-6">
                <Link to="/cases">Cases</Link>
                <Link to="/daily">Daily</Link>
                <Link to="/leaderboard">Leaderboard</Link>
              </div>
              <Link className="rank-link" to="/profile">
                <Flame size={16} />
                {user.streak}
                <Badge>{user.rank}</Badge>
                <div className="hidden sm:grid">
                  {user.xp} XP
                  <progress
                    aria-label="Experience"
                    value={user.xp}
                    max={user.xp + user.xpToNext || 1}
                  />
                </div>
              </Link>
              <details
                onClick={(e) => {
                  if (e.target.closest("a")) e.currentTarget.open = false;
                }}
                className="relative"
              >
                <summary
                  aria-label={user.name + " account menu"}
                  className="flex cursor-pointer items-center"
                >
                  <span className="max-w-24 truncate hidden sm:block">
                    {user.name}
                  </span>
                  <ChevronDown />
                </summary>
                <div className="panel absolute right-0 grid w-44 gap-4">
                  <span className="md:hidden">
                    {user.xp} XP · {user.streak} day streak
                  </span>
                  <Link to="/settings">Settings</Link>
                  <Link to="/profile">My profile</Link>
                  <Link to="/cases">Case Board</Link>
                  <Link to="/daily">Daily</Link>
                  <Link to="/leaderboard">Leaderboard</Link>
                  <button
                    className="text-left"
                    onClick={async () => {
                      try {
                        await submit("logout", {});
                        go("/");
                      } catch (e) {
                        notify(e.message);
                      }
                    }}
                  >
                    Log out
                  </button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Button className="outlineBtn" to="/register">
                Register
              </Button>
            </>
          )}
        </div>
      </nav>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </header>
  );
}
