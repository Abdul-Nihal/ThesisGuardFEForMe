import { useState } from "react";
import { Filter, LayoutTemplate, Paintbrush, Eye, ShieldCheck, ShieldAlert, EyeOff, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface StageViolation {
  rule_id: string;
  severity: "ERROR" | "WARNING";
  location: string;
  issue: string;
  recommendation: string;
  exact_quote?: string;
  confidence?: "high" | "medium" | "low";
  steps_to_fix?: string[];
  ai_suggestion?: string;
}

interface RuleResult {
  rule_id: string;
  severity: "ERROR" | "WARNING";
  status: string;
  title: string;
  what_to_check?: string;
  evidence?: string[];
  location?: string[];
  recommendation: string;
}

interface ComplianceData {
  structural_violations?: StageViolation[];
  formatting_violations?: StageViolation[];
  reviewer_comments?: StageViolation[];
  rules?: RuleResult[];
  issues?: Array<{ rule_id?: string; issue?: string; severity?: string; location?: string; recommendation?: string }>;
  message?: string;
  score?: number;
  error_count?: number;
  warning_count?: number;
  needs_review_count?: number;
  pass_count?: number;
  total_rules?: number;
  ai_compliance_status?: string;
  ai_detection_status?: string;
}

interface Props {
  compliance: ComplianceData | null;
}

const toSequenceLabel = (index: number) => String(index + 1);

const getActionLabel = (status?: string, severity?: string) => {
  const normalizedStatus = String(status || "").toUpperCase();
  if (normalizedStatus === "FAIL") return "FIX REQUIRED";
  if (normalizedStatus === "NEEDS_REVIEW") return "MANUAL CHECK NEEDED";
  return String(severity || "").toUpperCase() === "ERROR" ? "FIX REQUIRED" : "MANUAL CHECK NEEDED";
};

const confidenceBadge = (confidence: "high" | "medium" | "low") => {
  const map = {
    high: { label: "High confidence", className: "bg-success/10 text-success border-success/20", icon: ShieldCheck },
    medium: { label: "Medium", className: "bg-warning/10 text-warning border-warning/20", icon: ShieldAlert },
    low: { label: "Low confidence", className: "bg-muted text-muted-foreground border-border", icon: EyeOff },
  };
  const c = map[confidence];
  return (
    <Badge variant="outline" className={`${c.className} text-[10px] gap-1`}>
      <c.icon className="h-3 w-3" />
      {c.label}
    </Badge>
  );
};

const StageSection = ({
  title,
  icon: Icon,
  deductionLabel,
  violations,
  accentClass,
  showLowConfidence,
}: {
  title: string;
  icon: React.ElementType;
  deductionLabel: string;
  violations: StageViolation[];
  accentClass: string;
  showLowConfidence: boolean;
}) => {
  const filtered = showLowConfidence ? violations : violations.filter(v => v.confidence !== "low");
  const hiddenCount = violations.length - filtered.length;

  if (filtered.length === 0 && hiddenCount === 0) return null;

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/30 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{title}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[10px]">{deductionLabel}</Badge>
          <Badge variant="outline" className={accentClass}>{filtered.length} issue{filtered.length !== 1 ? "s" : ""}</Badge>
          {hiddenCount > 0 && (
            <Badge variant="outline" className="bg-muted text-muted-foreground border-border text-[10px]">
              +{hiddenCount} hidden
            </Badge>
          )}
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="p-4 text-center text-xs text-muted-foreground">
          {hiddenCount} low-confidence finding{hiddenCount !== 1 ? "s" : ""} hidden. Toggle "Show low-confidence" to reveal.
        </div>
      ) : (
        <div className="p-3 sm:p-4 space-y-3">
          {filtered.map((v, idx) => {
            const isError = v.severity === "ERROR";
            const conf = v.confidence || "high";
            const displayId = toSequenceLabel(idx);
            return (
              <div
                key={`${v.rule_id}-${idx}`}
                className={`rounded-xl border p-3 ${
                  conf === "low"
                    ? "border-border bg-muted/30 opacity-70"
                    : isError
                      ? "border-destructive/30 bg-destructive/5"
                      : "border-warning/30 bg-warning/5"
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-muted-foreground">{displayId}</span>
                    {confidenceBadge(conf)}
                  </div>
                  <Badge variant="outline" className={isError ? "bg-destructive/10 text-destructive border-destructive/20" : "bg-warning/10 text-warning border-warning/20"}>
                    {v.severity}
                  </Badge>
                </div>
                <p className="text-sm text-foreground font-medium mt-2">{v.issue}</p>
                <p className="text-xs text-muted-foreground mt-1">📍 {v.location}</p>
                {v.exact_quote && (
                  <div className="mt-2 rounded-lg border border-border bg-muted/30 p-2">
                    <p className="text-[10px] uppercase font-semibold text-muted-foreground">Evidence</p>
                    <p className="text-xs text-foreground mt-1 italic">"{v.exact_quote}"</p>
                  </div>
                )}
                <div className={`mt-2 rounded-lg border p-2 ${isError ? "border-destructive/20 bg-destructive/10" : "border-warning/20 bg-warning/10"}`}>
                  <p className={`text-[10px] uppercase font-semibold ${isError ? "text-destructive" : "text-warning"}`}>How to Fix</p>
                  <p className={`text-xs mt-1 ${isError ? "text-destructive" : "text-warning"}`}>{v.recommendation}</p>
                </div>
                {Array.isArray(v.steps_to_fix) && v.steps_to_fix.length > 0 && (
                  <div className="mt-2 rounded-lg border border-border bg-muted/20 p-2">
                    <p className="text-[10px] uppercase font-semibold text-foreground mb-1.5">Steps to fix</p>
                    <ol className="list-decimal list-inside space-y-1 text-xs text-foreground">
                      {v.steps_to_fix.map((step, si) => (
                        <li key={si}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}
                {v.ai_suggestion && (
                  <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-2">
                    <p className="text-[10px] uppercase font-semibold text-primary mb-1">Using AI to help</p>
                    <p className="text-xs text-foreground">{v.ai_suggestion}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const RuleCard = ({ rule, index }: { rule: RuleResult; index: number }) => {
  const isError = rule.severity === "ERROR";
  const displayId = toSequenceLabel(index);
  const actionLabel = getActionLabel(rule.status, rule.severity);
  return (
    <div className={`rounded-xl border p-3 ${isError ? "border-destructive/30 bg-destructive/5" : "border-warning/30 bg-warning/5"}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-muted-foreground">
          {rule.severity} — {displayId} {actionLabel}
        </span>
        <Badge variant="outline" className={isError ? "bg-destructive/10 text-destructive border-destructive/20" : "bg-warning/10 text-warning border-warning/20"}>
          {rule.severity}
        </Badge>
      </div>
      <p className="text-sm text-foreground font-medium mt-2">{rule.title}</p>
      {rule.evidence && rule.evidence.length > 0 && (
        <div className="mt-2 rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-[10px] uppercase font-semibold text-muted-foreground">Evidence</p>
          {rule.evidence.slice(0, 5).map((e, i) => (
            <p key={i} className="text-xs text-foreground mt-1">• {e}</p>
          ))}
          {rule.evidence.length > 5 && (
            <p className="text-xs text-muted-foreground mt-1">…and {rule.evidence.length - 5} more</p>
          )}
        </div>
      )}
      {rule.location && rule.location.length > 0 && (
        <p className="text-xs text-muted-foreground mt-1">📍 {rule.location.join(", ")}</p>
      )}
      <div className={`mt-2 rounded-lg border p-2 ${isError ? "border-destructive/20 bg-destructive/10" : "border-warning/20 bg-warning/10"}`}>
        <p className={`text-[10px] uppercase font-semibold ${isError ? "text-destructive" : "text-warning"}`}>How to Fix</p>
        <p className={`text-xs mt-1 ${isError ? "text-destructive" : "text-warning"}`}>{rule.recommendation}</p>
      </div>
    </div>
  );
};

const ComplianceTab = ({ compliance }: Props) => {
  const [showLowConfidence, setShowLowConfidence] = useState(false);

  if (!compliance) {
    return (
      <div className="bg-card rounded-2xl border border-border p-10 text-center space-y-4">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
            <Filter className="h-8 w-8 text-muted-foreground" />
          </div>
        </div>
        <h3 className="font-display text-lg font-semibold text-foreground">No compliance data</h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Compliance checking was not performed for this scan.
        </p>
      </div>
    );
  }

  const structural = compliance.structural_violations || [];
  const formatting = compliance.formatting_violations || [];
  const reviewer = compliance.reviewer_comments || [];
  const rules = (compliance.rules || []).filter(r => r.status === "FAIL" || r.status === "NEEDS_REVIEW");
  const issues = compliance.issues || [];

  const hasThreeStageData = structural.length > 0 || formatting.length > 0 || reviewer.length > 0;

  const allViolations = [...structural, ...formatting, ...reviewer];
  const lowCount = allViolations.filter(v => v.confidence === "low").length;

  const visibleViolations = showLowConfidence ? allViolations : allViolations.filter(v => v.confidence !== "low");
  const totalIssues = hasThreeStageData ? visibleViolations.length : (rules.length > 0 ? rules.length : issues.length);

  const errorRules = rules.filter(r => r.severity === "ERROR");
  const warningRules = rules.filter(r => r.severity === "WARNING");

  const score = compliance.score ?? 0;
  const errorCount = compliance.error_count ?? 0;
  const warningCount = compliance.warning_count ?? 0;
  const structuralCount = (compliance.structural_violations?.length ?? 0);
  const isCompliant = (compliance as any).compliant !== false && errorCount === 0 && structuralCount === 0;
  const scoreColor = isCompliant ? "text-success" : score >= 50 ? "text-warning" : "text-destructive";
  const statusLabel = isCompliant ? "Compliant" : score >= 60 ? "Review Required" : "Non-Compliant";
  const statusClass = isCompliant ? "bg-success/10 text-success border-success/20"
    : score >= 60 ? "bg-warning/10 text-warning border-warning/20"
    : "bg-destructive/10 text-destructive border-destructive/20";

  const aiComplianceStatus = (compliance as any).ai_compliance_status;
  const aiDetectionStatus = (compliance as any).ai_detection_status;
  const hasAiIssue = aiComplianceStatus === "credits_exhausted" || aiComplianceStatus === "rate_limited" || aiDetectionStatus === "credits_exhausted" || aiDetectionStatus === "rate_limited";

  return (
    <div className="space-y-6">
      {/* AI status warning */}
      {(hasAiIssue || aiDetectionStatus === "skipped") && (
        <div className="bg-warning/10 rounded-2xl border border-warning/30 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {aiDetectionStatus === "skipped"
                ? "AI probability analysis skipped"
                : aiComplianceStatus === "credits_exhausted" || aiDetectionStatus === "credits_exhausted"
                  ? "AI Analysis Credits Exhausted"
                  : "AI Analysis Rate Limited"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {aiDetectionStatus === "skipped"
                ? "The current flow uses OpenAI checklist validation for format compliance. The report below shows exactly where to fix your document; apply fixes and rescan."
                : aiComplianceStatus === "credits_exhausted" || aiDetectionStatus === "credits_exhausted"
                  ? "The AI-powered 3-stage deep scan could not run because AI credits are exhausted. Results below are from the deterministic rule engine only. Contact your administrator to restore full AI analysis."
                  : "The AI service is temporarily rate-limited. Try scanning again in a few minutes for full AI-powered analysis."}
            </p>
          </div>
        </div>
      )}
      {/* Score summary */}
      <div className="bg-card rounded-2xl border border-border p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="flex flex-col items-center justify-center shrink-0">
            <div className={`text-5xl font-extrabold leading-none ${scoreColor}`}>
              {score}<span className="text-lg text-muted-foreground font-normal">/100</span>
            </div>
            <Badge variant="outline" className={`${statusClass} mt-3`}>
              {isCompliant ? "✓" : "✗"} {statusLabel}
            </Badge>
          </div>

          <div className="flex-1 space-y-4">
            {hasThreeStageData ? (
              <>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">3-Stage Evaluation Summary</p>
                <div className="grid grid-cols-3 gap-2 max-w-sm">
                  <div className="bg-destructive/5 rounded-xl p-3 text-center border border-destructive/10">
                    <div className="text-2xl font-bold text-destructive">{structural.filter(v => showLowConfidence || v.confidence !== "low").length}</div>
                    <div className="text-[10px] text-muted-foreground uppercase">Structural</div>
                    <div className="text-[9px] text-muted-foreground">−5 each</div>
                  </div>
                  <div className="bg-warning/5 rounded-xl p-3 text-center border border-warning/10">
                    <div className="text-2xl font-bold text-warning">{formatting.filter(v => showLowConfidence || v.confidence !== "low").length}</div>
                    <div className="text-[10px] text-muted-foreground uppercase">Formatting</div>
                    <div className="text-[9px] text-muted-foreground">−3 each</div>
                  </div>
                  <div className="bg-primary/5 rounded-xl p-3 text-center border border-primary/10">
                    <div className="text-2xl font-bold text-primary">{reviewer.filter(v => showLowConfidence || v.confidence !== "low").length}</div>
                    <div className="text-[10px] text-muted-foreground uppercase">Reviewer</div>
                    <div className="text-[9px] text-muted-foreground">−2 each</div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rule Engine Results</p>
                <div className="grid grid-cols-2 gap-2 max-w-sm">
                  <div className="bg-destructive/5 rounded-xl p-3 text-center border border-destructive/10">
                    <div className="text-2xl font-bold text-destructive">{errorRules.length}</div>
                    <div className="text-[10px] text-muted-foreground uppercase">Errors</div>
                  </div>
                  <div className="bg-warning/5 rounded-xl p-3 text-center border border-warning/10">
                    <div className="text-2xl font-bold text-warning">{warningRules.length}</div>
                    <div className="text-[10px] text-muted-foreground uppercase">Warnings</div>
                  </div>
                </div>
              </>
            )}
            <p className="text-xs text-muted-foreground">
              {totalIssues} issue{totalIssues !== 1 ? "s" : ""} found
              {hasThreeStageData && lowCount > 0 && !showLowConfidence && ` · ${lowCount} low-confidence hidden`}
            </p>
          </div>
        </div>
      </div>

      {/* Confidence toggle — only for 3-stage */}
      {hasThreeStageData && lowCount > 0 && (
        <div className="bg-card rounded-2xl border border-border px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <EyeOff className="h-4 w-4 text-muted-foreground" />
            <div>
              <Label htmlFor="show-low" className="text-sm font-medium text-foreground cursor-pointer">
                Show low-confidence findings
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                {lowCount} finding{lowCount !== 1 ? "s" : ""} detected in only one AI pass — may be false positives
              </p>
            </div>
          </div>
          <Switch
            id="show-low"
            checked={showLowConfidence}
            onCheckedChange={setShowLowConfidence}
          />
        </div>
      )}

      {/* Content */}
      {totalIssues === 0 && errorCount === 0 ? (
        <div className="bg-success/5 rounded-2xl border border-success/20 p-10 text-center space-y-2">
          <div className="h-12 w-12 rounded-full bg-success text-success-foreground flex items-center justify-center mx-auto text-xl font-bold">✓</div>
          <p className="text-base font-semibold text-success">Document is fully compliant with all template requirements.</p>
        </div>
      ) : hasThreeStageData ? (
        <>
          <StageSection
            title="Stage 1 — Structural Template Compliance"
            icon={LayoutTemplate}
            deductionLabel="−5 per violation"
            violations={structural}
            accentClass="bg-destructive/10 text-destructive border-destructive/20"
            showLowConfidence={showLowConfidence}
          />
          <StageSection
            title="Stage 2 — Formatting & Style Rules"
            icon={Paintbrush}
            deductionLabel="−3 per violation"
            violations={formatting}
            accentClass="bg-warning/10 text-warning border-warning/20"
            showLowConfidence={showLowConfidence}
          />
          <StageSection
            title="Stage 3 — Human Reviewer Simulation"
            icon={Eye}
            deductionLabel="−2 per comment"
            violations={reviewer}
            accentClass="bg-primary/10 text-primary border-primary/20"
            showLowConfidence={showLowConfidence}
          />
        </>
      ) : (
        /* Fallback: show rules from deterministic engine, or issues when rules list is empty */
        <>
          {(errorRules.length > 0 || (errorCount > 0 && issues.length > 0 && rules.length === 0)) && (
            <div className="bg-card rounded-2xl border border-border overflow-hidden">
              <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/30 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Errors — what to fix</p>
                </div>
                <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">
                  {errorRules.length || issues.filter(i => String(i.severity).toUpperCase() === "ERROR").length || errorCount} error{(errorRules.length || issues.filter(i => String(i.severity).toUpperCase() === "ERROR").length || errorCount) !== 1 ? "s" : ""}
                </Badge>
              </div>
              <div className="p-3 sm:p-4 space-y-3">
                {errorRules.length > 0
                  ? errorRules.map((rule, idx) => <RuleCard key={`${rule.rule_id}-${idx}`} rule={rule} index={idx} />)
                  : issues.filter(i => String(i.severity).toUpperCase() === "ERROR").map((i, idx) => (
                    <div key={`issue-${i.rule_id}-${idx}`} className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                      <p className="text-xs font-semibold text-muted-foreground">
                        ERROR — {toSequenceLabel(idx)} FIX REQUIRED
                      </p>
                      <p className="text-sm font-semibold text-foreground mt-1">{i.issue ?? i.recommendation}</p>
                      {i.location && <p className="text-xs text-muted-foreground mt-1">📍 {i.location}</p>}
                      <p className="text-xs text-muted-foreground mt-2">→ {i.recommendation ?? "Address this requirement and rescan."}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
          {(warningRules.length > 0 || (warningCount > 0 && issues.length > 0 && rules.length === 0)) && (
            <div className="bg-card rounded-2xl border border-border overflow-hidden">
              <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/30 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Warnings — what to fix</p>
                </div>
                <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                  {warningRules.length || issues.filter(i => String(i.severity).toUpperCase() !== "ERROR").length || warningCount} warning{(warningRules.length || issues.filter(i => String(i.severity).toUpperCase() !== "ERROR").length || warningCount) !== 1 ? "s" : ""}
                </Badge>
              </div>
              <div className="p-3 sm:p-4 space-y-3">
                {warningRules.length > 0
                  ? warningRules.map((rule, idx) => <RuleCard key={`${rule.rule_id}-${idx}`} rule={rule} index={idx} />)
                  : issues.filter(i => String(i.severity).toUpperCase() !== "ERROR").map((i, idx) => (
                    <div key={`warn-${i.rule_id}-${idx}`} className="rounded-xl border border-warning/30 bg-warning/5 p-3">
                      <p className="text-xs font-semibold text-muted-foreground">
                        WARNING — {toSequenceLabel(idx)} MANUAL CHECK NEEDED
                      </p>
                      <p className="text-sm font-semibold text-foreground mt-1">{i.issue ?? i.recommendation}</p>
                      {i.location && <p className="text-xs text-muted-foreground mt-1">📍 {i.location}</p>}
                      <p className="text-xs text-muted-foreground mt-2">→ {i.recommendation ?? "Address this requirement and rescan."}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
          {totalIssues === 0 && errorCount > 0 && (
            <div className="bg-destructive/5 rounded-2xl border border-destructive/20 p-4 text-center">
              <p className="text-sm font-semibold text-destructive">You have {errorCount} error(s) and {warningCount} warning(s).</p>
              <p className="text-xs text-muted-foreground mt-1">Rescan the document to load detailed items to fix, or check back later.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ComplianceTab;