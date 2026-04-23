import { useAuth } from "@/store/authStore";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TopBarProps {
  title: string;
}

export default function TopBar({ title }: TopBarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="h-14 border-b border-[#2A2A2A] flex items-center justify-between px-6 shrink-0">
      <h1 className="font-display font-bold text-lg text-foreground">{title}</h1>
      <div className="flex items-center gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center text-xs font-medium text-foreground hover:bg-surface-3 transition-colors outline-none focus:ring-1 focus:ring-pop">
              {user?.name?.split(" ").map((n: string) => n[0]).join("")}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 bg-surface border-[#2A2A2A]">
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-danger focus:text-danger focus:bg-danger/10 cursor-pointer gap-2"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
