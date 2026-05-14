import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Crown } from "lucide-react";
import { scanApi } from "@/integrations/scanApi/client";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  onUpgrade: () => void;
}

const FREE_SCAN_LIMIT = 5;

const UsageStats = ({ onUpgrade }: Props) => {
  const { user } = useAuth();
  const [used, setUsed] = useState(0);

  const fetchUsage = useCallback(async () => {
    if (!user) return;
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const scans = await scanApi.getScans(1000, 0, false);
    const monthlyUserScans = scans.filter((s) => {
      // Count strictly for the logged-in user in the current month window.
      if (String(s.userId || "").toLowerCase() !== String(user.id || "").toLowerCase()) return false;
      const createdAt = new Date(s.createdAt);
      return createdAt >= monthStart && createdAt < nextMonthStart;
    }).length;
    setUsed(monthlyUserScans);
  }, [user]);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  useEffect(() => {
    const handler = () => { fetchUsage(); };
    if (typeof window !== "undefined") {
      window.addEventListener("thesis-scans-changed", handler);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("thesis-scans-changed", handler);
      }
    };
  }, [fetchUsage]);

  const remaining = Math.max(0, FREE_SCAN_LIMIT - used);
  const percent = (used / FREE_SCAN_LIMIT) * 100;

  return (
    <div className="bg-card rounded-2xl border border-border p-4 sm:p-6">
      <h3 className="font-display text-sm font-semibold text-foreground mb-3 sm:mb-4">Free Plan Usage</h3>

      <div className="space-y-3">
        <Progress value={Math.min(percent, 100)} className="h-2" />
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{remaining}</span> of {FREE_SCAN_LIMIT} free scans remaining this month
        </p>
      </div>

      <Button
        size="sm"
        className="w-full mt-4 bg-gradient-primary text-primary-foreground hover:opacity-90"
        onClick={onUpgrade}
      >
        <Crown className="h-4 w-4 mr-2" />
        Upgrade for unlimited scans
      </Button>
    </div>
  );
};

export default UsageStats;
