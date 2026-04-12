import { Outlet } from "react-router-dom";
import DashboardSidebar from "./DashboardSidebar";
import TestChatbot from "../dashboard/TestChatbot";

export default function DashboardLayout() {
  return (
    <div className="flex min-h-screen bg-background">
      <DashboardSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Outlet />
      </div>
      <TestChatbot />
    </div>
  );
}
