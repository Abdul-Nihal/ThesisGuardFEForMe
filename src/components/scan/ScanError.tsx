import { AlertTriangle, RefreshCw, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isApiNotRunningError } from "@/integrations/scanApi/client";

interface Props {
  error: string;
  onRetry: () => void;
  onBack: () => void;
}

const ScanError = ({ error, onRetry, onBack }: Props) => {
  const apiNotRunning = isApiNotRunningError(error);

  if (apiNotRunning) {
    return (
      <div className="bg-card rounded-2xl border border-amber-500/30 p-8 sm:p-10 max-w-lg mx-auto">
        <div className="flex justify-center mb-6">
          <div className="h-14 w-14 rounded-2xl bg-amber-500/10 flex items-center justify-center">
            <Server className="h-7 w-7 text-amber-600" />
          </div>
        </div>
        <h3 className="font-display text-xl font-semibold text-foreground text-center mb-2">
          Start the Scan API first
        </h3>
        <p className="text-sm text-muted-foreground text-center mb-6">
          The app cannot reach the API. Do this once, then click Retry.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm text-foreground mb-6 bg-muted/30 rounded-xl p-4">
          <li>Open the folder <strong>ScanAPI</strong> in VS Code (or your terminal).</li>
          <li>Press <strong>F5</strong> in VS Code, or run: <code className="bg-muted px-1.5 py-0.5 rounded text-xs">dotnet run --launch-profile http</code></li>
          <li>Wait until you see <strong>&quot;Now listening on: http://localhost:5201&quot;</strong>.</li>
          <li>Click <strong>Retry</strong> below.</li>
        </ol>
        <p className="text-xs text-muted-foreground text-center mb-6">
          Or run <code className="bg-muted px-1.5 py-0.5 rounded">npm run start:all</code> from this project to start both API and UI in one go.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" onClick={onBack}>Go Back</Button>
          <Button onClick={onRetry} className="bg-amber-600 hover:bg-amber-700 text-white">
            <RefreshCw className="h-4 w-4 mr-2" />
            I&apos;ve started the API — Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border border-destructive/20 p-10 text-center space-y-6">
      <div className="flex justify-center">
        <div className="h-16 w-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
          <AlertTriangle className="h-8 w-8 text-destructive" />
        </div>
      </div>
      <div>
        <h3 className="font-display text-xl font-semibold text-foreground mb-2">
          Something went wrong
        </h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{error}</p>
      </div>
      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" onClick={onBack}>Go Back</Button>
        <Button onClick={onRetry} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
          <RefreshCw className="h-4 w-4 mr-2" />
          Try Again
        </Button>
      </div>
    </div>
  );
};

export default ScanError;
