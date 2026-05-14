import { Home, Plus, Clock, User, ShieldCheck } from "lucide-react";
import type { DashboardTab } from "@/pages/Dashboard";

const userTabs: { icon: typeof Home; tab: DashboardTab; label: string; primary?: boolean }[] = [
  { icon: Home, tab: "dashboard", label: "Home" },
  { icon: Plus, tab: "new-scan", label: "Scan", primary: true },
  { icon: Clock, tab: "my-scans", label: "History" },
  { icon: User, tab: "settings", label: "Account" },
];

const adminTabs: { icon: typeof Home; tab: DashboardTab; label: string; primary?: boolean }[] = [
  { icon: ShieldCheck, tab: "admin", label: "Admin" },
  { icon: Plus, tab: "new-scan", label: "Scan", primary: true },
  { icon: Clock, tab: "my-scans", label: "History" },
  { icon: User, tab: "settings", label: "Account" },
];

interface Props {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  isAdmin?: boolean;
}

const MobileBottomNav = ({ activeTab, onTabChange, isAdmin }: Props) => {
  const tabs = isAdmin ? adminTabs : userTabs;

  return (
    <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-card border-t border-border z-50 safe-area-bottom">
      <div className="flex items-center justify-around h-16 px-2">
        {tabs.map(({ icon: Icon, tab, label, primary }) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => onTabChange(tab)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl transition-colors ${
                primary && !isActive
                  ? "text-primary"
                  : isActive
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground"
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? "fill-primary/20" : ""}`} strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[10px] font-medium leading-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
