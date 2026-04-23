import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/store/authStore";
import { toast } from "sonner";
import { GraduationCap, Landmark, ShoppingBag, Cloud } from "lucide-react";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    const success = await register(username, companyName, domain);
    
    if (success) {
      toast.success("Account created successfully!");
      navigate("/dashboard");
    } else {
      toast.error("Registration failed. Username or company name might be taken.");
    }
    setLoading(false);
  };

  const fillDemo = (u: string, c: string, d: string) => {
    setUsername(u);
    setCompanyName(c);
    setDomain(d);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center relative overflow-hidden px-4">
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute w-64 h-64 rounded-full bg-pop/5 blur-3xl"
          animate={{ x: [0, -50, 0], y: [0, 30, 0] }}
          transition={{ duration: 20, repeat: Infinity }}
          style={{ top: "20%", right: "10%" }}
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
          <p className="mt-2 text-sm text-muted-foreground">Create your organization account</p>
        </div>

        <div className="bg-surface border border-[#2A2A2A] rounded-lg p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop transition-all"
                placeholder="e.g. skillstream"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop transition-all"
                placeholder="e.g. SkillStream Inc."
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Domain</label>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-pop transition-all"
                placeholder="e.g. skillstream.edu"
                required
              />
            </div>
            
            <div className="bg-surface-2 p-3 border border-[#2A2A2A] rounded-sm mt-2">
              <p className="text-xs text-muted-foreground">
                <span className="text-pop font-semibold">Note:</span> For testing purposes, the password will automatically be set to <strong>12345678</strong>.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-pop text-primary-foreground font-medium py-2.5 rounded-sm hover:bg-pop-muted transition-all duration-200 mt-2 active:scale-[0.97] disabled:opacity-50 text-sm"
            >
              {loading ? "Registering..." : "Create Account"}
            </button>
            <div className="text-center mt-4">
              <Link to="/login" className="text-xs text-muted-foreground hover:text-pop transition-colors">
                Already have an account? <span className="font-semibold underline">Sign in.</span>
              </Link>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-[#2A2A2A]">
            <p className="text-xs text-muted-foreground text-center mb-4">
              Quick Setup Test Data
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => fillDemo("skillstream", "SkillStream (EdTech)", "skillstream.edu")} className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold">
                <GraduationCap size={14} /> SkillStream
              </button>
              <button onClick={() => fillDemo("vaultpay", "VaultPay (Finance)", "vaultpay.com")} className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold">
                <Landmark size={14} /> VaultPay
              </button>
              <button onClick={() => fillDemo("threadbox", "ThreadBox (E-com)", "threadbox.com")} className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold">
                <ShoppingBag size={14} /> ThreadBox
              </button>
              <button onClick={() => fillDemo("cloudsync", "CloudSync (SaaS)", "cloudsync.io")} className="flex items-center justify-center gap-2 bg-pop-faint border border-pop/20 rounded-sm py-2 text-xs text-pop hover:bg-pop/10 transition-all font-semibold">
                <Cloud size={14} /> CloudSync
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}