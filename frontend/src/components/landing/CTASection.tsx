import { motion } from "framer-motion";
import { Link } from "react-router-dom";

export default function CTASection() {
  return (
    <section className="py-20 md:py-32 relative overflow-hidden">
      <div className="absolute inset-0 noise-overlay" />
      <div className="absolute inset-0 bg-gradient-to-b from-surface via-surface to-background" />
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24 text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <h2 className="font-display font-bold text-3xl md:text-4xl lg:text-5xl text-foreground">
            Start resolving tickets on <span className="text-pop">day one</span>.
          </h2>
          <p className="mt-4 text-muted-foreground text-lg max-w-md mx-auto">
            Set up in 5 minutes. No credit card required.
          </p>
          <Link
            to="/login"
            className="mt-8 inline-block bg-pop text-primary-foreground font-semibold px-8 py-3.5 rounded-md hover:bg-pop-muted transition-all duration-200 hover:scale-[1.02] active:scale-[0.97] glow-pop"
          >
            Get Started Free
          </Link>
          <p className="mt-4 text-xs text-muted-foreground">
            No credit card required • 5-minute setup • Cancel anytime
          </p>
        </motion.div>
      </div>
    </section>
  );
}
