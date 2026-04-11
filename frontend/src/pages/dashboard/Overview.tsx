import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { mockTickets, analyticsData, topQuestions } from "@/data/mockData";
import { TrendingUp, TrendingDown, Bot, Clock, AlertCircle } from "lucide-react";
import { AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";

const stats = [
  { label: "Total Tickets", value: "1,247", change: 12.5, icon: AlertCircle },
  { label: "AI Resolution Rate", value: "73%", change: 5.2, icon: Bot },
  { label: "Avg Response Time", value: "< 30s", change: -18, icon: Clock },
  { label: "Open Tickets", value: "23", change: -8, icon: TrendingDown },
];

const pieData = [
  { name: "AI Resolved", value: 65, color: "#C8FF00" },
  { name: "Escalated", value: 20, color: "#F59E0B" },
  { name: "Pending", value: 15, color: "#333333" },
];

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

export default function OverviewPage() {
  const chartData = analyticsData.slice(-14);

  return (
    <>
      <TopBar title="Dashboard" />
      <main className="flex-1 overflow-y-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          {/* Stats */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="bg-surface border border-[#2A2A2A] rounded-lg p-6"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">{s.label}</span>
                  <s.icon size={16} className="text-muted-foreground" />
                </div>
                <p className="text-2xl font-display font-bold text-foreground">{s.value}</p>
                <div className="mt-1 flex items-center gap-1">
                  {s.change > 0 ? (
                    <TrendingUp size={12} className="text-success" />
                  ) : (
                    <TrendingDown size={12} className="text-success" />
                  )}
                  <span className="text-xs text-success">{Math.abs(s.change)}%</span>
                  <span className="text-xs text-muted-foreground">vs last month</span>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-3 gap-4 mt-6">
            <div className="lg:col-span-2 bg-surface border border-[#2A2A2A] rounded-lg p-6">
              <h3 className="text-sm font-semibold text-foreground mb-4">Ticket Volume Over Time</h3>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="popGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C8FF00" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#C8FF00" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "#111", border: "1px solid #2A2A2A", borderRadius: 8, fontSize: 13 }} />
                  <Area type="monotone" dataKey="conversations" stroke="#C8FF00" fill="url(#popGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6">
              <h3 className="text-sm font-semibold text-foreground mb-4">Resolution Breakdown</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" strokeWidth={0}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#111", border: "1px solid #2A2A2A", borderRadius: 8, fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-1 mt-2">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-muted-foreground">{d.name}</span>
                    <span className="ml-auto text-foreground font-medium">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Tickets */}
          <div className="mt-6 bg-surface border border-[#2A2A2A] rounded-lg overflow-hidden">
            <div className="p-6 pb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Recent Tickets</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2A2A2A]">
                    {["ID", "Customer", "Subject", "Status", "Priority", "Assignee"].map((h) => (
                      <th key={h} className="text-left px-6 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mockTickets.slice(0, 6).map((t) => (
                    <tr key={t.id} className="border-b border-[#1A1A1A] hover:bg-surface-2 transition-colors">
                      <td className="px-6 py-3 font-mono text-xs text-muted-foreground">{t.id}</td>
                      <td className="px-6 py-3 text-foreground">{t.customer}</td>
                      <td className="px-6 py-3 text-muted-foreground truncate max-w-[200px]">{t.subject}</td>
                      <td className="px-6 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[t.status]}`}>{t.status}</span>
                      </td>
                      <td className="px-6 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityColors[t.priority]}`}>{t.priority}</span>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">{t.assignee}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Questions */}
          <div className="mt-6 bg-surface border border-[#2A2A2A] rounded-lg p-6">
            <h3 className="text-sm font-semibold text-foreground mb-4">Top Questions</h3>
            <div className="space-y-3">
              {topQuestions.map((q, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs font-mono text-muted-foreground w-6">{i + 1}.</span>
                  <span className="text-sm text-foreground flex-1">{q.question}</span>
                  <span className="text-xs bg-surface-2 text-muted-foreground px-2 py-0.5 rounded-full">{q.count}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </main>
    </>
  );
}
