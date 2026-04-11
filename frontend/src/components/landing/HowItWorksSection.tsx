import { motion } from "framer-motion";
import { Upload, Code, BarChart3 } from "lucide-react";

const steps = [
  { num: "01", icon: Upload, title: "Upload your documents", desc: "Add your knowledge base — PDFs, docs, FAQs. The AI processes and indexes everything." },
  { num: "02", icon: Code, title: "Embed the widget", desc: "Copy one code snippet and paste it on your site. Your AI assistant goes live instantly." },
  { num: "03", icon: BarChart3, title: "Monitor & improve", desc: "Track performance, review AI answers, and refine your knowledge base with analytics." },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-20 md:py-32 bg-surface">
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center"
        >
          <p className="text-xs font-semibold tracking-widest uppercase text-pop">How It Works</p>
          <h2 className="mt-3 font-display font-bold text-3xl md:text-4xl text-foreground">
            Up and running in minutes.
          </h2>
        </motion.div>

        <div className="mt-16 grid md:grid-cols-3 gap-8 relative">
          {/* Connector line */}
          <div className="hidden md:block absolute top-12 left-[20%] right-[20%] h-px bg-[#2A2A2A]" />

          {steps.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="text-center relative"
            >
              <div className="w-12 h-12 rounded-full bg-pop text-primary-foreground font-display font-bold text-sm flex items-center justify-center mx-auto relative z-10">
                {step.num}
              </div>
              <step.icon className="w-6 h-6 text-muted-foreground mx-auto mt-6" strokeWidth={1.5} />
              <h3 className="mt-4 font-display font-semibold text-lg text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground max-w-xs mx-auto">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
