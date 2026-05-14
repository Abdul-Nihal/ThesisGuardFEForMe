import { useEffect, useState } from "react";
import { useScanDocument, DegreeLevel, ThesisType, LanguageMode, CitationStyle } from "@/hooks/use-scan-document";
import { scanApi } from "@/integrations/scanApi/client";
import UploadDropZone from "@/components/scan/UploadDropZone";
import FileSelectedCard from "@/components/scan/FileSelectedCard";
import ScanningProgress from "@/components/scan/ScanningProgress";
import ScanError from "@/components/scan/ScanError";
import ScanResults from "@/components/scan/ScanResults";
import LimitReachedOverlay from "@/components/scan/LimitReachedOverlay";
import { FileCheck, FileText, Info, Loader2, BookOpen, Globe, Quote, FolderOpen, UserCircle, ShieldAlert, CheckSquare, Brain, X } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const u = ["B", "KB", "MB", "GB"];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n < 10 && i > 0 ? n.toFixed(1) : Math.round(n)} ${u[i]}`;
}

interface Template {
  id: string;
  name: string;
  category: string;
  description: string | null;
}

interface ScanPageProps {
  /** Opens Subscription (or equivalent) when the user taps subscribe from the scan limit overlay. */
  onSubscribe?: () => void;
  /** When set, uploading and running analysis updates this scan row (no new scan record). */
  rescanScanId?: string | null;
  /** Called after a successful rescan so the dashboard can clear rescan context. */
  onRescanContextConsumed?: () => void;
}

const ScanPage = ({ onSubscribe, rescanScanId = null, onRescanContextConsumed }: ScanPageProps) => {
  const {
    step, file, selectFile, removeFile, error, confirmed, setConfirmed,
    selectedTemplateId, setSelectedTemplateId,
    degreeLevel, setDegreeLevel,
    thesisType, setThesisType,
    languageMode, setLanguageMode,
    citationStyle, setCitationStyle,
    hasAppendices, setHasAppendices,
    hasAuthorProfile, setHasAuthorProfile,
    includeAiDetection, setIncludeAiDetection,
    progress, result, startScan, cancel,
    rescanPreviousFileMeta,
  } = useScanDocument({
    rescanScanId: rescanScanId ?? undefined,
    onRescanContextConsumed,
  });

  const [templates, setTemplates] = useState<Template[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const data = await scanApi.getTemplates();
        setTemplates(
          data
            .filter((t) => t.is_active)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((t) => ({ id: t.id, name: t.name, category: t.category, description: t.description }))
        );
      } catch {
        setTemplates([]);
      }
      setLoadingTemplates(false);
    };
    fetchTemplates();
  }, []);

  const handleNewScan = () => removeFile();
  const handleRetry = () => file ? startScan() : removeFile();

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold text-foreground">New Scan</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Upload your thesis document for AI detection and compliance analysis
        </p>
      </div>

      {rescanScanId ? (
        <Alert className="mb-4 border-primary/30 bg-primary/5">
          <AlertDescription className="text-sm text-foreground">
            You are re-scanning an existing document. The same scan record will be updated and this run will be
            recorded in your scanning history.
          </AlertDescription>
        </Alert>
      ) : null}

      {step === "upload" && (
        <div className="space-y-5">
          {/* Analysis Services Selection */}
          <div className="bg-card rounded-2xl border border-border p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold text-foreground flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-primary" />
              Analysis Services
            </h3>
            <p className="text-xs text-muted-foreground">
              Select which analysis services to run on your document.
            </p>

            {/* Compliance — always on */}
            <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <Checkbox checked disabled className="mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-medium text-foreground">Template Compliance Check</Label>
                  <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">Required</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Validates your document structure, formatting, and layout against UAEU thesis standards.
                </p>
              </div>
            </div>

            {/* AI Detection — optional */}
            <div className={`flex items-start gap-3 rounded-xl border p-4 transition-colors ${
              includeAiDetection 
                ? "border-primary/30 bg-primary/5" 
                : "border-border bg-muted/30"
            }`}>
              <Checkbox
                id="include-ai-detection"
                checked={includeAiDetection}
                onCheckedChange={(c) => setIncludeAiDetection(c === true)}
                className="mt-0.5"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Label htmlFor="include-ai-detection" className="text-sm font-medium text-foreground cursor-pointer">
                    AI Probability Analysis
                  </Label>
                  <Badge variant="outline" className="text-[10px]">Optional</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Analyzes sentences for AI-generated content probability using an AI language model. Document text will be sent to an external AI service.
                </p>
              </div>
              <Brain className={`h-5 w-5 shrink-0 mt-0.5 ${includeAiDetection ? "text-primary" : "text-muted-foreground"}`} />
            </div>
          </div>

          {/* Document Settings */}
          <div className="bg-card rounded-2xl border border-border p-5 space-y-5">
            <h3 className="font-display text-sm font-semibold text-foreground flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Document Settings
            </h3>

            {/* Degree Level */}
            <div>
              <Label className="text-xs text-muted-foreground mb-2 block">Degree Level</Label>
              <RadioGroup
                value={degreeLevel}
                onValueChange={(v) => setDegreeLevel(v as DegreeLevel)}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="masters" id="deg-masters" />
                  <Label htmlFor="deg-masters" className="text-sm cursor-pointer">Master's Thesis</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="phd" id="deg-phd" />
                  <Label htmlFor="deg-phd" className="text-sm cursor-pointer">PhD Dissertation</Label>
                </div>
              </RadioGroup>
            </div>

            {/* Thesis Type */}
            <div>
              <Label className="text-xs text-muted-foreground mb-2 block">Thesis Type</Label>
              <RadioGroup
                value={thesisType}
                onValueChange={(v) => setThesisType(v as ThesisType)}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="monograph" id="tt-mono" />
                  <Label htmlFor="tt-mono" className="text-sm cursor-pointer">Monograph</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="article_based" id="tt-article" />
                  <Label htmlFor="tt-article" className="text-sm cursor-pointer">Article-Based</Label>
                </div>
              </RadioGroup>
            </div>

            {/* Language & Citation in a row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                  <Globe className="h-3 w-3" /> Language Mode
                </Label>
                <Select value={languageMode} onValueChange={(v) => setLanguageMode(v as LanguageMode)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="english_only">English Only</SelectItem>
                    <SelectItem value="bilingual_english_arabic">Bilingual (EN/AR)</SelectItem>
                    <SelectItem value="arabic_primary">Arabic Primary</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                  <Quote className="h-3 w-3" /> Citation Style
                </Label>
                <Select value={citationStyle} onValueChange={(v) => setCitationStyle(v as CitationStyle)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APA">APA</SelectItem>
                    <SelectItem value="IEEE">IEEE</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Optional toggles */}
            <div className="flex flex-col sm:flex-row gap-4 pt-1">
              <div className="flex items-center gap-2">
                <Switch
                  id="has-appendices"
                  checked={hasAppendices}
                  onCheckedChange={setHasAppendices}
                />
                <Label htmlFor="has-appendices" className="text-sm cursor-pointer flex items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                  Has Appendices
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="has-author-profile"
                  checked={hasAuthorProfile}
                  onCheckedChange={setHasAuthorProfile}
                />
                <Label htmlFor="has-author-profile" className="text-sm cursor-pointer flex items-center gap-1.5">
                  <UserCircle className="h-3.5 w-3.5 text-muted-foreground" />
                  Has Author Profile
                </Label>
              </div>
            </div>
          </div>

          {/* Template Selection (optional) */}
          <div className="bg-card rounded-2xl border border-border p-5">
            <div className="flex items-center gap-2 mb-3">
              <FileCheck className="h-4 w-4 text-primary" />
              <h3 className="font-display text-sm font-semibold text-foreground">
                Template <span className="text-muted-foreground font-normal">(optional)</span>
              </h3>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Optionally select a template for additional formatting comparison.
            </p>
            {loadingTemplates ? (
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading templates...
              </div>
            ) : templates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No templates available.</p>
            ) : (
              <Select
                value={selectedTemplateId || ""}
                onValueChange={(value) => setSelectedTemplateId(value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a template..." />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      <span>{t.name}</span>
                      <Badge variant="outline" className="ml-2 text-[10px]">{t.category}</Badge>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {(() => {
              const selected = templates.find((t) => t.id === selectedTemplateId);
              if (!selected) return null;
              return (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-primary/5 border border-primary/20 p-3">
                  <Info className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{selected.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{selected.description || "No description."}</p>
                  </div>
                </div>
              );
            })()}
          </div>

          {rescanScanId ? (
            <div className="bg-card rounded-2xl border border-border p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-primary" />
                <h3 className="font-display text-sm font-semibold text-foreground">Document for re-scan</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Use the file from your last scan again, or upload a new or updated document in the same way as a new scan.
              </p>
              {rescanPreviousFileMeta ? (
                <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">Previous file on this scan</p>
                      <p className="text-sm font-medium text-foreground truncate" title={rescanPreviousFileMeta.fileName}>
                        {rescanPreviousFileMeta.fileName}
                      </p>
                      {formatFileSize(rescanPreviousFileMeta.fileSize) ? (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatFileSize(rescanPreviousFileMeta.fileSize)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    For security, your browser cannot attach the previous file automatically. Choose the same file from your device to re-run analysis on it.
                  </p>
                </div>
              ) : null}
              <div className="relative space-y-2">
                <p className="text-xs font-medium text-muted-foreground text-center">
                  {rescanPreviousFileMeta ? "Or upload a file (new version or different document)" : "Upload your document"}
                </p>
                <UploadDropZone onFileSelect={selectFile} />
              </div>
              {file && step === "upload" ? (
                <div className="space-y-3 pt-1">
                  <div className="rounded-xl border border-border bg-muted/20 p-4 flex items-center gap-3">
                    <div className="h-11 w-11 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground">Document for this run</p>
                      <p className="text-sm font-medium text-foreground truncate" title={file.name}>
                        {file.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={removeFile}
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                      aria-label="Remove selected file"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="confirm-own-work-rescan"
                      checked={confirmed}
                      onCheckedChange={(c) => setConfirmed(c === true)}
                      className="mt-0.5"
                    />
                    <label htmlFor="confirm-own-work-rescan" className="text-sm text-muted-foreground cursor-pointer leading-snug">
                      I confirm this is my own academic work
                    </label>
                  </div>
                </div>
              ) : null}
              <Button
                type="button"
                size="lg"
                onClick={() => startScan()}
                disabled={!file || !confirmed}
                className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow text-base disabled:opacity-50 disabled:shadow-none"
              >
                Proceed to re-scan
              </Button>
            </div>
          ) : (
            <UploadDropZone onFileSelect={selectFile} />
          )}

          {/* Privacy Notice — shown when AI detection is enabled */}
          {includeAiDetection && (
            <div className="bg-muted/50 rounded-2xl border border-border p-5">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <h4 className="font-display text-sm font-semibold text-foreground">Privacy & Data Processing Notice</h4>
                  <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside leading-relaxed">
                    <li>Your document text is extracted locally in your browser.</li>
                    <li>Extracted text is sent to an <strong className="text-foreground">AI language model</strong> (Google Gemini) hosted on a secure server for AI-content detection analysis.</li>
                    <li>The document text is <strong className="text-foreground">not stored</strong> by the AI model provider and is used solely for generating your scan results.</li>
                    <li>Scan results and metadata are stored securely in your account for your reference.</li>
                    <li>We do <strong className="text-foreground">not</strong> use your documents for AI model training.</li>
                  </ul>
                  <p className="text-xs text-muted-foreground">
                    Questions? Contact us at{" "}
                    <a href="mailto:AIDI@uaeu.ac.ae" className="text-primary hover:underline">AIDI@uaeu.ac.ae</a>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {step === "file-selected" && file && (
        <FileSelectedCard
          file={file}
          confirmed={confirmed}
          templateSelected={true}
          onConfirmChange={setConfirmed}
          onRemove={removeFile}
          onScan={startScan}
        />
      )}

      {step === "scanning" && <ScanningProgress progress={progress} onCancel={cancel} />}
      {step === "limit-reached" && (
        <LimitReachedOverlay
          onUpgrade={() => onSubscribe?.()}
          onDismiss={removeFile}
        />
      )}
      {step === "error" && <ScanError error={error} onRetry={handleRetry} onBack={removeFile} />}
      {step === "completed" && result && file && (
        <ScanResults result={result} fileName={file.name} onNewScan={handleNewScan} />
      )}
    </div>
  );
};

export default ScanPage;
