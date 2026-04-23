import { NavLink, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/store/authStore";
import {
  LayoutDashboard,
  BarChart3,
  Ticket,
  FileText,
  HelpCircle,
  Puzzle,
  Settings,
} from "lucide-react";

const navGroups = [
  {
    label: "Main",
    items: [
      { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard", end: true },
      { to: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
    ],
  },
  {
    label: "Support",
    items: [
      { to: "/dashboard/tickets", icon: Ticket, label: "Tickets" },
      { to: "/dashboard/documents", icon: FileText, label: "Documents" },
      { to: "/dashboard/faqs", icon: HelpCircle, label: "FAQs" },
    ],
  },
  {
    label: "Setup",
    items: [
      { to: "/dashboard/integrations", icon: Puzzle, label: "Integrations" },
      { to: "/dashboard/settings", icon: Settings, label: "Settings" },
    ],
  },
];

export default function DashboardSidebar() {
  const { user } = useAuth();

  return (
    <aside className="w-60 min-h-screen bg-[#0D0D0D] border-r border-[#2A2A2A] flex flex-col shrink-0">
      {/* Logo */}
      <div className="p-6 pb-4">
        <Link to="/" className="inline-block transition-opacity">
          <span className="font-display font-bold text-lg text-foreground">
            Support<span className="text-pop">OS</span>
          </span>
        </Link>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-sm text-foreground font-medium">{user?.org}</span>
          <span className="text-xs bg-pop text-primary-foreground px-2 py-0.5 rounded-full font-medium">
            {user?.plan}
          </span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-6 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="text-xs font-semibold tracking-widest uppercase text-muted-foreground px-3 mb-2">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-all duration-200 ${
                      isActive
                        ? "bg-pop-faint text-pop border-l-4 border-pop -ml-px"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                    }`
                  }
                >
                  <item.icon size={18} strokeWidth={1.5} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
