import { ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  onStartScan: () => void;
}

const QuickScanCard = ({ onStartScan }: Props) => {
  return (
    <div className="w-full rounded-2xl bg-card border border-border p-8 md:p-10 text-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <ScanLine className="h-7 w-7" />
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-foreground mb-1">
            Ready to scan your thesis?
          </p>
          <p className="text-sm text-muted-foreground">
            Select a template and upload your document for AI detection & compliance analysis.
          </p>
        </div>
        <Button size="lg" onClick={onStartScan} className="mt-2">
          <ScanLine className="h-4 w-4 mr-2" />
          Start New Scan
        </Button>
      </div>
    </div>
  );
};

export default QuickScanCard;
