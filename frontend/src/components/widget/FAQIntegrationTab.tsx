/**
 * FAQIntegrationTab.tsx
 *
 * The FAQ widget configuration panel inside the Integrations page.
 * Features:
 *  - Fetch org's FAQs and let them pick which to show (checkbox + ordering via drag handles)
 *  - >6 selected → searchbar always shown + a "top 6" ordering hint
 *  - ≤6 selected → searchbar is user-configurable (always/never)
 *  - Accent color picker
 *  - Live preview: pricing skeleton → FAQWidget → footer skeleton
 */

import { useState, useEffect } from "react";
import {
  Save, Check, Search, Palette,
  ChevronUp, ChevronDown, Maximize2, X,
  Code2, Copy, ShieldCheck, Globe, Plus, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import FAQWidget, { FAQItem } from "@/components/widget/FAQWidget";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL || "http://localhost:8080";
interface FAQIntegrationTabProps {
  token: string | null;
  apiKey: string;
}

interface RawFAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export default function FAQIntegrationTab({ token, apiKey }: FAQIntegrationTabProps) {
  // All org FAQs
  const [allFaqs, setAllFaqs] = useState<RawFAQ[]>([]);
  const [loadingFaqs, setLoadingFaqs] = useState(true);

  // Widget config state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);   // ordered
  const [accentColor, setAccentColor] = useState("#C8FF00");
  const [searchbarMode, setSearchbarMode] = useState<"always" | "never" | "auto">("auto");
  const [saving, setSaving] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [activeSnippetTab, setActiveSnippetTab] = useState<"html" | "react" | "next">("html");
  const [copied, setCopied] = useState(false);
  const [allowedDomains, setAllowedDomains] = useState<string[]>([]);
  const [newDomain, setNewDomain] = useState("");

  // Fetch all org FAQs
  useEffect(() => {
    async function load() {
      if (!token) return;
      try {
        const [faqRes, cfgRes] = await Promise.all([
          axios.get(`${BACKEND_URL}/api/dashboard/faqs`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`${BACKEND_URL}/api/dashboard/widget-config`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        
        console.log("FAQ Integration Tab: Fetched FAQs:", faqRes.data);
        setAllFaqs(faqRes.data || []);
        
        const cfg = cfgRes.data;
        setSelectedIds(cfg.faq_selected_ids || []);
        setAccentColor(cfg.faq_accent_color || "#C8FF00");
        setSearchbarMode(cfg.faq_show_searchbar || "auto");
        setAllowedDomains(cfg.allowed_domains || []);
      } catch (e) {
        console.error("FAQ Integration Tab: Fetch error:", e);
        toast.error("Failed to load FAQ configuration");
      } finally {
        setLoadingFaqs(false);
      }
    }
    load();
  }, [token]);

  const toggleFaq = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const moveUp = (id: string) => {
    setSelectedIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx <= 0) return prev;
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  };

  const moveDown = (id: string) => {
    setSelectedIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0 || idx >= prev.length - 1) return prev;
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next;
    });
  };

  const save = async () => {
    if (!token) return;
    setSaving(true);
    try {
      // Fetch full current config first to avoid overwriting unrelated fields
      const cfgRes = await axios.get(`${BACKEND_URL}/api/dashboard/widget-config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const currentCfg = cfgRes.data || {};

      await axios.patch(`${BACKEND_URL}/api/dashboard/widget-config`, {
        ...currentCfg,
        faq_selected_ids: selectedIds,
        faq_accent_color: accentColor,
        faq_show_searchbar: searchbarMode,
        allowed_domains: allowedDomains,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success("FAQ widget configuration saved");
    } catch (e) {
      console.error("FAQ Integration Tab: Save error:", e);
      toast.error("Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    const snippet = 
      activeSnippetTab === "html" ? `<div id="skill-faq-root"></div>\n<script>\n  window.SkillFAQ = { org: '${apiKey}', container: '#skill-faq-root', backendUrl: '${BACKEND_URL}' };\n</script>\n<script async src="${FRONTEND_URL}/faq-loader.js"></script>` :
      activeSnippetTab === "react" ? `import { useEffect } from 'react';\n\nexport default function FAQSection() {\n  useEffect(() => {\n    window.SkillFAQ = { org: '${apiKey}', container: '#skill-faq-root', backendUrl: '${BACKEND_URL}' };\n    const s = document.createElement('script');\n    s.src = '${FRONTEND_URL}/faq-loader.js';\n    s.async = true;\n    document.body.appendChild(s);\n    return () => document.body.removeChild(s);\n  }, []);\n  return <div id="skill-faq-root" />;\n}` :
      `import Script from 'next/script';\n\nexport default function FAQSection() {\n  return (\n    <>\n      <div id="skill-faq-root" />\n      <Script id="faq-config">{\`window.SkillFAQ = { org: '${apiKey}', container: '#skill-faq-root', backendUrl: '${BACKEND_URL}' }\`}</Script>\n      <Script src="${FRONTEND_URL}/faq-loader.js" strategy="lazyOnload" />\n    </>\n  );\n}`;
    
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Snippet copied!");
  };

  const addDomain = () => {
    if (!newDomain.trim()) return;
    const domain = newDomain.trim().toLowerCase();
    if (allowedDomains.includes(domain)) return;
    setAllowedDomains([...allowedDomains, domain]);
    setNewDomain("");
  };

  const removeDomain = (domain: string) => {
    setAllowedDomains(allowedDomains.filter(d => d !== domain));
  };

  // Build the ordered FAQ list for preview
  const previewFaqs: FAQItem[] = selectedIds
    .map((id) => allFaqs.find((f) => f.id === id))
    .filter(Boolean) as FAQItem[];

  const moreThanSix = selectedIds.length > 6;
  const effectiveSearchbar = moreThanSix ? "always" : searchbarMode;

  if (loadingFaqs) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#C8FF00]" />
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
      {/* ------------------------------------------------------------------ */}
      {/* Left: Config panel                                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="space-y-6">

        {/* Section: Embed Code */}
        <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#2A2A2A] flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><Code2 size={16} /></div>
              <h2 className="text-sm font-semibold text-white">Embed Code</h2>
            </div>
            <button
              onClick={handleCopy}
              className="flex items-center gap-2 px-3 py-1.5 bg-[#2A2A2A] hover:bg-[#333] text-xs text-white rounded-lg transition-colors"
            >
              {copied ? <Check size={12} className="text-[#C8FF00]" /> : <Copy size={12} />}
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <div className="p-5">
            <div className="flex gap-4 mb-4 border-b border-[#2A2A2A]">
              {(["html", "react", "next"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setActiveSnippetTab(t)}
                  className={`pb-3 text-xs font-medium uppercase tracking-wider transition-colors relative ${
                    activeSnippetTab === t ? "text-[#C8FF00]" : "text-gray-500 hover:text-gray-300"
                  }`}
                >
                  {t}
                  {activeSnippetTab === t && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#C8FF00]" />}
                </button>
              ))}
            </div>
            <pre className="bg-[#0A0A0A] p-4 rounded-xl border border-[#2A2A2A] overflow-x-auto text-xs text-gray-400 font-mono leading-relaxed whitespace-pre-wrap">
              {activeSnippetTab === "html" && `<div id="skill-faq-root"></div>\n<script>\n  window.SkillFAQ = {\n    org: '${apiKey}',\n    container: '#skill-faq-root',\n    backendUrl: '${BACKEND_URL}',\n    theme: 'dark'\n  }\n</script>\n<script async src="${FRONTEND_URL}/faq-loader.js"></script>`}
              {activeSnippetTab === "react" && `import { useEffect } from 'react';\n\nexport default function FAQSection() {\n  useEffect(() => {\n    window.SkillFAQ = { org: '${apiKey}', container: '#skill-faq-root', backendUrl: '${BACKEND_URL}', theme: 'dark' };\n    const s = document.createElement('script');\n    s.src = '${FRONTEND_URL}/faq-loader.js';\n    s.async = true;\n    document.body.appendChild(s);\n    return () => document.body.removeChild(s);\n  }, []);\n  return <div id="skill-faq-root" />;\n}`}
              {activeSnippetTab === "next" && `import Script from 'next/script';\n\nexport default function FAQSection() {\n  return (\n    <>\n      <div id="skill-faq-root" />\n      <Script id="faq-config">{\`window.SkillFAQ = { org: '${apiKey}', container: '#skill-faq-root', backendUrl: '${BACKEND_URL}', theme: 'dark' }\`}</Script>\n      <Script src="${FRONTEND_URL}/faq-loader.js" strategy="lazyOnload" />\n    </>\n  );\n}`}
            </pre>
          </div>
        </section>

        {/* FAQ Picker */}
        <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#2A2A2A] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Select FAQs to Display</h2>
              <p className="text-xs text-gray-500 mt-0.5">{selectedIds.length} selected — top 6 shown first</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${selectedIds.length > 6 ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-[#C8FF00]/10 text-[#C8FF00] border border-[#C8FF00]/20"}`}>
                {selectedIds.length > 6 ? `${selectedIds.length} — searchbar forced on` : `${selectedIds.length}/6 shown`}
              </span>
              <button
                onClick={save}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] hover:bg-[#B6E600] disabled:opacity-60 text-black text-sm font-semibold rounded-lg transition-colors"
              >
                <Save size={13} />
                {saving ? "Saving…" : "Save Selection"}
              </button>
            </div>
          </div>

          {allFaqs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-gray-600 text-sm">No FAQs found. Create some in the <span className="text-[#C8FF00]">FAQs page</span> first.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#1A1A1A] max-h-96 overflow-y-auto">
              {allFaqs.map((faq) => {
                const isSelected = selectedIds.includes(faq.id);
                const order = selectedIds.indexOf(faq.id);
                const isTop6 = order >= 0 && order < 6;
                return (
                  <div
                    key={faq.id}
                    className={`flex items-center gap-3 px-5 py-3.5 cursor-pointer transition-colors group ${isSelected ? "bg-[#161616]" : "hover:bg-[#0F0F0F]"}`}
                    onClick={() => toggleFaq(faq.id)}
                  >
                    {/* Checkbox */}
                    <div className={`w-5 h-5 rounded-md border flex-shrink-0 flex items-center justify-center transition-all ${isSelected ? "border-[#C8FF00] bg-[#C8FF00]" : "border-[#333] group-hover:border-[#555]"}`}>
                      {isSelected && <Check size={12} color="#000" strokeWidth={3} />}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{faq.question}</p>
                      <span className="text-xs text-gray-600">{faq.category}</span>
                    </div>

                    {/* Order badge + move buttons */}
                    {isSelected && (
                      <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                        <span className={`text-xs w-6 h-6 rounded-full flex items-center justify-center font-bold ${isTop6 ? "bg-[#C8FF00] text-black" : "bg-[#2A2A2A] text-gray-400"}`}>
                          {order + 1}
                        </span>
                        <button
                          onClick={() => moveUp(faq.id)}
                          disabled={order === 0}
                          className="text-gray-600 hover:text-white disabled:opacity-20 p-0.5 rounded"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          onClick={() => moveDown(faq.id)}
                          disabled={order === selectedIds.length - 1}
                          className="text-gray-600 hover:text-white disabled:opacity-20 p-0.5 rounded"
                        >
                          <ChevronDown size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Customization */}
        <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#2A2A2A] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><Palette size={16} /></div>
              <h2 className="text-sm font-semibold text-white">Appearance</h2>
            </div>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] hover:bg-[#B6E600] disabled:opacity-60 text-black text-sm font-semibold rounded-lg transition-colors"
            >
              <Save size={13} />
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
          <div className="p-5 space-y-5">
            {/* Accent color */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Accent Color</label>
              <div className="flex gap-3 items-center">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-10 h-10 bg-transparent border-none cursor-pointer rounded overflow-hidden"
                />
                <input
                  type="text"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="flex-1 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C8FF00] font-mono"
                />
              </div>
            </div>

            {/* Search bar toggle */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Search size={14} className="text-gray-500" />
                <label className="text-sm font-medium text-gray-400">Search Bar</label>
                {moreThanSix && (
                  <span className="text-xs text-amber-400 ml-1">(forced on — more than 6 FAQs)</span>
                )}
              </div>
              <div className="flex gap-2">
                {(["auto", "always", "never"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => !moreThanSix && setSearchbarMode(mode)}
                    disabled={moreThanSix}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition-all capitalize ${
                      effectiveSearchbar === mode && (mode === "always" || (mode === "auto" && !moreThanSix) || mode === "never")
                        ? "border-[#C8FF00] bg-[#C8FF00]/10 text-[#C8FF00]"
                        : searchbarMode === mode
                        ? "border-[#C8FF00] bg-[#C8FF00]/10 text-[#C8FF00]"
                        : "border-[#2A2A2A] text-gray-400 hover:border-[#3A3A3A] disabled:opacity-40"
                    }`}
                  >
                    {mode === "auto" ? "Auto (>6)" : mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section: Security */}
        <section className="bg-[#111111] border border-[#2A2A2A] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#2A2A2A] flex items-center gap-3">
            <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><ShieldCheck size={16} /></div>
            <h2 className="text-sm font-semibold text-white">Security & Domains</h2>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-2">Allowed Domains</label>
              <div className="flex gap-2 mb-3">
                <div className="relative flex-1">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" size={14} />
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
                  className="px-3 py-2 bg-[#2A2A2A] hover:bg-[#333] text-white font-semibold rounded-lg text-xs transition-colors flex items-center gap-2"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {allowedDomains.length === 0 ? (
                  <span className="text-xs text-gray-600 italic">No restrictions — open to all domains</span>
                ) : (
                  allowedDomains.map((domain) => (
                    <div key={domain} className="flex items-center gap-2 px-3 py-1 bg-[#1A1A1A] border border-[#2A2A2A] rounded-full text-[10px] text-gray-300">
                      {domain}
                      <button onClick={() => removeDomain(domain)} className="text-gray-600 hover:text-red-400 transition-colors">
                        <Trash2 size={10} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <button
              onClick={save}
              disabled={saving}
              className="w-full py-2 bg-[#C8FF00] hover:bg-[#B6E600] disabled:opacity-60 text-black text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 mt-2"
            >
              <Save size={14} />
              {saving ? "Saving…" : "Save Security Settings"}
            </button>
          </div>
        </section>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Right: Live preview — mock landing page                            */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <div className="sticky top-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#C8FF00] animate-pulse" />
              <span className="text-xs text-gray-500 font-medium uppercase tracking-wider">Live Preview</span>
            </div>
            <button
              onClick={() => setIsPreviewOpen(true)}
              className="p-1.5 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-gray-400 hover:text-[#C8FF00] hover:border-[#C8FF00]/30 transition-all"
              title="Full screen preview"
            >
              <Maximize2 size={14} />
            </button>
          </div>

          <div
            className="rounded-2xl overflow-hidden border border-[#2A2A2A] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
            style={{ background: "#060606", maxHeight: "65vh", overflowY: "auto" }}
          >
            {/* Mock Pricing section skeleton (Reduced height) */}
            <div style={{ background: "#0A0A0A", padding: "32px 24px 24px", borderBottom: "1px solid #111" }}>
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <div style={{ width: 50, height: 10, background: "#1A1A1A", borderRadius: 4, margin: "0 auto 10px" }} />
                <div style={{ width: 140, height: 20, background: "#1A1A1A", borderRadius: 6, margin: "0 auto 8px" }} />
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
                {[0, 1, 2].map((i) => (
                  <div key={i} style={{ width: 120, height: 120, background: i === 1 ? "#141414" : "#0E0E0E", borderRadius: 10, border: `1px solid ${i === 1 ? "#2A2A2A" : "#181818"}` }} />
                ))}
              </div>
            </div>

            {/* The actual FAQWidget */}
            <FAQWidget
              faqs={previewFaqs}
              accentColor={accentColor}
              showSearchbar={effectiveSearchbar}
              companyName="Your Company"
            />

            {/* Mock Footer skeleton */}
            <div style={{ background: "#080808", padding: "32px", borderTop: "1px solid #111" }}>
              <div style={{ display: "flex", gap: 48, marginBottom: 32 }}>
                {[120, 80, 80, 80].map((w, i) => (
                  <div key={i} style={{ flex: i === 0 ? 2 : 1 }}>
                    <div style={{ width: w, height: 12, background: "#1A1A1A", borderRadius: 4, marginBottom: 16 }} />
                    {[0, 1, 2].map((j) => (
                      <div key={j} style={{ width: "70%", height: 8, background: "#141414", borderRadius: 3, marginBottom: 10 }} />
                    ))}
                  </div>
                ))}
              </div>
              <div style={{ borderTop: "1px solid #111", paddingTop: 20, display: "flex", justifyContent: "space-between" }}>
                <div style={{ width: 140, height: 8, background: "#141414", borderRadius: 3 }} />
                <div style={{ width: 80, height: 8, background: "#141414", borderRadius: 3 }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* ------------------------------------------------------------------ */}
      {/* Full Screen Preview Modal                                           */}
      {/* ------------------------------------------------------------------ */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8">
          <div 
            className="absolute inset-0 bg-black/80 backdrop-blur-sm" 
            onClick={() => setIsPreviewOpen(false)}
          />
          <div 
            className="relative w-full max-w-6xl h-full bg-[#060606] border border-[#2A2A2A] rounded-3xl overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in duration-300"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#2A2A2A] bg-[#0A0A0A] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#C8FF00]/10 rounded-lg text-[#C8FF00]"><Maximize2 size={18} /></div>
                <div>
                  <h3 className="text-white font-semibold">Full Screen FAQ Preview</h3>
                  <p className="text-xs text-gray-500">Previewing how your FAQs will appear on your landing page</p>
                </div>
              </div>
              <button 
                onClick={() => setIsPreviewOpen(false)}
                className="p-2 hover:bg-[#1A1A1A] rounded-full text-gray-400 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto bg-[#060606] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              <div className="max-w-4xl mx-auto py-20 px-6">
                
                {/* Landing Page Context Skeleton (Top) */}
                <div className="mb-16 text-center">
                  <div className="w-32 h-4 bg-[#1A1A1A] rounded-full mx-auto mb-8 animate-pulse" />
                  <div className="w-3/4 max-w-xl h-12 bg-[#141414] rounded-xl mx-auto mb-6 animate-pulse" />
                  <div className="w-1/2 max-w-sm h-4 bg-[#0F0F0F] rounded-lg mx-auto mb-2 animate-pulse" />
                  <div className="w-1/3 max-w-xs h-4 bg-[#0F0F0F] rounded-lg mx-auto animate-pulse" />
                </div>

                {/* The Actual Widget */}
                <FAQWidget
                  faqs={previewFaqs}
                  accentColor={accentColor}
                  showSearchbar={effectiveSearchbar}
                  companyName="Your Company"
                />

                {/* Footer Skeleton Context */}
                <div className="mt-32 pt-16 border-t border-[#1A1A1A] grid grid-cols-2 md:grid-cols-4 gap-12 pb-20">
                  {[0, 1, 2, 3].map(i => (
                    <div key={i} className="space-y-4">
                      <div className="w-20 h-3 bg-[#1A1A1A] rounded" />
                      <div className="w-full h-2 bg-[#0F0F0F] rounded" />
                      <div className="w-3/4 h-2 bg-[#0F0F0F] rounded" />
                      <div className="w-1/2 h-2 bg-[#0F0F0F] rounded" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
