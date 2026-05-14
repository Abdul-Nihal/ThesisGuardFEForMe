import { Lock, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  onUpgrade: () => void;
  onDismiss: () => void;
}

const LimitReachedOverlay = ({ onUpgrade, onDismiss }: Props) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 backdrop-blur-sm px-4">
      <div className="bg-card rounded-2xl border border-border shadow-2xl p-8 max-w-md w-full text-center space-y-6 animate-scale-in">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-2xl bg-warning/10 flex items-center justify-center">
            <Lock className="h-8 w-8 text-warning" />
          </div>
        </div>

        <div>
          <h3 className="font-display text-xl font-semibold text-foreground mb-2">
            Scan limit reached
          </h3>
          <p className="text-sm text-muted-foreground">
            You have used all scans included with your account. Subscribe for more scans to continue validating your thesis.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Button
            onClick={onUpgrade}
            className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90"
          >
            <Crown className="h-4 w-4 mr-2" />
            Subscribe for more scans
          </Button>
          <Button variant="outline" onClick={onDismiss} className="w-full">
            Go back
          </Button>
        </div>
      </div>
    </div>
  );
};

export default LimitReachedOverlay;
