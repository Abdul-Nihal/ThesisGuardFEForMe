import { Lightbulb, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

interface Props {
  score: number;
}

const ImprovementTips = ({ score }: Props) => {
  const tips =
    score > 60
      ? [
          "Review the flagged sentences and rewrite them entirely in your own words",
          "Add more personal analysis, original examples, and unique perspectives",
          "Vary your sentence structure, length, and vocabulary throughout",
          "Include references to personal experiences or specific course materials",
        ]
      : [
          "Review the flagged sentences and consider rephrasing them",
          "Add more personal analysis and original thoughts to those sections",
          "Vary your sentence structure and vocabulary in flagged areas",
        ];

  return (
    <div className="bg-card rounded-2xl border border-border p-6">
      <div className="flex items-center gap-2 mb-4">
        <Lightbulb className="h-5 w-5 text-warning" />
        <h3 className="font-display text-sm font-semibold text-foreground">
          How to Improve Your Score
        </h3>
      </div>

      <ul className="space-y-3 mb-6">
        {tips.map((tip) => (
          <li key={tip} className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
            {tip}
          </li>
        ))}
      </ul>

      <Link to="/dashboard">
        <Button variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Scan Again After Revisions
        </Button>
      </Link>
    </div>
  );
};

export default ImprovementTips;
