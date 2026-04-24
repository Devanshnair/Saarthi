import { useState, useEffect } from "react";
import {
  Code2,
  Palette,
  ShieldCheck,
  Copy,
  Check,
  Globe,
  Trash2,
  Plus,
  MessageSquare,
  HelpCircle,
  Layout,
  Save,
  Maximize2,
  X,
} from "lucide-react";
import { useAuth } from "@/store/authStore";
import { toast } from "sonner";
import TopBar from "@/components/layout/TopBar";
import FAQIntegrationTab from "@/components/widget/FAQIntegrationTab";
import ChatWidgetUI from "@/components/widget/ChatWidgetUI";

// ---------------------------------------------------------------------------
// Types & Defaults
// ---------------------------------------------------------------------------
interface WidgetConfig {
  primary_color: string;
  welcome_message: string;
  bot_name: string;
  position: string;
  allowed_domains: string[];
  bubble_icon: string;
  logo_url?: string | null;
}

const DEFAULT_CONFIG: WidgetConfig = {
  primary_color: "#C8FF00",
  welcome_message: "Hi! How can I help you today?",
  bot_name: "Support Assistant",
  position: "bottom-right",
  allowed_domains: [],
  bubble_icon: "sparkle",
  logo_url: null,
};

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL || "http://localhost:8080";
// ---------------------------------------------------------------------------
// Bubble icon options — curated set for the chat bubble
// ---------------------------------------------------------------------------
const BUBBLE_ICONS: { id: string; label: string; svg: string }[] = [
  {
    id: "sparkle",
    label: "Sparkle",
    svg: `<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>`,
  },
  {
    id: "message",
    label: "Chat Bubble",
    svg: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`,
  },
  {
    id: "bot",
    label: "Robot",
    svg: `<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>`,
  },
  {
    id: "headset",
    label: "Headset",
    svg: `<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>`,
  },
  {
    id: "zap",
    label: "Lightning",
    svg: `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
  },
  {
    id: "heart",
    label: "Heart",
    svg: `<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>`,
  },
];

// ---------------------------------------------------------------------------
// Snippet generators
// ---------------------------------------------------------------------------
function buildHtmlSnippet(apiKey: string): string {
  return `<script>
  window.SkillSupport = {
    org: '${apiKey}',
    backendUrl: '${BACKEND_URL}',
    theme: 'dark'
  }
</script>
<script async src="${FRONTEND_URL}/loader.js"></script>`;
}

function buildReactSnippet(apiKey: string): string {
  return `import { useEffect } from 'react';

export default function Layout({ children }) {
  useEffect(() => {
    window.SkillSupport = { org: '${apiKey}', backendUrl: '${BACKEND_URL}' };
    const s = document.createElement('script');
    s.src = '${FRONTEND_URL}/loader.js';
    s.async = true;
    document.body.appendChild(s);
    return () => document.body.removeChild(s);
  }, []);
  return <>{children}</>;
}`;
}

function buildNextSnippet(apiKey: string): string {
  return `import Script from 'next/script';

export default function Layout({ children }) {
  return (
    <>
      {children}
      <Script id="ss-config" strategy="beforeInteractive">
        {\`window.SkillSupport = { org: '${apiKey}', backendUrl: '${BACKEND_URL}' }\`}
      </Script>
      <Script
        src="${FRONTEND_URL}/loader.js"
        strategy="lazyOnload"
      />
    </>
  );
}`;
}

export default function Integrations() {
  const { user } = useAuth();
  const apiKey = user?.api_key || "";
  const token = localStorage.getItem("supportos_token");

  // UI State
  const [activeMainTab, setActiveMainTab] = useState<"chatbot" | "faq">("chatbot");
  const [activeSnippetTab, setActiveSnippetTab] = useState<"html" | "react" | "next">("html");
  const [copied, setCopied] = useState(false);

  // Widget Config State
  const [config, setConfig] = useState<WidgetConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newDomain, setNewDomain] = useState("");

  // -------------------------------------------------------------------------
  // Data Fetching
  // -------------------------------------------------------------------------
  useEffect(() => {
    async function fetchConfig() {
      if (!token) return;
      try {
        const res = await fetch(`${BACKEND_URL}/api/dashboard/widget-config`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setConfig({ ...DEFAULT_CONFIG, ...data });
        }
      } catch (err) {
        console.error("Failed to fetch widget config:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchConfig();
  }, [token]);

  const saveConfig = async (cfg: WidgetConfig = config) => {
    if (!token) return;
    setSaving(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/dashboard/widget-config`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      if (res.ok) {
        toast.success("Widget configuration saved");
        // Rebuild the floating widget with new settings immediately
        window.dispatchEvent(new CustomEvent("ss-config-updated"));
      } else {
        toast.error("Failed to save configuration");
      }
    } catch {
      toast.error("Connection error");
    } finally {
      setSaving(false);
    }
  };

  // Logo upload — two-step: select → preview → confirm
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoPending, setLogoPending] = useState<File | null>(null);
  const [logoPendingUrl, setLogoPendingUrl] = useState<string | null>(null);

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Revoke previous blob URL to avoid memory leak
    if (logoPendingUrl) URL.revokeObjectURL(logoPendingUrl);
    setLogoPending(file);
    setLogoPendingUrl(URL.createObjectURL(file));
    e.target.value = "";
  };

  const handleLogoConfirm = async () => {
    if (!logoPending || !token) return;
    setLogoUploading(true);
    const form = new FormData();
    form.append("file", logoPending);
    try {
      const res = await fetch(`${BACKEND_URL}/api/dashboard/widget-config/logo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (res.ok) {
        const data = await res.json();
        setConfig((c) => ({ ...c, logo_url: data.logo_url }));
        if (logoPendingUrl) URL.revokeObjectURL(logoPendingUrl);
        setLogoPending(null);
        setLogoPendingUrl(null);
        toast.success("Logo uploaded!");
        window.dispatchEvent(new CustomEvent("ss-config-updated"));
      } else {
        toast.error("Logo upload failed");
      }
    } catch {
      toast.error("Connection error");
    } finally {
      setLogoUploading(false);
    }
  };

  const handleLogoClear = () => {
    if (logoPendingUrl) URL.revokeObjectURL(logoPendingUrl);
    setLogoPending(null);
    setLogoPendingUrl(null);
  };

  const handleRemoveLogo = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/dashboard/widget-config/logo`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setConfig((c) => ({ ...c, logo_url: null }));
        toast.success("Logo removed");
        window.dispatchEvent(new CustomEvent("ss-config-updated"));
      }
    } catch {
      toast.error("Connection error");
    }
  };

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const handleCopy = () => {
    const snippet =
      activeSnippetTab === "html" ? buildHtmlSnippet(apiKey) :
      activeSnippetTab === "react" ? buildReactSnippet(apiKey) :
      buildNextSnippet(apiKey);
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Snippet copied to clipboard");
  };

  const addDomain = () => {
    if (!newDomain.trim()) return;
    const domain = newDomain.trim().toLowerCase();
    if (config.allowed_domains.includes(domain)) return;
    const updated = { ...config, allowed_domains: [...config.allowed_domains, domain] };
    setConfig(updated);
    saveConfig(updated);
    setNewDomain("");
  };

  const removeDomain = (domain: string) => {
    const updated = { ...config, allowed_domains: config.allowed_domains.filter((d) => d !== domain) };
    setConfig(updated);
    saveConfig(updated);
  };

  if (loading) {
    return (
      <>
        <TopBar title="Integrations" />
        <div className="flex items-center justify-center flex-1">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#C8FF00]" />
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar title="Integrations" />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-8 pb-20">

          <header>
            <p className="text-gray-400 text-sm">Embed support tools directly into your website with a single line of code.</p>
          </header>

          {/* Main Widget Tabs */}
          <div className="flex gap-1 p-1 bg-[#1A1A1A] rounded-xl w-fit border border-[#2A2A2A]">
            {(["chatbot", "faq"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveMainTab(tab)}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all capitalize ${
                  activeMainTab === tab ? "bg-[#2A2A2A] text-[#C8FF00]" : "text-gray-400 hover:text-white"
                }`}
              >
                {tab === "chatbot" ? <MessageSquare size={16} /> : <HelpCircle size={16} />}
                {tab === "chatbot" ? "Chatbot Widget" : "FAQ Widget"}
              </button>
            ))}
          </div>

          {/* ============================================================== */}
          {/* FAQ tab — full-width, its own internal 2-col layout            */}
          {/* ============================================================== */}
          {activeMainTab === "faq" && (
            <FAQIntegrationTab token={token} apiKey={apiKey} />
          )}

          {/* ============================================================== */}
          {/* Chatbot tab — 3-column grid                                    */}
          {/* ============================================================== */}
          {activeMainTab === "chatbot" && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* ------------------------------------------------------------ */}
            {/* Left Column                                                    */}
            {/* ------------------------------------------------------------ */}
            <div className="lg:col-span-2 space-y-6">

              {/* Section: Embed Code */}
              <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-[#2A2A2A] flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><Code2 size={18} /></div>
                    <h2 className="text-base font-semibold text-white">Embed Code</h2>
                  </div>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-2 px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-sm text-white rounded-lg transition-colors"
                  >
                    {copied ? <Check size={14} className="text-[#C8FF00]" /> : <Copy size={14} />}
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
                <div className="p-6">
                  <div className="flex gap-4 mb-4 border-b border-[#2A2A2A]">
                    {(["html", "react", "next"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setActiveSnippetTab(t)}
                        className={`pb-3 text-sm font-medium uppercase tracking-wider transition-colors relative ${
                          activeSnippetTab === t ? "text-[#C8FF00]" : "text-gray-500 hover:text-gray-300"
                        }`}
                      >
                        {t}
                        {activeSnippetTab === t && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#C8FF00]" />}
                      </button>
                    ))}
                  </div>
                  <pre className="bg-[#0A0A0A] p-4 rounded-xl border border-[#2A2A2A] overflow-x-auto text-sm text-gray-300 font-mono leading-relaxed whitespace-pre-wrap">
                    {activeSnippetTab === "html" && buildHtmlSnippet(apiKey)}
                    {activeSnippetTab === "react" && buildReactSnippet(apiKey)}
                    {activeSnippetTab === "next" && buildNextSnippet(apiKey)}
                  </pre>
                  <p className="mt-3 text-xs text-gray-600">
                    Paste this into the <code className="text-gray-400">&lt;body&gt;</code> of your website.
                  </p>
                </div>
              </section>

              {/* Section: Appearance (Chatbot only) */}
              {activeMainTab === "chatbot" && (
                <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
                  <div className="p-6 border-b border-[#2A2A2A] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><Palette size={18} /></div>
                      <h2 className="text-base font-semibold text-white">Appearance</h2>
                    </div>
                    <button
                      onClick={() => saveConfig()}
                      disabled={saving}
                      className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] hover:bg-[#B6E600] disabled:opacity-60 text-black text-sm font-semibold rounded-lg transition-colors"
                    >
                      {/* <Save size={14} /> */}
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </div>
                  <div className="p-6 space-y-6">

                    {/* Color + Bot Name */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Primary Color</label>
                        <div className="flex gap-3 items-center">
                          <input
                            type="color"
                            value={config.primary_color}
                            onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                            className="w-10 h-10 bg-transparent border-none cursor-pointer rounded overflow-hidden"
                          />
                          <input
                            type="text"
                            value={config.primary_color}
                            onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                            className="flex-1 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C8FF00] font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Bot Name</label>
                        <input
                          type="text"
                          value={config.bot_name}
                          onChange={(e) => setConfig({ ...config, bot_name: e.target.value })}
                          className="w-full bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C8FF00]"
                        />
                      </div>
                    </div>

                    {/* Welcome Message */}
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-2">Welcome Message</label>
                      <textarea
                        value={config.welcome_message}
                        onChange={(e) => setConfig({ ...config, welcome_message: e.target.value })}
                        rows={3}
                        className="w-full bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C8FF00] resize-none"
                      />
                    </div>

                    {/* Position */}
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-2">Widget Position</label>
                      <div className="flex gap-3">
                        {(["bottom-right", "bottom-left"] as const).map((pos) => (
                          <button
                            key={pos}
                            onClick={() => setConfig({ ...config, position: pos })}
                            className={`px-4 py-2 rounded-lg text-sm border transition-all capitalize ${
                              config.position === pos
                                ? "border-[#C8FF00] bg-[#C8FF00]/10 text-[#C8FF00]"
                                : "border-[#2A2A2A] text-gray-400 hover:border-gray-500 hover:text-gray-300"
                            }`}
                          >
                            {pos === "bottom-right" ? "↘ Bottom Right" : "↙ Bottom Left"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Chat Avatar (logo) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-2">Chat Avatar</label>
                      <p className="text-xs text-gray-600 mb-3">Upload your org logo. It replaces the default initial-letter avatar inside the chatbot.</p>

                      <div className="flex items-center gap-5">
                        {/* Preview circle — shows: pending local file > current saved logo > initial letter */}
                        <div
                          className="w-16 h-16 rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center text-xl font-bold border-2 transition-all"
                          style={{
                            borderColor: logoPendingUrl ? config.primary_color : "#2A2A2A",
                            background: (logoPendingUrl || config.logo_url) ? "transparent" : config.primary_color,
                            color: "#000",
                          }}
                        >
                          {logoPendingUrl ? (
                            <img src={logoPendingUrl} alt="preview" className="w-full h-full object-cover" />
                          ) : config.logo_url ? (
                            <img src={config.logo_url} alt="logo" className="w-full h-full object-cover" />
                          ) : (
                            (user?.org || "O")[0].toUpperCase()
                          )}
                        </div>

                        {/* Controls */}
                        <div className="flex flex-col gap-2">
                          {!logoPendingUrl ? (
                            // Step 1: pick a file
                            <label className="flex items-center gap-2 px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-white text-sm rounded-lg cursor-pointer transition-colors w-fit">
                              Choose Image
                              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={handleLogoSelect} className="hidden" />
                            </label>
                          ) : (
                            // Step 2: confirm or cancel
                            <div className="flex gap-2">
                              <button
                                onClick={handleLogoConfirm}
                                disabled={logoUploading}
                                className="px-4 py-2 bg-[#C8FF00] hover:bg-[#B6E600] disabled:opacity-60 text-black text-sm font-semibold rounded-lg transition-colors"
                              >
                                {logoUploading ? "Uploading…" : "Upload"}
                              </button>
                              <button
                                onClick={handleLogoClear}
                                disabled={logoUploading}
                                className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-white text-sm rounded-lg transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                          {config.logo_url && !logoPendingUrl && (
                            <button onClick={handleRemoveLogo} className="text-xs text-red-400 hover:text-red-300 text-left transition-colors">
                              Remove current logo
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bubble Icon */}
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-3">Bubble Icon</label>
                      <div className="grid grid-cols-6 gap-3">
                        {BUBBLE_ICONS.map((icon) => (
                          <button
                            key={icon.id}
                            onClick={() => setConfig({ ...config, bubble_icon: icon.id })}
                            title={icon.label}
                            className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                              (config.bubble_icon ?? "sparkle") === icon.id
                                ? "border-[#C8FF00] bg-[#C8FF00]/10"
                                : "border-[#2A2A2A] hover:border-[#3A3A3A]"
                            }`}
                          >
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center"
                              style={{ background: config.primary_color }}
                            >
                              <svg
                                width="18" height="18" viewBox="0 0 24 24"
                                fill="none" stroke="#000" strokeWidth="2"
                                strokeLinecap="round" strokeLinejoin="round"
                                dangerouslySetInnerHTML={{ __html: icon.svg }}
                              />
                            </div>
                            <span className={`text-xs ${(config.bubble_icon ?? "sparkle") === icon.id ? "text-[#C8FF00]" : "text-gray-500"}`}>
                              {icon.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Section: Security */}
              <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-[#2A2A2A] flex items-center gap-3">
                  <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><ShieldCheck size={18} /></div>
                  <h2 className="text-base font-semibold text-white">Security & Domains</h2>
                </div>
                <div className="p-6 space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Your API Key</label>
                    <code className="block w-full bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg px-4 py-2.5 text-sm text-gray-300 font-mono break-all">
                      {apiKey}
                    </code>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Allowed Domains</label>
                    <p className="text-xs text-gray-600 mb-3">Restrict the widget to specific domains. Leave empty to allow all (development mode).</p>
                    <div className="flex gap-2 mb-3">
                      <div className="relative flex-1">
                        <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
                        <input
                          type="text"
                          placeholder="e.g. example.com"
                          value={newDomain}
                          onChange={(e) => setNewDomain(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addDomain()}
                          className="w-full bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-[#C8FF00]"
                        />
                      </div>
                      <button
                        onClick={addDomain}
                        className="px-4 py-2 bg-[#C8FF00] hover:bg-[#B6E600] text-black font-semibold rounded-lg text-sm transition-colors flex items-center gap-2"
                      >
                        <Plus size={14} /> Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {config.allowed_domains.length === 0 ? (
                        <span className="text-sm text-gray-600 italic">No restrictions — open to all domains</span>
                      ) : (
                        config.allowed_domains.map((domain) => (
                          <div key={domain} className="flex items-center gap-2 px-3 py-1.5 bg-[#1A1A1A] border border-[#2A2A2A] rounded-full text-xs text-white">
                            {domain}
                            <button onClick={() => removeDomain(domain)} className="text-gray-500 hover:text-red-400 transition-colors">
                              <Trash2 size={11} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* ------------------------------------------------------------ */}
            {/* Right Column: Preview info                                    */}
            {/* ------------------------------------------------------------ */}
            <div>
              <div className="bg-[#111111] border border-[#2A2A2A] rounded-2xl p-6 sticky top-6">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><Layout size={18} /></div>
                  <h2 className="text-base font-semibold text-white">Live Preview</h2>
                </div>
                <div className="space-y-4">
                  <div className="p-4 bg-[#0A0A0A] rounded-xl border border-[#2A2A2A] text-sm text-gray-400 leading-relaxed">
                    The floating widget in the <span className="text-[#C8FF00] font-medium">bottom-right corner</span> is your live preview. It behaves exactly as it would on your embedded website.
                  </div>
                  <ul className="space-y-3">
                    {[
                      "Changes are reflected immediately after saving",
                      "Test RAG responses with your uploaded documents",
                      "Verify ticket escalation end-to-end",
                    ].map((item) => (
                      <li key={item} className="flex gap-3 text-sm text-gray-500">
                        <Check size={14} className="text-[#C8FF00] flex-shrink-0 mt-0.5" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="pt-5 border-t border-[#2A2A2A]">
                    <p className="text-xs text-gray-600 leading-relaxed">
                      <strong className="text-gray-500">Testing Mode</strong> — Messages and tickets sent from this dashboard are real and stored in your organization's account.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      </div>
      </main>
    </>
  );
}
