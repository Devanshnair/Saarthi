import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/store/authStore";
import { toast } from "sonner";
import { GraduationCap, Landmark, ShoppingBag, Cloud } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const success = await login(username, password);
    if (success) {
      toast.success("Welcome back!");
      navigate("/dashboard");
    } else {
      toast.error("Invalid credentials. Please register first or check spelling!");
    }
    setLoading(false);
  };

  const fillDemo = (demoUsername: string) => {
    setUsername(demoUsername);
    setPassword("12345678");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center relative overflow-hidden px-4">
      {/* Background shapes */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute w-64 h-64 rounded-full bg-pop/5 blur-3xl"
          animate={{ x: [0, 50, 0], y: [0, -30, 0] }}
          transition={{ duration: 20, repeat: Infinity }}
          style={{ top: "20%", left: "10%" }}
        />
        <motion.div
          className="absolute w-48 h-48 rounded-full bg-pop/3 blur-3xl"
          animate={{ x: [0, -40, 0], y: [0, 40, 0] }}
          transition={{ duration: 15, repeat: Infinity }}
          style={{ bottom: "20%", right: "15%" }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <Link to="/" className="font-display font-bold text-2xl text-foreground">
            Support<span className="text-pop">OS</span>
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">Sign in to your account</p>
        </div>

        <div className="bg-surface border border-[#2A2A2A] rounded-lg p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Username (Company)</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop focus:border-pop-focus transition-all"
                placeholder="e.g. skillstream"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop focus:border-pop-focus transition-all"
                placeholder="••••••••"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-pop text-primary-foreground font-medium py-2.5 rounded-sm hover:bg-pop-muted transition-all duration-200 active:scale-[0.97] disabled:opacity-50 text-sm"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
            
            <div className="text-center mt-4">
              <Link to="/register" className="text-xs text-muted-foreground hover:text-pop transition-colors">
                Don't have an account? <span className="font-semibold underline">Register here.</span>
              </Link>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-[#2A2A2A]">
            <p className="text-xs text-muted-foreground text-center mb-4">
              Test Domains (Autofill Credentials)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => fillDemo("skillstream")}
                className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold"
              >
                <GraduationCap size={14} /> SkillStream
              </button>
              <button
                onClick={() => fillDemo("vaultpay")}
                className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold"
              >
                <Landmark size={14} /> VaultPay
              </button>
              <button
                onClick={() => fillDemo("threadbox")}
                className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold"
              >
                <ShoppingBag size={14} /> ThreadBox
              </button>
              <button
                onClick={() => fillDemo("cloudsync")}
                className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold"
              >
                <Cloud size={14} /> CloudSync
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
