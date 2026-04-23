/**
 * FAQWidget.tsx
 *
 * The embeddable FAQ section component. Renders as a self-contained
 * accordion-based FAQ section that can be embedded on any website.
 *
 * Used in two contexts:
 *  1. Live preview inside the dashboard Integrations → FAQ tab
 *  2. The actual embedded component on external websites (future FAQEmbed route)
 */

import { useState, useMemo } from "react";

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export interface FAQWidgetProps {
  faqs: FAQItem[];
  accentColor?: string;
  /** "always" | "never" | "auto" — auto shows searchbar only when faqs.length > 6 */
  showSearchbar?: "always" | "never" | "auto";
  companyName?: string;
}

export default function FAQWidget({
  faqs,
  accentColor = "#C8FF00",
  showSearchbar = "auto",
  companyName = "Us",
}: FAQWidgetProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const shouldShowSearch =
    showSearchbar === "always" ||
    (showSearchbar === "auto" && faqs.length > 6);

  const visible = useMemo(() => {
    if (!query.trim()) return faqs;
    const q = query.toLowerCase();
    return faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [faqs, query]);

  const toggle = (id: string) => setOpenId((prev) => (prev === id ? null : id));

  return (
    <section
      style={{
        background: "#0A0A0A",
        color: "#F5F5F5",
        fontFamily: "'DM Sans', 'Inter', sans-serif",
        padding: "80px 0",
        width: "100%",
      }}
    >
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "0 24px" }}>
        {/* Section header */}
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: `${accentColor}18`,
              border: `1px solid ${accentColor}40`,
              borderRadius: 100,
              padding: "6px 16px",
              fontSize: 12,
              fontWeight: 600,
              color: accentColor,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            FAQ
          </div>
          <h2
            style={{
              fontSize: "clamp(28px, 4vw, 42px)",
              fontWeight: 800,
              color: "#F5F5F5",
              margin: "0 0 14px",
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
            }}
          >
            Frequently Asked Questions
          </h2>
          <p style={{ fontSize: 16, color: "#666", maxWidth: 480, margin: "0 auto" }}>
            Everything you need to know about {companyName}. Can't find the answer? Our support team is here to help.
          </p>
        </div>

        {/* Search bar */}
        {shouldShowSearch && (
          <div
            style={{
              position: "relative",
              marginBottom: 32,
            }}
          >
            {/* Search icon */}
            <svg
              style={{
                position: "absolute",
                left: 16,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#555",
              }}
              width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search questions…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                width: "100%",
                background: "#111",
                border: `1px solid ${query ? accentColor : "#242424"}`,
                borderRadius: 12,
                padding: "13px 16px 13px 44px",
                color: "#F5F5F5",
                fontSize: 14,
                outline: "none",
                transition: "border-color 0.2s",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                style={{
                  position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer", color: "#555",
                  fontSize: 18, lineHeight: 1, padding: 0,
                }}
              >
                ×
              </button>
            )}
          </div>
        )}

        {/* Empty state */}
        {visible.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#444" }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: "0 auto 16px", display: "block" }}>
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <p style={{ fontSize: 15, color: "#555" }}>No questions match "{query}"</p>
          </div>
        )}

        {/* FAQ Accordion */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {visible.map((faq, idx) => {
            const isOpen = openId === faq.id;
            return (
              <div
                key={faq.id}
                style={{
                  background: isOpen ? "#111" : "#0E0E0E",
                  border: `1px solid ${isOpen ? accentColor + "50" : "#1C1C1C"}`,
                  borderRadius: 14,
                  overflow: "hidden",
                  transition: "border-color 0.25s, background 0.25s",
                }}
              >
                <button
                  onClick={() => toggle(faq.id)}
                  style={{
                    width: "100%",
                    padding: "18px 20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left",
                    color: "#F5F5F5",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                    {/* Number badge */}
                    <span
                      style={{
                        minWidth: 26, height: 26, borderRadius: "50%",
                        background: isOpen ? accentColor : "#1C1C1C",
                        color: isOpen ? "#000" : "#555",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 11, fontWeight: 700, flexShrink: 0,
                        transition: "background 0.25s, color 0.25s",
                      }}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.4, color: isOpen ? "#FFF" : "#DDD" }}>
                      {faq.question}
                    </span>
                  </div>
                  {/* Chevron */}
                  <svg
                    width="18" height="18" viewBox="0 0 24 24" fill="none"
                    stroke={isOpen ? accentColor : "#555"} strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round"
                    style={{ flexShrink: 0, transition: "transform 0.25s, stroke 0.25s", transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {/* Answer — CSS height trick for smooth open/close */}
                <div
                  style={{
                    maxHeight: isOpen ? 600 : 0,
                    overflow: "hidden",
                    transition: "max-height 0.35s cubic-bezier(0.4,0,0.2,1)",
                  }}
                >
                  <div style={{ padding: "0 20px 20px 58px" }}>
                    <p style={{ fontSize: 14, color: "#999", lineHeight: 1.75, margin: 0 }}>
                      {faq.answer}
                    </p>
                    <span
                      style={{
                        display: "inline-block", marginTop: 14, fontSize: 11,
                        color: accentColor, background: `${accentColor}14`,
                        border: `1px solid ${accentColor}30`,
                        borderRadius: 100, padding: "3px 10px",
                        fontWeight: 600, letterSpacing: "0.04em",
                      }}
                    >
                      {faq.category}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        {visible.length > 0 && (
          <div style={{ textAlign: "center", marginTop: 48, fontSize: 13, color: "#3A3A3A" }}>
            Still have questions?{" "}
            <span style={{ color: accentColor, fontWeight: 600 }}>
              Contact support →
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
