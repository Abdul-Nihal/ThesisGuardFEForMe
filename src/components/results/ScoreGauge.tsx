import { Badge } from "@/components/ui/badge";

interface Props {
  /** AI probability 0–100 from scan analysis (Claude AiDetector / `full_analysis`). */
  score: number;
}

const getScoreInfo = (score: number) => {
  if (score < 30)
    return {
      badge: "Human Written",
      badgeClass: "bg-success/10 text-success border-success/20",
      ringColor: "stroke-success",
      trailColor: "stroke-success/10",
      subtitle: "Great news! Your document appears to be human-written.",
    };
  if (score < 60)
    return {
      badge: "Mixed Content",
      badgeClass: "bg-warning/10 text-warning border-warning/20",
      ringColor: "stroke-warning",
      trailColor: "stroke-warning/10",
      subtitle: "Some sections may need review.",
    };
  return {
    badge: "AI Detected",
    badgeClass: "bg-destructive/10 text-destructive border-destructive/20",
    ringColor: "stroke-destructive",
    trailColor: "stroke-destructive/10",
    subtitle: "Significant AI patterns detected. Review recommended.",
  };
};

const ScoreGauge = ({ score: rawScore }: Props) => {
  const score = Math.min(100, Math.max(0, Math.round(Number.isFinite(rawScore) ? rawScore : 0)));
  const info = getScoreInfo(score);

  // SVG circular gauge
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="bg-card rounded-2xl border border-border p-8 md:p-10 text-center">
      <div className="flex justify-center mb-6">
        <div className="relative">
          <svg width="180" height="180" viewBox="0 0 180 180" className="-rotate-90">
            {/* Background circle */}
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              strokeWidth="12"
              className={info.trailColor}
              strokeLinecap="round"
            />
            {/* Progress arc */}
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              strokeWidth="12"
              className={info.ringColor}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ transition: "stroke-dashoffset 1s ease-out" }}
            />
          </svg>
          {/* Center text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-4xl font-bold text-foreground">{score}%</span>
            <span className="text-xs text-muted-foreground mt-1">AI Probability</span>
          </div>
        </div>
      </div>

      <Badge variant="outline" className={`${info.badgeClass} text-sm px-4 py-1 mb-3`}>
        {info.badge}
      </Badge>
      <p className="text-muted-foreground text-sm max-w-md mx-auto">{info.subtitle}</p>
    </div>
  );
};

export default ScoreGauge;
