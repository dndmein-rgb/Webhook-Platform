import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAuth from "./auth/RequireAuth";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectLayout from "./pages/ProjectLayout";
import ProjectOverview from "./pages/ProjectOverview";
import EndpointsPage from "./pages/EndpointsPage.js";
import ApiKeysPage from "./pages/ApiKeysPage.js";
import EventsPage from "./pages/EventsPage";
import EventDetailPage from "./pages/EventDetailPage.js";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

function ComingSoon({ name }: { name: string }) {
  return <p className="text-muted">{name} arrive in the next part.</p>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<Layout />}>
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:projectId" element={<ProjectLayout />}>
                  <Route index element={<ProjectOverview />} />
                  <Route path="endpoints" element={<EndpointsPage />} />
                  <Route path="api-keys" element={<ApiKeysPage />} />
                  <Route path="events" element={<EventsPage />} />
                  <Route path="events/:eventId" element={<EventDetailPage />} />
                  <Route path="deliveries" element={<ComingSoon name="Deliveries" />} />
                </Route>
                <Route path="*" element={<Navigate to="/projects" replace />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}