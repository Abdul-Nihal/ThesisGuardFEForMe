import { LetterText, Pilcrow, AlertTriangle, Clock } from "lucide-react";

interface Props {
  wordCount: number;
  paragraphCount: number;
  flaggedCount: number;
  processingTimeMs: number;
}

const StatsRow = ({ wordCount, paragraphCount, flaggedCount, processingTimeMs }: Props) => {
  const safeWordCount = Number.isFinite(wordCount) ? Math.max(0, wordCount) : 0;
  const safeParagraphCount = Number.isFinite(paragraphCount) ? Math.max(0, paragraphCount) : 0;
  const safeFlaggedCount = Number.isFinite(flaggedCount) ? Math.max(0, flaggedCount) : 0;
  const safeProcessingTimeMs = Number.isFinite(processingTimeMs) ? Math.max(0, processingTimeMs) : 0;
  const seconds = safeProcessingTimeMs / 1000;
  const processingTimeLabel =
    seconds < 10
      ? `${Math.max(0.1, Number(seconds.toFixed(1)))}s`
      : `${Math.round(seconds)}s`;

  const stats = [
    {
      icon: LetterText,
      label: "Words Analyzed",
      value: safeWordCount.toLocaleString(),
    },
    {
      icon: Pilcrow,
      label: "Paragraphs",
      value: safeParagraphCount.toLocaleString(),
    },
    {
      icon: AlertTriangle,
      label: "Flagged Sentences",
      value: safeFlaggedCount.toString(),
      highlight: safeFlaggedCount > 0,
    },
    {
      icon: Clock,
      label: "Processing Time",
      value: processingTimeLabel,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="bg-card rounded-xl border border-border p-4 flex items-center gap-3"
        >
          <div
            className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
              stat.highlight ? "bg-warning/10" : "bg-muted"
            }`}
          >
            <stat.icon
              className={`h-5 w-5 ${stat.highlight ? "text-warning" : "text-muted-foreground"}`}
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate">{stat.label}</p>
            <p className="font-display text-lg font-bold text-foreground">{stat.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatsRow;
