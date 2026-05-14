import { useState, useEffect } from "react";
import { scanApi } from "@/integrations/scanApi/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, FileText, FileCheck, TrendingUp, BarChart3, Shield } from "lucide-react";

interface Stats {
  totalUsers: number;
  totalScans: number;
  totalTemplates: number;
  avgScore: number;
  scansThisWeek: number;
  usersThisWeek: number;
}

const AdminAnalytics = () => {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalScans: 0,
    totalTemplates: 0,
    avgScore: 0,
    scansThisWeek: 0,
    usersThisWeek: 0,
  });
  const [scoreDistribution, setScoreDistribution] = useState({
    human: 0,
    mixed: 0,
    ai: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const [scans, templates] = await Promise.all([
        scanApi.getScans(5000, 0, true),
        scanApi.getTemplates(),
      ]);
      const completedScans = scans.filter((s) => s.status === "completed" && s.overallScore != null);
      const scores = completedScans
        .map((s) => s.overallScore)
        .filter((s): s is number => s != null);
      const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

      const human = scores.filter((s) => s <= 30).length;
      const mixed = scores.filter((s) => s > 30 && s <= 60).length;
      const ai = scores.filter((s) => s > 60).length;
      const totalUsers = new Set(scans.map((s) => s.userId)).size;
      const weekScans = scans.filter((s) => s.createdAt >= weekAgo.toISOString()).length;
      const weekUsers = new Set(scans.filter((s) => s.createdAt >= weekAgo.toISOString()).map((s) => s.userId)).size;

      setStats({
        totalUsers,
        totalScans: scores.length,
        totalTemplates: templates.length,
        avgScore: Math.round(avgScore),
        scansThisWeek: weekScans,
        usersThisWeek: weekUsers,
      });

      setScoreDistribution({ human, mixed, ai });
    };
    fetchStats();
  }, []);

  const total = scoreDistribution.human + scoreDistribution.mixed + scoreDistribution.ai;
  const pctHuman = total > 0 ? Math.round((scoreDistribution.human / total) * 100) : 0;
  const pctMixed = total > 0 ? Math.round((scoreDistribution.mixed / total) * 100) : 0;
  const pctAI = total > 0 ? Math.round((scoreDistribution.ai / total) * 100) : 0;

  const statCards = [
    { icon: Users, label: "Total Users", value: stats.totalUsers, color: "bg-primary/10 text-primary" },
    { icon: FileText, label: "Total Successful Scans", value: stats.totalScans, color: "bg-secondary/10 text-secondary" },
    { icon: FileCheck, label: "Templates", value: stats.totalTemplates, color: "bg-success/10 text-success" },
    { icon: BarChart3, label: "AI Count", value: scoreDistribution.ai, color: "bg-warning/10 text-warning" },
    { icon: TrendingUp, label: "Scans This Week", value: stats.scansThisWeek, color: "bg-primary/10 text-primary" },
    { icon: Users, label: "New Users (Week)", value: stats.usersThisWeek, color: "bg-success/10 text-success" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-foreground">Analytics</h2>
        <p className="text-sm text-muted-foreground mt-1">Platform overview and statistics</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${s.color.split(" ")[0]}`}>
                <s.icon className={`h-5 w-5 ${s.color.split(" ")[1]}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="font-display text-lg font-bold">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Score distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            AI Score Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          {total === 0 ? (
            <p className="text-sm text-muted-foreground">No scan data yet</p>
          ) : (
            <div className="space-y-4">
              {/* Bar */}
              <div className="h-6 rounded-full overflow-hidden flex bg-muted">
                {pctHuman > 0 && (
                  <div
                    className="bg-success h-full transition-all"
                    style={{ width: `${pctHuman}%` }}
                  />
                )}
                {pctMixed > 0 && (
                  <div
                    className="bg-warning h-full transition-all"
                    style={{ width: `${pctMixed}%` }}
                  />
                )}
                {pctAI > 0 && (
                  <div
                    className="bg-destructive h-full transition-all"
                    style={{ width: `${pctAI}%` }}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <div className="h-3 w-3 rounded-full bg-success" />
                    <span className="text-xs text-muted-foreground">Human Written</span>
                  </div>
                  <p className="font-bold text-foreground">{scoreDistribution.human}</p>
                  <p className="text-xs text-muted-foreground">{pctHuman}%</p>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <div className="h-3 w-3 rounded-full bg-warning" />
                    <span className="text-xs text-muted-foreground">Mixed</span>
                  </div>
                  <p className="font-bold text-foreground">{scoreDistribution.mixed}</p>
                  <p className="text-xs text-muted-foreground">{pctMixed}%</p>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <div className="h-3 w-3 rounded-full bg-destructive" />
                    <span className="text-xs text-muted-foreground">AI Detected</span>
                  </div>
                  <p className="font-bold text-foreground">{scoreDistribution.ai}</p>
                  <p className="text-xs text-muted-foreground">{pctAI}%</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminAnalytics;
