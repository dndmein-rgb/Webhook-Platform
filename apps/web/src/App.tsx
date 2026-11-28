import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAuth from "./auth/RequireAuth";
import Layout from "./components/Layout";
import ActivityPage from "./pages/ActivityPage";
import ApiKeysPage from "./pages/ApiKeysPage";
import ConnectPage from "./pages/ConnectPage";
import DeliveriesPage from "./pages/DeliveriesPage";
import EndpointsPage from "./pages/EndpointsPage";
import EventDetailPage from "./pages/EventDetailPage";
import EventsPage from "./pages/EventsPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProjectLayout from "./pages/ProjectLayout";
import ProjectOverview from "./pages/ProjectOverview";
import ProjectsPage from "./pages/ProjectsPage";
import RegisterPage from "./pages/RegisterPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
  },
});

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
                  <Route path="connect" element={<ConnectPage />} />
                  <Route path="endpoints" element={<EndpointsPage />} />
                  <Route path="api-keys" element={<ApiKeysPage />} />
                  <Route path="events" element={<EventsPage />} />
                  <Route path="events/:eventId" element={<EventDetailPage />} />
                  <Route path="deliveries" element={<DeliveriesPage />} />
                  <Route path="activity" element={<ActivityPage />} />
                </Route>

                <Route path="/" element={<Navigate to="/projects" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}