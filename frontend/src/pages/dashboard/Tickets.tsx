import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { Search, Plus, X, MessageSquare, Phone, Mail, Send, Sparkles, Loader2 } from "lucide-react";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

// Backend ticket type (matches TicketSchema from backend)
interface BackendTicket {
  id: number;
  customer_query: string;
  customer_email: string | null;
  source: string;
  status: string;
  priority: string;
  created_at: string;
}

// Frontend ticket type for display
interface Ticket {
  id: string;
  customer: string;
  customerEmail: string;
  subject: string;
  channel: "chat" | "voice" | "email";
  priority: "high" | "medium" | "low";
  status: "open" | "pending" | "resolved" | "escalated";
  assignee: string;
  created: string;
  updated: string;
  messages: TicketMessage[];
}

interface TicketMessage {
  id: string;
  sender: "user" | "bot" | "agent";
  senderName: string;
  content: string;
  timestamp: string;
}

const fetchTickets = async (): Promise<Ticket[]> => {
  const token = localStorage.getItem("supportos_token");
  const res = await fetch(`${BACKEND_URL}/api/dashboard/tickets`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load tickets");
  const data: BackendTicket[] = await res.json();
  
  // Transform backend data to frontend format
  return data.map((t) => ({
    id: String(t.id),
    customer: t.customer_email || "Anonymous",
    customerEmail: t.customer_email || "",
    subject: "Miscellaneous",
    channel: t.source as "chat" | "voice" | "email",
    priority: t.priority as "high" | "medium" | "low",
    status: t.status.toLowerCase() as "open" | "pending" | "resolved" | "escalated",
    assignee: "—",
    created: t.created_at,
    updated: t.created_at,
    messages: [],
  }));
};

const statusTabs = ["All", "Open", "Pending", "Resolved", "Escalated"];

const statusColors: Record<string, string> = {
  open: "bg-danger/20 text-danger",
  pending: "bg-warning/20 text-warning",
  resolved: "bg-success/20 text-success",
  escalated: "bg-info/20 text-info",
};

const priorityColors: Record<string, string> = {
  high: "bg-danger/20 text-danger",
  medium: "bg-warning/20 text-warning",
  low: "bg-muted text-muted-foreground",
};

const channelIcons: Record<string, React.ReactNode> = {
  chat: <MessageSquare size={14} />,
  voice: <Phone size={14} />,
  email: <Mail size={14} />,
};

export default function TicketsPage() {
  const [activeTab, setActiveTab] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");

  const queryClient = useQueryClient();

  const { data: tickets = [], isLoading } = useQuery<Ticket[]>({
    queryKey: ["tickets"],
    queryFn: fetchTickets,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string, status: string }) => {
      const token = localStorage.getItem("supportos_token");
      const res = await fetch(`${BACKEND_URL}/api/dashboard/tickets/${id}`, {
        method: "PATCH",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });
      if (!res.ok) throw new Error("Failed to update status");
      return res.json();
    },
    onSuccess: (updatedTicket) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      if (selectedTicket && String(selectedTicket.id) === String(updatedTicket.id)) {
        setSelectedTicket({ ...selectedTicket, status: updatedTicket.status.toLowerCase() });
      }
    }
  });

  const filtered = tickets.filter((t) => {
    const matchTab = activeTab === "All" || t.status === activeTab.toLowerCase();
    const matchSearch = t.subject.toLowerCase().includes(search.toLowerCase()) || t.customer.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  return (
    <>
      <TopBar title="Tickets" />
      <main className="flex-1 overflow-y-auto p-6 relative">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div className="flex gap-2 flex-wrap">
              {statusTabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-all ${
                    activeTab === tab ? "bg-pop text-primary-foreground" : "bg-surface border border-[#2A2A2A] text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tickets..."
                  className="bg-surface border border-[#2A2A2A] rounded-sm pl-8 pr-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop transition-all w-48"
                />
              </div>
              <button className="bg-pop text-primary-foreground px-4 py-1.5 rounded-sm text-sm font-medium hover:bg-pop-muted transition-all flex items-center gap-2 active:scale-[0.97]">
                <Plus size={14} /> Create
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-surface border border-[#2A2A2A] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2A2A2A]">
                    {["ID", "Customer", "Subject", "Channel", "Priority", "Status", "Assignee", "Updated"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                        <Loader2 size={24} className="animate-spin mx-auto mb-2" />
                        Loading tickets...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                        No tickets found
                      </td>
                    </tr>
                  ) : (
                    filtered.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTicket(t)}
                        className="border-b border-[#1A1A1A] hover:bg-surface-2 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{t.id}</td>
                        <td className="px-4 py-3 text-foreground whitespace-nowrap">{t.customer}</td>
                        <td className="px-4 py-3 text-muted-foreground truncate max-w-[200px]">{t.subject}</td>
                        <td className="px-4 py-3 text-muted-foreground">{channelIcons[t.channel]}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityColors[t.priority]}`}>{t.priority}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[t.status]}`}>{t.status}</span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{t.assignee}</td>
                        <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap">{new Date(t.updated).toLocaleDateString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>

        {/* Ticket Detail Drawer */}
        <AnimatePresence>
          {selectedTicket && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-background/60 z-40"
                onClick={() => setSelectedTicket(null)}
              />
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="fixed right-0 top-0 bottom-0 w-full max-w-lg bg-[#0D0D0D] border-l border-[#2A2A2A] z-50 flex flex-col"
              >
                {/* Header */}
                <div className="p-4 border-b border-[#2A2A2A] flex items-center gap-3">
                  <span className="font-mono text-sm text-muted-foreground">{selectedTicket.id}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[selectedTicket.status]}`}>{selectedTicket.status}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityColors[selectedTicket.priority]}`}>{selectedTicket.priority}</span>
                  <button onClick={() => setSelectedTicket(null)} className="ml-auto text-muted-foreground hover:text-foreground" aria-label="Close">
                    <X size={20} />
                  </button>
                </div>

                {/* Customer info */}
                <div className="p-4 border-b border-[#2A2A2A]">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-surface-2 flex items-center justify-center text-xs font-medium text-foreground">
                      {selectedTicket.customer.split(" ").map((n) => n[0]).join("")}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{selectedTicket.customer}</p>
                      <p className="text-xs text-muted-foreground">{selectedTicket.customerEmail}</p>
                    </div>
                  </div>
                  <h3 className="mt-3 text-sm font-medium text-foreground">{selectedTicket.subject}</h3>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {selectedTicket.messages.length > 0 ? (
                    selectedTicket.messages.map((msg) => (
                      <div key={msg.id} className={`flex ${msg.sender === "agent" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                          msg.sender === "user" ? "bg-surface-2 text-foreground" :
                          msg.sender === "bot" ? "bg-[#1A1A1A] text-muted-foreground" :
                          "bg-pop-faint text-foreground"
                        }`}>
                          <p className="text-xs text-muted-foreground mb-1">
                            {msg.sender === "bot" ? "🤖 " : ""}{msg.senderName}
                          </p>
                          <p>{msg.content}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-sm text-muted-foreground py-8">No messages yet</div>
                  )}

                  {/* AI Suggestion */}
                  <div className="border border-dashed border-[#2A2A2A] rounded-lg p-3 mt-4">
                    <div className="flex items-center gap-2 text-xs text-pop mb-2">
                      <Sparkles size={12} />
                      <span className="font-medium">AI Suggestion</span>
                    </div>
                    <p className="text-sm text-muted-foreground italic">
                      "I've checked your refund status and it appears to be in processing. Refunds typically take 5-10 business days. I've flagged this for priority review by our finance team."
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button className="bg-pop text-primary-foreground px-3 py-1 rounded-sm text-xs font-medium hover:bg-pop-muted transition-all">Use This Reply</button>
                      <button className="text-xs text-muted-foreground hover:text-foreground transition-colors">Edit</button>
                    </div>
                  </div>
                </div>

                {/* Reply composer */}
                <div className="p-4 border-t border-[#2A2A2A]">
                  <div className="flex gap-2">
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Type your reply..."
                      rows={2}
                      className="flex-1 bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop transition-all resize-none"
                    />
                    <button className="bg-pop text-primary-foreground px-3 rounded-sm hover:bg-pop-muted transition-all self-end" aria-label="Send">
                      <Send size={16} />
                    </button>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button 
                      onClick={() => updateStatusMutation.mutate({ id: selectedTicket.id, status: "resolved" })}
                      disabled={updateStatusMutation.isPending}
                      className="bg-success/20 text-success px-3 py-1.5 rounded-sm text-xs font-medium hover:bg-success/30 transition-all disabled:opacity-50">
                      Resolve
                    </button>
                    <button 
                      onClick={() => updateStatusMutation.mutate({ id: selectedTicket.id, status: "escalated" })}
                      disabled={updateStatusMutation.isPending}
                      className="bg-warning/20 text-warning px-3 py-1.5 rounded-sm text-xs font-medium hover:bg-warning/30 transition-all disabled:opacity-50">
                      Escalate
                    </button>
                    {selectedTicket.status !== "open" && (
                      <button 
                        onClick={() => updateStatusMutation.mutate({ id: selectedTicket.id, status: "open" })}
                        disabled={updateStatusMutation.isPending}
                        className="bg-info/20 text-info px-3 py-1.5 rounded-sm text-xs font-medium hover:bg-info/30 transition-all disabled:opacity-50">
                        Reopen
                      </button>
                    )}
                    {selectedTicket.customerEmail && (
                      <a 
                        href={`mailto:${selectedTicket.customerEmail}?subject=Re: ${encodeURIComponent(selectedTicket.subject)}`}
                        className="ml-auto bg-surface border border-[#2A2A2A] text-foreground px-3 py-1.5 rounded-sm text-xs font-medium hover:bg-surface-2 transition-all flex items-center gap-2">
                        <Mail size={14} />
                        Email Customer
                      </a>
                    )}
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}
