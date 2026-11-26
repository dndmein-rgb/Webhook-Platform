
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import ErrorBox from "../components/ErrorBox";

export default function RegisterPage() {
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(
    e: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      await register(email, password);
      await login(email, password);

      navigate("/projects", { replace: true });
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>): void {
    void onSubmit(e).catch((err: unknown) => {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong",
      );
      setBusy(false);
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-panel p-6"
      >
        <h1 className="text-xl font-semibold">Create account</h1>

        <ErrorBox message={error} />

        <label className="block text-sm">
          <span className="text-muted">Email</span>

          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 outline-none focus:border-accent"
          />
        </label>

        <label className="block text-sm">
          <span className="text-muted">
            Password (min 10 characters)
          </span>

          <input
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
            className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 outline-none focus:border-accent"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create account"}
        </button>

        <p className="text-center text-sm text-muted">
          Have an account?{" "}
          <Link to="/login" className="text-accent">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
