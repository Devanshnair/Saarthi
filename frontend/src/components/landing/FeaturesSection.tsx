import { motion } from "framer-motion";
import { MessageSquare, Upload, HelpCircle, Phone, ClipboardList, BarChart3 } from "lucide-react";

const features = [
  { icon: MessageSquare, title: "AI Chatbot Widget", desc: "Smart conversational AI trained on your docs. Embed anywhere with one snippet.", span: "lg:col-span-2" },
  { icon: Upload, title: "Document Upload", desc: "Upload PDFs, DOCX, TXT, CSV — the AI learns from your knowledge base.", span: "" },
  { icon: HelpCircle, title: "FAQ Widget", desc: "Auto-generated FAQ pages from your content. Searchable and embeddable.", span: "" },
  { icon: Phone, title: "Voice Support", desc: "AI voice assistant for phone support. Handles queries, escalates when needed.", span: "lg:col-span-2" },
  { icon: ClipboardList, title: "Smart Ticketing", desc: "Auto-categorize, prioritize, and route tickets to the right agent.", span: "" },
  { icon: BarChart3, title: "Analytics", desc: "Track resolution rates, CSAT, AI performance, and customer trends.", span: "" },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="py-20 md:py-32">
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <p className="text-xs font-semibold tracking-widest uppercase text-pop">What We Do</p>
          <h2 className="mt-3 font-display font-bold text-3xl md:text-4xl text-foreground">
            Everything your support team needs.
          </h2>
        </motion.div>

        <div className="mt-12 grid lg:grid-cols-4 gap-4">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              className={`bg-surface border border-[#2A2A2A] rounded-lg p-6 md:p-8 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 group ${f.span}`}
            >
              <f.icon className="w-8 h-8 text-pop mb-4 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
              <h3 className="font-display font-semibold text-lg text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
