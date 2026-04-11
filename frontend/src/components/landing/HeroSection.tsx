import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const floatingCards = [
  { text: "Ticket resolved ✓", x: 60, y: 20, delay: 0 },
  { text: "98% satisfaction", x: 10, y: 60, delay: 0.5 },
  { text: "New FAQ added", x: 70, y: 75, delay: 1 },
];

export default function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden pt-16">
      {/* Background decorative elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-pop/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-pop/3 rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24 w-full grid lg:grid-cols-2 gap-16 items-center relative z-10">
        {/* Left */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 className="font-display font-bold text-4xl md:text-5xl lg:text-6xl leading-tight text-foreground">
            Support that{" "}
            <span className="text-pop">thinks</span>.{" "}
            Responds.{" "}
            <span className="text-pop">Scales</span>.
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-lg">
            AI-powered customer support that resolves tickets, answers questions, and learns from your knowledge base — so your team can focus on what matters.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/login"
              className="bg-pop text-primary-foreground font-medium px-6 py-3 rounded-md hover:bg-pop-muted transition-all duration-200 hover:scale-[1.02] active:scale-[0.97] text-sm"
            >
              Start Free Trial
            </Link>
            <Link
              to="/login"
              className="border border-[#333] text-foreground font-medium px-6 py-3 rounded-md hover:bg-secondary transition-all duration-200 text-sm flex items-center gap-2"
            >
              View Demo <span>→</span>
            </Link>
          </div>
          <div className="mt-10 flex items-center gap-4">
            <div className="flex -space-x-2">
              {["A", "B", "C", "D", "E"].map((letter, i) => (
                <div
                  key={letter}
                  className="w-8 h-8 rounded-full bg-surface-2 border-2 border-background flex items-center justify-center text-xs text-muted-foreground font-medium"
                >
                  {letter}
                </div>
              ))}
            </div>
            <div>
              <div className="flex gap-0.5 text-pop text-xs">
                {"★★★★★".split("").map((s, i) => (
                  <span key={i}>{s}</span>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Trusted by 200+ companies</p>
            </div>
          </div>
        </motion.div>

        {/* Right — Abstract illustration */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="hidden lg:block relative"
        >
          <div className="relative w-full aspect-square max-w-md mx-auto">
            {/* Central hub */}
            <svg viewBox="0 0 400 400" fill="none" className="w-full h-full">
              {/* Central node */}
              <circle cx="200" cy="200" r="40" fill="#1A1A1A" stroke="#C8FF00" strokeWidth="2" />
              <circle cx="200" cy="200" r="8" fill="#C8FF00" />
              
              {/* Connection lines */}
              <line x1="200" y1="160" x2="200" y2="80" stroke="#2A2A2A" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="240" y1="200" x2="320" y2="200" stroke="#2A2A2A" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="200" y1="240" x2="200" y2="320" stroke="#2A2A2A" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="160" y1="200" x2="80" y2="200" stroke="#2A2A2A" strokeWidth="1" strokeDasharray="4 4" />
              
              {/* Chat bubble */}
              <rect x="170" y="50" width="60" height="40" rx="8" fill="#1A1A1A" stroke="#333" strokeWidth="1" />
              <circle cx="188" cy="70" r="3" fill="#C8FF00" />
              <line x1="196" y1="68" x2="218" y2="68" stroke="#333" strokeWidth="2" />
              <line x1="196" y1="74" x2="212" y2="74" stroke="#333" strokeWidth="2" />
              
              {/* Voice waveform */}
              <path d="M310 180 Q320 170 330 180 Q340 190 350 180" stroke="#C8FF00" strokeWidth="1.5" fill="none" />
              <path d="M310 190 Q325 175 340 190 Q355 205 370 190" stroke="#C8FF00" strokeWidth="1" fill="none" opacity="0.5" />
              <rect x="300" y="185" width="20" height="30" rx="10" fill="#1A1A1A" stroke="#333" strokeWidth="1" />
              
              {/* Document stack */}
              <rect x="60" y="180" width="35" height="45" rx="4" fill="#1A1A1A" stroke="#333" strokeWidth="1" />
              <rect x="64" y="176" width="35" height="45" rx="4" fill="#1A1A1A" stroke="#333" strokeWidth="1" />
              <line x1="70" y1="190" x2="90" y2="190" stroke="#333" strokeWidth="1.5" />
              <line x1="70" y1="198" x2="85" y2="198" stroke="#333" strokeWidth="1.5" />
              <line x1="70" y1="206" x2="92" y2="206" stroke="#333" strokeWidth="1.5" />
              
              {/* Agent */}
              <circle cx="200" cy="310" r="15" fill="#1A1A1A" stroke="#333" strokeWidth="1" />
              <circle cx="200" cy="305" r="6" fill="#333" />
              <path d="M188 318 Q200 326 212 318" stroke="#333" strokeWidth="1.5" fill="none" />
              
              {/* Outer ring */}
              <circle cx="200" cy="200" r="120" fill="none" stroke="#1A1A1A" strokeWidth="1" />
              <circle cx="200" cy="200" r="160" fill="none" stroke="#1A1A1A" strokeWidth="0.5" strokeDasharray="2 6" />
            </svg>

            {/* Floating cards */}
            {floatingCards.map((card, i) => (
              <motion.div
                key={i}
                className="absolute bg-surface border border-[#2A2A2A] rounded-md px-3 py-2 text-xs text-foreground shadow-md"
                style={{ left: `${card.x}%`, top: `${card.y}%` }}
                animate={{ y: [-4, 4, -4] }}
                transition={{ duration: 3, repeat: Infinity, delay: card.delay, ease: "easeInOut" }}
              >
                {card.text}
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
