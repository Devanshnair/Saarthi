import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import LandingPage from "./pages/landing/LandingPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import DashboardLayout from "./components/layout/DashboardLayout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import Documents from "./pages/dashboard/Documents";
import FAQs from "./pages/dashboard/FAQs";
import LiveCalls from "./pages/dashboard/LiveCalls";
import Integrations from "./pages/dashboard/Integrations";
import Analytics from "./pages/dashboard/Analytics";
import Tickets from "./pages/dashboard/Tickets";
import Settings from "./pages/dashboard/Settings";
import NotFound from "./pages/NotFound.tsx";
// Public embed routes — no auth required, no layout wrapper
import ChatEmbed from "./pages/embed/ChatEmbed";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Documents />} />
            <Route path="documents" element={<Documents />} />
            <Route path="faqs" element={<FAQs />} />
            <Route path="tickets" element={<Tickets />} />
            <Route path="live-calls" element={<LiveCalls />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="integrations" element={<Integrations />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          {/* Public embed routes — accessible without auth, no dashboard chrome */}
          <Route path="/embed/chat/:apiKey" element={<ChatEmbed />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
