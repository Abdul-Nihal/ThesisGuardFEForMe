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

interface RuleResult {
  rule_id: string;
  severity: "ERROR" | "WARNING" | "INFO";
  status: "PASS" | "FAIL" | "NEEDS_REVIEW";
  title: string;
  what_to_check?: string;
  evidence?: string[];
  location?: string[];
  recommendation: string;
  steps_to_fix?: string[];
  ai_suggestion?: string;
}

interface StructuralViolation {
  rule_id: string;
  severity: string;
  location: string;
  issue: string;
  recommendation: string;
  exact_quote?: string;
  steps_to_fix?: string[];
  ai_suggestion?: string;
}

interface ComplianceIssue {
  rule_id?: string;
  issue?: string;
  severity?: string;
  location?: string;
  recommendation?: string;
}

interface ComplianceData {
  rules?: RuleResult[];
  structural_violations?: StructuralViolation[];
  issues?: ComplianceIssue[];
  score?: number;
  compliant?: boolean;
  error_count?: number;
  warning_count?: number;
}

interface Props {
  id: string;
  fileName: string;
  date: string;
  compliance: ComplianceData | null;
  degreeLevel?: string | null;
}

function normalizeSeverity(value?: string): "ERROR" | "WARNING" | "INFO" {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "ERROR") return "ERROR";
  if (normalized === "WARNING") return "WARNING";
  return "INFO";
}

function dedupeErrors(items: StructuralViolation[]): StructuralViolation[] {
  const seen = new Set<string>();
  const result: StructuralViolation[] = [];
  for (const item of items) {
    const severity = normalizeSeverity(item.severity);
    if (severity !== "ERROR") continue;
    const key = [
      String(item.issue || "").trim().toLowerCase(),
      String(item.recommendation || "").trim().toLowerCase(),
      String(item.location || "").trim().toLowerCase(),
      String(item.exact_quote || "").trim().toLowerCase(),
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...item, severity: "ERROR" });
  }
  return result;
}

const styles = StyleSheet.create({
  page: { paddingTop: 34, paddingBottom: 118, paddingHorizontal: 34, fontFamily: "NotoSansArabicCompat", fontSize: 10 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: "#DC2626",
    paddingBottom: 10,
  },
  logo: { fontSize: 18, fontWeight: "bold", color: "#DC2626" },
  scanId: { fontSize: 8, color: "#6B7280" },
  title: { fontSize: 18, fontWeight: "bold", color: "#111827", marginBottom: 4 },
  subtitle: { fontSize: 9, color: "#6B7280", marginBottom: 12 },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  scoreBlock: { alignItems: "center", minWidth: 120 },
  scoreValue: { fontSize: 30, fontWeight: "bold" },
  scoreLabel: { fontSize: 8, color: "#6B7280", marginTop: 2, textTransform: "uppercase" },
  statusTextWrap: { alignItems: "flex-start" },
  statusBadge: {
    fontSize: 10,
    fontWeight: "bold",
    paddingVertical: 1,
  },
  statusNote: { fontSize: 8, color: "#6B7280", marginTop: 3, textAlign: "left", maxWidth: 280, lineHeight: 1.35 },
  sectionHeader: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#374151",
    backgroundColor: "#FEE2E2",
    padding: 6,
    marginTop: 6,
    marginBottom: 6,
    borderRadius: 3,
  },
  sectionSubText: { fontSize: 8, color: "#6B7280", marginBottom: 7, lineHeight: 1.35 },
  fixItem: { marginBottom: 8, paddingBottom: 6, borderBottomWidth: 0.5, borderBottomColor: "#E5E7EB" },
  fixHeader: { fontSize: 8.5, fontWeight: "bold", lineHeight: 1.35, marginBottom: 2 },
  fixTitle: { fontSize: 9.5, fontWeight: "bold", color: "#111827", lineHeight: 1.35, marginBottom: 2 },
  fixMeta: { fontSize: 8, color: "#6B7280", marginBottom: 2 },
  fixText: { fontSize: 8, color: "#374151", lineHeight: 1.35 },
  fixRec: { fontSize: 8, color: "#1F2937", lineHeight: 1.35, marginTop: 3 },
  fixStepsTitle: { fontSize: 8, fontWeight: "bold", color: "#374151", marginTop: 4 },
  fixStep: { fontSize: 8, color: "#374151", marginTop: 1, marginLeft: 6, lineHeight: 1.35 },
  footer: {
    position: "absolute",
    bottom: 14,
    left: 34,
    right: 34,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 6,
    alignItems: "center",
  },
  footerPrimary: { fontSize: 8, color: "#6B7280", fontWeight: "bold", marginBottom: 2 },
  footerSecondary: { fontSize: 7, color: "#9CA3AF", marginBottom: 2 },
  footerSmall: { fontSize: 6.5, color: "#B0B0B0", textAlign: "center", lineHeight: 1.35, maxWidth: 420 },
  noData: { fontSize: 10, color: "#6B7280", marginTop: 8, textAlign: "left" },
});

const FooterBlock = () => (
  <View style={styles.footer} fixed>
    <Text style={styles.footerPrimary}>ThesisGuard — Compliance Report</Text>
    <Text style={styles.footerSecondary}>Powered by The Center for AI and Digital Innovation at UAEU</Text>
    <Text style={styles.footerSecondary} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    <Text style={styles.footerSecondary}>
      Report generated on {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
    </Text>
    <Text style={styles.footerSmall}>
      Disclaimer: This report is generated automatically by ThesisGuard and is intended for informational purposes only.
    </Text>
  </View>
);

const ComplianceReportPDF = ({ id, fileName, date, compliance, degreeLevel }: Props) => {
  const rules: RuleResult[] = compliance?.rules || [];
  const structuralViolations: StructuralViolation[] = compliance?.structural_violations || [];
  const score = compliance?.score ?? 0;
  const degreeLabelText = degreeLevel === "phd" ? "PhD Dissertation" : "Master's Thesis";

  const failedRulesMapped: StructuralViolation[] = rules
    .filter((r) => {
      const severity = normalizeSeverity(r.severity);
      return (r.status === "FAIL" || r.status === "NEEDS_REVIEW") && severity === "ERROR";
    })
    .map((r) => ({
      rule_id: r.rule_id,
      severity: normalizeSeverity(r.severity),
      location: Array.isArray(r.location) && r.location.length > 0 ? r.location.join(", ") : "Unknown location",
      issue: r.title || r.what_to_check || r.recommendation,
      recommendation: r.recommendation || "Fix the issue above and rescan.",
      exact_quote: Array.isArray(r.evidence) && r.evidence.length > 0 ? String(r.evidence[0]) : undefined,
      steps_to_fix: Array.isArray((r as any).steps_to_fix) ? (r as any).steps_to_fix : undefined,
      ai_suggestion: (r as any).ai_suggestion,
    }));

  const issuesAsViolations: StructuralViolation[] = (compliance?.issues || [])
    .map((i) => ({
      rule_id: i.rule_id ?? "ISSUE",
      severity: normalizeSeverity(i.severity),
      location: i.location ?? "Document",
      issue: i.issue ?? i.recommendation ?? "See recommendation.",
      recommendation: i.recommendation ?? "Address this requirement and rescan.",
    }))
    .filter((i) => i.severity === "ERROR");

  const structuralErrorWarnings: StructuralViolation[] = structuralViolations
    .map((v) => ({ ...v, severity: normalizeSeverity(v.severity) }))
    .filter((v) => v.severity === "ERROR");

  const openAiIssues: StructuralViolation[] =
    structuralErrorWarnings.length > 0
      ? structuralErrorWarnings
      : failedRulesMapped.length > 0
        ? failedRulesMapped
        : issuesAsViolations;

  const meaningfulOpenAiIssues = openAiIssues
    .filter((v) => normalizeSeverity(v.severity) === "ERROR")
    .filter((v) => {
    const issueText = String(v.issue || "").trim();
    const recommendationText = String(v.recommendation || "").trim();
    const evidenceText = String(v.exact_quote || "").trim();
    return issueText.length > 0 || recommendationText.length > 0 || evidenceText.length > 0;
  });

  const topFixes = meaningfulOpenAiIssues;
  const totalErrors = meaningfulOpenAiIssues.length;
  const totalWarnings = 0;
  const structuralCount = structuralViolations.length;
  const isCompliant = (typeof compliance?.compliant === "boolean" ? compliance.compliant : totalErrors === 0) && structuralCount === 0;
  const scoreColor = isCompliant ? "#059669" : score >= 50 ? "#D97706" : "#DC2626";
  const statusLabel = isCompliant ? "COMPLIANT" : score >= 60 ? "REVIEW REQUIRED" : "NON-COMPLIANT";

  const studentNote = isCompliant
    ? "No format errors were returned by OpenAI. Your document looks compliant."
    : "Only unique OpenAI errors are shown below. Fix these items and rescan.";

  return (
    <Document>
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.header}>
          <Text style={styles.logo}>ThesisGuard</Text>
          <Text style={styles.scanId}>Scan ID: {id.slice(0, 8)}</Text>
        </View>

        <Text style={styles.title}>Compliance Report</Text>
        <Text style={styles.subtitle}>
          Document: {fileName} • {degreeLabelText} • Scanned: {date}
        </Text>

        <View style={styles.statusRow}>
          {/* <View style={styles.scoreBlock}>
            <Text style={[styles.scoreValue, { color: scoreColor }]}>{score}</Text>
            <Text style={styles.scoreLabel}>Score / 100</Text>
          </View> */}
          <View style={styles.statusTextWrap}>
            <Text style={[styles.statusBadge, { color: scoreColor }]}>{statusLabel}</Text>
            <Text style={styles.statusNote}>
              {totalErrors} error(s), {totalWarnings} warning(s)
            </Text>
          </View>
        </View>

        <Text style={styles.sectionHeader}>OpenAI findings (errors only)</Text>
        <Text style={styles.sectionSubText}>{studentNote}</Text>

        {topFixes.length > 0 ? topFixes.map((v, idx) => {
          const severity = normalizeSeverity(v.severity);
          const isError = severity === "ERROR";
          const displayNumber = idx + 1;
          const statusText = isError ? "FIX REQUIRED" : "ACTION REQUIRED";
          const steps = Array.isArray(v.steps_to_fix) ? v.steps_to_fix.filter((s) => String(s || "").trim().length > 0) : [];
          const evidence = normalizeArabicReportText(v.exact_quote);
          const issueTitle = normalizeArabicReportText(String(v.issue || "Issue").trim());
          const recommendation = normalizeArabicReportText(String(v.recommendation || "Please correct this item and rescan.").trim());
          const location = String(v.location || "Document").trim();
          const suggestion = normalizeArabicReportText(v.ai_suggestion);

          return (
            <View key={`${v.rule_id || "ISSUE"}-${location}-${idx}`} style={styles.fixItem}>
              <Text style={[styles.fixHeader, { color: isError ? "#DC2626" : "#D97706" }]}>
                {severity} — {displayNumber} {statusText}
              </Text>
              <Text style={styles.fixTitle}>{issueTitle}</Text>
              <Text style={styles.fixMeta}>Location: {location}</Text>
              {evidence.length > 0 && (
                <Text style={styles.fixText}>
                  Found text: "{evidence.length > 180 ? `${evidence.slice(0, 180)}...` : evidence}"
                </Text>
              )}
              <Text style={styles.fixRec}>How to Fix: {recommendation}</Text>
              {steps.length > 0 && (
                <View>
                  <Text style={styles.fixStepsTitle}>Suggested steps</Text>
                  {steps.slice(0, 5).map((s, si) => (
                    <Text key={si} style={styles.fixStep}>{si + 1}. {s}</Text>
                  ))}
                </View>
              )}
              {suggestion.length > 0 && (
                <Text style={[styles.fixText, { marginTop: 4, color: "#1D4ED8" }]}>AI help: {suggestion}</Text>
              )}
            </View>
          );
        }) : (
          <Text style={styles.noData}>No OpenAI errors were returned for this document.</Text>
        )}

        <FooterBlock />
      </Page>
    </Document>
  );
};

export default ComplianceReportPDF;
