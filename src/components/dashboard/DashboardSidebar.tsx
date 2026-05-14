import { User } from "@supabase/supabase-js";
import { FilePlus, History, CreditCard, Settings, LogOut, Crown, ShieldCheck, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import type { DashboardTab } from "@/pages/Dashboard";
import AppLogo from "@/components/common/AppLogo";

const userNavItems: { title: string; icon: typeof FilePlus; tab: DashboardTab; primary?: boolean }[] = [
  { title: "Dashboard", icon: LayoutDashboard, tab: "dashboard" },
  { title: "New Scan", icon: FilePlus, tab: "new-scan", primary: true },
  { title: "My Scans", icon: History, tab: "my-scans" },
  { title: "Subscription", icon: CreditCard, tab: "subscription" },
  { title: "Settings", icon: Settings, tab: "settings" },
];

interface Props {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  user: User | null;
  onSignOut: () => void;
  isAdmin?: boolean;
}

const DashboardSidebar = ({ activeTab, onTabChange, user, onSignOut, isAdmin }: Props) => {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const fullName = user?.user_metadata?.full_name || "User";
  const initials = fullName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const navItems = isAdmin
    ? [{ title: "Admin Panel", icon: ShieldCheck, tab: "admin" as DashboardTab }, ...userNavItems]
    : userNavItems;

  return (
    <Sidebar className="hidden md:flex border-r border-border bg-card" collapsible="icon">
      <SidebarContent className="flex flex-col h-full overflow-x-hidden">
        {/* Logo */}
        <div className={`px-4 py-5 ${collapsed ? "flex justify-center" : "flex flex-col items-center gap-2"}`}>
          <AppLogo
            className={collapsed ? "w-10 h-10 object-contain shrink-0" : "w-full max-w-[12rem] h-auto object-contain shrink-0"}
            alt="UAEU Logo"
          />
          {!collapsed && (
            <span className="font-display text-lg font-bold text-foreground text-center leading-tight">ThesisGuard</span>
          )}
        </div>

        {/* User info */}
        <div className="px-4 pb-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9 shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="overflow-hidden">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium text-foreground truncate">{fullName}</p>
                  {isAdmin && (
                    <span className="text-[9px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                      ADMIN
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            )}
          </div>
        </div>

        <Separator />

        {/* Nav */}
        <SidebarGroup className="flex-1 py-3">
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = activeTab === item.tab;
                return (
                  <SidebarMenuItem key={item.tab}>
                    <SidebarMenuButton
                      onClick={() => onTabChange(item.tab)}
                      tooltip={item.title}
                      className={`
                        ${isActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}
                        ${item.primary && !isActive ? "text-primary" : ""}
                      `}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mt-auto px-3 pb-4 space-y-2">
          {!collapsed && !isAdmin && (
            <Button
              variant="outline"
              size="sm"
              className="w-full border-primary/20 text-primary hover:bg-primary/5"
              onClick={() => onTabChange("subscription")}
            >
              <Crown className="h-4 w-4 mr-2" />
              Upgrade to Pro
            </Button>
          )}
          <Separator />
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={onSignOut}
                tooltip="Logout"
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Logout</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </SidebarContent>
    </Sidebar>
  );
};

export default DashboardSidebar;
