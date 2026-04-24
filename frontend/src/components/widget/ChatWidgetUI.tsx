import { useState, useRef, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Maximize2, Minimize2, Send, ShieldCheck, Phone } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface WidgetConfig {
  primary_color: string;
  welcome_message: string;
  bot_name: string;
  position: string;
  bubble_icon: string;
  logo_url?: string | null;
  voice_enabled?: boolean;
  voice_number?: string | null;
}

interface ChatWidgetUIProps {
  apiKey?: string;
  sessionId?: string;
  visitorId?: string;
  config: WidgetConfig;
  isPreview?: boolean;
  onExpand?: () => void;
  orgName?: string;
}

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

// ---------------------------------------------------------------------------
// OrgAvatar — shows logo image if available, else the org's initial letter
// ---------------------------------------------------------------------------
function OrgAvatar({ config, orgName, size }: { config: WidgetConfig; orgName?: string; size: number }) {
  const letter = (orgName || config.bot_name || "?")[0].toUpperCase();
  const fontSize = Math.round(size * 0.42);

  if (config.logo_url) {
    return (
      <img
        src={config.logo_url}
        alt={orgName}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
      />
    );
  }

  return (
    <div
      style={{
        width: size, height: size, borderRadius: "50%",
        background: config.primary_color,
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
        fontWeight: 700, fontSize,
        color: "#000",
        fontFamily: "'DM Sans', 'Inter', sans-serif",
        userSelect: "none",
      }}
    >
      {letter}
    </div>
  );
}

export default function ChatWidgetUI({ apiKey, sessionId, visitorId, config, isPreview, onExpand, orgName }: ChatWidgetUIProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [escalated, setEscalated] = useState(false);
  // Fullscreen is now controlled by the parent page (loader.js) as a modal.
  // We keep this state only to reflect the correct icon/label in the header.
  const [isModalFullscreen, setIsModalFullscreen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setMessages([{ id: "welcome", role: "assistant", content: config.welcome_message }]);
  }, [config.welcome_message]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);
  
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data === "ss-fullscreen-open") setIsModalFullscreen(true);
      if (event.data === "ss-fullscreen-close") setIsModalFullscreen(false);
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const toggleFullscreen = () => {
    if (onExpand) {
      onExpand();
      return;
    }

    window.parent.postMessage(isModalFullscreen ? "ss-minimize" : "ss-maximize", "*");
  };

  const handleTriggerCall = async () => {
    try {
      const token = localStorage.getItem("supportos_token");
      
      // If we have a token, we are likely an org staff member in the dashboard
      if (token) {
        await fetch(`${BACKEND_URL}/api/public/voice/twilio/trigger-test-call`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        // Public callback for customers or unauthenticated previews
        await fetch(`${BACKEND_URL}/api/public/voice/twilio/trigger-callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ api_key: apiKey }),
        });
      }
    } catch (err) {
      console.error("[ChatWidget] Voice trigger failed:", err);
    }
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading || escalated) return;

    setMessages((prev) => [...prev, { id: Date.now().toString(), role: "user", content: text }]);
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setLoading(true);

    try {
      const res = await fetch(`${BACKEND_URL}/api/public/chat/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Widget-Token": apiKey },
        body: JSON.stringify({ api_key: apiKey, session_id: sessionId, visitor_id: visitorId, message: text }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setMessages((prev) => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: data.answer }]);
      if (data.escalated) setEscalated(true);
    } catch {
      setMessages((prev) => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: "Sorry, I'm having trouble connecting right now. Please try again." }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, escalated, apiKey, sessionId, visitorId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

    const [searchParams] = useSearchParams();
    const theme = searchParams.get("theme") || "dark";
    const isDark = theme === "dark";

    const bgColor = isDark ? "#0A0A0A" : "#FFFFFF";
    const textColor = isDark ? "#F5F5F5" : "#1A1A1A";
    const subTextColor = isDark ? "#555" : "#999";
    const headerBg = isDark ? "#111" : "#F9F9F9";
    const headerBorder = isDark ? "#1C1C1C" : "#E5E5E5";
    const bubbleBg = isDark ? "#1A1A1A" : "#F3F4F6";
    const bubbleText = isDark ? "#F5F5F5" : "#1F2937";
    const bubbleBorder = isDark ? "#242424" : "#E5E7EB";
    const inputAreaBg = isDark ? "#111" : "#F9F9F9";
    const inputBg = isDark ? "#1A1A1A" : "#FFFFFF";
    const inputBorder = isDark ? "#242424" : "#E5E7EB";

  const accent = config.primary_color;
  const btnBase: React.CSSProperties = {
    background: "transparent", border: "none", cursor: "pointer", color: isDark ? "#666" : "#888",
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: 6, borderRadius: 6, transition: "background 0.15s, color 0.15s", flexShrink: 0,
  };

  return (
    <>
      <div style={{ 
        display: "flex", 
        flexDirection: "column", 
        height: "100vh",
        width: "100%",
        position: "relative",
        zIndex: 1,
        background: bgColor, 
        fontFamily: "'DM Sans', 'Inter', sans-serif", 
        color: textColor, 
        overflow: "hidden",
        borderRadius: "0",
        boxShadow: "none",
        border: "none",
        transition: "background 0.3s ease",
      }}>

        {/* Developer Preview Banner */}
        {isPreview && isModalFullscreen && (
          <div style={{ background: isDark ? "rgba(200,255,0,0.07)" : "rgba(200,255,0,0.04)", borderBottom: `1px solid ${isDark ? "rgba(200,255,0,0.15)" : "rgba(200,255,0,0.1)"}`, padding: "10px 16px", fontSize: 11, color: accent, display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={12} />
            <span><strong>Developer Preview</strong> — Real sessions &amp; tickets. Banner hidden when embedded.</span>
          </div>
        )}

        {/* Header */}
        <div style={{ padding: isModalFullscreen ? "20px 24px" : "11px 14px", borderBottom: `1px solid ${headerBorder}`, background: headerBg, display: "flex", alignItems: "center", gap: 10, flexShrink: 0, transition: "padding 0.3s, background 0.3s" }}>
          <OrgAvatar config={config} orgName={orgName} size={isModalFullscreen ? 40 : 32} />

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: isModalFullscreen ? 16 : 13, color: textColor, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {config.bot_name}
            </div>
            <div style={{ fontSize: 11, color: subTextColor }}>{orgName}</div>
          </div>

          {/* Action icons */}
          <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
            <button
              onClick={handleTriggerCall}
              title="Call Support"
              style={btnBase}
              onMouseOver={(e) => { e.currentTarget.style.background = isDark ? "#1A1A1A" : "#EEE"; e.currentTarget.style.color = accent; }}
              onMouseOut={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = isDark ? "#666" : "#888"; }}
            >
              <Phone size={15} />
            </button>
            <button
              onClick={toggleFullscreen}
              title={isModalFullscreen ? "Minimize" : "Maximize"}
              style={btnBase}
              onMouseOver={(e) => { e.currentTarget.style.background = isDark ? "#1A1A1A" : "#EEE"; e.currentTarget.style.color = textColor; }}
              onMouseOut={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = isDark ? "#666" : "#888"; }}
            >
              {isModalFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="ss-scrollbar-hide" style={{ flex: 1, overflowY: "auto", padding: isModalFullscreen ? "24px 10%" : "14px 12px", display: "flex", flexDirection: "column", gap: 10, transition: "padding 0.3s" }}>
          {messages.map((msg) => (
            <div key={msg.id} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", gap: 8, alignItems: "flex-end" }}>
              {msg.role === "assistant" && <OrgAvatar config={config} size={24} />}
              <div style={{
                maxWidth: "85%", padding: "10px 14px",
                borderRadius: msg.role === "user" ? "18px 18px 4px 18px" : "4px 18px 18px 18px",
                background: msg.role === "user" ? accent : bubbleBg,
                color: msg.role === "user" ? "#000" : bubbleText,
                fontSize: isModalFullscreen ? 15 : 13, lineHeight: 1.6, wordBreak: "break-word",
                border: msg.role === "assistant" ? `1px solid ${bubbleBorder}` : "none",
                boxShadow: "0 2px 4px rgba(0,0,0,0.05)"
              }}>
                {msg.content}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              <OrgAvatar config={config} size={24} />
              <div style={{ padding: "10px 14px", background: bubbleBg, borderRadius: "4px 18px 18px 18px", border: `1px solid ${bubbleBorder}`, display: "flex", gap: 5, alignItems: "center" }}>
                {[0, 1, 2].map((i) => (
                  <div key={i} style={{ width: 5, height: 5, borderRadius: "50%", background: isDark ? "#555" : "#CCC", animation: "ss-bounce 1.2s infinite", animationDelay: `${i * 0.2}s` }} />
                ))}
              </div>
            </div>
          )}

          {escalated && (
            <div style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 12, padding: "12px 14px", fontSize: 13, color: "#22C55E", textAlign: "center" }}>
              ✓ A support ticket has been created. Our team will get back to you shortly.
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div style={{ padding: isModalFullscreen ? "20px 10%" : "10px 12px", borderTop: `1px solid ${headerBorder}`, background: inputAreaBg, flexShrink: 0, transition: "padding 0.3s, background 0.3s" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", background: inputBg, border: `1px solid ${inputBorder}`, borderRadius: 16, padding: "10px 10px 10px 16px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
            <textarea
              ref={textareaRef}
              className="ss-scrollbar-hide"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (textareaRef.current) {
                  textareaRef.current.style.height = "auto";
                  textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={escalated ? "Conversation ended" : "Type a message…"}
              disabled={loading || escalated}
              rows={1}
              style={{ 
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                resize: "none",
                color: textColor,
                fontSize: isModalFullscreen ? 15 : 13,
                lineHeight: 1.55,
                maxHeight: 120,
                fontFamily: "inherit",
                paddingTop: 3,

                // 🔥 IMPORTANT FIXES
                overflow: "hidden",          // instead of overflowY
                appearance: "none",          // removes native UI
                WebkitAppearance: "none",    // safari/chrome
              }}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || loading || escalated}
              style={{ width: 36, height: 36, borderRadius: 10, background: (!input.trim() || loading || escalated) ? (isDark ? "#252525" : "#EEE") : accent, border: "none", cursor: (!input.trim() || loading || escalated) ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all 0.2s" }}
            >
              <Send size={16} color={(!input.trim() || loading || escalated) ? (isDark ? "#444" : "#BBB") : "#000"} />
            </button>
          </div>
          <div style={{ textAlign: "center", marginTop: 8, fontSize: 10, color: isDark ? "#2A2A2A" : "#BBB", letterSpacing: "0.05em" }}>Powered by SupportOS</div>
        </div>

        <style>{`
          @keyframes ss-bounce { 0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-5px);opacity:1} }
          .ss-scrollbar-hide::-webkit-scrollbar { display: none; }
          .ss-scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        `}</style>
      </div>
    </>
  );
}
