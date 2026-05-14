import { useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface SentenceScore {
  sentence: string;
  score: number;
}

interface Props {
  fullText: string | null;
  sentenceScores: SentenceScore[];
}

const FullReportTab = ({ fullText, sentenceScores }: Props) => {
  const [showFlaggedOnly, setShowFlaggedOnly] = useState(false);

  // Build a map of sentence to score for highlighting
  const scoreMap = useMemo(() => {
    const map = new Map<string, number>();
    sentenceScores.forEach((s) => {
      if (s.sentence) map.set(s.sentence.trim(), s.score || 0);
    });
    return map;
  }, [sentenceScores]);

  // Split full text into sentences for highlighting
  const sentences = useMemo(() => {
    if (!fullText) return [];
    // Split on sentence boundaries
    const raw = fullText.match(/[^.!?]+[.!?]+[\s]*/g) || [fullText];
    return raw.map((sentence) => {
      const trimmed = sentence.trim();
      // Try to find score by matching
      let bestScore = 0;
      scoreMap.forEach((score, key) => {
        if (trimmed.includes(key) || key.includes(trimmed)) {
          bestScore = Math.max(bestScore, score);
        }
      });
      return { text: sentence, score: bestScore };
    });
  }, [fullText, scoreMap]);

  const displaySentences = showFlaggedOnly
    ? sentences.filter((s) => s.score > 0.3)
    : sentences;

  if (!fullText) {
    return (
      <div className="bg-card rounded-2xl border border-border p-10 text-center">
        <p className="text-muted-foreground">Full document text is not available for this scan.</p>
      </div>
    );
  }

  const getHighlightClass = (score: number) => {
    if (score > 0.6) return "bg-destructive/15 border-b-2 border-destructive/30";
    if (score > 0.3) return "bg-warning/15 border-b-2 border-warning/30";
    if (score > 0) return "bg-success/10";
    return "";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-success/20 border border-success/30" /> &lt;30% AI
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-warning/20 border border-warning/30" /> 30-60% AI
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-destructive/20 border border-destructive/30" /> &gt;60% AI
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="flagged-only"
            checked={showFlaggedOnly}
            onCheckedChange={setShowFlaggedOnly}
          />
          <Label htmlFor="flagged-only" className="text-xs text-muted-foreground cursor-pointer">
            Show only flagged
          </Label>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 max-h-[600px] overflow-y-auto">
        <div className="text-sm leading-7 text-foreground">
          {displaySentences.map((s, i) => (
            <span key={i} className={`${getHighlightClass(s.score)} rounded-sm px-0.5`}>
              {s.text}
            </span>
          ))}
          {showFlaggedOnly && displaySentences.length === 0 && (
            <p className="text-muted-foreground text-center py-8">No flagged sections found.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default FullReportTab;
