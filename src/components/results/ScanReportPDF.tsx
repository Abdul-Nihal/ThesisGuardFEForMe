import {
  Document,
  Font,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";

Font.register({
  family: "NotoSansArabicCompat",
  src: "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Regular.ttf",
  fonts: [
    {
      src: "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Regular.ttf",
      fontWeight: "normal",
    },
    {
      src: "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Bold.ttf",
      fontWeight: "bold",
    },
    {
      src: "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Regular.ttf",
      fontStyle: "italic",
    },
    {
      src: "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Bold.ttf",
      fontWeight: "bold",
      fontStyle: "italic",
    },
  ],
});

const ARABIC_RANGE = /[\u0600-\u06FF]/;
const ARABIC_KEYWORDS_LABEL =
  "مفاهيم البحث الرئيسية :";
const ARABIC_KEYWORDS_VARIANTS =
  /(الكلمات(?:\s+المفتاحية|\s+الرئيسية)?|المفاهيم\s+الرئيسية)\s*:/g;

function normalizeArabicReportText(input?: string): string {
  const value = String(input || "").trim();
  if (!value) return "";
  if (!ARABIC_RANGE.test(value)) return value;

  let normalized = value.replace(ARABIC_KEYWORDS_VARIANTS, ARABIC_KEYWORDS_LABEL);
  const hasArabicAbstractSignal =
    normalized.includes("الملخص") || normalized.includes(ARABIC_KEYWORDS_LABEL);
  const endsWithPunctuation = /[.!?؟:؛،]\s*$/.test(normalized);
  if (hasArabicAbstractSignal && !endsWithPunctuation) {
    normalized = `${normalized}.`;
  }
  return normalized;
}

function getScoreColor(score: number) {
  if (score <= 30) return "#059669";
  if (score <= 60) return "#D97706";
  return "#DC2626";
}

function getScoreLabel(score: number) {
  if (score <= 30) return "Human Written — Low AI probability detected";
  if (score <= 60) return "Mixed Content — Some AI-generated content detected";
  return "AI Detected — High AI probability detected";
}

function getSeverityColor(severity: string) {
  if (severity === "error") return "#DC2626";
  if (severity === "warning") return "#D97706";
  return "#3B82F6";
}

interface RuleResultPDF {
  rule_id: string;
  severity: "ERROR" | "WARNING" | "INFO";
  status: "PASS" | "FAIL" | "NEEDS_REVIEW";
  title: string;
  what_to_check: string;
  evidence: string[];
  location: string[];
  recommendation: string;
}

interface ComplianceIssue {
  rule_id: string;
  severity: "ERROR" | "WARNING";
  location: string;
  issue: string;
  recommendation: string;
}

interface ComplianceData {
  overall_status?: string;
  score?: number;
  error_count?: number;
  warning_count?: number;
  needs_review_count?: number;
  pass_count?: number;
  total_rules?: number;
  rules?: RuleResultPDF[];
  issues?: ComplianceIssue[];
  message?: string;
  info_count?: number;
  ai_detection_status?: string;
}

interface CriticalIssue {
  id: string;
  category: string;
  severity: string;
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
  estimated_effort: string;
}

interface ScreeningData {
  overall_score: number;
  decision: string;
  score_breakdown: Record<string, { score: number; notes: string[] }>;
  critical_issues: CriticalIssue[];
  priority_fix_list: PriorityFix[];
  quality_summary: {
    strengths: string[];
    weaknesses: string[];
    top_3_risks_before_submission: string[];
  };
}

interface ScanReportProps {
  id: string;
  fileName: string;
  date: string;
  score: number;
  wordCount: number;
  paragraphs: number;
  flaggedCount: number;
  flaggedSentences: Array<{ sentence: string; score: number }>;
  compliance?: ComplianceData | null;
  screening?: ScreeningData | null;
  degreeLevel?: string | null;
}

const styles = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 118, paddingHorizontal: 40, fontFamily: "NotoSansArabicCompat", fontSize: 11 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
    borderBottomWidth: 2,
    borderBottomColor: "#DC2626",
    paddingBottom: 15,
  },
  logo: { fontSize: 22, fontWeight: "bold", color: "#DC2626" },
  scanId: { fontSize: 9, color: "#9CA3AF" },
  title: { fontSize: 22, fontWeight: "bold", color: "#111827", marginBottom: 6 },
  subtitle: { fontSize: 11, color: "#6B7280", marginBottom: 24 },
  scoreSection: {
    alignItems: "center",
    marginVertical: 20,
    padding: 24,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  scoreValue: { fontSize: 52, fontWeight: "bold" },
  scoreLabel: { fontSize: 13, marginTop: 6, color: "#374151" },
  scoreDesc: { fontSize: 11, marginTop: 10, color: "#6B7280", textAlign: "center" },
  section: { marginVertical: 14 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "bold",
    marginBottom: 10,
    color: "#374151",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    paddingBottom: 5,
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  statRowAlt: { backgroundColor: "#F9FAFB", borderRadius: 4 },
  statLabel: { fontSize: 11, color: "#6B7280" },
  statValue: { fontSize: 11, fontWeight: "bold", color: "#111827" },
  flaggedItem: {
    padding: 10,
    marginVertical: 4,
    backgroundColor: "#FEF2F2",
    borderLeftWidth: 3,
    borderLeftColor: "#EF4444",
    borderRadius: 4,
  },
  flaggedText: { fontSize: 10, color: "#374151", lineHeight: 1.5 },
  flaggedScore: { fontSize: 9, color: "#DC2626", marginTop: 4, fontWeight: "bold" },
  footer: {
    position: "absolute",
    bottom: 14,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 10,
    alignItems: "center",
  },
  footerText: { fontSize: 8, color: "#9CA3AF" },
  complianceItem: {
    padding: 10,
    marginVertical: 3,
    borderLeftWidth: 3,
    borderRadius: 4,
    backgroundColor: "#F9FAFB",
  },
  complianceName: { fontSize: 11, fontWeight: "bold", color: "#111827", marginBottom: 3, lineHeight: 1.35 },
  complianceFinding: { fontSize: 10, color: "#374151", lineHeight: 1.45 },
  complianceSuggestion: { fontSize: 9, color: "#6B7280", marginTop: 4, fontStyle: "italic", lineHeight: 1.35 },
  complianceStatus: { fontSize: 9, fontWeight: "bold", marginBottom: 4 },
});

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

function getScreeningScoreColor(score: number) {
  if (score >= 80) return "#059669";
  if (score >= 60) return "#D97706";
  return "#DC2626";
}

function getDecisionColor(decision: string) {
  if (decision === "PASS") return { text: "#059669", bg: "#F0FDF4" };
  if (decision === "REVISE") return { text: "#D97706", bg: "#FFFBEB" };
  return { text: "#DC2626", bg: "#FEF2F2" };
}

function getEffortColor(effort: string) {
  if (effort === "Low") return "#059669";
  if (effort === "Medium") return "#D97706";
  return "#DC2626";
}

function dedupeErrorViolations(items: RuleResultPDF[]): RuleResultPDF[] {
  const seen = new Set<string>();
  const result: RuleResultPDF[] = [];
  for (const item of items) {
    const severity = String(item.severity || "").toUpperCase();
    if (severity !== "ERROR") continue;
    const key = [
      String(item.title || "").trim().toLowerCase(),
      String(item.recommendation || "").trim().toLowerCase(),
      Array.isArray(item.location) ? item.location.join("|").trim().toLowerCase() : "",
      Array.isArray(item.evidence) ? item.evidence.join("|").trim().toLowerCase() : "",
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...item, severity: "ERROR", status: "FAIL" });
  }
  return result;
}

/* Compliance Violation Item - separated for clarity */
const ComplianceViolationItem = ({ rule, index }: { rule: RuleResultPDF; index: number }) => {
  const isFail = rule.status === "FAIL";
  const borderColor = isFail ? "#DC2626" : "#D97706";
  const statusText =
    rule.status === "FAIL"
      ? "FIX REQUIRED"
      : rule.status === "NEEDS_REVIEW"
      ? "MANUAL CHECK NEEDED"
      : "ACTION REQUIRED";
  const sevColor = rule.severity === "ERROR" ? "#DC2626" : rule.severity === "WARNING" ? "#D97706" : "#3B82F6";
  const evidenceArr = Array.isArray(rule.evidence) ? rule.evidence : [];
  const locationArr = Array.isArray(rule.location) ? rule.location : [];
  const normalizedTitle = String(rule.title || "").trim().toLowerCase();
  const normalizedRecommendation = String(rule.recommendation || "").trim().toLowerCase();
  const visibleEvidence = evidenceArr.filter((e) => {
    const s = String(e || "").trim().toLowerCase();
    return s.length > 0 && s !== normalizedTitle && s !== normalizedRecommendation;
  });
  const hasDistinctRecommendation = normalizedRecommendation.length > 0 && normalizedRecommendation !== normalizedTitle;
  const displayIndex = index + 1;

  return (
    <View style={[styles.complianceItem, { borderLeftColor: borderColor }]}>
      <Text style={[styles.complianceStatus, { color: sevColor }]}>
        {rule.severity} — {displayIndex} {statusText}
      </Text>
              <Text style={styles.complianceName}>{normalizeArabicReportText(rule.title)}</Text>
      {visibleEvidence.length > 0 && (
        <View style={{ marginTop: 3 }}>
          <Text style={{ fontSize: 8, color: "#6B7280", fontWeight: "bold", marginBottom: 2 }}>Evidence:</Text>
          {visibleEvidence.slice(0, 3).map((e: string, j: number) => (
            <Text key={j} style={{ fontSize: 9, color: "#374151", marginBottom: 1 }}>
              {String.fromCharCode(8226)} {String(e).length > 150 ? String(e).slice(0, 150) + "..." : String(e)}
            </Text>
          ))}
        </View>
      )}
      {locationArr.length > 0 && (
        <Text style={{ fontSize: 8, color: "#9CA3AF", marginTop: 2 }}>
          Location: {locationArr.join(", ")}
        </Text>
      )}
      {hasDistinctRecommendation && (
        <View style={{ marginTop: 4, backgroundColor: isFail ? "#FEF2F2" : "#FFFBEB", padding: 6, borderRadius: 4 }}>
          <Text style={{ fontSize: 8, fontWeight: "bold", color: borderColor, marginBottom: 2 }}>
            {isFail ? "How to Fix:" : "What to Check:"}
          </Text>
              <Text style={{ fontSize: 9, color: "#374151", lineHeight: 1.4 }}>
                {normalizeArabicReportText(rule.recommendation || "Review this item.")}
              </Text>
        </View>
      )}
    </View>
  );
};

const FooterBlock = ({ label }: { label: string }) => (
  <View style={styles.footer} fixed>
    <View style={{ alignItems: "center", width: "100%" }}>
      <Text style={{ fontSize: 9, color: "#6B7280", fontWeight: "bold", marginBottom: 4 }}>
        ThesisGuard — {label}
      </Text>
      <Text style={{ fontSize: 8, color: "#9CA3AF", marginBottom: 4 }}>
        Powered by The Center for AI and Digital Innovation at UAEU
      </Text>
      <Text style={{ fontSize: 8, color: "#9CA3AF", marginBottom: 4 }}
        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
      />
      <Text style={{ fontSize: 8, color: "#9CA3AF", marginBottom: 4 }}>
        Report generated on {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
      </Text>
      <View style={{ width: 40, height: 1, backgroundColor: "#E5E7EB", marginVertical: 4 }} />
      <Text style={{ fontSize: 7, color: "#B0B0B0", textAlign: "center", lineHeight: 1.4, maxWidth: 420 }}>
        Disclaimer: This report is generated automatically by ThesisGuard and is intended for informational purposes only.
      </Text>
    </View>
  </View>
);

const ScanReportPDF = ({
  id,
  fileName,
  date,
  score,
  wordCount,
  paragraphs,
  flaggedCount,
  flaggedSentences,
  compliance,
  screening,
  degreeLevel,
}: ScanReportProps) => {
  const degreeLabelText = degreeLevel === "phd" ? "PhD Dissertation" : "Master's Thesis";

  // Extract compliance violations
  const complianceRules: RuleResultPDF[] = compliance?.rules || [];
  const strictIssues: ComplianceIssue[] = compliance?.issues || [];
  const rawViolations: RuleResultPDF[] = strictIssues.length > 0
    ? strictIssues.map((issue) => ({
        rule_id: issue.rule_id,
        severity: issue.severity,
        status: issue.severity === "ERROR" ? "FAIL" : "NEEDS_REVIEW",
        title: issue.issue,
        what_to_check: issue.issue,
        evidence: [issue.issue],
        location: [issue.location],
        recommendation: issue.recommendation,
      }))
    : complianceRules.filter((rule) => rule.status === "FAIL" || rule.status === "NEEDS_REVIEW");
  const violations = rawViolations.filter((rule) => String(rule.severity || "").toUpperCase() === "ERROR");
  const compScore = compliance?.score ?? 0;
  const compErrorCount = violations.filter((r) => String(r.severity || "").toUpperCase() === "ERROR").length;
  const compWarningCount = 0;
  const compNeedsReviewCount = 0;
  const compPassCount = complianceRules.filter((r) => String(r.status || "").toUpperCase() === "PASS").length;
  const compTotalRules = complianceRules.length > 0 ? complianceRules.length : violations.length;
  const compStructuralCount = (compliance?.structural_violations?.length ?? 0);
  const isCompCompliant =
    (typeof compliance?.compliant === "boolean" ? compliance.compliant : compErrorCount === 0) &&
    compErrorCount === 0 &&
    compStructuralCount === 0;
  const screeningScore = typeof screening?.overall_score === "number" ? screening.overall_score : 0;
  const screeningDecision = String(screening?.decision || "REVISE");
  const screeningBreakdown = screening?.score_breakdown && typeof screening.score_breakdown === "object"
    ? screening.score_breakdown
    : {};
  const screeningCriticalIssues = Array.isArray(screening?.critical_issues) ? screening.critical_issues : [];
  const screeningPriorityFixes = Array.isArray(screening?.priority_fix_list) ? screening.priority_fix_list : [];
  const screeningQualitySummary = {
    strengths: Array.isArray(screening?.quality_summary?.strengths) ? screening.quality_summary.strengths : [],
    weaknesses: Array.isArray(screening?.quality_summary?.weaknesses) ? screening.quality_summary.weaknesses : [],
    top_3_risks_before_submission: Array.isArray(screening?.quality_summary?.top_3_risks_before_submission)
      ? screening.quality_summary.top_3_risks_before_submission
      : [],
  };

  return (
  <Document>
    {/* Page 1: AI Analysis */}
    <Page size="A4" style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.logo}>ThesisGuard</Text>
        <Text style={styles.scanId}>Scan ID: {id.slice(0, 8)}</Text>
      </View>

      <Text style={styles.title}>AI Content Analysis Report</Text>
      <Text style={styles.subtitle}>
        Document: {fileName} • {degreeLabelText} • Scanned: {date}
      </Text>

      <View style={styles.scoreSection}>
        <Text style={[styles.scoreValue, { color: getScoreColor(score) }]}>
          {Math.round(score)}%
        </Text>
        <Text style={styles.scoreLabel}>AI Probability Score</Text>
        <Text style={styles.scoreDesc}>{getScoreLabel(score)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Document Statistics</Text>
        {[
          { label: "Words Analyzed", value: wordCount.toLocaleString() },
          { label: "Paragraphs", value: paragraphs.toLocaleString() },
          { label: "Flagged Sentences", value: flaggedCount.toString() },
          { label: "Human Content", value: `${Math.round(100 - score)}%` },
          { label: "AI Content", value: `${Math.round(score)}%` },
        ].map((stat, i) => (
          <View key={stat.label} style={[styles.statRow, i % 2 === 1 ? styles.statRowAlt : {}]}>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>
          </View>
        ))}
      </View>

      {flaggedSentences.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Top Flagged Sentences ({Math.min(flaggedSentences.length, 10)} of {flaggedSentences.length})
          </Text>
          {flaggedSentences.slice(0, 10).map((item, i) => (
            <View key={i} style={styles.flaggedItem}>
              <Text style={styles.flaggedText}>
                {item.sentence.length > 200 ? item.sentence.slice(0, 200) + "…" : item.sentence}
              </Text>
              <Text style={styles.flaggedScore}>
                AI Probability: {Math.round(item.score * 100)}%
              </Text>
            </View>
          ))}
        </View>
      )}

      <FooterBlock label="AI Content Analysis" />
    </Page>

    {/* Page 2+: Compliance Detailed Analysis */}
    {compliance && (complianceRules.length > 0 || strictIssues.length > 0 || !!compliance.message) && (
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.header}>
          <Text style={styles.logo}>ThesisGuard</Text>
          <Text style={styles.scanId}>Compliance Report</Text>
        </View>

        <Text style={styles.title}>Compliance Detailed Analysis</Text>
        <Text style={styles.subtitle}>
          Document: {fileName} • Compliance Score: {compScore}/100 • Scanned: {date}
        </Text>

        {/* Score & Status */}
        <View style={[styles.scoreSection, { flexDirection: "row", justifyContent: "center" }]}>
          {/* <View style={{ alignItems: "center", marginRight: 30 }}>
            <Text style={[styles.scoreValue, { color: compScore >= 80 ? "#059669" : compScore >= 50 ? "#D97706" : "#DC2626" }]}>
              {compScore}
            </Text>
            <Text style={styles.scoreLabel}>Compliance Score (out of 100)</Text>
          </View> */}
          <View style={{ alignItems: "center", marginRight: 30 }}>
            <Text style={[styles.scoreValue, { color: compErrorCount > 0 ? "#DC2626" : "#059669" }]}>
              {compErrorCount}
            </Text>
            <Text style={styles.scoreLabel}>Compliance Errors</Text>
          </View>
          <View style={{ alignItems: "center", justifyContent: "center" }}>
            <Text style={{
              fontSize: 14,
              fontWeight: "bold",
              color: isCompCompliant ? "#059669" : compScore >= 60 ? "#D97706" : "#DC2626",
              backgroundColor: isCompCompliant ? "#F0FDF4" : compScore >= 60 ? "#FFFBEB" : "#FEF2F2",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
            }}>
              {isCompCompliant ? "COMPLIANT" : compScore >= 60 ? "REVIEW REQUIRED" : "NON-COMPLIANT"}
            </Text>
          </View>
        </View>

        {/* One-line guidance for the student */}
        <View style={{ marginTop: 6, marginBottom: 4 }}>
          <Text style={{ fontSize: 9, color: "#4B5563", textAlign: "center" }}>
            {isCompCompliant
              ? "Your document follows the template rules. Carefully proofread and submit the final version."
              : compScore >= 60
              ? "Focus on fixing all ERROR items in the compliance list before resubmitting your thesis."
              : "You must correct all ERROR items (and as many WARNINGS as possible) in the compliance list, then rescan before submission."}
          </Text>
        </View>

        {/* Summary stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Summary</Text>
          {[
            { label: "Errors (Fix Required)", value: String(compErrorCount), color: "#DC2626" },
            { label: "Warnings", value: String(compWarningCount), color: "#D97706" },
            { label: "Needs Review", value: String(compNeedsReviewCount), color: "#D97706" },
            { label: "Rules Passed", value: String(compPassCount), color: "#059669" },
            { label: "Total Rules Checked", value: String(compTotalRules), color: "#374151" },
          ].map((stat, i) => (
            <View key={stat.label} style={[styles.statRow, i % 2 === 1 ? styles.statRowAlt : {}]}>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
            </View>
          ))}
        </View>

        {/* Violations */}
        {violations.length > 0 || !isCompCompliant ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Violations and Items Needing Review ({violations.length})
            </Text>
            {violations.map((rule, i) => (
              <ComplianceViolationItem key={rule.rule_id || i} rule={rule} index={i} />
            ))}
          </View>
        ) : (
          <View style={[styles.section, { alignItems: "center", paddingVertical: 20 }]}>
            <Text style={{ fontSize: 13, fontWeight: "bold", color: "#059669" }}>Document is fully compliant with all rules.</Text>
          </View>
        )}

        <FooterBlock label="Compliance Detailed Analysis" />
      </Page>
    )}

    {/* Screening Pages */}
    {screening && (
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.logo}>ThesisGuard</Text>
          <Text style={styles.scanId}>Screening Report</Text>
        </View>

        <Text style={styles.title}>Thesis Screening Report</Text>
        <Text style={styles.subtitle}>
          Document: {fileName} • Score: {screeningScore}/100 • Decision: {screeningDecision.replace("_", " ")}
        </Text>

        <View style={[styles.scoreSection, { flexDirection: "row", justifyContent: "center" }]}>
          <View style={{ alignItems: "center", marginRight: 30 }}>
            <Text style={[styles.scoreValue, { color: getScreeningScoreColor(screeningScore) }]}> 
              {screeningScore}
            </Text>
            <Text style={styles.scoreLabel}>Screening Score (out of 100)</Text>
          </View>
          <View style={{ alignItems: "center", justifyContent: "center" }}>
            <Text style={{
              fontSize: 14,
              fontWeight: "bold",
              color: getDecisionColor(screeningDecision).text,
              backgroundColor: getDecisionColor(screeningDecision).bg,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
            }}>
              {screeningDecision.replace("_", " ")}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Rubric Breakdown</Text>
          {Object.entries(rubricLabels).map(([key, { label, maxScore }], i) => {
            const cat = (screeningBreakdown as Record<string, { score: number; notes: string[] }>)[key];
            if (!cat) return null;
            return (
              <View key={key} style={[styles.statRow, i % 2 === 1 ? styles.statRowAlt : {}]}>
                <Text style={styles.statLabel}>{label}</Text>
                <Text style={[styles.statValue, {
                  color: (cat.score / maxScore) >= 0.8 ? "#059669" : (cat.score / maxScore) >= 0.6 ? "#D97706" : "#DC2626"
                }]}>{cat.score}/{maxScore}</Text>
              </View>
            );
          })}
        </View>

        {screeningCriticalIssues.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Critical Issues ({screeningCriticalIssues.length})
            </Text>
            {screeningCriticalIssues.slice(0, 12).map((issue, i) => (
              <View key={i} style={[styles.complianceItem, {
                borderLeftColor: getSeverityColor(
                  issue.severity === "Critical" ? "error" : issue.severity === "High" ? "warning" : "info"
                ),
              }]} wrap={false}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                  <Text style={[styles.complianceStatus, {
                    color: getSeverityColor(
                      issue.severity === "Critical" ? "error" : issue.severity === "High" ? "warning" : "info"
                    ),
                  }]}>
                    {issue.severity.toUpperCase()} — {issue.category}
                  </Text>
                  {issue.location_hint && (
                    <Text style={{ fontSize: 8, color: "#9CA3AF" }}>{issue.location_hint}</Text>
                  )}
                </View>
                <Text style={styles.complianceFinding}>{issue.issue}</Text>
                {issue.evidence_quote && (
                  <Text style={{ fontSize: 9, color: "#6B7280", fontStyle: "italic", marginTop: 2 }}>
                    "{issue.evidence_quote}"
                  </Text>
                )}
                <Text style={styles.complianceSuggestion}>Fix: {issue.fix}</Text>
              </View>
            ))}
          </View>
        )}

        {screeningPriorityFixes.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Priority Fixes ({screeningPriorityFixes.length})
            </Text>
            {screeningPriorityFixes.map((fix, i) => (
              <View key={i} style={[styles.statRow, { alignItems: "flex-start", paddingVertical: 8 }, i % 2 === 1 ? styles.statRowAlt : {}]}>
                <Text style={{ fontSize: 11, fontWeight: "bold", color: "#9CA3AF", width: 20 }}>
                  {fix.priority_rank}.
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, fontWeight: "bold", color: "#111827" }}>{fix.fix}</Text>
                  <Text style={{ fontSize: 9, color: "#6B7280", marginTop: 2 }}>{fix.why}</Text>
                </View>
                <Text style={{ fontSize: 9, fontWeight: "bold", color: getEffortColor(fix.estimated_effort) }}>
                  {fix.estimated_effort}
                </Text>
              </View>
            ))}
          </View>
        )}

        {(
          screeningQualitySummary.strengths.length > 0 ||
          screeningQualitySummary.weaknesses.length > 0 ||
          screeningQualitySummary.top_3_risks_before_submission.length > 0
        ) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quality Summary</Text>
            {screeningQualitySummary.strengths.length > 0 && (
              <View style={{ marginBottom: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: "bold", color: "#059669", marginBottom: 4 }}>Strengths</Text>
                {screeningQualitySummary.strengths.map((s, i) => (
                  <Text key={i} style={{ fontSize: 9, color: "#374151", marginBottom: 2 }}>✓ {s}</Text>
                ))}
              </View>
            )}
            {screeningQualitySummary.weaknesses.length > 0 && (
              <View style={{ marginBottom: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: "bold", color: "#DC2626", marginBottom: 4 }}>Weaknesses</Text>
                {screeningQualitySummary.weaknesses.map((w, i) => (
                  <Text key={i} style={{ fontSize: 9, color: "#374151", marginBottom: 2 }}>✗ {w}</Text>
                ))}
              </View>
            )}
            {screeningQualitySummary.top_3_risks_before_submission.length > 0 && (
              <View>
                <Text style={{ fontSize: 10, fontWeight: "bold", color: "#D97706", marginBottom: 4 }}>Top Risks</Text>
                {screeningQualitySummary.top_3_risks_before_submission.map((r, i) => (
                  <Text key={i} style={{ fontSize: 9, color: "#374151", marginBottom: 2 }}>⚠ {r}</Text>
                ))}
              </View>
            )}
          </View>
        )}

        <FooterBlock label="Thesis Screening Analysis" />
      </Page>
    )}
  </Document>
  );
};

export default ScanReportPDF;
