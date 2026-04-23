import { motion } from "framer-motion";

const testimonials = [
  { name: "Jessica Torres", role: "VP Support", company: "Flowline", initials: "JT", color: "#3B82F6", quote: "SupportOS cut our average response time from 4 hours to under 30 seconds. The AI handles 70% of tickets without any human intervention." },
  { name: "Raj Patel", role: "CTO", company: "NovaTech", initials: "RP", color: "#22C55E", quote: "We integrated the chatbot in 10 minutes. Literally copy-paste. Our customers love it and our support costs dropped by 40%." },
  { name: "Emma Lindqvist", role: "Head of CX", company: "Zenflow", initials: "EL", color: "#F59E0B", quote: "The analytics dashboard alone is worth it. We finally understand what our customers struggle with and can proactively fix issues." },
];

export default function TestimonialsSection() {
  return (
    <section id="testimonials" className="py-20 md:py-32">
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="font-display font-bold text-3xl md:text-4xl text-center text-foreground"
        >
          Loved by support teams.
        </motion.h2>

        <div className="mt-12 grid md:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="bg-surface border border-[#2A2A2A] rounded-lg p-6 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="flex gap-0.5 text-pop text-xs mb-4">
                {"★★★★★".split("").map((s, j) => <span key={j}>{s}</span>)}
              </div>
              <p className="text-sm text-muted-foreground italic leading-relaxed">"{t.quote}"</p>
              <div className="mt-6 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold text-foreground"
                  style={{ backgroundColor: t.color + "20", color: t.color }}
                >
                  {t.initials}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.role}, {t.company}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
