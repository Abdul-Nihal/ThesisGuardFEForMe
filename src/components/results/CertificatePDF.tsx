import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";

interface CertificateProps {
  fileName: string;
  scanDate: string;
  score: number;
  scanId: string;
  complianceScore: number;
  includeAiDetection?: boolean;
}

const styles = StyleSheet.create({
  page: {
    padding: 0,
    fontFamily: "Helvetica",
    backgroundColor: "#FFFFFF",
  },
  border: {
    margin: 16,
    padding: 24,
    borderWidth: 3,
    borderColor: "#DC2626",
    borderRadius: 4,
    flex: 1,
  },
  innerBorder: {
    borderWidth: 1,
    borderColor: "#FCA5A5",
    padding: 20,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#DC2626",
    marginBottom: 6,
    letterSpacing: 2,
  },
  divider: {
    width: 50,
    height: 2,
    backgroundColor: "#DC2626",
    marginVertical: 10,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 3,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 11,
    color: "#6B7280",
    marginBottom: 16,
  },
  bodyText: {
    fontSize: 10,
    color: "#374151",
    textAlign: "center",
    lineHeight: 1.6,
    maxWidth: 400,
    marginBottom: 12,
  },
  docName: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
  },
  scoreBox: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 8,
    padding: 12,
    backgroundColor: "#F0FDF4",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#BBF7D0",
    gap: 10,
  },
  scoreValue: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#059669",
  },
  scoreLabel: {
    fontSize: 9,
    color: "#059669",
  },
  passedBadge: {
    backgroundColor: "#059669",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 2,
  },
  passedText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 2,
  },
  verifySection: {
    marginTop: 12,
    alignItems: "center",
  },
  verifyLabel: {
    fontSize: 8,
    color: "#9CA3AF",
    marginBottom: 2,
  },
  verifyId: {
    fontSize: 9,
    color: "#6B7280",
    fontFamily: "Courier",
  },
  dateText: {
    fontSize: 9,
    color: "#9CA3AF",
    marginTop: 10,
  },
  watermark: {
    position: "absolute",
    top: "40%",
    left: "15%",
    fontSize: 60,
    color: "#F3F4F6",
    fontWeight: "bold",
    transform: "rotate(-30deg)",
    opacity: 0.3,
  },
});

const CertificatePDF = ({ fileName, scanDate, score, scanId, complianceScore, includeAiDetection = true }: CertificateProps) => (
  <Document>
    <Page size="A4" orientation="landscape" style={styles.page}>
      <View style={styles.border}>
        <View style={styles.innerBorder}>
          {/* Watermark */}
          <Text style={styles.watermark}>AUTHENTIC</Text>

          {/* Logo */}
          <Text style={styles.logo}>THESISGUARD</Text>
          <View style={styles.divider} />

          {/* Title */}
          <Text style={styles.mainTitle}>Certificate of Authenticity</Text>
          <Text style={styles.subtitle}>
            {includeAiDetection
              ? "Template Compliance & AI Content Analysis Verification"
              : "Template Compliance Verification"}
          </Text>

          {/* Body */}
          <Text style={styles.bodyText}>
            {includeAiDetection
              ? "This certifies that the following document has been analyzed by ThesisGuard's AI detection and formatting compliance system and has been determined to be primarily human-written with full compliance to university formatting standards."
              : "This certifies that the following document has been analyzed by ThesisGuard's formatting compliance system and has been determined to be fully compliant with university formatting standards."}
          </Text>

          {/* Document name */}
          <Text style={styles.docName}>{fileName}</Text>

          {/* Score */}
          <View style={{ flexDirection: "row", gap: 12, marginVertical: 8 }}>
            <View style={[styles.scoreBox, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}>
              <View>
                <Text style={[styles.scoreValue, { color: "#2563EB" }]}>{complianceScore}/100</Text>
                <Text style={[styles.scoreLabel, { color: "#2563EB" }]}>Compliance</Text>
              </View>
              <View style={styles.passedBadge}>
                <Text style={styles.passedText}>PASSED</Text>
              </View>
            </View>
            {includeAiDetection && (
              <View style={styles.scoreBox}>
                <View>
                  <Text style={styles.scoreValue}>{Math.round(score)}%</Text>
                  <Text style={styles.scoreLabel}>AI Score</Text>
                </View>
                <View style={styles.passedBadge}>
                  <Text style={styles.passedText}>PASSED</Text>
                </View>
              </View>
            )}
          </View>

          {/* Selected Services */}
          <Text style={{ fontSize: 8, color: "#6B7280", marginTop: 4 }}>
            Services verified: Template Compliance{includeAiDetection ? " + AI Probability Analysis" : ""}
          </Text>

          <View style={styles.verifySection}>
            <Text style={styles.verifyLabel}>Verification ID</Text>
            <Text style={styles.verifyId}>TG-{scanId.slice(0, 8).toUpperCase()}</Text>
          </View>

          <Text style={styles.dateText}>
            Issued on {scanDate}
          </Text>
          <Text style={{ fontSize: 8, color: "#6B7280", marginTop: 4 }}>
            Powered by The Center for AI and Digital Innovation at UAEU
          </Text>
          <View style={{ width: 36, height: 1, backgroundColor: "#E5E7EB", marginVertical: 6 }} />
          <Text style={{ fontSize: 6, color: "#B0B0B0", textAlign: "center", maxWidth: 420, lineHeight: 1.4 }}>
            Disclaimer: This certificate is generated automatically by ThesisGuard and is intended for informational purposes only. The Center for AI and Digital Innovation at UAEU does not guarantee the accuracy of the analysis and bears no responsibility for decisions made based on this certificate.
          </Text>
        </View>
      </View>
    </Page>
  </Document>
);

export default CertificatePDF;
