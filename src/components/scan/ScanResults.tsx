import { CheckCircle, FileText, ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ScanResult } from "@/hooks/use-scan-document";

interface Props {
  result: ScanResult;
  fileName: string;
  onNewScan: () => void;
}

const getScoreInfo = (score: number) => {
  if (score < 30)
    return {
      label: "Low AI Probability",
      color: "bg-success/10 text-success border-success/20",
      bgColor: "bg-success/5",
      description: "Your document appears to be primarily human-written.",
    };
  if (score < 60)
    return {
      label: "Moderate AI Probability",
      color: "bg-warning/10 text-warning border-warning/20",
      bgColor: "bg-warning/5",
      description: "Some sections may contain AI-generated content. Review flagged sentences below.",
    };
  return {
    label: "High AI Probability",
    color: "bg-destructive/10 text-destructive border-destructive/20",
    bgColor: "bg-destructive/5",
    description: "Significant portions of this document appear to be AI-generated.",
  };
};

const ScanResults = ({ result, fileName, onNewScan }: Props) => {
  const aiDisplayScore = Math.min(100, Math.max(0, Math.round(result.aiProbability ?? 0)));
  const info = getScoreInfo(aiDisplayScore);

  return (
    <div className="space-y-6">
      {/* Score card */}
      <div className={`rounded-2xl border border-border p-8 text-center ${info.bgColor}`}>
        <div className="flex justify-center mb-4">
          <div className="h-16 w-16 rounded-full bg-card border border-border flex items-center justify-center">
            <span className="font-display text-2xl font-bold text-foreground">
              {aiDisplayScore}%
            </span>
          </div>
        </div>
        <Badge variant="outline" className={`${info.color} mb-3`}>
          {info.label}
        </Badge>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{info.description}</p>
      </div>

      {/* File info */}
      <div className="bg-card rounded-xl border border-border px-5 py-4 flex items-center gap-3">
        <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
        <span className="text-sm text-foreground truncate flex-1">{fileName}</span>
        <CheckCircle className="h-5 w-5 text-success shrink-0" />
      </div>

      {/* Sentence-level results */}
      {result.sentenceScores && result.sentenceScores.length > 0 && (
        <div className="bg-card rounded-2xl border border-border">
          <div className="px-6 py-4 border-b border-border">
            <h3 className="font-display text-sm font-semibold text-foreground">
              Sentence Analysis
            </h3>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-border">
            {result.sentenceScores.slice(0, 20).map((item, i) => {
              const pct = Math.round((item.score || 0) * 100);
              const scoreColor =
                pct < 30 ? "text-success" : pct < 60 ? "text-warning" : "text-destructive";
              return (
                <div key={i} className="px-6 py-3 flex items-start gap-3">
                  <span className={`text-xs font-mono font-bold mt-0.5 shrink-0 w-10 ${scoreColor}`}>
                    {pct}%
                  </span>
                  <p className="text-sm text-foreground leading-relaxed">{item.sentence}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3">
        <Button variant="outline" onClick={onNewScan}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          New Scan
        </Button>
        <Button className="bg-gradient-primary text-primary-foreground hover:opacity-90">
          <Download className="h-4 w-4 mr-2" />
          Download Report
        </Button>
      </div>
    </div>
  );
};

export default ScanResults;
