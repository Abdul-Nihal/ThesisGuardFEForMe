import { FileText, Loader2, Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ScanProgress } from "@/hooks/use-scan-document";
import { useEffect, useState } from "react";

interface Props {
  progress: ScanProgress;
  onCancel: () => void;
}

const steps = [
  { key: "uploaded" as const, label: "Document uploaded" },
  { key: "comparing" as const, label: "Validating with checklist" },
  { key: "detecting" as const, label: "Running AI detection" },
  { key: "generating" as const, label: "Generating report" },
];

const ScanningProgress = ({ progress, onCancel }: Props) => {
  const getStepState = (key: keyof ScanProgress) => {
    if (progress[key]) {
      if (isCompleted(key)) return "done";
      return "active";
    }
    return "pending";
  };

  const isCompleted = (key: keyof ScanProgress) => {
    const index = steps.findIndex((s) => s.key === key);
    // A step is complete if a later step is active
    for (let i = index + 1; i < steps.length; i++) {
      if (progress[steps[i].key]) return true;
    }
    return false;
  };

  const completedCount = steps.filter((s) => getStepState(s.key) === "done").length;
  const activeStep = steps.find((s) => getStepState(s.key) === "active");
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round(((completedCount + (activeStep ? 0.5 : 0)) / steps.length) * 100))
  );
  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPercent / 100);
  const [scanTop, setScanTop] = useState(0);
  const [scanDirection, setScanDirection] = useState<1 | -1>(1);

  useEffect(() => {
    const id = window.setInterval(() => {
      setScanTop((prev) => {
        const next = prev + scanDirection * 1.4;
        if (next >= 92) {
          setScanDirection(-1);
          return 92;
        }
        if (next <= 0) {
          setScanDirection(1);
          return 0;
        }
        return next;
      });
    }, 28);
    return () => window.clearInterval(id);
  }, [scanDirection]);

  return (
    <div className="bg-card rounded-2xl border border-border p-10">
      <div className="flex flex-col md:flex-row md:items-center gap-10">
        {/* Left side: scanning visual */}
        <div className="flex-1 flex items-center justify-center">
          <div className="relative w-full max-w-xs p-6">
            <div className="relative mx-auto h-44 w-44 rounded-full bg-white shadow-md overflow-hidden">
              <div className="absolute inset-4 rounded-full bg-white/95 shadow-sm overflow-hidden">
                <div
                  className="absolute left-0 right-0 z-20 h-[2px] bg-red-400 shadow-[0_0_10px_rgba(248,113,113,0.9)] transition-all duration-75"
                  style={{ top: `${scanTop}%` }}
                />
                <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/5 to-transparent" />
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative h-24 w-24 rounded-xl bg-muted/40 border border-border/40 flex items-center justify-center overflow-hidden">
                  <FileText className="relative z-10 h-12 w-12 text-primary/90" />
                </div>
              </div>
              <div className="absolute -top-2 -right-2 h-9 w-9 rounded-full bg-background border border-border/40 flex items-center justify-center shadow-sm">
                <Loader2 className="h-4.5 w-4.5 text-primary animate-spin" />
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Scanning document</span>
                <span className="font-semibold text-primary">{progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-primary/15 overflow-hidden">
                <div className="h-full rounded-full bg-primary transition-all duration-500 ease-out" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Right side: title and steps */}
        <div className="flex-1 text-left space-y-6">
          <div>
            <h3 className="font-display text-xl font-semibold text-foreground mb-2">
              Analyzing your document...
            </h3>
            <p className="text-sm text-muted-foreground">This may take from seconds to minutes depending on document size</p>
          </div>

          {/* Progress steps */}
          <div className="space-y-4">
            {steps.map((step) => {
              const state = getStepState(step.key);
              return (
                <div key={step.key} className="flex items-center gap-3">
                  {state === "done" && (
                    <div className="h-6 w-6 rounded-full bg-success/10 flex items-center justify-center shrink-0">
                      <Check className="h-3.5 w-3.5 text-success" />
                    </div>
                  )}
                  {state === "active" && (
                    <Loader2 className="h-6 w-6 text-primary animate-spin shrink-0" />
                  )}
                  {state === "pending" && (
                    <Circle className="h-6 w-6 text-muted-foreground/30 shrink-0" />
                  )}
                  <span
                    className={`text-sm ${
                      state === "done"
                        ? "text-foreground"
                        : state === "active"
                        ? "text-foreground font-medium"
                        : "text-muted-foreground"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-8 text-center">
        <Button variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
};

export default ScanningProgress;
