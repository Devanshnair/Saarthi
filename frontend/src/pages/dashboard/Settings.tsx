import { motion } from "framer-motion";
import TopBar from "@/components/layout/TopBar";
import { useAuth } from "@/store/authStore";

export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <>
      <TopBar title="Settings" />
      <main className="flex-1 overflow-y-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="max-w-2xl">
          <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6 mb-6">
            <h3 className="font-display font-semibold text-foreground mb-4">Organization</h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground block mb-1.5">Organization Name</label>
                <input defaultValue={user?.org} className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-1.5">Plan</label>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-foreground">{user?.plan}</span>
                  <span className="text-xs bg-pop text-primary-foreground px-2 py-0.5 rounded-full font-medium">Current</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6 mb-6">
            <h3 className="font-display font-semibold text-foreground mb-4">Profile</h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground block mb-1.5">Full Name</label>
                <input defaultValue={user?.name} className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-1.5">Email</label>
                <input defaultValue={user?.email} className="w-full bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all" />
              </div>
            </div>
          </div>

          <div className="bg-surface border border-[#2A2A2A] rounded-lg p-6">
            <h3 className="font-display font-semibold text-foreground mb-4">Danger Zone</h3>
            <p className="text-sm text-muted-foreground mb-4">Once you delete your organization, there is no going back.</p>
            <button className="bg-danger/20 text-danger px-4 py-2 rounded-sm text-sm font-medium hover:bg-danger/30 transition-all">
              Delete Organization
            </button>
          </div>
        </motion.div>
      </main>
    </>
  );
}
