import { useEffect, useState } from "react";
import { FileText, ArrowRight, Eye, Trash2, Loader2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { scanApi } from "@/integrations/scanApi/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { getAiProbabilityPercent } from "@/lib/ai-detection-display";

interface ScanRow {
  id: string;
  file_name: string;
  created_at: string;
  overall_score: number | null;
  status: string;
}

const getScoreBadge = (score: number | null) => {
  if (score == null) return { className: "bg-muted text-muted-foreground", label: "Pending" };
  if (score < 30) return { className: "bg-success/10 text-success border-success/20", label: `${score}% AI` };
  if (score < 60) return { className: "bg-warning/10 text-warning border-warning/20", label: `${score}% AI` };
  return { className: "bg-destructive/10 text-destructive border-destructive/20", label: `${score}% AI` };
};

interface Props {
  onViewAll?: () => void;
  onViewScan?: (scanId: string) => void;
  onRescan?: (scanId: string) => void;
}

const RecentScans = ({ onViewAll, onViewScan, onRescan }: Props) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ScanRow | null>(null);

  const fetchScans = async () => {
    if (!user) return;
    const list = await scanApi.getScans(5, 0);
    const completed = list.filter((s) => s.status === "completed");
    const aiScores = await Promise.all(
      completed.map(async (scan) => {
        const detail = await scanApi.getScan(scan.id);
        if (!detail?.fullAnalysisJson) return [scan.id, null] as const;
        try {
          const parsed = JSON.parse(detail.fullAnalysisJson);
          return [scan.id, getAiProbabilityPercent(parsed)] as const;
        } catch {
          return [scan.id, null] as const;
        }
      })
    );
    const aiScoreById = new Map<string, number | null>(aiScores);
    setScans(
      completed.map((s) => ({
        id: s.id,
        file_name: s.fileName,
        created_at: s.createdAt,
        overall_score: aiScoreById.get(s.id) ?? null,
        status: s.status,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    fetchScans();
  }, [user?.id]);

  const handleDelete = async (scan: ScanRow) => {
    try {
      await scanApi.deleteScan(scan.id);
      toast({ title: "Scan deleted" });
      fetchScans();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("thesis-scans-changed"));
      }
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
    setDeleteTarget(null);
  };

  return (
    <div className="bg-card rounded-2xl border border-border">
      <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-border">
        <h2 className="font-display text-base sm:text-lg font-semibold text-foreground">Recent Scans</h2>
        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="divide-y divide-border">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : scans.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No scans yet. Upload a document to get started.
          </div>
        ) : (
          scans.map((scan) => {
            const badge = getScoreBadge(scan.overall_score != null ? Math.round(scan.overall_score) : null);
            return (
              <div
                key={scan.id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-4 sm:px-6 py-3 sm:py-4 hover:bg-muted/30 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{scan.file_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(scan.created_at), "MMM d, yyyy")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2 pl-12 sm:pl-0">
                  <Badge variant="outline" className={badge.className}>
                    {badge.label}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => onViewScan?.(scan.id)}
                      title="View results"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {onRescan && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => onRescan(scan.id)}
                        title="Rescan"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(scan)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Scan?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteTarget?.file_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && handleDelete(deleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default RecentScans;
