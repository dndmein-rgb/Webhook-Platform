import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-6xl font-semibold tracking-tight text-accent">404</p>
      <h1 className="mt-4 text-xl font-semibold">This page doesn't exist</h1>
      <p className="mt-2 max-w-sm text-sm text-fg-secondary">
        The link may be broken, or you may no longer have access to it.
      </p>
      <Link to="/projects" className="mt-8">
        <Button>Back to projects</Button>
      </Link>
    </div>
  );
}
