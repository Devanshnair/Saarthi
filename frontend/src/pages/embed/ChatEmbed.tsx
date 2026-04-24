/**
 * ChatEmbed.tsx — /embed/chat/:apiKey
 *
 * Public, layout-free page that renders inside the loader.js iframe.
 * No dashboard chrome, no sidebar, no navbar.
 *
 * Responsibilities:
 *  1. Read apiKey from URL params
 *  2. Fetch org branding from GET /api/public/widget-config/:apiKey
 *  3. Generate or retrieve a visitor_id from localStorage
 *  4. Create or resume a chat session via POST /api/public/chat/session
 *  5. Render <ChatWidgetUI> with the resolved config + session
 */

import { useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import ChatWidgetUI from "@/components/widget/ChatWidgetUI";

interface WidgetConfig {
  company_name: string;
  primary_color: string;
  welcome_message: string;
  bot_name: string;
  position: string;
  bubble_icon: string;
  logo_url?: string | null;
  voice_enabled?: boolean;
  voice_number?: string | null;
}

type EmbedState = "loading" | "error" | "ready";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

export default function ChatEmbed() {
  const { apiKey } = useParams<{ apiKey: string }>();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get("preview") === "true";

  const [state, setState] = useState<EmbedState>("loading");
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [visitorId, setVisitorId] = useState<string>("");

  useEffect(() => {
    if (!apiKey) {
      setState("error");
      return;
    }

    async function init() {
      try {
        // 1. Fetch org widget config
        const cfgRes = await fetch(`${BACKEND_URL}/api/public/widget-config/${apiKey}`);
        if (!cfgRes.ok) {
          setState("error");
          return;
        }
        const cfg: WidgetConfig = await cfgRes.json();
        setConfig(cfg);

        // 2. Get or generate visitor_id (persisted per-org to avoid collisions)
        const storageKey = `ss_visitor_${apiKey}`;
        let vid = localStorage.getItem(storageKey);
        if (!vid) {
          vid = crypto.randomUUID();
          localStorage.setItem(storageKey, vid);
        }
        setVisitorId(vid);

        // 3. Create or resume a session
        const sessionRes = await fetch(`${BACKEND_URL}/api/public/chat/session`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Widget-Token": apiKey!,
          },
          body: JSON.stringify({ api_key: apiKey, visitor_id: vid }),
        });

        if (!sessionRes.ok) {
          setState("error");
          return;
        }

        const sessionData = await sessionRes.json();
        setSessionId(sessionData.id);
        setState("ready");
      } catch (err) {
        console.error("[ChatEmbed] Initialization failed:", err);
        setState("error");
      }
    }

    init();
  }, [apiKey]);

  const theme = searchParams.get("theme") || "dark";
  const isDark = theme === "dark";
  const bgColor = isDark ? "#0A0A0A" : "#FFFFFF";
  const textColor = isDark ? "#F5F5F5" : "#1A1A1A";
  const subTextColor = isDark ? "#888888" : "#666666";
  const borderColor = isDark ? "#2A2A2A" : "#E5E5E5";

  // -------------------------------------------------------------------------
  // Loading state — shown while fetching config + creating session
  // -------------------------------------------------------------------------
  if (state === "loading") {
    return (
      <div
        style={{
          height: "100vh",
          background: bgColor,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          fontFamily: "'DM Sans', 'Inter', sans-serif",
          transition: "background 0.3s ease",
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: `2px solid ${borderColor}`,
            borderTop: `2px solid ${config?.primary_color || "#C8FF00"}`,
            animation: "ss-spin 0.8s linear infinite",
          }}
        />
        <span style={{ fontSize: 13, color: subTextColor }}>Connecting…</span>
        <style>{`@keyframes ss-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Error state — invalid api_key or network failure
  // -------------------------------------------------------------------------
  if (state === "error" || !config || !sessionId) {
    return (
      <div
        style={{
          height: "100vh",
          background: bgColor,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          fontFamily: "'DM Sans', 'Inter', sans-serif",
          padding: 24,
          textAlign: "center",
          transition: "background 0.3s ease",
        }}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <div style={{ fontSize: 14, color: textColor, fontWeight: 600 }}>Unable to load chat</div>
        <div style={{ fontSize: 12, color: subTextColor }}>
          The widget configuration could not be loaded. Please check your embed snippet.
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Ready — render the full chat UI
  // -------------------------------------------------------------------------
  return (
    <ChatWidgetUI
      apiKey={apiKey!}
      sessionId={sessionId}
      visitorId={visitorId}
      config={config}
      isPreview={isPreview}
    />
  );
}
