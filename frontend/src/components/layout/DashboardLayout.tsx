import { useEffect, useCallback } from "react";
import { Outlet } from "react-router-dom";
import DashboardSidebar from "./DashboardSidebar";
import { useAuth } from "@/store/authStore";

const ICON_PATHS: Record<string, string> = {
  sparkle: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  headset: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
};

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL || "http://localhost:8080";
function destroyWidget() {
  document.getElementById("ss-loader-script")?.remove();
  document.getElementById("ss-widget-container")?.remove();
  document.getElementById("ss-bubble")?.remove();
}

export default function DashboardLayout() {
  const { user } = useAuth();

  const initWidget = useCallback(async () => {
    if (!user?.api_key) return;
    const token = localStorage.getItem("supportos_token");

    let color = "#C8FF00";
    let bubbleIconKey = "sparkle";
    let position = "bottom-right";

    try {
      if (token) {
        const res = await fetch(`${BACKEND_URL}/api/dashboard/widget-config`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const cfg = await res.json();
          color = cfg.primary_color || color;
          bubbleIconKey = cfg.bubble_icon || bubbleIconKey;
          position = cfg.position || position;
        }
      }
    } catch { /* use defaults */ }

    const iconPath = ICON_PATHS[bubbleIconKey] ?? ICON_PATHS.sparkle;

    // Tear down previous instance before re-creating
    destroyWidget();

    (window as any).SkillSupport = {
      org: user.api_key,
      color,
      position,
      _iconPath: iconPath,
    };

    const script = document.createElement("script");
    script.src = `${FRONTEND_URL}/loader.js`;
    script.async = true;
    script.id = "ss-loader-script";
    document.body.appendChild(script);
  }, [user?.api_key]);

  // Initial mount
  useEffect(() => {
    initWidget();
    return destroyWidget;
  }, [initWidget]);

  // Re-init whenever the Integrations page saves config
  useEffect(() => {
    const handler = () => initWidget();
    window.addEventListener("ss-config-updated", handler);
    return () => window.removeEventListener("ss-config-updated", handler);
  }, [initWidget]);

  return (
    <div className="flex min-h-screen bg-background">
      <DashboardSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
