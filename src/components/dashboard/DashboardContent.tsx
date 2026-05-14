import { SidebarTrigger } from "@/components/ui/sidebar";
import { useNavigate } from "react-router-dom";
import WelcomeHeader from "@/components/dashboard/WelcomeHeader";
import QuickScanCard from "@/components/dashboard/QuickScanCard";
import RecentScans from "@/components/dashboard/RecentScans";
import UsageStats from "@/components/dashboard/UsageStats";
import TipsCard from "@/components/dashboard/TipsCard";
import ScanPage from "@/components/scan/ScanPage";
import ScanHistoryPage from "@/components/dashboard/ScanHistoryPage";
import SettingsPage from "@/components/settings/SettingsPage";
import AdminDashboard from "@/components/admin/AdminDashboard";
import type { DashboardTab } from "@/pages/Dashboard";

interface Props {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab, rescanScanId?: string | null) => void;
  firstName: string;
  isAdmin?: boolean;
  rescanScanId?: string | null;
  onRescanConsumed?: () => void;
}

const DashboardContent = ({ activeTab, onTabChange, firstName, isAdmin, rescanScanId, onRescanConsumed }: Props) => {
  const navigate = useNavigate();
  if (activeTab === "admin" && isAdmin) {
    return (
      <div className="p-6 md:p-8 max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <SidebarTrigger className="md:hidden" />
        </div>
        <AdminDashboard />
      </div>
    );
  }

  if (activeTab === "new-scan") {
    return (
      <div className="p-6 md:p-8 max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <SidebarTrigger className="md:hidden" />
        </div>
        <ScanPage
          onSubscribe={() => onTabChange("subscription")}
          rescanScanId={rescanScanId ?? null}
          onRescanContextConsumed={onRescanConsumed}
        />
      </div>
    );
  }

  if (activeTab === "my-scans") {
    return (
      <div className="p-6 md:p-8 max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <SidebarTrigger className="md:hidden" />
        </div>
        <ScanHistoryPage />
      </div>
    );
  }

  if (activeTab === "settings") {
    return (
      <div className="p-6 md:p-8 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <SidebarTrigger className="md:hidden" />
        </div>
        <SettingsPage />
      </div>
    );
  }

  if (activeTab !== "dashboard") {
    return (
      <div className="p-6 md:p-8">
        <div className="flex items-center gap-3 mb-8">
          <SidebarTrigger className="md:hidden" />
          <h1 className="font-display text-2xl font-bold text-foreground capitalize">
            {activeTab.replace("-", " ")}
          </h1>
        </div>
        <div className="flex items-center justify-center h-64 bg-card rounded-2xl border border-border">
          <p className="text-muted-foreground">Coming soon</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <SidebarTrigger className="md:hidden" />
        <WelcomeHeader firstName={firstName} />
      </div>

      <QuickScanCard onStartScan={() => onTabChange("new-scan")} />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentScans
            onViewAll={() => onTabChange("my-scans")}
            onViewScan={(scanId) => navigate(`/scan/${scanId}`)}
            onRescan={(scanId) => onTabChange("new-scan", scanId)}
          />
        </div>
        <div className="space-y-6">
          <UsageStats onUpgrade={() => onTabChange("subscription")} />
          <TipsCard />
        </div>
      </div>
    </div>
  );
};

export default DashboardContent;
