import { Link } from "react-router-dom";
import { Icons } from "../components/Icons";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface text-muted">
        <Icons.search size={22} />
      </div>
      <h1 className="ui-page-title">Page not found</h1>
      <p className="ui-page-desc max-w-sm">
        That route does not exist or you no longer have access to it.
      </p>
      <Link to="/projects" className="ui-btn-primary mt-6">
        Back to projects
      </Link>
    </div>
  );
}