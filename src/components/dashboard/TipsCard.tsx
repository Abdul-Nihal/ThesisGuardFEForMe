import { Lightbulb, CheckCircle } from "lucide-react";

const tips = [
  "Upload complete documents for more accurate results",
  "Longer documents (1000+ words) provide better analysis",
  "Review flagged sentences and revise if needed",
];

const TipsCard = () => {
  return (
    <div className="bg-card rounded-2xl border border-border p-6">
      <div className="flex items-center gap-2 mb-4">
        <Lightbulb className="h-4 w-4 text-warning" />
        <h3 className="font-display text-sm font-semibold text-foreground">Tips for Better Results</h3>
      </div>

      <ul className="space-y-3">
        {tips.map((tip) => (
          <li key={tip} className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <CheckCircle className="h-4 w-4 text-success mt-0.5 shrink-0" />
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TipsCard;
