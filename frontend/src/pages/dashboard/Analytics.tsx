import { useState } from "react";
import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { analyticsData } from "@/data/mockData";
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine,
} from "recharts";

const dateRanges = ["7 days", "30 days", "90 days"];

const metrics = [
  { label: "Total Conversations", value: "3,847" },
  { label: "AI Handled", value: "73%" },
  { label: "Human Escalations", value: "412" },
  { label: "Avg Session Duration", value: "2m 34s" },
  { label: "CSAT Score", value: "87%" },
  { label: "First Response Time", value: "< 30s" },
];

const channelData = [
  { name: "Chat", value: 58, color: "#C8FF00" },
  { name: "Voice", value: 25, color: "#3B82F6" },
  { name: "Email", value: 17, color: "#F59E0B" },
];

const topUnresolved = [
  { topic: "Shipping delays", count: 45 },
  { topic: "Payment issues", count: 32 },
  { topic: "Product availability", count: 28 },
  { topic: "Account recovery", count: 21 },
  { topic: "Warranty claims", count: 15 },
];

const aiPerformance = [
  { question: "How do I track my order?", answer: "You can track via My Orders page...", correct: true, escalated: false },
  { question: "Can I get a refund after 30 days?", answer: "Our policy allows returns within 30 days...", correct: true, escalated: false },
  { question: "My payment failed, what do I do?", answer: "Please try a different payment method...", correct: false, escalated: true },
  { question: "Do you ship internationally?", answer: "Yes, we ship to 40+ countries...", correct: true, escalated: false },
  { question: "How do I change my subscription plan?", answer: "I'm not sure about that, let me connect you...", correct: false, escalated: true },
];

export default function AnalyticsPage() {
  const [range, setRange] = useState("30 days");
  const data = range === "7 days" ? analyticsData.slice(-7) : range === "90 days" ? analyticsData : analyticsData.slice(-30);

  return (
    <>
      <TopBar title="Analytics" />
      <main className="flex-1 overflow-y-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          {/* Date range */}
          <div className="flex justify-end gap-2 mb-6">
            {dateRanges.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-all ${
                  range === r ? "bg-pop text-primary-foreground" : "bg-surface border border-[#2A2A2A] text-muted-foreground hover:text-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {/* Metrics grid */}
          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
            {metrics.map((m) => (
              <div key={m.label} className="bg-surface border border-[#2A2A2A] rounded-lg p-4">
                <p className="text-xs text-muted-foreground">{m.label}</p>
                <p className="text-xl font-display font-bold text-foreground mt-1">{m.value}</p>
              </div>
            ))}
          </div>

          {/* Daily volume */}
          <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6 mb-6">
            <h3 className="text-sm font-semibold text-foreground mb-4">Daily Conversation Volume</h3>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="aGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C8FF00" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#C8FF00" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#111", border: "1px solid #2A2A2A", borderRadius: 8, fontSize: 13 }} />
                <Area type="monotone" dataKey="conversations" stroke="#C8FF00" fill="url(#aGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Row 2 */}
          <div className="grid lg:grid-cols-2 gap-6 mb-6">
            {/* Top Unresolved */}
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6">
              <h3 className="text-sm font-semibold text-foreground mb-4">Top Unresolved Topics</h3>
              <div className="space-y-3">
                {topUnresolved.map((t) => (
                  <div key={t.topic} className="flex items-center gap-3">
                    <span className="text-sm text-foreground flex-1">{t.topic}</span>
                    <div className="w-32 h-2 bg-surface-2 rounded-full overflow-hidden">
                      <div className="h-full bg-pop rounded-full" style={{ width: `${(t.count / 50) * 100}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground w-8 text-right">{t.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Channel Breakdown */}
            <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6">
              <h3 className="text-sm font-semibold text-foreground mb-4">Channel Breakdown</h3>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={channelData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" strokeWidth={0}>
                    {channelData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#111", border: "1px solid #2A2A2A", borderRadius: 8, fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-6 mt-2">
                {channelData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-muted-foreground">{d.name} {d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CSAT Over Time */}
          <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6 mb-6">
            <h3 className="text-sm font-semibold text-foreground mb-4">CSAT Over Time</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data}>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} tickFormatter={(v) => v.slice(5)} />
                <YAxis domain={[60, 100]} tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#111", border: "1px solid #2A2A2A", borderRadius: 8, fontSize: 13 }} />
                <ReferenceLine y={80} stroke="#333" strokeDasharray="4 4" label={{ value: "Target 80%", fill: "#888", fontSize: 11 }} />
                <Line type="monotone" dataKey="csat" stroke="#C8FF00" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* AI Performance */}
          <div className="bg-surface border border-[#2A2A2A] rounded-lg overflow-hidden">
            <div className="p-6 pb-3">
              <h3 className="text-sm font-semibold text-foreground">AI Performance</h3>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2A2A2A]">
                  {["Question", "AI Answer", "Correct?", "Escalated?"].map((h) => (
                    <th key={h} className="text-left px-6 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {aiPerformance.map((row, i) => (
                  <tr key={i} className="border-b border-[#1A1A1A] hover:bg-surface-2 transition-colors">
                    <td className="px-6 py-3 text-foreground">{row.question}</td>
                    <td className="px-6 py-3 text-muted-foreground truncate max-w-[200px]">{row.answer}</td>
                    <td className="px-6 py-3">{row.correct ? <span className="text-success">👍</span> : <span className="text-danger">👎</span>}</td>
                    <td className="px-6 py-3">{row.escalated ? <span className="text-warning text-xs">Yes</span> : <span className="text-muted-foreground text-xs">No</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </main>
    </>
  );
}
