import { useEffect, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminRole } from "@/hooks/use-admin-role";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import DashboardContent from "@/components/dashboard/DashboardContent";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import { SidebarProvider } from "@/components/ui/sidebar";

export type DashboardTab = "dashboard" | "new-scan" | "my-scans" | "subscription" | "settings" | "admin";

const Dashboard = () => {
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdminRole();
  const [activeTab, setActiveTab] = useState<DashboardTab>("dashboard");
  const [rescanScanId, setRescanScanId] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const state = location.state as unknown as {
      activeTab?: DashboardTab;
      rescanScanId?: string;
    } | null;
    if (!state) return;
    if (state.activeTab) setActiveTab(state.activeTab);
    const rid = typeof state.rescanScanId === "string" ? state.rescanScanId.trim() : "";
    if (rid.length > 0) {
      setRescanScanId(rid);
    } else if (state.activeTab === "new-scan") {
      // e.g. navigate({ activeTab: "new-scan" }) without rescan — drop any stale rescan context
      setRescanScanId(null);
    }
  }, [location.state]);

  const handleTabChange = useCallback((tab: DashboardTab, nextRescanId?: string | null) => {
    setActiveTab(tab);
    if (tab === "new-scan") {
      if (nextRescanId !== undefined) {
        setRescanScanId(nextRescanId ?? null);
      } else {
        setRescanScanId(null);
      }
    } else {
      setRescanScanId(null);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut();
    navigate("/login");
  }, [signOut, navigate]);

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || "there";

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <DashboardSidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          user={user}
          onSignOut={handleSignOut}
          isAdmin={isAdmin}
        />
        <main className="flex-1 overflow-auto pb-20 md:pb-0">
          <DashboardContent
            activeTab={activeTab}
            onTabChange={handleTabChange}
            firstName={firstName}
            isAdmin={isAdmin}
            rescanScanId={rescanScanId}
            onRescanConsumed={() => setRescanScanId(null)}
          />
        </main>
        <MobileBottomNav activeTab={activeTab} onTabChange={handleTabChange} isAdmin={isAdmin} />
      </div>
    </SidebarProvider>
  );
};

export default Dashboard;
