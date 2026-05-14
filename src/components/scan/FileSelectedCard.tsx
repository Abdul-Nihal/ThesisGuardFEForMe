import { FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatFileSize } from "@/lib/docx-utils";

interface Props {
  file: File;
  confirmed: boolean;
  templateSelected: boolean;
  onConfirmChange: (v: boolean) => void;
  onRemove: () => void;
  onScan: () => void;
}

const FileSelectedCard = ({ file, confirmed, templateSelected, onConfirmChange, onRemove, onScan }: Props) => {
  return (
    <div className="space-y-6">
      {/* File info */}
      <div className="bg-card rounded-2xl border border-border p-6 flex items-center gap-4">
        <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <FileText className="h-7 w-7 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground truncate">{file.name}</p>
          <p className="text-sm text-muted-foreground">{formatFileSize(file.size)}</p>
        </div>
        <button
          onClick={onRemove}
          className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Confirm checkbox */}
      <div className="flex items-start gap-3">
        <Checkbox
          id="confirm-own-work"
          checked={confirmed}
          onCheckedChange={(c) => onConfirmChange(c === true)}
          className="mt-0.5"
        />
        <label htmlFor="confirm-own-work" className="text-sm text-muted-foreground cursor-pointer leading-snug">
          I confirm this is my own academic work
        </label>
      </div>

      {/* Scan button */}
      <Button
        onClick={onScan}
        disabled={!confirmed || !templateSelected}
        size="lg"
        className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow text-base disabled:opacity-50 disabled:shadow-none"
      >
        Scan Document
      </Button>
    </div>
  );
};

export default FileSelectedCard;
