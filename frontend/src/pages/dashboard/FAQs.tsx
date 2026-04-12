import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { mockFAQs, mockFAQCategories } from "@/data/mockData";
import { Plus, Search, ChevronDown, ChevronUp, Edit2, Trash2, GripVertical, Sparkles, LayoutList, X } from "lucide-react";
import type { FAQ } from "@/types";
import FAQGenerator from "@/components/dashboard/FAQGenerator";

export default function FAQsPage() {
  const [activeTab, setActiveTab] = useState<"manage" | "generate">("manage");
  const [faqs] = useState<FAQ[]>(mockFAQs);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const categories = ["All", ...mockFAQCategories.map((c) => c.name)];
  const filtered = faqs.filter((f) => {
    const matchSearch = f.question.toLowerCase().includes(search.toLowerCase());
    const matchCat = activeCategory === "All" || f.category === activeCategory;
    return matchSearch && matchCat;
  });

  return (
    <>
      <TopBar title="FAQs" />
      <main className="flex-1 overflow-y-auto p-6 relative">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          {/* Tab Switcher */}
          <div className="flex bg-surface-2 p-1 rounded-sm w-fit mb-8 border border-[#2A2A2A]">
            <button
              onClick={() => setActiveTab("manage")}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-sm text-sm font-medium transition-all ${
                activeTab === "manage" ? "bg-pop text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutList size={16} /> Manage FAQs
            </button>
            <button
              onClick={() => setActiveTab("generate")}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-sm text-sm font-medium transition-all ${
                activeTab === "generate" ? "bg-pop text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles size={16} /> AI Generator
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "manage" ? (
              <motion.div
                key="manage"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 w-full sm:w-auto">
                    <div className="relative flex-1 max-w-sm">
                      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search FAQs..."
                        className="w-full bg-surface border border-[#2A2A2A] rounded-sm pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop transition-all"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => setDrawerOpen(true)}
                    className="bg-pop text-primary-foreground px-4 py-2 rounded-sm text-sm font-medium hover:bg-pop-muted transition-all flex items-center gap-2 active:scale-[0.97]"
                  >
                    <Plus size={16} /> Add FAQ
                  </button>
                </div>

                {/* Category tabs */}
                <div className="mt-4 flex gap-2 flex-wrap">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-all ${
                        activeCategory === cat ? "bg-pop text-primary-foreground" : "bg-surface border border-[#2A2A2A] text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* FAQ List */}
                <div className="mt-6 space-y-3">
                  {filtered.map((faq) => (
                    <motion.div
                      key={faq.id}
                      layout
                      className="bg-surface border border-[#2A2A2A] rounded-lg overflow-hidden"
                    >
                      <button
                        onClick={() => setExpanded(expanded === faq.id ? null : faq.id)}
                        className="w-full flex items-center gap-3 p-4 text-left"
                      >
                        <GripVertical size={14} className="text-muted-foreground shrink-0" />
                        <span className="text-sm font-medium text-foreground flex-1">{faq.question}</span>
                        <span className="text-xs bg-surface-2 text-muted-foreground px-2 py-0.5 rounded-full mr-2">{faq.category}</span>
                        {expanded === faq.id ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                      </button>
                      <AnimatePresence>
                        {expanded === faq.id && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-4 pt-0 border-t border-[#1A1A1A]">
                              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{faq.answer}</p>
                              <div className="mt-3 flex items-center gap-2">
                                {faq.tags.map((tag) => (
                                  <span key={tag} className="text-xs bg-surface-2 text-muted-foreground px-2 py-0.5 rounded">{tag}</span>
                                ))}
                                <div className="ml-auto flex gap-2">
                                  <button className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Edit">
                                    <Edit2 size={14} />
                                  </button>
                                  <button className="text-muted-foreground hover:text-danger transition-colors" aria-label="Delete">
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="generate"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
              >
                <FAQGenerator />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Category Management */}
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-foreground mb-3">Manage Categories</h3>
          <div className="flex flex-wrap gap-2">
            {mockFAQCategories.map((cat) => (
              <div key={cat.id} className="flex items-center gap-2 bg-surface border border-[#2A2A2A] rounded-full px-3 py-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                <span className="text-xs text-foreground">{cat.name}</span>
                <button className="text-muted-foreground hover:text-danger transition-colors" aria-label="Remove category">
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Add/Edit Drawer */}
        <AnimatePresence>
          {drawerOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-background/60 z-40"
                onClick={() => setDrawerOpen(false)}
              />
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-[#0D0D0D] border-l border-[#2A2A2A] z-50 p-6 overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-display font-semibold text-lg text-foreground">Add FAQ</h3>
                  <button onClick={() => setDrawerOpen(false)} className="text-muted-foreground hover:text-foreground" aria-label="Close">
                    <X size={20} />
                  </button>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-foreground block mb-1.5">Question</label>
                    <input className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all" placeholder="Enter question..." />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground block mb-1.5">Answer</label>
                    <textarea rows={5} className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all resize-none" placeholder="Enter answer (Markdown supported)..." />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground block mb-1.5">Category</label>
                    <select className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all">
                      {mockFAQCategories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground block mb-1.5">Tags</label>
                    <input className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all" placeholder="Comma-separated tags..." />
                  </div>
                  <button className="w-full bg-pop text-primary-foreground font-medium py-2.5 rounded-sm hover:bg-pop-muted transition-all active:scale-[0.97] text-sm mt-4">
                    Save FAQ
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}
