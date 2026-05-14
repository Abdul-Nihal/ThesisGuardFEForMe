import { ReactNode } from "react";
import AppLogo from "@/components/common/AppLogo";

const AuthLayout = ({ children }: { children: ReactNode }) => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/50 px-4 py-12">
      {/* Decorative background */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-secondary/5 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md">
        <a href="/" className="flex items-center justify-center gap-2 mb-8 font-display text-2xl font-bold text-foreground">
          <AppLogo className="shrink-0" alt="UAEU Logo" />
          ThesisGuard
        </a>
        <div className="bg-card rounded-2xl border border-border shadow-xl p-8">
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
