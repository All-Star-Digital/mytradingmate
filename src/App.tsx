import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "next-themes";
import Index from "./pages/Index";
import AuthPage from "./pages/AuthPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import AdminDashboard from "./pages/AdminDashboard";
import NotFound from "./pages/NotFound";
import SalesPage from "./pages/SalesPage";
import CampaignLandingPage from "./pages/CampaignLandingPage";
import CheckItOutPage from "./pages/CheckItOutPage";
import WebsitePage from "./pages/WebsitePage";
import SurveyPage from "./pages/SurveyPage";
import UnsubscribePage from "./pages/UnsubscribePage";

const queryClient = new QueryClient();

// Persist UTM params from URL on first load (any page)
const persistUtmOnLoad = () => {
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("utm_source");
  if (utmSource) {
    const utm = {
      utm_source: utmSource,
      utm_medium: params.get("utm_medium") || "",
      utm_campaign: params.get("utm_campaign") || "",
      utm_content: params.get("utm_content") || "",
      utm_term: params.get("utm_term") || "",
    };
    sessionStorage.setItem("mtm_utm", JSON.stringify(utm));
  }
};

// Run immediately on script load (before React renders)
persistUtmOnLoad();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/sales" element={<SalesPage />} />
              <Route path="/info-pricing" element={<SalesPage />} />
              <Route path="/checkitout" element={<CheckItOutPage />} />
              <Route path="/website" element={<WebsitePage />} />
              <Route path="/go/:slug" element={<CampaignLandingPage />} />
              <Route path="/survey/:surveyId" element={<SurveyPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
