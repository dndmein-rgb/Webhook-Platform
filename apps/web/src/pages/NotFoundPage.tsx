import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md space-y-3 py-20 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted">The page you requested does not exist.</p>
      <Link to="/projects" className="inline-block text-accent">
        Back to projects
      </Link>
    </div>
  );
}