import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FormField } from "../components/ui/FormField";
import { Input } from "../components/ui/Input";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<boolean>(false);

  if (user) return <Navigate to="/projects" replace />;

  const onSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await login(email.trim(), password);
      navigate("/projects");
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-accent to-violet text-lg font-bold text-white shadow-[0_12px_40px_-8px_rgb(124_156_255/0.7)]">
            W
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-sm text-fg-secondary">
            Sign in to manage your webhook deliveries.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            void onSubmit(e);
          }}
          className="glass space-y-5 p-7"
        >
          <ErrorBanner message={error} />
          <FormField label="Email">
            <Input
              type="email"
              required
              autoComplete="email"
              autoFocus
              value={email}
              placeholder="you@company.com"
              onChange={(e) => {
                setEmail(e.target.value);
              }}
            />
          </FormField>
          <FormField label="Password">
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              placeholder="••••••••"
              onChange={(e) => {
                setPassword(e.target.value);
              }}
            />
          </FormField>
          <Button type="submit" className="w-full" size="lg" loading={pending}>
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          New here?{" "}
          <Link to="/register" className="font-medium text-accent hover:text-accent-strong">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
