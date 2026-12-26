import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Fingerprint } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { GuestButton } from "../components/Guest";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
export default function Login({ register = false }) {
  const { user, submit } = useAuthStore(),
    go = useNavigate(),
    { state } = useLocation();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [password, setPassword] = useState("");
  if (user) return <Navigate replace to={state?.from || "/cases"} />;
  async function enter(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await submit(
        register ? "register" : "login",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      go(state?.from || "/cases", { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <section className="auth">
      <form onSubmit={enter} className="paper grid gap-5">
        <Fingerprint size={44} />
        <h1>Detective {register ? "Registration" : "Login"}</h1>
        {register && (
          <Input
            label="Name"
            name="name"
            required
            autoComplete="name"
            maxLength={60}
          />
        )}
        <Input
          label="Email"
          type="email"
          aria-describedby={error ? "authError" : undefined}
          name="email"
          required
          autoComplete="email"
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={8}
          required
          onChange={(e) => setPassword(e.target.value)}
        />
        {register && (
          <small>
            {password.length < 8
              ? "Use at least 8 characters."
              : password.length < 14
                ? "Longer is stronger. Try a passphrase."
                : "Good length. Use a unique password."}
          </small>
        )}
        {error && (
          <div id="authError" role="alert" className="text-red-900">
            {error}
          </div>
        )}
        <Button disabled={busy}>
          {busy ? "Checking credentials…" : register ? "Register" : "Log in"}
        </Button>
        <GuestButton />
        <Link
          state={state}
          className="underline text-sm"
          to={register ? "/login" : "/register"}
        >
          {register ? "Already registered? Log in" : "New detective? Register"}
        </Link>
      </form>
    </section>
  );
}
