import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, AlertTriangle, Info, TrendingUp, TrendingDown, Lightbulb, ShieldAlert } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface ScoreCategory {
  score: number;
  notes: string[];
}

interface CriticalIssue {
  id: string;
  category: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  location_hint?: string;
  issue: string;
  rule?: string;
  evidence_quote?: string;
  fix: string;
  impact_on_score?: number;
}

interface PriorityFix {
  priority_rank: number;
  fix: string;
  why: string;
  estimated_effort: "Low" | "Medium" | "High";
}

interface ScreeningData {
  overall_score: number;
  decision: "PASS" | "REVISE" | "MAJOR_REVISE";
  score_breakdown: {
    A_formatting_template: ScoreCategory;
    B_toc_tables_figures: ScoreCategory;
    C_language_quality: ScoreCategory;
    D_citations_APA: ScoreCategory;
    E_methodology: ScoreCategory;
    F_results_interpretation: ScoreCategory;
    G_literature_framing: ScoreCategory;
    H_institutional_professional: ScoreCategory;
  };
  critical_issues: CriticalIssue[];
  priority_fix_list: PriorityFix[];
  quality_summary: {
    strengths: string[];
    weaknesses: string[];
    top_3_risks_before_submission: string[];
  };
}

interface Props {
  screening: ScreeningData | null;
}

const rubricLabels: Record<string, { label: string; maxScore: number }> = {
  A_formatting_template: { label: "Formatting & Template", maxScore: 20 },
  B_toc_tables_figures: { label: "TOC, Tables & Figures", maxScore: 15 },
  C_language_quality: { label: "Language & Writing", maxScore: 15 },
  D_citations_APA: { label: "Citations & APA", maxScore: 10 },
  E_methodology: { label: "Methodology", maxScore: 15 },
  F_results_interpretation: { label: "Results & Interpretation", maxScore: 15 },
  G_literature_framing: { label: "Literature & Framing", maxScore: 10 },
  H_institutional_professional: { label: "Institutional & Professional", maxScore: 10 },
};

const decisionConfig = {
  PASS: { label: "PASS", className: "bg-success/10 text-success border-success/20", icon: <CheckCircle className="h-5 w-5" /> },
  REVISE: { label: "REVISE", className: "bg-warning/10 text-warning border-warning/20", icon: <AlertTriangle className="h-5 w-5" /> },
  MAJOR_REVISE: { label: "MAJOR REVISE", className: "bg-destructive/10 text-destructive border-destructive/20", icon: <XCircle className="h-5 w-5" /> },
};

const severityConfig = {
  Critical: "bg-destructive/10 text-destructive border-destructive/20",
  High: "bg-warning/10 text-warning border-warning/20",
  Medium: "bg-primary/10 text-primary border-primary/20",
  Low: "bg-muted text-muted-foreground border-border",
};

const effortConfig = {
  Low: "bg-success/10 text-success border-success/20",
  Medium: "bg-warning/10 text-warning border-warning/20",
  High: "bg-destructive/10 text-destructive border-destructive/20",
};

const ScreeningTab = ({ screening }: Props) => {
  if (!screening) {
    return (
      <div className="bg-card rounded-2xl border border-border p-10 text-center space-y-4">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
            <ShieldAlert className="h-8 w-8 text-muted-foreground" />
          </div>
        </div>
        <h3 className="font-display text-lg font-semibold text-foreground">
          No screening data available
        </h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Thesis screening was not performed for this scan. This may be due to rate limiting or insufficient content.
        </p>
      </div>
    );
  }

  const decision = decisionConfig[screening.decision] || decisionConfig.REVISE;
  const breakdown = screening.score_breakdown;

  return (
    <div className="space-y-6">
      {/* Score & Decision */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="flex flex-col items-center justify-center shrink-0">
            <div className={`text-5xl font-extrabold leading-none ${
              screening.overall_score >= 80 ? "text-success" : screening.overall_score >= 60 ? "text-warning" : "text-destructive"
            }`}>
              {screening.overall_score}
              <span className="text-lg text-muted-foreground font-normal">/100</span>
            </div>
            <Badge variant="outline" className={`${decision.className} mt-3 flex items-center gap-1.5`}>
              {decision.icon}
              {decision.label}
            </Badge>
          </div>

          {/* Rubric Breakdown */}
          <div className="flex-1 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Rubric Breakdown</p>
            {Object.entries(rubricLabels).map(([key, { label, maxScore }]) => {
              const cat = (breakdown as any)[key] as ScoreCategory | undefined;
              if (!cat) return null;
              const pct = Math.round((cat.score / maxScore) * 100);
              const barColor = pct >= 80 ? "bg-success" : pct >= 60 ? "bg-warning" : "bg-destructive";
              return (
                <div key={key} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-40 shrink-0 truncate">{label}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-mono font-semibold text-foreground w-12 text-right">{cat.score}/{maxScore}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detailed Category Notes */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="font-display text-base font-semibold text-foreground">Category Details</h3>
        </div>
        <Accordion type="single" collapsible className="px-2">
          {Object.entries(rubricLabels).map(([key, { label, maxScore }]) => {
            const cat = (breakdown as any)[key] as ScoreCategory | undefined;
            if (!cat) return null;
            const pct = Math.round((cat.score / maxScore) * 100);
            return (
              <AccordionItem key={key} value={key} className="border-border/50">
                <AccordionTrigger className="py-3 px-4 hover:no-underline hover:bg-muted/30 rounded-lg text-sm">
                  <div className="flex items-center gap-3 flex-1 text-left">
                    {pct >= 80 ? <CheckCircle className="h-4 w-4 text-success" /> :
                     pct >= 60 ? <AlertTriangle className="h-4 w-4 text-warning" /> :
                     <XCircle className="h-4 w-4 text-destructive" />}
                    <span className="font-medium text-foreground flex-1">{label}</span>
                    <Badge variant="outline" className="text-[10px] mr-2">{cat.score}/{maxScore}</Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-3">
                  <ul className="ml-7 space-y-1.5 text-sm text-muted-foreground">
                    {cat.notes.map((note, i) => (
                      <li key={i} className="leading-relaxed">• {note}</li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>

      {/* Critical Issues */}
      {screening.critical_issues.length > 0 && (
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            <h3 className="font-display text-base font-semibold text-foreground">Critical Issues</h3>
            <Badge variant="outline" className="ml-auto text-xs">{screening.critical_issues.length} issue{screening.critical_issues.length !== 1 ? "s" : ""}</Badge>
          </div>
          <div className="divide-y divide-border/50">
            {screening.critical_issues.map((issue) => (
              <div key={issue.id} className="px-6 py-4 space-y-2">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className={`${severityConfig[issue.severity]} text-[10px] uppercase font-semibold shrink-0 mt-0.5`}>
                    {issue.severity}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{issue.issue}</p>
                    {issue.location_hint && (
                      <p className="text-xs text-muted-foreground mt-0.5">📍 {issue.location_hint}</p>
                    )}
                    {issue.evidence_quote && (
                      <p className="text-xs text-muted-foreground italic mt-1 border-l-2 border-border pl-2">"{issue.evidence_quote}"</p>
                    )}
                    <p className="text-xs text-success mt-1.5">✅ Fix: {issue.fix}</p>
                    {issue.rule && (
                      <p className="text-xs text-muted-foreground/70 mt-0.5">📏 Rule: {issue.rule}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Priority Fix List */}
      {screening.priority_fix_list.length > 0 && (
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
            <Lightbulb className="h-5 w-5 text-warning" />
            <h3 className="font-display text-base font-semibold text-foreground">Priority Fixes</h3>
          </div>
          <div className="divide-y divide-border/50">
            {screening.priority_fix_list.map((fix) => (
              <div key={fix.priority_rank} className="px-6 py-3 flex items-start gap-3">
                <span className="text-lg font-bold text-muted-foreground/50 shrink-0 w-6 text-center">
                  {fix.priority_rank}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{fix.fix}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{fix.why}</p>
                </div>
                <Badge variant="outline" className={`${effortConfig[fix.estimated_effort]} text-[10px] uppercase shrink-0`}>
                  {fix.estimated_effort}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quality Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Strengths */}
        <div className="bg-success/5 rounded-2xl border border-success/20 p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="h-4 w-4 text-success" />
            <h4 className="text-sm font-semibold text-success">Strengths</h4>
          </div>
          <ul className="space-y-1.5">
            {screening.quality_summary.strengths.map((s, i) => (
              <li key={i} className="text-xs text-muted-foreground leading-relaxed">✓ {s}</li>
            ))}
          </ul>
        </div>

        {/* Weaknesses */}
        <div className="bg-destructive/5 rounded-2xl border border-destructive/20 p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingDown className="h-4 w-4 text-destructive" />
            <h4 className="text-sm font-semibold text-destructive">Weaknesses</h4>
          </div>
          <ul className="space-y-1.5">
            {screening.quality_summary.weaknesses.map((w, i) => (
              <li key={i} className="text-xs text-muted-foreground leading-relaxed">✗ {w}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Risks */}
      {screening.quality_summary.top_3_risks_before_submission.length > 0 && (
        <div className="bg-warning/5 rounded-2xl border border-warning/20 p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <h4 className="text-sm font-semibold text-warning">Top Risks Before Submission</h4>
          </div>
          <ul className="space-y-1.5">
            {screening.quality_summary.top_3_risks_before_submission.map((r, i) => (
              <li key={i} className="text-xs text-muted-foreground leading-relaxed">⚠ {r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ScreeningTab;