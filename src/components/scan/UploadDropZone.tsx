import { useCallback, useState } from "react";
import { CloudUpload, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  onFileSelect: (file: File) => void;
}

const UploadDropZone = ({ onFileSelect }: Props) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) onFileSelect(droppedFile);
    },
    [onFileSelect]
  );

  const handleBrowse = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".docx,.pdf";
    input.onchange = () => {
      const f = input.files?.[0];
      if (f) onFileSelect(f);
    };
    input.click();
  }, [onFileSelect]);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleBrowse}
      className={`
        relative min-h-[260px] sm:min-h-[340px] rounded-2xl border-2 border-dashed cursor-pointer
        flex flex-col items-center justify-center gap-4 sm:gap-5 p-6 sm:p-10 transition-all duration-200 group w-full
        ${
          isDragging
            ? "border-primary bg-primary/5 shadow-glow"
            : "border-border bg-card hover:border-primary/40 hover:bg-primary/[0.02]"
        }
      `}
    >
      <div
        className={`h-20 w-20 rounded-2xl flex items-center justify-center transition-all duration-200 ${
          isDragging
            ? "bg-gradient-primary text-primary-foreground scale-110"
            : "bg-primary/10 text-primary group-hover:bg-gradient-primary group-hover:text-primary-foreground group-hover:scale-105"
        }`}
      >
        <CloudUpload className="h-10 w-10" />
      </div>

      <div className="text-center space-y-2">
        <p className="font-display text-lg sm:text-xl font-semibold text-foreground">
          <span className="hidden sm:inline">Drop your thesis here</span>
          <span className="sm:hidden">Upload your thesis</span>
        </p>
        <p className="text-muted-foreground hidden sm:block">or</p>
        <Button
          variant="outline"
          size="default"
          className="pointer-events-none min-h-[44px]"
          tabIndex={-1}
        >
          Choose File
        </Button>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <FileText className="h-3.5 w-3.5" />
        Supports .docx & .pdf files • Max 50MB
      </div>
    </div>
  );
};

export default UploadDropZone;
