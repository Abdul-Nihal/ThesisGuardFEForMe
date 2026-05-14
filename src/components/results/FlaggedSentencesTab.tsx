import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { CheckCircle } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SentenceScore {
  sentence: string;
  score: number;
}

interface Props {
  sentenceScores: SentenceScore[];
}

const FlaggedSentencesTab = ({ sentenceScores }: Props) => {
  const [sortOrder, setSortOrder] = useState<"highest" | "lowest" | "document">("highest");

  const flagged = useMemo(() => {
    const items = sentenceScores
      .map((s, i) => ({ ...s, index: i }))
      .filter((s) => (s.score || 0) > 0.3);

    if (sortOrder === "highest") return items.sort((a, b) => b.score - a.score);
    if (sortOrder === "lowest") return items.sort((a, b) => a.score - b.score);
    return items.sort((a, b) => a.index - b.index);
  }, [sentenceScores, sortOrder]);

  if (flagged.length === 0) {
    return (
      <div className="bg-card rounded-2xl border border-border p-10 text-center space-y-4">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-full bg-success/10 flex items-center justify-center">
            <CheckCircle className="h-8 w-8 text-success" />
          </div>
        </div>
        <h3 className="font-display text-lg font-semibold text-foreground">
          No suspicious sentences found!
        </h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          All sentences in your document appear to be human-written. Great work!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{flagged.length}</span> sentences flagged
        </p>
        <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as typeof sortOrder)}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="highest">Highest probability first</SelectItem>
            <SelectItem value="lowest">Lowest probability first</SelectItem>
            <SelectItem value="document">Document order</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-2xl border border-border divide-y divide-border">
        {flagged.map((item) => {
          const pct = Math.round((item.score || 0) * 100);
          const badgeClass =
            pct >= 60
              ? "bg-destructive/10 text-destructive border-destructive/20"
              : "bg-warning/10 text-warning border-warning/20";

          return (
            <div key={item.index} className="px-6 py-4 space-y-2">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className={`${badgeClass} text-xs shrink-0`}>
                  {pct}% AI
                </Badge>
                <span className="text-xs text-muted-foreground">Sentence #{item.index + 1}</span>
              </div>
              <p className="text-sm text-foreground leading-relaxed bg-warning/5 rounded-lg px-3 py-2 border-l-2 border-warning/40">
                {item.sentence}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FlaggedSentencesTab;
