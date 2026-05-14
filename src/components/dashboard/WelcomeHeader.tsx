import { useEffect, useState, useCallback } from "react";
import { ScanSearch, FileCheck, BarChart3 } from "lucide-react";
import { scanApi } from "@/integrations/scanApi/client";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  firstName: string;
}

const WelcomeHeader = ({ firstName }: Props) => {
  const { user } = useAuth();
  const [scansToday, setScansToday] = useState(0);
  const [totalScans, setTotalScans] = useState(0);
  const [aiCount, setAiCount] = useState<number | null>(null);

  const fetchStats = useCallback(async () => {
    if (!user) return;
    const isAdmin = (user as { isAdmin?: boolean })?.isAdmin === true;
    const [, scans] = await Promise.all([
      scanApi.getProfile(),
      scanApi.getScans(500, 0, isAdmin),
    ]);

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayScans = scans.filter((s) => s.createdAt.slice(0, 10) === todayIso);
    const completed = scans.filter((s) => s.status === "completed");
    setScansToday(todayScans.length);
    setTotalScans(completed.length);
    const aiOnly = completed.filter((s) => (s.overallScore ?? 0) > 60);
    setAiCount(aiOnly.length);
  }, [user]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Update stats when scans are created or deleted
  useEffect(() => {
    const handler = () => { fetchStats(); };
    if (typeof window !== "undefined") {
      window.addEventListener("thesis-scans-changed", handler);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("thesis-scans-changed", handler);
      }
    };
  }, [fetchStats]);

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const stats = [
    { icon: ScanSearch, label: "Scans Today", value: String(scansToday) },
    { icon: FileCheck, label: "Total Successful Scans", value: String(totalScans) },
    { icon: BarChart3, label: "AI Count", value: aiCount != null ? String(aiCount) : "—" },
  ];

  return (
    <div className="flex-1">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-5">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground">
            Welcome back, {firstName}!
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{today}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-card rounded-xl border border-border p-4 flex items-center gap-3"
          >
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <stat.icon className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">{stat.label}</p>
              <p className="font-display text-lg font-bold text-foreground">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WelcomeHeader;
