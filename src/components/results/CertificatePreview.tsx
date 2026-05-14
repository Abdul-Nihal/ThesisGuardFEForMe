import { ShieldCheck, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PDFDownloadLink } from "@react-pdf/renderer";
import CertificatePDF from "@/components/results/CertificatePDF";

interface Props {
  fileName: string;
  scanDate: string;
  score: number;
  scanId: string;
  complianceScore: number;
  includeAiDetection?: boolean;
}

const CertificatePreview = ({ fileName, scanDate, score, scanId, complianceScore, includeAiDetection = true }: Props) => {
  const verificationId = scanId.substring(0, 8).toUpperCase();

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="bg-gradient-primary p-6 text-center">
        <ShieldCheck className="h-10 w-10 text-primary-foreground mx-auto mb-2" />
        <h3 className="font-display text-lg font-bold text-primary-foreground">
          Authenticity Certificate
        </h3>
        <p className="text-primary-foreground/70 text-xs mt-1">
          Present this certificate as proof of authenticity
        </p>
      </div>

      <div className="p-6 space-y-4">
        {/* Certificate preview */}
        <div className="bg-muted/30 rounded-xl border border-dashed border-border p-6 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Document</span>
            <span className="font-medium text-foreground truncate ml-4 text-right">{fileName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Compliance</span>
            <span className="font-medium text-primary">{complianceScore}/100</span>
          </div>
          {includeAiDetection && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">AI Score</span>
              <span className="font-medium text-success">{score}%</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Services</span>
            <span className="font-medium text-foreground text-right text-xs">
              Compliance{includeAiDetection ? " + AI Analysis" : " only"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Verification ID</span>
            <span className="font-mono text-xs font-bold text-foreground">{verificationId}</span>
          </div>
        </div>

        <PDFDownloadLink
          document={
            <CertificatePDF
              fileName={fileName}
              scanDate={scanDate}
              score={score}
              scanId={scanId}
              complianceScore={complianceScore}
              includeAiDetection={includeAiDetection}
            />
          }
          fileName={`ThesisGuard_Certificate_${fileName.replace(/\.[^/.]+$/, "")}.pdf`}
        >
          {({ loading: certLoading }) => (
            <Button
              className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90"
              disabled={certLoading}
            >
              {certLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              {certLoading ? "Generating…" : "Download Certificate"}
            </Button>
          )}
        </PDFDownloadLink>
      </div>
    </div>
  );
};

export default CertificatePreview;
