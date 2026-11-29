import {type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import ErrorBox from "../components/ErrorBox";
import FormField from "../components/FormField";
import { Icons } from "../components/Icons";

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (user) return <Navigate to="/projects" replace />;

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await register(email.trim(), password);
      navigate("/projects");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="mb-8 flex flex-col items-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-white shadow-md">
          <Icons.logo size={20} />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">Create account</h1>
        <p className="mt-1 text-sm text-muted">Start delivering webhooks with confidence</p>
      </div>

      <form
        onSubmit={(e) => {
          void onSubmit(e);
        }}
        className="ui-card w-full max-w-[380px] space-y-4 p-6"
      >
        <ErrorBox message={error} />
        <FormField label="Email">
          <input
            type="email"
            required
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            className="ui-input"
            placeholder="you@company.com"
          />
        </FormField>
        <FormField label="Password" hint="At least 12 characters recommended.">
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
            className="ui-input"
            placeholder="••••••••••••"
          />
        </FormField>
        <button type="submit" disabled={pending} className="ui-btn-primary w-full">
          {pending ? "Creating…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-accent hover:text-accent-hover">
          Sign in
        </Link>
      </p>
    </div>
  );
}