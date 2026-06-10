import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { scanApi } from "@/integrations/scanApi/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminRole } from "@/hooks/use-admin-role";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowLeft, Download, Loader2, Share2, FilePlus, ShieldCheck, AlertTriangle, ClipboardCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import type { DashboardTab } from "@/pages/Dashboard";
import ScoreGauge from "@/components/results/ScoreGauge";
import StatsRow from "@/components/results/StatsRow";
import OverviewTab from "@/components/results/OverviewTab";
import FlaggedSentencesTab from "@/components/results/FlaggedSentencesTab";

import ComplianceTab from "@/components/results/ComplianceTab";

import CertificatePreview from "@/components/results/CertificatePreview";
import ImprovementTips from "@/components/results/ImprovementTips";
import ScanReportPDF from "@/components/results/ScanReportPDF";
import { getAiProbabilityPercent } from "@/lib/ai-detection-display";
import DocumentMetadataPanel from "@/components/results/DocumentMetadataPanel";
import CertificatePDF from "@/components/results/CertificatePDF";
import ComplianceReportPDF from "@/components/results/ComplianceReportPDF";
import { toast } from "@/hooks/use-toast";

interface ScanData {
  id: string;
  file_name: string;
  overall_score: number | null;
  sentence_scores: any;
  word_count: number | null;
  paragraph_count: number | null;
  processing_time_ms: number | null;
  full_text: string | null;
  full_analysis: any;
  created_at: string;
  status: string;
  degree_level: string | null;
}

function normalizeScreeningData(rawScreening: any) {
  if (
    !rawScreening ||
    typeof rawScreening !== "object" ||
    typeof rawScreening.overall_score !== "number" ||
    typeof rawScreening.decision !== "string"
  ) {
    return null;
  }

  return {
    overall_score: rawScreening.overall_score,
    decision: rawScreening.decision,
    score_breakdown:
      rawScreening.score_breakdown && typeof rawScreening.score_breakdown === "object"
        ? rawScreening.score_breakdown
        : {},
    critical_issues: Array.isArray(rawScreening.critical_issues) ? rawScreening.critical_issues : [],
    priority_fix_list: Array.isArray(rawScreening.priority_fix_list) ? rawScreening.priority_fix_list : [],
    quality_summary: {
      strengths: Array.isArray(rawScreening.quality_summary?.strengths)
        ? rawScreening.quality_summary.strengths
        : [],
      weaknesses: Array.isArray(rawScreening.quality_summary?.weaknesses)
        ? rawScreening.quality_summary.weaknesses
        : [],
      top_3_risks_before_submission: Array.isArray(rawScreening.quality_summary?.top_3_risks_before_submission)
        ? rawScreening.quality_summary.top_3_risks_before_submission
        : [],
    },
  };
}

function getAiDetectionStatus(fullAnalysis: any): string | null {
  if (!fullAnalysis) return null;
  return fullAnalysis.ai_detection_status || null;
}

function calculateWordCount(text: string): number {
  const normalized = String(text || "").trim();
  if (!normalized) return 0;
  const tokens = normalized.match(/[^\s]+/g);
  return tokens ? tokens.length : 0;
}

function calculateParagraphCount(text: string): number {
  const normalized = String(text || "").trim();
  if (!normalized) return 0;
  return normalized
    .split(/\r?\n\s*\r?\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0).length;
}

const ScanResultsPage = () => {
  const { scanId } = useParams<{ scanId: string }>();
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdminRole();
  const navigate = useNavigate();
  const [scan, setScan] = useState<ScanData | null>(null);
  const [loading, setLoading] = useState(true);

  const handleTabChange = useCallback((tab: DashboardTab) => {
    navigate("/dashboard", { state: { tab } });
  }, [navigate]);

  const handleSignOut = useCallback(async () => {
    await signOut();
    navigate("/login");
  }, [signOut, navigate]);

  useEffect(() => {
    if (!scanId || !user) return;

    const fetchScan = async () => {
      const data = await scanApi.getScan(scanId);
      if (!data) {
        navigate("/dashboard");
        return;
      }
      let sentence_scores: any = null;
      let full_analysis: any = null;
      try {
        if (data.sentenceScoresJson) sentence_scores = JSON.parse(data.sentenceScoresJson);
      } catch {}
      try {
        if (data.fullAnalysisJson) full_analysis = JSON.parse(data.fullAnalysisJson);
      } catch {}
      setScan({
        id: data.id,
        file_name: data.fileName,
        overall_score: data.overallScore ?? null,
        sentence_scores,
        word_count: data.wordCount ?? null,
        paragraph_count: data.paragraphCount ?? null,
        processing_time_ms: data.processingTimeMs ?? null,
        full_text: data.fullText ?? null,
        full_analysis,
        created_at: data.createdAt,
        status: data.status,
        degree_level: data.degreeLevel ?? null,
      });
      setLoading(false);
    };

    fetchScan();
  }, [scanId, user, navigate]);

  const score = scan?.overall_score ?? 0;
  const complianceData = scan?.full_analysis as any;
  const complianceRules = Array.isArray(complianceData?.rules) ? complianceData.rules : [];
  const violationRules = complianceRules.filter((r: any) => {
    const status = String(r?.status || "").toUpperCase();
    return status === "FAIL" || status === "NEEDS_REVIEW";
  });
  const derivedErrorCount = violationRules.filter((r: any) => String(r?.severity || "").toUpperCase() === "ERROR").length;
  const derivedWarningCount = violationRules.filter((r: any) => String(r?.severity || "").toUpperCase() === "WARNING").length;
  const rawScreening = complianceData?.screening;
  const screeningData = normalizeScreeningData(rawScreening);
  const complianceErrorCount =
    typeof complianceData?.error_count === "number" ? complianceData.error_count : derivedErrorCount;
  const complianceWarningCount =
    typeof complianceData?.warning_count === "number" ? complianceData.warning_count : derivedWarningCount;
  const complianceStructuralCount = (complianceData?.structural_violations?.length ?? 0);
  const complianceIssueCount = (complianceErrorCount + complianceWarningCount) || violationRules.length;
  const compliancePassed =
    (typeof complianceData?.compliant === "boolean" ? complianceData.compliant : complianceIssueCount === 0) &&
    complianceErrorCount === 0 &&
    complianceStructuralCount === 0;
  const aiDisplayPercent = useMemo(
    () => getAiProbabilityPercent(scan?.full_analysis),
    [scan?.full_analysis]
  );
  const aiDetectionStatus = getAiDetectionStatus(scan?.full_analysis);
  const aiDetectionFailed = aiDetectionStatus === "timeout" || aiDetectionStatus === "error" || aiDetectionStatus === "failed";
  const aiDetectionIncluded = complianceData?.include_ai_detection !== false;
  const aiDetectionSkipped = aiDetectionStatus === "skipped" || !aiDetectionIncluded;
  const aiFallbackUsed = complianceData?.ai_response_fallback === true;

  // Pass when compliance is clean (no errors, no structural issues). AI score is informational unless detection itself failed.
  const canIssueCertificate =
    compliancePassed && (aiDetectionSkipped || !aiDetectionFailed);
  const sentenceScores: Array<{ sentence: string; score: number }> = useMemo(() => {
    if (!scan?.sentence_scores) return [];
    if (Array.isArray(scan.sentence_scores)) {
      return scan.sentence_scores.map((item: any) => {
        if (Array.isArray(item)) return { sentence: item[0], score: item[1] };
        return item;
      });
    }
    return [];
  }, [scan?.sentence_scores]);

  const flaggedSentences = useMemo(
    () => sentenceScores.filter((s) => (s.score || 0) > 0.3),
    [sentenceScores]
  );

  const flaggedCount = flaggedSentences.length;
  const metricsWordCount = Number.isFinite(complianceData?.document_metrics?.word_count)
    ? Number(complianceData.document_metrics.word_count)
    : 0;
  const metricsParagraphCount = Number.isFinite(complianceData?.document_metrics?.paragraph_count)
    ? Number(complianceData.document_metrics.paragraph_count)
    : 0;
  const textWordCount = calculateWordCount(scan?.full_text ?? "");
  const textParagraphCount = calculateParagraphCount(scan?.full_text ?? "");
  const displayWordCount =
    (scan?.word_count ?? 0) > 0 ? Number(scan?.word_count) : metricsWordCount > 0 ? metricsWordCount : textWordCount;
  const displayParagraphCount =
    (scan?.paragraph_count ?? 0) > 0
      ? Number(scan?.paragraph_count)
      : metricsParagraphCount > 0
      ? metricsParagraphCount
      : textParagraphCount;
  const showsCalculatedFallback =
    ((scan?.word_count ?? 0) <= 0 && displayWordCount > 0) ||
    ((scan?.paragraph_count ?? 0) <= 0 && displayParagraphCount > 0);

  const reportFileName = scan
    ? `ThesisGuard_Report_${scan.file_name.replace(/\.[^/.]+$/, "")}.pdf`
    : "report.pdf";

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({ title: "Link copied", description: "Results link copied to clipboard." });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-6 text-center space-y-3">
          <AlertTriangle className="h-6 w-6 text-destructive mx-auto" />
          <h2 className="font-display text-lg font-semibold text-foreground">Unable to load scan results</h2>
          <p className="text-sm text-muted-foreground">
            We couldn't find this scan or it may have been deleted. Please return to the dashboard and run the comparison again.
          </p>
          <div className="mt-2">
            <Link to="/dashboard">
              <Button variant="outline">Back to Dashboard</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const scanDate = new Date(scan.created_at).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <DashboardSidebar
          activeTab="my-scans"
          onTabChange={handleTabChange}
          user={user}
          onSignOut={handleSignOut}
          isAdmin={isAdmin}
        />
        <main className="flex-1 overflow-auto pb-20 md:pb-0">
    <div className="bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-30">
        <div className="container mx-auto px-4 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <SidebarTrigger className="md:hidden" />
            <Link to="/dashboard">
              <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-auto sm:w-auto sm:px-3">
                <ArrowLeft className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Back to Dashboard</span>
              </Button>
            </Link>
            <div className="hidden sm:block h-5 w-px bg-border" />
            <div className="hidden sm:block min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground truncate">{scan.file_name}</p>
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {scan.degree_level === "phd" ? "PhD Dissertation" : "Master's Thesis"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{scanDate}</p>
            </div>
          </div>
          <PDFDownloadLink
            document={
              <ScanReportPDF
                id={scan.id}
                fileName={scan.file_name}
                date={scanDate}
                score={score}
                wordCount={scan.word_count ?? 0}
                paragraphs={scan.paragraph_count ?? 0}
                flaggedCount={flaggedCount}
                flaggedSentences={flaggedSentences}
                compliance={scan.full_analysis as any}
                screening={screeningData}
                degreeLevel={scan.degree_level}
              />
            }
            fileName={reportFileName}
          >
            {({ loading: pdfLoading }) => (
              <Button
                size="sm"
                className="bg-gradient-primary text-primary-foreground hover:opacity-90 text-xs sm:text-sm"
                disabled={pdfLoading}
              >
                {pdfLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin sm:mr-2" />
                ) : (
                  <Download className="h-4 w-4 sm:mr-2" />
                )}
                <span className="hidden sm:inline">
                  {pdfLoading ? "Generating…" : "Download Report"}
                </span>
              </Button>
            )}
          </PDFDownloadLink>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-4xl space-y-8">
        {/* Mobile title */}
        <div className="sm:hidden">
          <div className="flex items-center gap-2">
            <p className="font-medium text-foreground truncate">{scan.file_name}</p>
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              {scan.degree_level === "phd" ? "PhD" : "Master's"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{scanDate}</p>
        </div>

        {/* Selected Services */}
        <div className="bg-card rounded-2xl border border-border p-4 sm:p-6">
          <h3 className="font-display text-sm font-semibold text-foreground mb-3">Selected Services</h3>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              ✓ Template Compliance Check
            </span>
            {aiDetectionIncluded ? (
              <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                ✓ AI Probability Analysis
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                ✗ AI Probability Analysis (not selected)
              </span>
            )}
          </div>

          {/* Pass/Fail Status */}
          <div className="mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              <span className={`text-sm font-bold ${canIssueCertificate ? "text-success" : "text-destructive"}`}>
                {canIssueCertificate ? "✓ PASSED" : "✗ DID NOT PASS"}
              </span>
              <span className="text-xs text-muted-foreground">
                {aiDetectionSkipped
                  ? `— Compliance issues: ${complianceIssueCount} (errors: ${complianceErrorCount})`
                  : `— Compliance issues: ${complianceIssueCount} (errors: ${complianceErrorCount}) | AI score: ${aiDisplayPercent}%`}
              </span>
            </div>
            {!canIssueCertificate && (
              <p className="text-xs text-muted-foreground mt-1">
                {complianceErrorCount > 0 && "Fix all compliance errors. "}
                {complianceStructuralCount > 0 && "Resolve structural violations. "}
                {aiDetectionFailed && "AI analysis did not complete; rescan for a reliable AI score. "}
              </p>
            )}
          </div>
        </div>

        {/* AI Detection Warning */}
        {aiDetectionFailed && (
          <Alert variant="destructive" className="border-warning/50 bg-warning/10">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <AlertTitle className="text-warning">AI Detection Incomplete</AlertTitle>
            <AlertDescription className="text-warning/80">
              The AI probability analysis {aiDetectionStatus === "timeout" ? "timed out" : "encountered an error"} during this scan. 
              The score shown may not be accurate. Please try scanning the document again for reliable AI detection results.
            </AlertDescription>
          </Alert>
        )}
        {!aiDetectionFailed && aiDetectionIncluded && aiFallbackUsed && (
          <Alert className="border-warning/50 bg-warning/10">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <AlertTitle className="text-warning">AI Detection Used Fallback Parsing</AlertTitle>
            <AlertDescription className="text-warning/80">
              The AI response format was non-standard, so fallback parsing was used. Checklist results remain valid and actionable.
            </AlertDescription>
          </Alert>
        )}

        {/* Score gauge — only show if AI detection was included */}
        {aiDetectionIncluded && <ScoreGauge score={aiDisplayPercent} />}

        {/* Stats */}
        <StatsRow
          wordCount={displayWordCount}
          paragraphCount={displayParagraphCount}
          flaggedCount={aiDetectionIncluded ? flaggedCount : 0}
          processingTimeMs={scan.processing_time_ms ?? 0}
        />
        {showsCalculatedFallback && (
          <p className="text-xs text-muted-foreground -mt-4">
            Word/paragraph counts are calculated from analyzed content because API metric fields were empty.
          </p>
        )}

        {/* Document Properties */}
        <DocumentMetadataPanel metadata={complianceData?.docx_metadata} />

        {/* Tabs */}
        <Tabs defaultValue={aiDetectionIncluded ? "overview" : "compliance"} className="space-y-6">
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <TabsList className="bg-muted w-full sm:w-auto min-w-max">
              {aiDetectionIncluded && <TabsTrigger value="overview">Overview</TabsTrigger>}
              {aiDetectionIncluded && <TabsTrigger value="flagged">Flagged</TabsTrigger>}
              <TabsTrigger value="compliance">Compliance</TabsTrigger>
            </TabsList>
          </div>

          {aiDetectionIncluded && (
            <TabsContent value="overview">
              <OverviewTab
                flaggedCount={flaggedCount}
                totalSentences={sentenceScores.length}
                aiProbabilityPercent={aiDisplayPercent}
              />
            </TabsContent>
          )}

          {aiDetectionIncluded && (
            <TabsContent value="flagged">
              <FlaggedSentencesTab sentenceScores={sentenceScores} />
            </TabsContent>
          )}

          <TabsContent value="compliance">
            <ComplianceTab compliance={scan.full_analysis as any} />
          </TabsContent>

        </Tabs>

        {/* Actions */}
        <div className="bg-card rounded-2xl border border-border p-4 sm:p-6">
          <h3 className="font-display text-sm font-semibold text-foreground mb-4">Actions</h3>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3">
            <PDFDownloadLink
              document={
              <ScanReportPDF
                  id={scan.id}
                  fileName={scan.file_name}
                  date={scanDate}
                  score={aiDisplayPercent}
                  wordCount={scan.word_count ?? 0}
                  paragraphs={scan.paragraph_count ?? 0}
                  flaggedCount={flaggedCount}
                  flaggedSentences={flaggedSentences}
                  compliance={scan.full_analysis as any}
                  screening={screeningData}
                  degreeLevel={scan.degree_level}
                />
              }
              fileName={reportFileName}
            >
              {({ loading: pdfLoading }) => (
                <Button
                  className="bg-gradient-primary text-primary-foreground hover:opacity-90 min-h-[44px] col-span-2 sm:col-span-1"
                  disabled={pdfLoading}
                >
                  {pdfLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Download className="h-4 w-4 mr-2" />
                  )}
                  {pdfLoading ? "Generating…" : "Download PDF Report"}
                </Button>
              )}
            </PDFDownloadLink>
            {canIssueCertificate && (
              <PDFDownloadLink
                document={
                  <CertificatePDF
                    fileName={scan.file_name}
                    scanDate={scanDate}
                    score={aiDisplayPercent}
                    scanId={scan.id}
                    complianceScore={complianceData?.score ?? 0}
                    includeAiDetection={aiDetectionIncluded}
                  />
                }
                fileName={`ThesisGuard_Certificate_${scan.file_name.replace(/\.[^/.]+$/, "")}.pdf`}
              >
                {({ loading: certLoading }) => (
                  <Button variant="outline" className="min-h-[44px]" disabled={certLoading}>
                    {certLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 mr-2" />
                    )}
                    {certLoading ? "Generating…" : "Certificate"}
                  </Button>
                )}
              </PDFDownloadLink>
            )}
            <Link to="/dashboard" className="contents">
              <Button variant="outline" className="min-h-[44px]">
                <FilePlus className="h-4 w-4 mr-2" />
                New Scan
              </Button>
            </Link>
            {/* Compliance PDF download */}
            <PDFDownloadLink
              document={
                <ComplianceReportPDF
                  id={scan.id}
                  fileName={scan.file_name}
                  date={scanDate}
                  compliance={scan.full_analysis as any}
                  degreeLevel={scan.degree_level}
                />
              }
              fileName={`ThesisGuard_Compliance_${scan.file_name.replace(/\.[^/.]+$/, "")}.pdf`}
            >
              {({ loading: compLoading }) => (
                <Button variant="outline" className="min-h-[44px]" disabled={compLoading}>
                  {compLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                  )}
                  {compLoading ? "Generating…" : "Compliance PDF"}
                </Button>
              )}
            </PDFDownloadLink>
          </div>
        </div>

        {/* Certificate or Tips */}
        {canIssueCertificate ? (
          <CertificatePreview
            fileName={scan.file_name}
            scanDate={scanDate}
            score={score}
            scanId={scan.id}
            complianceScore={complianceData?.score ?? 0}
            includeAiDetection={aiDetectionIncluded}
          />
        ) : (
          <ImprovementTips score={score} />
        )}
      </div>
    </div>
        </main>
        <MobileBottomNav activeTab="my-scans" onTabChange={handleTabChange} isAdmin={isAdmin} />
      </div>
    </SidebarProvider>
  );
};

export default ScanResultsPage;
