import { useAuth } from "@/store/authStore";
import { Search, Bell } from "lucide-react";

interface TopBarProps {
  title: string;
}

export default function TopBar({ title }: TopBarProps) {
  const { user } = useAuth();

  return (
    <header className="h-14 border-b border-[#2A2A2A] flex items-center justify-between px-6 shrink-0">
      <h1 className="font-display font-bold text-lg text-foreground">{title}</h1>
      <div className="flex items-center gap-4">
        <button className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Search">
          <Search size={18} />
        </button>
        <button className="text-muted-foreground hover:text-foreground transition-colors relative" aria-label="Notifications">
          <Bell size={18} />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-pop rounded-full" />
        </button>
        <div className="w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center text-xs font-medium text-foreground">
          {user?.name?.split(" ").map((n) => n[0]).join("")}
        </div>
      </div>
    </header>
  );
}
