import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { scanApi } from "@/integrations/scanApi/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { Button } from "@/components/ui/button";
import { Search, FileText, Eye, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const PAGE_SIZE = 15;

interface ScanRow {
  id: string;
  file_name: string;
  created_at: string;
  overall_score: number | null;
  word_count: number | null;
  status: string;
  user_id: string;
}

const AdminScans = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<ScanRow | null>(null);

  const fetchScans = async () => {
    setLoading(true);
    const allScans = await scanApi.getScans(5000, 0, true);
    let filtered = allScans;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter((s) => s.fileName.toLowerCase().includes(q));
    }
    setTotalCount(filtered.length);
    const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    setScans(
      paged.map((s) => ({
        id: s.id,
        file_name: s.fileName,
        created_at: s.createdAt,
        overall_score: s.overallScore ?? null,
        word_count: s.wordCount ?? null,
        status: s.status,
        user_id: s.userId,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    fetchScans();
  }, [search, page]);

  useEffect(() => { setPage(0); }, [search]);

  const handleDelete = async (scan: ScanRow) => {
    try {
      await scanApi.deleteScan(scan.id);
      toast({ title: "Scan deleted" });
      fetchScans();
    } catch (error: any) {
      toast({ title: "Delete failed", description: error?.message ?? "Unknown error", variant: "destructive" });
    }
    setDeleteTarget(null);
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const getScoreColor = (score: number | null) => {
    if (score == null) return "text-muted-foreground";
    if (score <= 30) return "text-success";
    if (score <= 60) return "text-warning";
    return "text-destructive";
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-foreground">All Scans</h2>
        <p className="text-sm text-muted-foreground mt-1">
          View and manage scans across all users
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by filename…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 max-w-md"
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4 h-16" />
            </Card>
          ))}
        </div>
      ) : scans.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p>No scans found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {scans.map((scan) => {
            const score = scan.overall_score != null ? Math.round(scan.overall_score) : null;
            return (
              <Card key={scan.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="font-medium text-foreground truncate text-sm">
                          {scan.file_name}
                        </p>
                      </TooltipTrigger>
                      <TooltipContent>{scan.file_name}</TooltipContent>
                    </Tooltip>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      <span>{format(new Date(scan.created_at), "MMM d, yyyy 'at' h:mm a")}</span>
                      {scan.word_count != null && (
                        <span>{scan.word_count.toLocaleString()} words</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {score != null && (
                      <span className={`text-lg font-bold ${getScoreColor(score)}`}>
                        {score}%
                      </span>
                    )}
                    <Badge variant={scan.status === "completed" ? "secondary" : "outline"} className="text-[10px] capitalize">
                      {scan.status}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => navigate(`/scan/${scan.id}`)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(scan)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-muted-foreground">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} of {totalCount}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground">{page + 1} / {totalPages}</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Scan?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the scan "{deleteTarget?.file_name}"? This action cannot be undone.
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

export default AdminScans;
