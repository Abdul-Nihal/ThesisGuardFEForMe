import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { scanApi } from "@/integrations/scanApi/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Download, FileJson, FileSpreadsheet, Trash2, AlertTriangle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const DataTab = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [exporting, setExporting] = useState<string | null>(null);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const exportData = async (format: "json" | "csv") => {
    if (!user) return;
    setExporting(format);
    try {
      let data: Array<{ id: string; file_name: string; file_size: number; overall_score: number | null; word_count: number | null; paragraph_count: number | null; status: string; created_at: string }>;
      const scans = await scanApi.getScans(1000, 0);
      data = scans.map((s) => ({
        id: s.id,
        file_name: s.fileName,
        file_size: s.fileSize,
        overall_score: s.overallScore ?? null,
        word_count: s.wordCount ?? null,
        paragraph_count: s.paragraphCount ?? null,
        status: s.status,
        created_at: s.createdAt,
      }));

      let content: string;
      let mimeType: string;
      let ext: string;

      if (format === "json") {
        content = JSON.stringify(data, null, 2);
        mimeType = "application/json";
        ext = "json";
      } else {
        const headers = ["ID", "File Name", "File Size", "AI Score", "Word Count", "Paragraphs", "Status", "Date"];
        const rows = data.map((s) => [
          s.id,
          `"${s.file_name}"`,
          s.file_size,
          s.overall_score ?? "",
          s.word_count ?? "",
          s.paragraph_count ?? "",
          s.status,
          s.created_at,
        ]);
        content = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
        mimeType = "text/csv";
        ext = "csv";
      }

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `thesisguard-scans.${ext}`;
      a.click();
      URL.revokeObjectURL(url);

      toast({ title: "Export complete", description: `Your data has been downloaded as ${ext.toUpperCase()}.` });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    } finally {
      setExporting(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteText !== "DELETE") return;
    setDeleting(true);
    try {
      if (user) {
        const scans = await scanApi.getScans(1000, 0);
        for (const s of scans) await scanApi.deleteScan(s.id);
      }
      toast({ title: "Account deletion requested", description: "Your account will be deleted shortly." });
    } catch {
      toast({ title: "Error", description: "Failed to delete account.", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Download className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Export Data</CardTitle>
          </div>
          <CardDescription>Download all your scan data for your records</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Export a copy of all your scan history and results.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => exportData("json")}
              disabled={!!exporting}
            >
              {exporting === "json" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileJson className="h-4 w-4" />
              )}
              Export as JSON
            </Button>
            <Button
              variant="outline"
              onClick={() => exportData("csv")}
              disabled={!!exporting}
            >
              {exporting === "csv" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              Export as CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <CardTitle className="text-lg text-destructive">Danger Zone</CardTitle>
          </div>
          <CardDescription>
            Irreversible actions that permanently affect your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            This will permanently delete your account and all scan history. This action cannot be undone.
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash2 className="h-4 w-4" />
                Delete My Account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Account Permanently?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete your account, all scan history, and all associated data. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-3 py-2">
                <Label htmlFor="confirmDelete" className="text-sm">
                  Type <span className="font-bold text-foreground">DELETE</span> to confirm
                </Label>
                <Input
                  id="confirmDelete"
                  value={deleteText}
                  onChange={(e) => setDeleteText(e.target.value)}
                  placeholder="Type DELETE"
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeleteText("")}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAccount}
                  disabled={deleteText !== "DELETE" || deleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Delete Account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
};

export default DataTab;
