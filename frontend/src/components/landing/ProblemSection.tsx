import { motion } from "framer-motion";
import { Clock, Bot, FileQuestion, Shuffle } from "lucide-react";

const problems = [
  { icon: Clock, title: "Long wait times", desc: "Customers abandon ship when replies take hours." },
  { icon: Bot, title: "Robotic chatbot answers", desc: "Generic responses that frustrate more than help." },
  { icon: FileQuestion, title: "Outdated FAQs", desc: "Knowledge bases that haven't been updated in months." },
  { icon: Shuffle, title: "Disconnected systems", desc: "Tickets, chat, and voice living in separate silos." },
];

export default function ProblemSection() {
  return (
    <section className="py-20 md:py-32 bg-surface">
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="font-display font-bold text-3xl md:text-4xl text-center text-foreground"
        >
          The old way is <span className="text-pop">broken</span>.
        </motion.h2>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {problems.map((item, i) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="bg-surface-2 border border-[#2A2A2A] rounded-lg p-6 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <item.icon className="w-8 h-8 text-pop mb-4" strokeWidth={1.5} />
              <h3 className="font-display font-semibold text-foreground">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
