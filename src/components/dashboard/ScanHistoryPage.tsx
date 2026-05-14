import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { scanApi } from "@/integrations/scanApi/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Search,
  FileText,
  Eye,
  Download,
  Trash2,
  FilePlus,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { getAiProbabilityPercent } from "@/lib/ai-detection-display";
type Json = unknown;

const PAGE_SIZE = 10;

type SortOption = "newest" | "oldest" | "highest" | "lowest";
type TimeFilter = "all" | "week" | "month";

interface ScanRow {
  id: string;
  file_name: string;
  created_at: string;
  overall_score: number | null;
  word_count: number | null;
  status: string;
  sentence_scores: Json | null;
}

function getScoreColor(score: number | null) {
  if (score == null) return "muted-foreground";
  if (score <= 30) return "success";
  if (score <= 60) return "warning";
  return "destructive";
}

function getScoreBadge(score: number | null) {
  if (score == null) return { label: "Pending", variant: "secondary" as const };
  if (score <= 30) return { label: "Human Written", variant: "secondary" as const };
  if (score <= 60) return { label: "Mixed Content", variant: "secondary" as const };
  return { label: "AI Detected", variant: "destructive" as const };
}

const ScanHistoryPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [scans, setScans] = useState<ScanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<ScanRow | null>(null);
  const [bulkDelete, setBulkDelete] = useState(false);

  const fetchScans = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const list = await scanApi.getScans(500, 0);
      let filtered = list.filter((s) => s.status === "completed");
      if (timeFilter === "week") {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        const since = d.toISOString();
        filtered = filtered.filter((s) => s.createdAt >= since);
      } else if (timeFilter === "month") {
        const d = new Date();
        d.setMonth(d.getMonth() - 1);
        filtered = filtered.filter((s) => s.createdAt >= d.toISOString());
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter((s) => s.fileName.toLowerCase().includes(q));
      }
      const sorted = [...filtered].sort((a, b) => {
        if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (sort === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        if (sort === "highest") return (b.overallScore ?? 0) - (a.overallScore ?? 0);
        return (a.overallScore ?? 0) - (b.overallScore ?? 0);
      });
      setTotalCount(sorted.length);
      const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
      const pagedRows = paged.map((s) => ({
        id: s.id,
        file_name: s.fileName,
        created_at: s.createdAt,
        overall_score: null,
        word_count: s.wordCount ?? null,
        status: s.status,
        sentence_scores: null,
      }));
      const aiScores = await Promise.all(
        pagedRows.map(async (row) => {
          const detail = await scanApi.getScan(row.id);
          if (!detail?.fullAnalysisJson) return [row.id, null] as const;
          try {
            const parsed = JSON.parse(detail.fullAnalysisJson);
            return [row.id, getAiProbabilityPercent(parsed)] as const;
          } catch {
            return [row.id, null] as const;
          }
        })
      );
      const aiScoreById = new Map<string, number | null>(aiScores);
      setScans(
        pagedRows.map((row) => ({
          ...row,
          overall_score: aiScoreById.get(row.id) ?? null,
        }))
      );
    } catch {
      toast({ title: "Error loading scans", variant: "destructive" });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchScans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, page, sort, timeFilter, search]);

  useEffect(() => {
    setPage(0);
    setSelected(new Set());
  }, [search, sort, timeFilter]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const handleDelete = async (ids: string[]) => {
    try {
      for (const id of ids) await scanApi.deleteScan(id);
      toast({ title: `${ids.length} scan${ids.length > 1 ? "s" : ""} deleted` });
      setSelected(new Set());
      fetchScans();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("thesis-scans-changed"));
      }
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
    setDeleteTarget(null);
    setBulkDelete(false);
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = scans.length > 0 && scans.every((s) => selected.has(s.id));

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(scans.map((s) => s.id)));
  };

  // Empty state
  if (!loading && totalCount === 0 && !search.trim()) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center">
          <FileText className="h-10 w-10 text-muted-foreground" />
        </div>
        <h2 className="font-display text-xl font-bold text-foreground">No scans yet</h2>
        <p className="text-muted-foreground max-w-sm">
          Upload your first document to get started with AI detection analysis.
        </p>
        <Button
          onClick={() => navigate("/dashboard", { state: { activeTab: "new-scan" } })}
          className="bg-gradient-primary text-primary-foreground"
        >
          <FilePlus className="h-4 w-4 mr-2" />
          Scan Now
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">My Scans</h1>
        <p className="text-muted-foreground text-sm mt-1">View and manage your scan history</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by filename…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={timeFilter} onValueChange={(v) => setTimeFilter(v as TimeFilter)}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="week">This Week</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
          <SelectTrigger className="w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest First</SelectItem>
            <SelectItem value="oldest">Oldest First</SelectItem>
            <SelectItem value="highest">Highest AI Score</SelectItem>
            <SelectItem value="lowest">Lowest AI Score</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
          <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
          <span className="text-sm font-medium text-foreground">{selected.size} selected</span>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setBulkDelete(true)}
          >
            <Trash2 className="h-4 w-4 mr-1" />
            Delete Selected
          </Button>
        </div>
      )}

      {/* Scan list */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4 h-20" />
            </Card>
          ))}
        </div>
      ) : scans.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>No scans match your search</p>
        </div>
      ) : (
        <div className="space-y-3">
          {scans.map((scan) => {
            const score = scan.overall_score != null ? Math.round(scan.overall_score) : null;
            const badge = getScoreBadge(score);
            const colorToken = getScoreColor(score);
            const flagged = Array.isArray(scan.sentence_scores)
              ? (scan.sentence_scores as Array<{ score: number }>).filter((s) => s.score > 0.6).length
              : 0;

            return (
              <Card
                key={scan.id}
                className="group hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/scan/${scan.id}`)}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <Checkbox
                    checked={selected.has(scan.id)}
                    onCheckedChange={() => toggleSelect(scan.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0"
                  />

                  {/* Icon */}
                  <div
                    className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                      colorToken === "success"
                        ? "bg-success/10"
                        : colorToken === "warning"
                        ? "bg-warning/10"
                        : colorToken === "destructive"
                        ? "bg-destructive/10"
                        : "bg-muted"
                    }`}
                  >
                    <FileText
                      className={`h-5 w-5 ${
                        colorToken === "success"
                          ? "text-success"
                          : colorToken === "warning"
                          ? "text-warning"
                          : colorToken === "destructive"
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    />
                  </div>

                  {/* Info */}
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
                      {flagged > 0 && (
                        <span className="flex items-center gap-1 text-warning">
                          <AlertTriangle className="h-3 w-3" />
                          {flagged} flagged
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Score */}
                  <div className="flex items-center gap-3 shrink-0">
                    {score != null && (
                      <div className="text-right">
                        <p
                          className={`text-lg font-bold ${
                            colorToken === "success"
                              ? "text-success"
                              : colorToken === "warning"
                              ? "text-warning"
                              : "text-destructive"
                          }`}
                        >
                          {score}%
                        </p>
                        <Badge variant={badge.variant} className="text-[10px]">
                          {badge.label}
                        </Badge>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/scan/${scan.id}`);
                      }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate("/dashboard", {
                          state: { activeTab: "new-scan", rescanScanId: scan.id },
                        });
                      }}
                      title="Rescan"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(scan);
                      }}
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-sm text-muted-foreground">
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} of{" "}
            {totalCount} scans
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
              className="min-h-[44px] sm:min-h-0"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Prev
            </Button>
            <span className="text-sm text-muted-foreground px-2">
              {page + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              className="min-h-[44px] sm:min-h-0"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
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
              Are you sure you want to delete "{deleteTarget?.file_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && handleDelete([deleteTarget.id])}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk delete confirmation */}
      <AlertDialog open={bulkDelete} onOpenChange={() => setBulkDelete(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selected.size} Scans?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {selected.size} scan{selected.size > 1 ? "s" : ""}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => handleDelete(Array.from(selected))}
            >
              Delete All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ScanHistoryPage;
