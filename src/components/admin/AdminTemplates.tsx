import { useState, useEffect, useCallback } from "react";
import { scanApi } from "@/integrations/scanApi/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Upload, FileText, Trash2, Plus, Loader2, ToggleLeft, ToggleRight, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface Template {
  id: string;
  name: string;
  description: string | null;
  category: string;
  file_name: string;
  file_url: string;
  file_size: number;
  is_active: boolean;
  created_at: string;
}

const CATEGORIES = [
  { value: "thesis", label: "Thesis" },
  { value: "dissertation", label: "Dissertation" },
  { value: "research-paper", label: "Research Paper" },
  { value: "capstone", label: "Capstone Project" },
  { value: "other", label: "Other" },
];

const AdminTemplates = () => {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);
  const [editTarget, setEditTarget] = useState<Template | null>(null);

  // Upload form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("thesis");
  const [file, setFile] = useState<File | null>(null);

  // Edit form state
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("thesis");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchTemplates = useCallback(async () => {
    try {
      const data = await scanApi.getTemplates();
      setTemplates(
        data.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description ?? null,
          category: t.category,
          file_name: t.file_name,
          file_url: scanApi.getTemplateFileUrl(t.id),
          file_size: t.file_size,
          is_active: t.is_active,
          created_at: t.created_at,
        }))
      );
    } catch {
      setTemplates([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const handleUpload = async () => {
    if (!file || !name.trim()) return;
    setUploading(true);

    try {
      const form = new FormData();
      form.set("name", name.trim());
      form.set("category", category);
      form.set("description", description.trim() || "");
      form.set("file", file);
      await scanApi.uploadTemplate(form);
      toast({ title: "Template uploaded", description: `"${name}" has been added.` });
      setShowUpload(false);
      setName("");
      setDescription("");
      setCategory("thesis");
      setFile(null);
      fetchTemplates();
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (template: Template) => {
    try {
      await scanApi.deleteTemplate(template.id);
      toast({ title: "Template deleted" });
      fetchTemplates();
    } catch (err: any) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    }
    setDeleteTarget(null);
  };

  const toggleActive = async (template: Template) => {
    try {
      await scanApi.toggleTemplateActive(template.id);
      toast({ title: template.is_active ? "Template deactivated" : "Template activated" });
      fetchTemplates();
    } catch (err: any) {
      toast({ title: "Update failed", description: (err as Error).message, variant: "destructive" });
    }
  };

  const openEdit = (t: Template) => {
    setEditTarget(t);
    setEditName(t.name);
    setEditDescription(t.description || "");
    setEditCategory(t.category);
    setEditFile(null);
  };

  const handleEdit = async () => {
    if (!editTarget || !editName.trim()) return;
    setSaving(true);

    try {
      const form = new FormData();
      form.set("name", editName.trim());
      form.set("category", editCategory);
      form.set("description", editDescription.trim() || "");
      if (editFile) form.set("file", editFile);
      await scanApi.updateTemplate(editTarget.id, form);
      toast({ title: "Template updated", description: `"${editName}" has been saved.` });
      setEditTarget(null);
      fetchTemplates();
    } catch (err: any) {
      toast({ title: "Update failed", description: (err as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleFileSelect = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".docx,.pdf,.doc";
    input.onchange = () => {
      const f = input.files?.[0];
      if (f) setFile(f);
    };
    input.click();
  };

  const handleEditFileSelect = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".docx,.pdf,.doc";
    input.onchange = () => {
      const f = input.files?.[0];
      if (f) setEditFile(f);
    };
    input.click();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">Templates</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Upload thesis and dissertation templates for compliance checking
          </p>
        </div>
        <Button onClick={() => setShowUpload(true)} className="bg-gradient-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" />
          Upload Template
        </Button>
      </div>

      {/* Template list */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : templates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-display text-lg font-semibold text-foreground mb-1">
              No templates yet
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Upload your first template to get started
            </p>
            <Button onClick={() => setShowUpload(true)} variant="outline">
              <Upload className="h-4 w-4 mr-2" />
              Upload Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {templates.map((t) => (
            <Card key={t.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-4 flex items-center gap-4">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                  t.is_active ? "bg-primary/10" : "bg-muted"
                }`}>
                  <FileText className={`h-5 w-5 ${t.is_active ? "text-primary" : "text-muted-foreground"}`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-foreground truncate text-sm">{t.name}</p>
                    <Badge variant={t.is_active ? "default" : "secondary"} className="text-[10px] shrink-0">
                      {t.is_active ? "Active" : "Inactive"}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] shrink-0 capitalize">
                      {t.category.replace("-", " ")}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                    <span>{t.file_name}</span>
                    <span>{formatFileSize(t.file_size)}</span>
                    <span>{format(new Date(t.created_at), "MMM d, yyyy")}</span>
                  </div>
                  {t.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{t.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openEdit(t)}
                    title="Edit"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => toggleActive(t)}
                    title={t.is_active ? "Deactivate" : "Activate"}
                  >
                    {t.is_active ? (
                      <ToggleRight className="h-4 w-4 text-primary" />
                    ) : (
                      <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={async () => {
                      try {
                        const blobUrl = await scanApi.getTemplateFileBlobUrl(t.id);
                        window.open(blobUrl, "_blank");
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
                      } catch {
                        toast({ title: "Download failed", variant: "destructive" });
                      }
                    }}
                    title="Download"
                  >
                    <Upload className="h-4 w-4 rotate-180" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget(t)}
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Upload dialog */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Template</DialogTitle>
            <DialogDescription>
              Upload a thesis or dissertation template for compliance checking
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Template Name *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. UAEU Thesis Template 2026"
              />
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of this template…"
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>File *</Label>
              {file ? (
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <FileText className="h-5 w-5 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
                    Remove
                  </Button>
                </div>
              ) : (
                <button
                  onClick={handleFileSelect}
                  className="w-full border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/40 transition-colors"
                >
                  <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Click to select a file (.docx, .pdf, .doc)
                  </p>
                </button>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUpload(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!name.trim() || !file || uploading}
            >
              {uploading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Template</DialogTitle>
            <DialogDescription>
              Update template details or replace the file
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Template Name *</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Template name"
              />
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={editCategory} onValueChange={setEditCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Brief description…"
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>Replace File (optional)</Label>
              {editFile ? (
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <FileText className="h-5 w-5 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{editFile.name}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(editFile.size)}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setEditFile(null)}>
                    Remove
                  </Button>
                </div>
              ) : (
                <button
                  onClick={handleEditFileSelect}
                  className="w-full border-2 border-dashed border-border rounded-lg p-4 text-center hover:border-primary/40 transition-colors"
                >
                  <Upload className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">
                    Current: {editTarget?.file_name} • Click to replace
                  </p>
                </button>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleEdit}
              disabled={!editName.trim() || saving}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteTarget?.name}"? This action cannot be undone.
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

export default AdminTemplates;
