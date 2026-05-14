import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { scanApi, ScanLimitExceededError } from "@/integrations/scanApi/client";
import { validateFile } from "@/lib/docx-utils";
import { getAiProbabilityPercent } from "@/lib/ai-detection-display";

export type ScanStep = "upload" | "file-selected" | "scanning" | "completed" | "error" | "limit-reached";

export interface ScanProgress {
  uploaded: boolean;
  comparing: boolean;
  detecting: boolean;
  generating: boolean;
}

export interface ScanResult {
  overallScore: number;
  sentenceScores: Array<{ sentence: string; score: number }>;
  scanId: string;
  wordCount?: number;
  paragraphCount?: number;
  processingTimeMs?: number;
  /** AI probability 0–100 from `full_analysis` after detection. */
  aiProbability?: number;
}

export type DegreeLevel = "masters" | "phd";
export type ThesisType = "monograph" | "article_based";
export type LanguageMode = "english_only" | "bilingual_english_arabic" | "arabic_primary";
export type CitationStyle = "APA" | "IEEE" | "other";

function mapThesisTypeFromApi(raw: string | null | undefined): ThesisType {
  const t = String(raw || "").toLowerCase();
  if (t.includes("article")) return "article_based";
  return "monograph";
}

function mapLanguageModeFromApi(raw: string | null | undefined): LanguageMode {
  const v = String(raw || "").toLowerCase();
  if (v.includes("bilingual")) return "bilingual_english_arabic";
  if (v.includes("arabic")) return "arabic_primary";
  return "english_only";
}

function mapCitationStyleFromApi(raw: string | null | undefined): CitationStyle {
  const v = String(raw || "").toUpperCase();
  if (v === "IEEE") return "IEEE";
  if (v === "APA") return "APA";
  return "other";
}

export interface UseScanDocumentOptions {
  rescanScanId?: string | null;
  onRescanContextConsumed?: () => void;
}

export function useScanDocument(options?: UseScanDocumentOptions) {
  const rescanScanId = options?.rescanScanId ?? null;
  const onRescanContextConsumed = options?.onRescanContextConsumed;
  const { user } = useAuth();
  const navigate = useNavigate();
  const useScanApi = scanApi.useScanApiAuth();
  const [step, setStep] = useState<ScanStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>("masters");
  const [thesisType, setThesisType] = useState<ThesisType>("monograph");
  const [languageMode, setLanguageMode] = useState<LanguageMode>("english_only");
  const [citationStyle, setCitationStyle] = useState<CitationStyle>("APA");
  const [hasAppendices, setHasAppendices] = useState(false);
  const [hasAuthorProfile, setHasAuthorProfile] = useState(false);
  const [includeAiDetection, setIncludeAiDetection] = useState(true);
  const [progress, setProgress] = useState<ScanProgress>({
    uploaded: false,
    comparing: false,
    detecting: false,
    generating: false,
  });
  const [result, setResult] = useState<ScanResult | null>(null);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  /** Last saved file metadata for this scan row (rescan upload UI only). */
  const [rescanPreviousFileMeta, setRescanPreviousFileMeta] = useState<{
    fileName: string;
    fileSize: number;
  } | null>(null);

  useEffect(() => {
    if (!rescanScanId || !user) {
      setRescanPreviousFileMeta(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const d = await scanApi.getScan(rescanScanId);
      if (cancelled || !d) return;
      const dl = String(d.degreeLevel || "").toLowerCase();
      setDegreeLevel(dl === "phd" || dl === "doctorate" ? "phd" : "masters");
      setThesisType(mapThesisTypeFromApi(d.thesisType));
      setLanguageMode(mapLanguageModeFromApi(d.languageMode));
      setCitationStyle(mapCitationStyleFromApi(d.citationStyle));
      const name = String(d.fileName || "").trim();
      const size = typeof d.fileSize === "number" && Number.isFinite(d.fileSize) ? d.fileSize : 0;
      setRescanPreviousFileMeta(name ? { fileName: name, fileSize: size } : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [rescanScanId, user?.id]);

  const selectFile = useCallback(
    (f: File) => {
      const validation = validateFile(f);
      if (!validation.valid) {
        setError(validation.error!);
        setStep("error");
        return;
      }
      setFile(f);
      setError("");
      setConfirmed(false);
      if (rescanScanId) {
        setStep("upload");
      } else {
        setStep("file-selected");
      }
    },
    [rescanScanId]
  );

  const removeFile = useCallback(() => {
    setFile(null);
    setStep("upload");
    setError("");
    setConfirmed(false);
    if (rescanScanId) {
      // Keep scan settings and previous-file hint; user is still re-scanning the same row.
      return;
    }
    setSelectedTemplateId(null);
    setDegreeLevel("masters");
    setThesisType("monograph");
    setLanguageMode("english_only");
    setCitationStyle("APA");
    setHasAppendices(false);
    setHasAuthorProfile(false);
    setIncludeAiDetection(true);
  }, [rescanScanId]);

  const cancel = useCallback(() => {
    abortController?.abort();
    removeFile();
    setProgress({ uploaded: false, comparing: false, detecting: false, generating: false });
  }, [abortController, removeFile]);

  const startScan = useCallback(async () => {
    if (!file || !user || !confirmed) return;

    const controller = new AbortController();
    const scanStartedAt = Date.now();
    setAbortController(controller);
    setStep("scanning");
    setProgress({ uploaded: false, comparing: false, detecting: false, generating: false });

    try {
      // Client-side extraction removed: backend receives uploaded file directly.
      const text = "";
      const docxMeta = null;

      if (controller.signal.aborted) return;

      // Step 2+: Create scan record and run analysis (including template comparison)
      if (useScanApi) {
        const apiReady = await scanApi.checkHealth();
        if (!apiReady) {
          throw new Error(
            "The app could not reach the Scan API health endpoint. Check that the API window is still running (dotnet run --launch-profile http) and try again."
          );
        }
        const isRescan = Boolean(rescanScanId && rescanScanId.length > 0);

        if (!isRescan) {
          // Immediate client-side monthly limit guard (before create; rescans reuse an existing scan row).
          const scans = await scanApi.getScans(5000, 0, false);
          const now = new Date();
          const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
          const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
          const monthlyUserScans = scans.filter((s) => {
            if (String(s.userId || "").toLowerCase() !== String(user.id || "").toLowerCase()) return false;
            const createdAt = new Date(s.createdAt);
            return createdAt >= monthStart && createdAt < nextMonthStart;
          }).length;
          if (monthlyUserScans >= 5) {
            throw new ScanLimitExceededError(
              "You have reached the free limit of 5 scans for this month. New free scans will be available automatically next month."
            );
          }
        }

        let scan: { id: string };
        if (isRescan) {
          const rid = String(rescanScanId || "").trim();
          const existing = await scanApi.getScan(rid);
          if (existing) {
            scan = { id: existing.id };
          } else if (
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rid)
          ) {
            // Re-verify can fail transiently (API/network); same id is already in use for this rescan flow.
            scan = { id: rid };
          } else {
            throw new Error("This scan could not be found or you no longer have access to it.");
          }
        } else {
          scan = await scanApi.createScan({
            fileName: file.name,
            fileSize: file.size,
            degreeLevel,
            thesisType,
            languageMode,
            citationStyle,
          });
        }
        // Step 1 complete: upload/create accepted by API.
        setProgress((p) => ({ ...p, uploaded: true }));

        // Format validation: FileValidator on ScanAPI; optional Ollama rewrites errors for the report.
        setProgress((p) => ({ ...p, comparing: true }));

        const form = new FormData();
        form.append("file", file);
        form.append("scanId", scan.id);
        form.append("IsRescanYN", isRescan ? "Y" : "N");
        form.append("degreeLevel", degreeLevel);
        form.append("thesisType", thesisType);
        form.append("languageMode", languageMode);
        form.append("citationStyle", citationStyle);
        form.append("hasAppendices", String(hasAppendices));
        form.append("hasAuthorProfile", String(hasAuthorProfile));
        form.append("includeAiDetection", String(includeAiDetection));

        // Previous: await scanApi.validateChecklistWithOpenAi(form, controller.signal);
        // Previous: await scanApi.validateChecklistWithOllama(form, controller.signal);
        const checklistAnalysis = await scanApi.validateChecklist(form, controller.signal);

        if (controller.signal.aborted) return;

        const logicErrorsJson =
          typeof checklistAnalysis.logicErrorsJson === "string"
            ? checklistAnalysis.logicErrorsJson
            : typeof (checklistAnalysis as { LogicErrorsJson?: string }).LogicErrorsJson === "string"
              ? (checklistAnalysis as { LogicErrorsJson: string }).LogicErrorsJson
              : null;
        const llmErrorsJson =
          typeof checklistAnalysis.llmErrorsJson === "string"
            ? checklistAnalysis.llmErrorsJson
            : typeof (checklistAnalysis as { LlmErrorsJson?: string }).LlmErrorsJson === "string"
              ? (checklistAnalysis as { LlmErrorsJson: string }).LlmErrorsJson
              : null;

        // Checklist result is the primary validation output for format compliance.
        let analysis = {
          ...checklistAnalysis,
          fullAnalysis: {
            ...(checklistAnalysis.fullAnalysis || {}),
            include_ai_detection: includeAiDetection,
          },
        };

        // AI detection: POST /api/analysis/ai-detection (ClaudeAPILogic.AiDetectorAsync on the server).
        if (includeAiDetection) {
          setProgress((p) => ({ ...p, detecting: true }));
          try {
            const aiForm = new FormData();
            aiForm.append("file", file);
            aiForm.append("degreeLevel", degreeLevel);
            const aiRaw = await scanApi.detectAi(aiForm, controller.signal);
            const pct =
              typeof aiRaw === "number"
                ? aiRaw
                : Number(
                    (aiRaw as { totalPercentage?: number }).totalPercentage ??
                      (aiRaw as { TotalPercentage?: number }).TotalPercentage ??
                      NaN
                  );
            const pctFinite = Number.isFinite(pct) ? pct : 0;
            const risk = pctFinite < 30 ? "low" : pctFinite < 60 ? "medium" : "high";
            analysis = {
              ...analysis,
              fullAnalysis: {
                ...analysis.fullAnalysis,
                ai_detection:
                  typeof aiRaw === "number" ? { totalPercentage: aiRaw } : (aiRaw as Record<string, unknown>),
                ai_probability: Math.round(pctFinite),
                ai_risk_level: risk,
                ai_detection_status: "completed",
              },
            };
          } catch {
            analysis = {
              ...analysis,
              fullAnalysis: {
                ...analysis.fullAnalysis,
                ai_detection_status: "error",
              },
            };
          }
        } else {
          analysis = {
            ...analysis,
            fullAnalysis: {
              ...analysis.fullAnalysis,
              ai_detection_status: "skipped",
            },
          };
        }

        if (controller.signal.aborted) return;

        const totalProcessingMs = Math.max(1, Date.now() - scanStartedAt);

        // Step 4 starts before final persistence/navigation work.
        setProgress((p) => ({ ...p, generating: true }));
        await scanApi.updateScanResult(scan.id, {
          status: "completed",
          overallScore: analysis.overallScore,
          sentenceScoresJson: JSON.stringify(analysis.sentenceScores ?? []),
          wordCount: analysis.wordCount,
          paragraphCount: analysis.paragraphCount,
          processingTimeMs: totalProcessingMs,
          fullText: "",
          fullAnalysisJson: JSON.stringify(analysis.fullAnalysis ?? {}),
          riskLevel: analysis.riskLevel,
          fileName: file.name,
          fileSize: file.size,
          logicErrorsJson: logicErrorsJson ?? undefined,
          llmErrorsJson: llmErrorsJson ?? undefined,
        });

        const sentenceScores = (analysis.sentenceScores || []).map((item: any) => {
          if (Array.isArray(item)) return { sentence: item[0], score: item[1] };
          return item;
        });

        setResult({
          overallScore: analysis.overallScore,
          sentenceScores,
          scanId: scan.id,
          wordCount: analysis.wordCount,
          paragraphCount: analysis.paragraphCount,
          processingTimeMs: totalProcessingMs,
          aiProbability: getAiProbabilityPercent(analysis.fullAnalysis),
        });
        setStep("completed");
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("thesis-scans-changed"));
        }
        if (isRescan) {
          onRescanContextConsumed?.();
        }
        navigate(`/scan/${scan.id}`);
      } else {
        throw new Error("This app is configured for local ScanAPI only.");
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof ScanLimitExceededError) {
        setError(err.message);
        setStep("limit-reached");
        return;
      }
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(msg);
      setStep("error");
    }
  }, [
    file,
    user,
    navigate,
    selectedTemplateId,
    degreeLevel,
    thesisType,
    languageMode,
    citationStyle,
    hasAppendices,
    hasAuthorProfile,
    includeAiDetection,
    useScanApi,
    rescanScanId,
    onRescanContextConsumed,
    confirmed,
  ]);

  return {
    step, setStep,
    file, selectFile, removeFile,
    rescanPreviousFileMeta,
    error, setError,
    confirmed, setConfirmed,
    selectedTemplateId, setSelectedTemplateId,
    degreeLevel, setDegreeLevel,
    thesisType, setThesisType,
    languageMode, setLanguageMode,
    citationStyle, setCitationStyle,
    hasAppendices, setHasAppendices,
    hasAuthorProfile, setHasAuthorProfile,
    includeAiDetection, setIncludeAiDetection,
    progress, result,
    startScan, cancel,
  };
}
