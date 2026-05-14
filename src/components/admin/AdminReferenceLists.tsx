import { useState, useEffect } from "react";
import { scanApi } from "@/integrations/scanApi/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Loader2, BookOpen, Building2, GraduationCap, MessageSquareWarning } from "lucide-react";
import { toast } from "sonner";

interface RefItem {
  id: string;
  list_type: string;
  value: string;
}

const LIST_TYPES = [
  { key: "college", label: "Colleges", icon: Building2, description: "Approved college names for validation" },
  { key: "department", label: "Departments", icon: GraduationCap, description: "Approved department names" },
  { key: "dean", label: "Deans", icon: BookOpen, description: "Current dean names for approval page checks" },
  { key: "religious_phrase", label: "Religious Phrases", icon: MessageSquareWarning, description: "Phrases flagged in acknowledgements" },
  { key: "declaration_template", label: "Declaration Template", icon: BookOpen, description: "Baseline text for Declaration of Original Work page" },
] as const;

const AdminReferenceLists = () => {
  const [items, setItems] = useState<RefItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newValue, setNewValue] = useState("");
  const [activeList, setActiveList] = useState("college");

  const fetchItems = async () => {
    setLoading(true);
    try {
      const data = await scanApi.getAdminReferenceLists();
      setItems((data as RefItem[]) || []);
    } catch {
      toast.error("Failed to load reference lists");
    }
    setLoading(false);
  };

  useEffect(() => { fetchItems(); }, []);

  const filtered = items.filter((i) => i.list_type === activeList);

  const handleAdd = async () => {
    if (!newValue.trim()) return;
    setAdding(true);
    try {
      await scanApi.addAdminReferenceListItem(activeList, newValue.trim());
      toast.success("Entry added");
      setNewValue("");
      await fetchItems();
    } catch (e: any) {
      toast.error(e?.message || "Failed to add entry");
    }
    setAdding(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await scanApi.deleteAdminReferenceListItem(id);
      toast.success("Entry removed");
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      toast.error("Failed to delete entry");
    }
  };

  const handleUpdateTemplate = async (id: string, value: string) => {
    try {
      await scanApi.updateAdminReferenceListItem(id, value);
      toast.success("Template updated");
      await fetchItems();
    } catch {
      toast.error("Failed to update template");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Reference Lists</CardTitle>
        <CardDescription>Manage approved names, phrases, and template text used by the compliance engine</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeList} onValueChange={(v) => { setActiveList(v); setNewValue(""); }}>
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 mb-4">
            <TabsList className="bg-muted/60 w-full sm:w-auto min-w-max">
              {LIST_TYPES.map((lt) => (
                <TabsTrigger key={lt.key} value={lt.key} className="gap-1.5 text-xs sm:text-sm">
                  <lt.icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{lt.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {LIST_TYPES.map((lt) => (
            <TabsContent key={lt.key} value={lt.key}>
              <p className="text-sm text-muted-foreground mb-4">{lt.description}</p>

              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : lt.key === "declaration_template" ? (
                <DeclarationEditor
                  items={filtered}
                  onAdd={handleAdd}
                  onUpdate={handleUpdateTemplate}
                  onDelete={handleDelete}
                  newValue={newValue}
                  setNewValue={setNewValue}
                  adding={adding}
                />
              ) : (
                <ListEditor
                  items={filtered}
                  onAdd={handleAdd}
                  onDelete={handleDelete}
                  newValue={newValue}
                  setNewValue={setNewValue}
                  adding={adding}
                  placeholder={`Add new ${lt.label.toLowerCase().slice(0, -1)}...`}
                />
              )}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
};

function ListEditor({
  items, onAdd, onDelete, newValue, setNewValue, adding, placeholder,
}: {
  items: RefItem[]; onAdd: () => void; onDelete: (id: string) => void;
  newValue: string; setNewValue: (v: string) => void; adding: boolean; placeholder: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder={placeholder}
          onKeyDown={(e) => e.key === "Enter" && onAdd()}
        />
        <Button onClick={onAdd} disabled={adding || !newValue.trim()} size="sm" className="shrink-0">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">No entries yet</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span className="truncate mr-2">{item.value}</span>
              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-destructive hover:text-destructive" onClick={() => onDelete(item.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">{items.length} entries</p>
    </div>
  );
}

function DeclarationEditor({
  items, onAdd, onUpdate, onDelete, newValue, setNewValue, adding,
}: {
  items: RefItem[]; onAdd: () => void; onUpdate: (id: string, v: string) => void;
  onDelete: (id: string) => void; newValue: string; setNewValue: (v: string) => void; adding: boolean;
}) {
  const existing = items[0];
  const [editValue, setEditValue] = useState(existing?.value || "");

  useEffect(() => { setEditValue(existing?.value || ""); }, [existing?.value]);

  if (existing) {
    return (
      <div className="space-y-3">
        <Textarea
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          rows={8}
          className="font-mono text-xs"
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={() => onUpdate(existing.id, editValue)} disabled={editValue === existing.value}>
            Save Changes
          </Button>
          <Button size="sm" variant="destructive" onClick={() => onDelete(existing.id)}>
            Delete Template
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Use [Name], [Title], [Supervisor], [College] as placeholders for student-editable fields.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Textarea
        value={newValue}
        onChange={(e) => setNewValue(e.target.value)}
        rows={8}
        placeholder="Paste the official Declaration of Original Work template text..."
        className="font-mono text-xs"
      />
      <Button onClick={onAdd} disabled={adding || !newValue.trim()} size="sm">
        {adding ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
        Save Template
      </Button>
    </div>
  );
}

export default AdminReferenceLists;
