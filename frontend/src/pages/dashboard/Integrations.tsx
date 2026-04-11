import { useState } from "react";
import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { defaultWidgetConfig } from "@/data/mockData";
import { MessageSquare, HelpCircle, Copy, Check } from "lucide-react";
import type { WidgetConfig } from "@/types";

export default function IntegrationsPage() {
  const [config, setConfig] = useState<WidgetConfig>(defaultWidgetConfig);
  const [copiedChat, setCopiedChat] = useState(false);
  const [copiedFAQ, setCopiedFAQ] = useState(false);
  const [chatTab, setChatTab] = useState<"html" | "react" | "next">("html");
  const [faqTab, setFaqTab] = useState<"html" | "react" | "next">("html");

  const chatSnippet = `<script src="https://cdn.supportos.com/widget.js"></script>\n<script>\n  SupportOS.init({\n    orgId: "acme-inc",\n    accentColor: "${config.accentColor}",\n    welcomeMessage: "${config.welcomeMessage}",\n    position: "${config.position}"\n  });\n</script>`;

  const faqSnippet = `<script src="https://cdn.supportos.com/faq.js"></script>\n<div id="supportos-faq"\n  data-org="acme-inc"\n  data-theme="dark"\n  data-max-items="10">\n</div>`;

  const copyToClipboard = (text: string, setter: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  return (
    <>
      <TopBar title="Integrations" />
      <main className="flex-1 overflow-y-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Chatbot Widget */}
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6">
              <div className="flex items-center gap-3 mb-1">
                <MessageSquare className="text-pop" size={20} />
                <h3 className="font-display font-semibold text-lg text-foreground">AI Chatbot Widget</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">Embed a smart chat assistant on your website</p>

              {/* Settings */}
              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">Welcome Message</label>
                  <input
                    value={config.welcomeMessage}
                    onChange={(e) => setConfig({ ...config, welcomeMessage: e.target.value })}
                    className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2 text-sm text-foreground focus:outline-none focus:border-pop transition-all"
                  />
                </div>
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-medium text-muted-foreground block mb-1">Position</label>
                    <select
                      value={config.position}
                      onChange={(e) => setConfig({ ...config, position: e.target.value as WidgetConfig["position"] })}
                      className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2 text-sm text-foreground focus:outline-none focus:border-pop transition-all"
                    >
                      <option value="bottom-right">Bottom Right</option>
                      <option value="bottom-left">Bottom Left</option>
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="text-xs font-medium text-muted-foreground block mb-1">Show Avatar</label>
                    <button
                      onClick={() => setConfig({ ...config, showAvatar: !config.showAvatar })}
                      className={`w-12 h-6 rounded-full transition-all ${config.showAvatar ? "bg-pop" : "bg-[#2A2A2A]"}`}
                    >
                      <div className={`w-5 h-5 rounded-full bg-foreground transition-transform ${config.showAvatar ? "translate-x-6" : "translate-x-0.5"}`} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Preview */}
              <div className="bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg p-4 mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#333]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#333]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#333]" />
                  </div>
                  <span className="text-xs text-muted-foreground flex-1 text-center">yoursite.com</span>
                </div>
                <div className="relative h-48 bg-[#111] rounded">
                  <div className={`absolute bottom-3 ${config.position === "bottom-right" ? "right-3" : "left-3"}`}>
                    <div className="bg-surface-2 border border-[#2A2A2A] rounded-lg w-56 shadow-lg">
                      <div className="p-3 border-b border-[#2A2A2A] flex items-center gap-2">
                        {config.showAvatar && <div className="w-6 h-6 rounded-full bg-pop flex items-center justify-center text-primary-foreground text-xs">🤖</div>}
                        <span className="text-xs font-medium text-foreground">Support</span>
                      </div>
                      <div className="p-3">
                        <div className="bg-[#1A1A1A] rounded px-2.5 py-1.5 text-xs text-muted-foreground mb-2">{config.welcomeMessage}</div>
                        <div className="bg-[#0D0D0D] border border-[#2A2A2A] rounded px-2.5 py-1.5 text-xs text-muted-foreground">Type a message...</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Code */}
              <div>
                <div className="flex gap-2 mb-3">
                  {(["html", "react", "next"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setChatTab(t)}
                      className={`px-3 py-1 rounded-sm text-xs font-medium transition-all ${chatTab === t ? "bg-pop text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}
                    >
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <pre className="bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg p-4 text-xs text-muted-foreground font-mono overflow-x-auto">
                    {chatSnippet}
                  </pre>
                  <button
                    onClick={() => copyToClipboard(chatSnippet, setCopiedChat)}
                    className="absolute top-3 right-3 bg-pop text-primary-foreground px-3 py-1 rounded-sm text-xs font-medium hover:bg-pop-muted transition-all flex items-center gap-1"
                  >
                    {copiedChat ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy</>}
                  </button>
                </div>
              </div>
            </div>

            {/* FAQ Widget */}
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6">
              <div className="flex items-center gap-3 mb-1">
                <HelpCircle className="text-pop" size={20} />
                <h3 className="font-display font-semibold text-lg text-foreground">FAQ Widget</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">Embed a searchable FAQ section on any page</p>

              {/* Preview */}
              <div className="bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg p-4 mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#333]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#333]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#333]" />
                  </div>
                  <span className="text-xs text-muted-foreground flex-1 text-center">yoursite.com/help</span>
                </div>
                <div className="bg-[#111] rounded p-4 space-y-2">
                  <div className="bg-[#0D0D0D] border border-[#2A2A2A] rounded px-3 py-2 text-xs text-muted-foreground">🔍 Search FAQs...</div>
                  {["How do I track my order?", "What is your return policy?", "Do you offer free shipping?"].map((q) => (
                    <div key={q} className="bg-surface-2 border border-[#2A2A2A] rounded px-3 py-2.5 text-xs text-foreground flex items-center justify-between">
                      {q}
                      <ChevronDown size={12} className="text-muted-foreground" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Code */}
              <div>
                <div className="flex gap-2 mb-3">
                  {(["html", "react", "next"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setFaqTab(t)}
                      className={`px-3 py-1 rounded-sm text-xs font-medium transition-all ${faqTab === t ? "bg-pop text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}
                    >
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <pre className="bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg p-4 text-xs text-muted-foreground font-mono overflow-x-auto">
                    {faqSnippet}
                  </pre>
                  <button
                    onClick={() => copyToClipboard(faqSnippet, setCopiedFAQ)}
                    className="absolute top-3 right-3 bg-pop text-primary-foreground px-3 py-1 rounded-sm text-xs font-medium hover:bg-pop-muted transition-all flex items-center gap-1"
                  >
                    {copiedFAQ ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </main>
    </>
  );
}

function ChevronDown({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
