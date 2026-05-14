import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import JSZip from "https://esm.sh/jszip@3.10.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ══════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════

interface RuleResult {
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

interface StageViolation {
  rule_id: string;
  severity: "ERROR" | "WARNING";
  location: string;
  issue: string;
  recommendation: string;
  exact_quote?: string;
  confidence: "high" | "medium" | "low";
}

interface ScanSettings {
  degree_level: string;
  thesis_type: string;
  language_mode: string;
  citation_style: string;
  has_appendices: boolean;
  has_author_profile: boolean;
}

interface ReferenceLists {
  colleges: string[];
  departments: string[];
  deans: string[];
  religious_phrases: string[];
  declaration_template: string;
}

interface TemplateStyle {
  name: string;
  styleId: string;
  fontSize?: number;
  bold?: boolean;
  fontFamily?: string;
  alignment?: string;
  lineSpacing?: number;
  spaceAfter?: number;
  spaceBefore?: number;
}

interface TemplatePageLayout {
  pageWidth?: number;   // cm
  pageHeight?: number;  // cm
  marginLeft?: number;  // cm
  marginRight?: number; // cm
  marginTop?: number;   // cm
  marginBottom?: number;// cm
}

interface TemplateHeading {
  text: string;
  level: number;
  styleName?: string;
}

interface TemplateData {
  id: string;
  name: string;
  category: string;
  file_url: string;
  templateText: string;
  templateSections: string[];
  templateHeadings: string[];
  parsedHeadings: TemplateHeading[];
  styles: TemplateStyle[];
  pageLayout: TemplatePageLayout;
}

// ══════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════

function r(id: string, severity: "ERROR"|"WARNING"|"INFO", status: "PASS"|"FAIL"|"NEEDS_REVIEW",
  title: string, what_to_check: string, evidence: string[], location: string[], recommendation: string): RuleResult {
  return { rule_id: id, severity, status, title, what_to_check, evidence, location, recommendation };
}

function extractSectionText(fullText: string, startPattern: RegExp, endPatterns: RegExp[]): string {
  const lines = fullText.split('\n');
  let startIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (startPattern.test(lines[i].trim())) { startIdx = i + 1; break; }
  }
  if (startIdx === -1) return '';
  let endIdx = lines.length;
  for (let i = startIdx; i < lines.length; i++) {
    if (endPatterns.some(p => p.test(lines[i].trim()))) { endIdx = i; break; }
  }
  return lines.slice(startIdx, endIdx).join('\n').trim();
}

function extractHeadingsFromText(fullText: string): any[] {
  const lines = fullText.split("\n").map((l) => l.trim()).filter((l) => l.length >= 3 && l.length <= 120);
  const headingPatterns = [
    /declaration/i, /advisory\s*committee/i, /approval/i,
    /^abstract$/i, /acknowledg/i, /dedication/i,
    /table\s*of\s*contents/i, /list\s*of\s*tables/i, /list\s*of\s*figures/i,
    /^references$/i, /^bibliography$/i, /^chapter\s+\d+/i,
  ];
  return lines
    .filter((line) => headingPatterns.some((p) => p.test(line)))
    .slice(0, 80)
    .map((text, index) => ({ text, index, level: /^chapter\s+\d+/i.test(text) ? 1 : 2 }));
}

function sanitizeIssueText(raw: string): string {
  return raw.replace(/^Missing:\s*/i, "").replace(/^Out of order:\s*/i, "").replace(/^Duplicates:\s*/i, "").trim();
}

function normalizeTextForMatch(value: string): string {
  return (value || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function normalizeRuleId(ruleId: string): string {
  return (ruleId || "").replace(/-AI$/i, "").trim();
}

function isEvidenceBackedViolation(rule: RuleResult): boolean {
  if (rule.status !== "FAIL") return true;
  const evidence = (rule.evidence || []).map((e) => (e || "").trim()).filter(Boolean);
  if (evidence.length === 0) return false;

  const nonActionable = /\b(could not determine|cannot verify|verify|might|may|possible|risk|check manually|appears to)\b/i;
  const hasActionableEvidence = evidence.some((item) => {
    if (nonActionable.test(item)) return false;
    return /\d|"[^"]{4,}"|'[^']{4,}'|\b(found|missing|not found|detected|without)\b/i.test(item);
  });

  return hasActionableEvidence;
}

function toComplianceIssues(ruleResults: RuleResult[]): ComplianceIssue[] {
  const seen = new Set<string>();
  return ruleResults
    .filter((r) => r.status === "FAIL" && (r.severity === "ERROR" || r.severity === "WARNING"))
    .map((r) => {
      const issueText = sanitizeIssueText(r.evidence?.find((e) => e && !/no\s+/i.test(e)) || r.title);
      const locationText = Array.isArray(r.location) && r.location.length > 0 ? r.location.join(" / ") : "Section unspecified";
      return {
        rule_id: r.rule_id,
        severity: r.severity,
        location: locationText,
        issue: issueText || r.title,
        recommendation: r.recommendation || "Revise according to the rule requirement.",
      } as ComplianceIssue;
    })
    .filter((issue) => {
      const key = `${issue.rule_id}|${issue.location}|${issue.issue}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return issue.issue.length > 0;
    });
}

// Extract abbreviations used in body text
function findAbbreviationsInText(text: string): string[] {
  const abbrs = new Set<string>();
  // Match 2+ uppercase letter sequences that look like abbreviations
  const regex = /\b([A-Z][A-Z0-9]{1,10})\b/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    const abbr = m[1];
    // Exclude common non-abbreviations
    if (abbr.length >= 2 && !["THE", "AND", "FOR", "NOT", "BUT", "ARE", "WAS", "HAS", "HAD", "HIS", "HER", "ITS",
      "WHO", "HOW", "ALL", "CAN", "MAY", "DID", "GET", "LET", "SAY", "SHE", "TOO", "USE",
      "CHAPTER", "TABLE", "FIGURE", "PAGE", "SECTION", "PART", "ITEM", "NOTE", "LIST",
      "TITLE", "ABSTRACT", "ACKNOWLEDGMENT", "DEDICATION", "DECLARATION", "APPROVAL",
      "REFERENCES", "BIBLIOGRAPHY", "APPENDIX", "INDEX", "CONTENTS", "UNIVERSITY",
      "EMIRATES", "UNITED", "ARAB", "COLLEGE", "DEPARTMENT"].includes(abbr)) {
      abbrs.add(abbr);
    }
  }
  return [...abbrs];
}

// ══════════════════════════════════════════════════════
// GROUP 1 — PAGE LAYOUT (6 rules)
// ══════════════════════════════════════════════════════

function runPageLayoutRules(sections: any[], docxMeta: any): RuleResult[] {
  const results: RuleResult[] = [];
  const s0 = sections?.[0];

  // R-LAY-001: A4 page size
  if (s0 && s0.pageWidth && s0.pageHeight) {
    const isA4 = Math.abs(s0.pageWidth - 21.0) <= 0.3 && Math.abs(s0.pageHeight - 29.7) <= 0.3;
    if (!isA4) {
      results.push(r("R-LAY-001", "ERROR", "FAIL",
        "Document page size must be A4 (21 × 29.7 cm)", "Page dimensions",
        [`Page size: ${s0.pageWidth}×${s0.pageHeight}cm (expected 21×29.7cm)`],
        ["Document layout"], "Change page size to A4 (21 × 29.7 cm)."));
    }
  }

  // R-LAY-002: Margins
  if (s0 && s0.marginLeft !== undefined) {
    const marginIssues: string[] = [];
    const checks = [
      { l: "Left", v: s0.marginLeft, e: 2.3 }, { l: "Right", v: s0.marginRight, e: 2.3 },
      { l: "Top", v: s0.marginTop, e: 2.3 }, { l: "Bottom", v: s0.marginBottom, e: 2.5 },
    ];
    checks.forEach(c => { if (Math.abs(c.v - c.e) > 0.1) marginIssues.push(`${c.l} margin: ${c.v}cm (expected ${c.e}cm)`); });
    if (marginIssues.length > 0) {
      results.push(r("R-LAY-002", "ERROR", "FAIL",
        "Margins must follow template specifications", "L=R=T=2.3cm, B=2.5cm",
        marginIssues, ["Document layout"], "Adjust margins to L=R=T=2.3cm, B=2.5cm."));
    }
  }

  // R-LAY-003: Page numbers only in footer
  if (docxMeta?.headerHasPageNumber) {
    results.push(r("R-LAY-003", "ERROR", "FAIL",
      "Page numbers must appear only in the footer", "No page numbers in headers",
      ["Page number detected in header — must only appear in footer"],
      ["Header/Footer"], "Move page numbers from header to footer only."));
  }

  // R-LAY-004: Title page must not display page numbers
  const hasTitlePgSuppression = sections.some((s: any) => s.titlePg);
  if (!hasTitlePgSuppression && sections.length > 0) {
    results.push(r("R-LAY-004", "WARNING", "FAIL",
      "Title page must not display page numbers", "Title page suppression",
      ["No title page header/footer suppression detected — title page may show page number"],
      ["Title page"], "Use 'Different First Page' option to hide page number on title page."));
  }

  // R-LAY-005: Landscape pages
  const landscapeSections = sections.filter((s: any) => s.orientation === "landscape");
  if (landscapeSections.length > 0) {
    results.push(r("R-LAY-005", "WARNING", "FAIL",
      "Avoid landscape pages unless absolutely necessary", "Landscape orientation usage",
      [`${landscapeSections.length} section(s) use landscape orientation`],
      ["Sections: " + landscapeSections.map((s: any) => s.index).join(", ")],
      "Avoid landscape pages unless tables/figures absolutely require it."));
  }

  // R-LAY-006 intentionally omitted unless explicit table rotation evidence is available

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 2 — TITLE PAGE (5 rules)
// ══════════════════════════════════════════════════════

function runTitlePageRules(text: string, settings: ScanSettings): RuleResult[] {
  const results: RuleResult[] = [];
  const titleArea = text.substring(0, 3000); // First ~3000 chars is the title area

  // R-TITLE-001: University name appears exactly once
  const uniMatches = text.match(/United\s+Arab\s+Emirates\s+University/gi) || [];
  if (uniMatches.length === 0) {
    results.push(r("R-TITLE-001", "ERROR", "FAIL",
      "University name must appear exactly once", "Exact university name on title page",
      ["'United Arab Emirates University' not found in document"],
      ["Title page"], "Add 'United Arab Emirates University' to the title page."));
  } else if (uniMatches.length > 1) {
    results.push(r("R-TITLE-001", "WARNING", "FAIL",
      "University name must appear exactly once", "University name count",
      [`University name appears ${uniMatches.length} times (expected exactly 1 on title page)`],
      ["Title page / Throughout document"],
      "Ensure 'United Arab Emirates University' appears only once on the title page."));
  }

  // R-TITLE-002: Department name removal
  const deptPattern = /department\s+of\s+\w+/gi;
  const deptMatches = titleArea.match(deptPattern);
  if (deptMatches && deptMatches.length > 0) {
    results.push(r("R-TITLE-002", "WARNING", "FAIL",
      "Department name must be removed if template requires it", "Department name on title page",
      [`Found department name on title page: "${deptMatches[0]}"`],
      ["Title page"],
      "Remove the department name from the title page if the template does not require it."));
  }

  // R-TITLE-003: Student name validation - check if name exists
  const namePatterns = [/submitted\s+by[:\s]+([^\n]+)/i, /by[:\s]+([^\n]+)/i, /student[:\s]+([^\n]+)/i];
  let studentName = "";
  for (const p of namePatterns) {
    const m = titleArea.match(p);
    if (m) { studentName = m[1].trim(); break; }
  }
  if (!studentName || studentName.length < 3) {
    results.push(r("R-TITLE-003", "ERROR", "FAIL",
      "Student name must match the official transcript exactly", "Student name presence",
      ["Could not identify student name on title page"],
      ["Title page"], "Ensure the student name appears clearly on the title page and matches the official transcript."));
  }

  // R-TITLE-004: Dissertation identifier line
  const doc = settings.degree_level === "phd" || settings.degree_level === "doctorate";
  const idPatterns = doc
    ? [/DOCTORATE\s+DISSERTATION\s+NO\.\s*/i, /doctoral\s+dissertation/i, /Ph\.?D\.?\s+dissertation/i]
    : [/MASTER.*THESIS\s+NO\.\s*/i, /master.*thesis/i, /M\.?S\.?c?\.?\s+thesis/i];
  const hasIdLine = idPatterns.some(p => p.test(titleArea));
  if (!hasIdLine) {
    results.push(r("R-TITLE-004", "ERROR", "FAIL",
      "Dissertation identifier line must exist", "Dissertation/thesis identifier line",
      [`No ${doc ? "doctoral dissertation" : "master's thesis"} identifier line found on title page`],
      ["Title page"], `Add the mandatory ${doc ? "doctorate dissertation" : "master's thesis"} identifier line.`));
  }

  // R-TITLE-005: Title Case capitalization
  // Extract what looks like the main title (first substantial text in title area)
  const titleLines = titleArea.split('\n').filter(l => l.trim().length > 10 && l.trim().length < 200);
  if (titleLines.length > 0) {
    // Find the longest line that looks like a title
    const potentialTitle = titleLines.reduce((a, b) => a.length > b.length ? a : b).trim();
    // Check if it's ALL CAPS (common in theses, but should be Title Case)
    const words = potentialTitle.split(/\s+/).filter(w => w.length > 3);
    const allCapsWords = words.filter(w => w === w.toUpperCase());
    const allLowerWords = words.filter(w => w === w.toLowerCase());
    if (words.length > 3 && (allCapsWords.length === words.length || allLowerWords.length > words.length * 0.7)) {
      results.push(r("R-TITLE-005", "ERROR", "FAIL",
        "Title must follow Title Case capitalization", "Title capitalization style",
        [`Title appears to use ${allCapsWords.length === words.length ? "ALL CAPS" : "mostly lowercase"} instead of Title Case`],
        ["Title page"], "Convert the dissertation title to Title Case (capitalize first letter of major words)."));
    }
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 3 — HEADINGS (5 rules)
// ══════════════════════════════════════════════════════

function runHeadingRules(headings: any[], styles: any[], actualSizes: any, tocEntries: string[]): RuleResult[] {
  const results: RuleResult[] = [];

  // R-H-001: Heading 1 must be 15pt bold
  const h1Size = actualSizes?.["Heading1"] || styles?.find((s: any) => /^Heading\s*1$/i.test(s.name))?.fontSize;
  const h1Style = styles?.find((s: any) => /^Heading\s*1$/i.test(s.name));
  const h1Issues: string[] = [];
  if (h1Size && Math.abs(h1Size - 15) > 0.5) h1Issues.push(`Heading 1 size: ${h1Size}pt (expected 15pt)`);
  if (h1Style && !h1Style.bold) h1Issues.push("Heading 1 is not bold");
  if (h1Issues.length > 0) {
    results.push(r("R-H-001", "ERROR", "FAIL",
      "Heading 1 must be 15 pt bold", "H1 font size and weight",
      h1Issues, ["Heading styles"], "Set Heading 1 to 15pt bold."));
  }

  // R-H-002: Heading 2 must be 13pt bold
  const h2Style = styles?.find((s: any) => /^Heading\s*2$/i.test(s.name));
  const h2Size = actualSizes?.["Heading2"] || h2Style?.fontSize;
  const h2Issues: string[] = [];
  if (h2Size && Math.abs(h2Size - 13) > 0.5) h2Issues.push(`Heading 2 size: ${h2Size}pt (expected 13pt)`);
  if (h2Style && !h2Style.bold) h2Issues.push("Heading 2 is not bold");
  if (h2Issues.length > 0) {
    results.push(r("R-H-002", "ERROR", "FAIL",
      "Heading 2 must be 13 pt bold", "H2 font size and weight",
      h2Issues, ["Heading styles"], "Set Heading 2 to 13pt bold."));
  }

  // R-H-003: Heading numbering must be sequential
  const numbered = headings.filter((h: any) => /^\d/.test(h.text));
  const nums = numbered.map((h: any) => h.text.match(/^[\d.]+/)?.[0] || "");
  const seenNums = new Set<string>();
  const dupNums: string[] = [];
  const gapNums: string[] = [];
  nums.forEach((n, i) => {
    if (seenNums.has(n)) dupNums.push(n);
    seenNums.add(n);
  });

  // Check for gaps in chapter numbering
  const chapterNums = numbered.filter((h: any) => h.level === 1).map((h: any) => {
    const m = h.text.match(/^(\d+)/);
    return m ? parseInt(m[1]) : 0;
  }).filter(n => n > 0);
  for (let i = 1; i < chapterNums.length; i++) {
    if (chapterNums[i] - chapterNums[i-1] > 1) {
      gapNums.push(`Gap between Chapter ${chapterNums[i-1]} and ${chapterNums[i]}`);
    }
  }

  if (dupNums.length > 0 || gapNums.length > 0) {
    results.push(r("R-H-003", "ERROR", "FAIL",
      "Heading numbering must be sequential", "No duplicate or gapped heading numbers",
      [...(dupNums.length ? [`Duplicate heading numbers: ${dupNums.join(", ")}`] : []),
       ...gapNums],
      ["Chapters"], "Fix heading numbering to be sequential without duplicates or gaps."));
  }

  // R-H-004: All headings must appear in TOC
  if (tocEntries && tocEntries.length > 0 && headings.length > 0) {
    const tocTexts = tocEntries.map((t: string) => t.replace(/[\d.\s…]+$/g, '').trim().toLowerCase());
    const missingFromToc: string[] = [];
    for (const h of headings) {
      const hText = h.text.trim().toLowerCase();
      // Check if heading text appears in any TOC entry
      const found = tocTexts.some((t: string) => t.includes(hText) || hText.includes(t));
      if (!found && hText.length > 3) {
        missingFromToc.push(h.text);
      }
    }
    if (missingFromToc.length > 0) {
      results.push(r("R-H-004", "ERROR", "FAIL",
        "All headings must appear in Table of Contents", "TOC-heading cross-check",
        [`${missingFromToc.length} heading(s) not found in TOC: ${missingFromToc.slice(0, 5).join("; ")}`],
        ["Table of Contents"],
        "Update the Table of Contents to include all headings. Regenerate TOC in Word."));
    }
  } else if (tocEntries && tocEntries.length === 0) {
    results.push(r("R-H-004", "ERROR", "FAIL",
      "All headings must appear in Table of Contents", "TOC presence",
      ["No Table of Contents entries detected"],
      ["Table of Contents"],
      "Generate a Table of Contents that includes all document headings."));
  }

  // R-H-005: Heading levels must not be skipped
  const levelSkips: string[] = [];
  for (let i = 1; i < headings.length; i++) {
    const prevLevel = headings[i-1].level;
    const currLevel = headings[i].level;
    if (currLevel > prevLevel + 1) {
      levelSkips.push(`"${headings[i].text}" is H${currLevel} after H${prevLevel} "${headings[i-1].text}" — skipped level(s)`);
    }
  }
  if (levelSkips.length > 0) {
    results.push(r("R-H-005", "ERROR", "FAIL",
      "Heading levels must not be skipped", "No jumping from H1 to H3 without H2",
      levelSkips.slice(0, 5),
      ["Throughout document"],
      "Ensure heading levels are sequential (H1→H2→H3, not H1→H3)."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 4 — PARAGRAPH FORMAT (5 rules)
// ══════════════════════════════════════════════════════

function runParagraphRules(styles: any[], text: string, paragraphSpacings: any[]): RuleResult[] {
  const results: RuleResult[] = [];
  const normalStyle = styles?.find((s: any) => s.name === "Normal" || s.styleId === "Normal");

  // R-PARA-001: 1.5 line spacing (18pt)
  const ls = normalStyle?.lineSpacing;
  const badSpacingParas = (paragraphSpacings || []).filter((p: any) =>
    p.lineSpacing && Math.abs(p.lineSpacing - 18) >= 1 && p.styleId !== "TOC1" && p.styleId !== "TOC2"
  );
  if (ls !== undefined && Math.abs(ls - 18) >= 1) {
    results.push(r("R-PARA-001", "ERROR", "FAIL",
      "Paragraph spacing must be 1.5 line spacing", "Body text line spacing",
      [`Normal style line spacing: ${ls}pt (expected 18pt / 1.5 spacing)`],
      ["Body text"], "Set line spacing to 1.5 (18pt)."));
  } else if (badSpacingParas.length > 0) {
    results.push(r("R-PARA-001", "WARNING", "FAIL",
      "Paragraph spacing must be 1.5 line spacing", "Paragraph-level overrides",
      [`${badSpacingParas.length} paragraph(s) override line spacing away from 1.5. Example: "${badSpacingParas[0].text.substring(0, 60)}…" uses ${badSpacingParas[0].lineSpacing}pt`],
      ["Body text"], "Remove paragraph-level line spacing overrides. Use 1.5 spacing consistently."));
  }

  // R-PARA-002: Paragraph spacing after must be 8pt
  const spaceAfter = normalStyle?.spaceAfter;
  if (spaceAfter !== undefined && Math.abs(spaceAfter - 8) > 1) {
    results.push(r("R-PARA-002", "ERROR", "FAIL",
      "Paragraph spacing after must be 8 pt", "Space after paragraph",
      [`Space after: ${spaceAfter}pt (expected 8pt)`],
      ["Body text"], "Set paragraph spacing after to 8pt."));
  }

  // R-PARA-003: Extra blank lines (lowered threshold to 1)
  const blankParas = text.match(/\n\s*\n\s*\n/g);
  if (blankParas && blankParas.length > 0) {
    results.push(r("R-PARA-003", "WARNING", "FAIL",
      "Remove extra blank lines", "Consecutive blank paragraphs",
      [`Found ${blankParas.length} instance(s) of excessive blank lines`],
      ["Throughout document"], "Remove extra blank lines between paragraphs."));
  }

  // R-PARA-004: Paragraph alignment
  const bodyAlignmentOverrides = (paragraphSpacings || []).filter((p: any) =>
    p.alignment && p.alignment !== "left" && p.alignment !== "start" &&
    !["center", "right", "both"].includes(p.alignment)
  );
  if (bodyAlignmentOverrides.length > 0) {
    results.push(r("R-PARA-004", "WARNING", "FAIL",
      "Paragraph alignment must follow template", "Unexpected paragraph alignment overrides",
      [`${bodyAlignmentOverrides.length} paragraph(s) use unsupported alignment. Example: "${bodyAlignmentOverrides[0].text.substring(0, 50)}…"`],
      ["Body text"], "Remove non-standard paragraph alignment overrides in body text."));
  }

  // R-PARA-005: Double spaces (lowered threshold to 1)
  const doubleSpaces = text.match(/[^\n]  +[^\n]/g);
  if (doubleSpaces && doubleSpaces.length > 0) {
    const examples = doubleSpaces.slice(0, 3).map(s => `"…${s.trim().substring(0, 40)}…"`);
    results.push(r("R-PARA-005", "WARNING", "FAIL",
      "Remove double spaces", "Multiple consecutive spaces between words",
      [`Found ${doubleSpaces.length} instance(s) of double spaces. Examples: ${examples.join("; ")}`],
      ["Throughout document"], "Find and replace double spaces with single spaces."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 5 — CAPTIONS (5 rules)
// ══════════════════════════════════════════════════════

function runCaptionRules(text: string, docxMeta: any): RuleResult[] {
  const results: RuleResult[] = [];

  // R-CAP-001: Each figure must have a caption
  const figureRefs = text.match(/\bFigure\s+\d+[\.\d]*/gi) || [];
  const figureCaptions = text.match(/\bFigure\s+\d+[\.\d]*\s*[:.\-–—]/gi) || [];
  const uniqueRefs = [...new Set(figureRefs.map((f: string) => f.replace(/\s+/g, ' ').trim().toLowerCase()))];
  const uniqueCaptions = [...new Set(figureCaptions.map((f: string) => {
    const m = f.match(/figure\s+\d+[\.\d]*/i);
    return m ? m[0].replace(/\s+/g, ' ').trim().toLowerCase() : '';
  }).filter(Boolean))];

  const figuresWithoutCaptions = uniqueRefs.filter(ref => !uniqueCaptions.some(cap => cap.includes(ref)));
  if (figuresWithoutCaptions.length > 0) {
    results.push(r("R-CAP-001", "ERROR", "FAIL",
      "Each figure must have a caption", "Figure caption presence",
      [`${figuresWithoutCaptions.length} figure reference(s) without clear captions: ${figuresWithoutCaptions.slice(0, 5).join(", ")}`],
      ["Figures"], "Ensure every figure has a properly formatted caption (e.g., 'Figure 2.1: Description')."));
  }

  // R-CAP-002: Caption on same page as figure - check figure numbering consistency
  const figNums = (text.match(/\bFigure\s+(\d+)\.(\d+)/gi) || []).map((f: string) => {
    const m = f.match(/Figure\s+(\d+)\.(\d+)/i);
    return m ? { chapter: parseInt(m[1]), num: parseInt(m[2]) } : null;
  }).filter(Boolean);

  // Check for non-chapter-based figure numbering
  const nonChapterFigs = (text.match(/\bFigure\s+(\d+)\b/gi) || []).filter((f: string) => !/Figure\s+\d+\.\d+/i.test(f));
  if (nonChapterFigs.length > 2 && figNums.length === 0) {
    results.push(r("R-CAP-002", "WARNING", "FAIL",
      "Figure numbering should follow chapter format", "Figure X.Y format",
      [`${nonChapterFigs.length} figures use simple numbering instead of chapter-based (e.g., Figure 1 instead of Figure 1.1)`],
      ["Figures"], "Number figures by chapter (e.g., Figure 2.1, Figure 2.2)."));
  }

  // R-CAP-003: Caption splitting - detect very long captions
  const longCaptions = (text.match(/Figure\s+\d+[\.\d]*\s*[:.\-–—][^\n]{150,}/gi) || []);
  if (longCaptions.length > 0) {
    results.push(r("R-CAP-003", "WARNING", "FAIL",
      "Long captions risk splitting across pages", "Caption length",
      [`${longCaptions.length} caption(s) exceed 150 characters — risk of page splitting`],
      ["Figures"], "Keep captions concise or use 'Keep with next' paragraph formatting."));
  }

  // R-CAP-004: Multi-panel figures
  const subFigRefs = text.match(/\(a\)\s*[A-Z]|\(b\)\s*[A-Z]|\(c\)\s*[A-Z]/g);
  if (subFigRefs && subFigRefs.length > 0) {
    // Check if there's a general caption before subfigure labels
    const hasGeneralBefore = text.match(/Figure\s+\d+[\.\d]*\s*[:.\-–—].*\n.*\(a\)/gi);
    if (!hasGeneralBefore) {
      results.push(r("R-CAP-004", "WARNING", "FAIL",
        "Multi-panel figures must include a general caption first", "General caption for multi-panel",
        ["Multi-panel figures detected with (a), (b) labels — verify general caption appears before individual labels"],
        ["Figures"], "Add a general caption before individual panel labels for multi-panel figures."));
    }
  }

  // R-CAP-005: Subfigure labels in List of Figures
  const lofEntries = docxMeta?.listOfFiguresEntries || [];
  const subLabelsInLof = lofEntries.filter((e: string) => /\([a-z]\)/.test(e));
  if (subLabelsInLof.length > 0) {
    results.push(r("R-CAP-005", "WARNING", "FAIL",
      "Subfigure labels (a), (b) must not appear in List of Figures", "LOF entry check",
      [`${subLabelsInLof.length} List of Figures entries contain subfigure labels`],
      ["List of Figures"], "Remove subfigure labels from the List of Figures."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 6 — TABLES (4 rules)
// ══════════════════════════════════════════════════════

function runTableRules(text: string, docxMeta: any): RuleResult[] {
  const results: RuleResult[] = [];

  // R-TAB-001: Tables numbered by chapter
  const tableRefs = text.match(/\bTable\s+(\d+[\.\d]*)/gi) || [];
  const chapterBased = tableRefs.filter((t: string) => /Table\s+\d+\.\d+/i.test(t));
  const simpleBased = tableRefs.filter((t: string) => /Table\s+\d+\b/i.test(t) && !/Table\s+\d+\.\d+/i.test(t));

  if (tableRefs.length > 0 && simpleBased.length > chapterBased.length) {
    results.push(r("R-TAB-001", "ERROR", "FAIL",
      "Tables must be numbered by chapter (e.g., Table 2.1)", "Chapter-based table numbering",
      [`${simpleBased.length} table(s) use simple numbering instead of chapter-based format`],
      ["Tables"], "Number tables by chapter (e.g., Table 2.1, Table 3.1)."));
  }

  // Check table numbering sequence
  const tableNums = chapterBased.map((t: string) => {
    const m = t.match(/Table\s+(\d+)\.(\d+)/i);
    return m ? { chapter: parseInt(m[1]), num: parseInt(m[2]) } : null;
  }).filter(Boolean);

  const tablesByChapter: Record<number, number[]> = {};
  tableNums.forEach((t: any) => {
    if (!tablesByChapter[t.chapter]) tablesByChapter[t.chapter] = [];
    tablesByChapter[t.chapter].push(t.num);
  });

  const seqIssues: string[] = [];
  for (const [ch, nums] of Object.entries(tablesByChapter)) {
    const sorted = [...nums].sort((a, b) => a - b);
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i] !== i + 1) {
        seqIssues.push(`Chapter ${ch}: table numbering not sequential (found ${sorted.join(", ")} — expected 1, 2, 3…)`);
        break;
      }
    }
  }
  if (seqIssues.length > 0) {
    results.push(r("R-TAB-001", "WARNING", "FAIL",
      "Table numbering must be sequential within chapters", "Sequential numbering",
      seqIssues,
      ["Tables"], "Fix table numbering to be sequential within each chapter."));
  }

  // R-TAB-002: Table captions above tables
  // Check if "Table X.Y" appears in text - we check for caption pattern
  const tableCaptions = text.match(/\bTable\s+\d+[\.\d]*\s*[:.\-–—]/gi) || [];
  if (tableRefs.length > 0 && tableCaptions.length < tableRefs.length * 0.5) {
    results.push(r("R-TAB-002", "WARNING", "FAIL",
      "Table captions must appear above tables", "Caption placement and format",
      [`Only ${tableCaptions.length} properly formatted table caption(s) found for ${tableRefs.length} table reference(s)`],
      ["Tables"], "Ensure each table has a properly formatted caption above it (e.g., 'Table 2.1: Description')."));
  }

  // R-TAB-003 and R-TAB-004 intentionally omitted: they require page-layout evidence not reliably available from extracted text.

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 7 — TYPOGRAPHY (4 rules)
// ══════════════════════════════════════════════════════

function runTypographyRules(text: string): RuleResult[] {
  const results: RuleResult[] = [];

  // R-TEXT-001: Extra spaces (threshold: 1)
  const extraSpaces = text.match(/[^\n]  +[^\n]/g);
  if (extraSpaces && extraSpaces.length > 0) {
    const examples = extraSpaces.slice(0, 3).map((s: string) => `"…${s.trim().substring(0, 40)}…"`);
    results.push(r("R-TEXT-001", "WARNING", "FAIL",
      "Remove extra spaces between words", "Multiple consecutive spaces",
      [`Found ${extraSpaces.length} instance(s) of extra spaces. Examples: ${examples.join("; ")}`],
      ["Throughout document"], "Use Find & Replace to remove double spaces."));
  }

  // R-TEXT-002: Space before punctuation
  const spacePunct = text.match(/\w\s+[.,;:!?]/g);
  if (spacePunct && spacePunct.length > 0) {
    const examples = spacePunct.slice(0, 3).map((s: string) => `"${s.trim()}"`);
    results.push(r("R-TEXT-002", "WARNING", "FAIL",
      "Remove spaces before punctuation", "Space before .,;:!?",
      [`Found ${spacePunct.length} space(s) before punctuation marks. Examples: ${examples.join(", ")}`],
      ["Throughout document"], "Remove spaces before commas, periods, semicolons, colons, and other punctuation."));
  }

  // R-TEXT-003: Space between number and percent
  const spacePercent = text.match(/\d\s+%/g);
  if (spacePercent && spacePercent.length > 0) {
    results.push(r("R-TEXT-003", "WARNING", "FAIL",
      "Remove space between number and percent sign", "Number-percent spacing",
      [`Found ${spacePercent.length} instance(s): '50 %' should be '50%'`],
      ["Throughout document"], "Remove the space between numbers and the percent sign."));
  }

  // R-TEXT-004: Space before temperature
  const spaceTemp = text.match(/\d\s+°[CF]/g);
  if (spaceTemp && spaceTemp.length > 0) {
    results.push(r("R-TEXT-004", "WARNING", "FAIL",
      "Remove space before temperature symbols", "Number-temperature spacing",
      [`Found ${spaceTemp.length} instance(s): '25 °C' should be '25°C'`],
      ["Throughout document"], "Remove the space between numbers and temperature symbols."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 8 — TEXT FORMATTING (3 rules)
// ══════════════════════════════════════════════════════

function runTextFormattingRules(text: string, docxMeta: any, headings: any[]): RuleResult[] {
  const results: RuleResult[] = [];

  // R-FMT-001: Bold in body text
  const boldInBody = docxMeta?.boldCount || 0;
  const h1Ct = headings.filter((h: any) => h.level === 1).length;
  const h2Ct = headings.filter((h: any) => h.level === 2).length;
  const h3Ct = headings.filter((h: any) => h.level === 3).length;
  const expectedBold = h1Ct + h2Ct + h3Ct + 5; // allow small buffer for TOC/title
  const excessBold = Math.max(0, boldInBody - expectedBold);
  if (excessBold > 0) {
    results.push(r("R-FMT-001", "ERROR", "FAIL",
      "Body text must not contain bold formatting", "Bold outside of headings",
      [`Found ~${excessBold} bold formatting runs beyond headings/titles — bold not allowed in body text`],
      ["Throughout document"],
      "Remove bold formatting from body text. Bold is reserved for headings only."));
  }

  // R-FMT-002: Colored text
  const hasColor = docxMeta?.hasColoredText || false;
  const colorCount = docxMeta?.coloredTextCount || 0;
  const colorSamples = docxMeta?.colorSamples || [];
  if (hasColor) {
    results.push(r("R-FMT-002", "ERROR", "FAIL",
      "Body text must not contain colored text", "Non-black text color",
      [`Found ${colorCount} colored text run(s) (colors: ${colorSamples.join(", ")}) — all text must be black`],
      ["Throughout document"],
      "Change all colored text and hyperlinks to black (000000)."));
  }

  // R-FMT-003: Ampersand in narrative text (threshold: 1)
  const bodyText = text.split(/\breferences\b/i)[0] || text;
  const ampersands = bodyText.match(/\s&\s/g);
  if (ampersands && ampersands.length > 0) {
    results.push(r("R-FMT-003", "WARNING", "FAIL",
      'Replace "&" with "and" in narrative text', "Ampersand usage in body text",
      [`Found ${ampersands.length} instance(s) of '&' in narrative text`],
      ["Body text"],
      'Replace "&" with "and" in narrative text (acceptable in citations/references only).'));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 9 — FIGURES (3 rules) — Dimension-based checks
// ══════════════════════════════════════════════════════

function runFigureRules(text: string, docxMeta: any): RuleResult[] {
  const results: RuleResult[] = [];
  const images: any[] = docxMeta?.embeddedImages || [];
  const sections: any[] = docxMeta?.sections || [];

  // Calculate available content width/height from page dimensions
  const mainSection = sections[0];
  const contentWidthCm = mainSection
    ? mainSection.pageWidth - mainSection.marginLeft - mainSection.marginRight
    : 16.4; // default A4 with standard margins
  const contentHeightCm = mainSection
    ? mainSection.pageHeight - mainSection.marginTop - mainSection.marginBottom
    : 24.9;

  // R-FIG-001: Figures must be readable — check for very small images
  const tinyImages = images.filter((img: any) => {
    const areaInCmSq = img.widthCm * img.heightCm;
    return areaInCmSq > 0 && (img.widthCm < 2 || img.heightCm < 1.5 || areaInCmSq < 4);
  });
  if (tinyImages.length > 0) {
    results.push(r("R-FIG-001", "WARNING", "FAIL",
      "Figures must be readable", "Figure dimensions too small for readability",
      tinyImages.map((img: any) =>
        `Image "${img.fileName}" is ${img.widthCm}×${img.heightCm} cm — may be too small to read when printed`
      ),
      tinyImages.map((img: any) => img.paragraphContext || "Document body"),
      "Increase figure size to ensure readability at print resolution. Minimum recommended: 4 cm wide."));
  }

  // R-FIG-002: Figures must remain inside margins
  const overflowImages = images.filter((img: any) => {
    return img.widthCm > contentWidthCm + 0.3 || img.heightCm > contentHeightCm + 0.3;
  });
  if (overflowImages.length > 0) {
    results.push(r("R-FIG-002", "ERROR", "FAIL",
      "Figures must remain inside margins", "Figure extends beyond page margins",
      overflowImages.map((img: any) =>
        `Image "${img.fileName}" is ${img.widthCm}×${img.heightCm} cm but content area is ${contentWidthCm.toFixed(1)}×${contentHeightCm.toFixed(1)} cm — overflows margins`
      ),
      overflowImages.map((img: any) => img.paragraphContext || "Document body"),
      `Resize figures to fit within content area (max width: ${contentWidthCm.toFixed(1)} cm, max height: ${contentHeightCm.toFixed(1)} cm).`));
  }

  // Also check for images that are suspiciously close to margins (within 0.1cm)
  const nearMarginImages = images.filter((img: any) => {
    const widthDiff = contentWidthCm - img.widthCm;
    return img.widthCm > 0 && widthDiff >= -0.3 && widthDiff < 0.1 && !overflowImages.includes(img);
  });
  if (nearMarginImages.length > 0) {
    results.push(r("R-FIG-002", "WARNING", "FAIL",
      "Figures near margin boundary", "Figure width very close to margin limit",
      nearMarginImages.map((img: any) =>
        `Image "${img.fileName}" width (${img.widthCm} cm) is very close to content width (${contentWidthCm.toFixed(1)} cm) — may clip at margins`
      ),
      nearMarginImages.map((img: any) => img.paragraphContext || "Document body"),
      "Add slight padding by reducing figure width to avoid clipping at page margins."));
  }

  // R-FIG-003: Figure label consistency
  const figPatterns: Record<string, number> = {};
  const allFigRefs = text.match(/\b(Fig\.|Figure|figure|FIGURE)\s+\d+/gi) || [];
  allFigRefs.forEach((ref: string) => {
    const prefix = ref.match(/^(Fig\.|Figure|figure|FIGURE)/i)?.[0] || "";
    figPatterns[prefix] = (figPatterns[prefix] || 0) + 1;
  });

  const patternKeys = Object.keys(figPatterns);
  if (patternKeys.length > 1) {
    const details = patternKeys.map(k => `"${k}" (${figPatterns[k]} times)`).join(", ");
    results.push(r("R-FIG-003", "WARNING", "FAIL",
      "Figure labels must be consistent", "Label formatting consistency",
      [`Inconsistent figure labels: ${details} — use one format throughout`],
      ["Throughout document"], "Use a consistent figure label format (e.g., always 'Figure' not 'Fig.')."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 10 — EQUATIONS (2 rules)
// ══════════════════════════════════════════════════════

function runEquationRules(text: string, docxMeta: any): RuleResult[] {
  const results: RuleResult[] = [];
  const eqLabels = docxMeta?.equationLabels || [];

  // R-EQ-001 intentionally omitted unless explicit alignment evidence is available.

  // R-EQ-002: Equation numbering follows chapter
  if (eqLabels.length > 0) {
    const nonChapterEqs = eqLabels.filter((l: string) => !l.includes('.'));
    if (nonChapterEqs.length > 0) {
      results.push(r("R-EQ-002", "ERROR", "FAIL",
        "Equation numbering must follow chapter numbering", "Chapter-based equation numbering",
        [`${nonChapterEqs.length} equation(s) without chapter-based numbering`],
        ["Equations"], "Number equations by chapter (e.g., (3.1), (3.2))."));
    }
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 11 — ABBREVIATIONS (2 rules)
// ══════════════════════════════════════════════════════

function runAbbreviationRules(text: string, docxMeta: any): RuleResult[] {
  const results: RuleResult[] = [];

  const hasAbbrSection = docxMeta?.hasListOfAbbreviations || /list\s+of\s+abbreviations/i.test(text);
  const abbrListEntries = docxMeta?.abbreviationListEntries || [];

  // Find abbreviations used in body text
  const bodyAbbrs = findAbbreviationsInText(text);

  // R-ABBR-001: All abbreviations in List of Abbreviations
  if (hasAbbrSection && bodyAbbrs.length > 0) {
    const listedSet = new Set(abbrListEntries.map((a: string) => a.toUpperCase()));
    const unlisted = bodyAbbrs.filter(a => !listedSet.has(a));
    if (unlisted.length > 0) {
      results.push(r("R-ABBR-001", "ERROR", "FAIL",
        "All abbreviations must appear in List of Abbreviations", "Abbreviation completeness",
        [`${unlisted.length} abbreviation(s) used in text but not in List of Abbreviations: ${unlisted.slice(0, 10).join(", ")}`],
        ["List of Abbreviations"],
        "Add all missing abbreviations to the List of Abbreviations section."));
    }
  } else if (!hasAbbrSection && bodyAbbrs.length > 5) {
    results.push(r("R-ABBR-001", "ERROR", "FAIL",
      "All abbreviations must appear in List of Abbreviations", "Missing List section",
      [`${bodyAbbrs.length} abbreviations used in document but no List of Abbreviations section found`],
      ["Front matter"],
      "Add a 'List of Abbreviations' section listing all abbreviations used in the document."));
  }

  // R-ABBR-002: Consistent capitalization
  const abbrOccurrences: Record<string, Set<string>> = {};
  const abbrRegex = /\b([A-Z][A-Za-z0-9]{1,10})\b/g;
  let m;
  while ((m = abbrRegex.exec(text)) !== null) {
    const word = m[1];
    if (word.length >= 2 && word.length <= 6) {
      const upper = word.toUpperCase();
      if (!abbrOccurrences[upper]) abbrOccurrences[upper] = new Set();
      abbrOccurrences[upper].add(word);
    }
  }
  const inconsistent = Object.entries(abbrOccurrences)
    .filter(([_, variants]) => variants.size > 1)
    .map(([abbr, variants]) => `${abbr}: ${[...variants].join(", ")}`)
    .slice(0, 5);
  if (inconsistent.length > 0) {
    results.push(r("R-ABBR-002", "WARNING", "FAIL",
      "Abbreviations must use consistent capitalization", "Abbreviation formatting",
      [`Inconsistent capitalization: ${inconsistent.join("; ")}`],
      ["Throughout document"],
      "Ensure abbreviations use consistent capitalization throughout."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 12 — REFERENCES (2 rules)
// ══════════════════════════════════════════════════════

function runReferenceRules(text: string): RuleResult[] {
  const results: RuleResult[] = [];

  const refSection = extractSectionText(text, /^references$/i, [/^appendix/i, /^vita/i, /^curriculum/i]);

  // Only report violations that can be confirmed from extracted text.
  if (refSection.length <= 50) {
    results.push(r("R-REF-001", "ERROR", "FAIL",
      "References section required", "Reference section presence",
      ["References section not found or too short"],
      ["References section"],
      "Add a properly formatted References section."));
  }

  return results;
}

// ══════════════════════════════════════════════════════
// GROUP 13 — TEMPLATE SECTIONS (enhanced with template file comparison)
// ══════════════════════════════════════════════════════

async function fetchTemplateData(supabase: any, templateId: string): Promise<TemplateData | null> {
  try {
    const { data: tmpl, error } = await supabase
      .from("templates")
      .select("id, name, category, file_url, file_name")
      .eq("id", templateId)
      .single();

    if (error || !tmpl) {
      console.error("Template fetch error:", error);
      return null;
    }

    // Download the template file from storage
    // file_url may be a full public URL — extract just the storage path
    let storagePath = tmpl.file_url;
    const publicPrefix = "/storage/v1/object/public/templates/";
    const prefixIdx = storagePath.indexOf(publicPrefix);
    if (prefixIdx !== -1) {
      storagePath = decodeURIComponent(storagePath.substring(prefixIdx + publicPrefix.length));
    } else {
      storagePath = storagePath.replace(/^templates\//, "");
    }
    const { data: fileData, error: dlError } = await supabase.storage
      .from("templates")
      .download(storagePath);

    if (dlError || !fileData) {
      console.error("Template file download error:", dlError);
      return null;
    }

    const fileName = (tmpl.file_name || tmpl.file_url || "").toLowerCase();

    if (fileName.endsWith(".docx")) {
      return await parseDocxTemplate(tmpl, fileData);
    }

    // Fallback for non-DOCX (PDF/text) — basic text extraction
    const arrayBuffer = await fileData.arrayBuffer();
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const rawText = decoder.decode(new Uint8Array(arrayBuffer));
    const templateText = rawText.split("\n").map(l => l.trim()).filter(l => l.length > 2 && /[a-zA-Z\u0600-\u06FF]/.test(l)).join("\n");

    const headingStrs = extractHeadingStringsFromText(templateText);
    return {
      id: tmpl.id, name: tmpl.name, category: tmpl.category, file_url: tmpl.file_url,
      templateText: templateText.substring(0, 15000),
      templateSections: [],
      templateHeadings: headingStrs,
      parsedHeadings: headingStrs.map(h => ({ text: h, level: 2 })),
      styles: [],
      pageLayout: {},
    };
  } catch (err) {
    console.error("Template processing error:", err);
    return null;
  }
}

function extractHeadingStringsFromText(text: string): string[] {
  const lines = text.split("\n").map(l => l.trim()).filter(l => l.length >= 3 && l.length <= 150);
  const headingPatterns = [
    /^declaration/i, /^advisory/i, /^approval/i, /^copyright/i,
    /^abstract/i, /^acknowledg/i, /^dedication/i,
    /^table\s*of\s*contents/i, /^list\s*of\s*tables/i, /^list\s*of\s*figures/i,
    /^list\s*of\s*abbreviations/i, /^references/i, /^bibliography/i,
    /^chapter\s+\d+/i, /^appendix/i, /^vita/i, /^curriculum/i,
    /^introduction/i, /^literature\s*review/i, /^methodology/i,
    /^results/i, /^discussion/i, /^conclusion/i, /^recommendation/i,
    /^author.*contribut/i, /^publications/i,
  ];
  return lines.filter(line => headingPatterns.some(p => p.test(line))).slice(0, 50);
}

// ══════════════════════════════════════════════════════
// DOCX XML PARSER — Extract real structure from .docx
// ══════════════════════════════════════════════════════

function twipsToCm(twips: number): number {
  return Math.round((twips / 1440) * 2.54 * 100) / 100;
}

function halfPtToPt(halfPt: number): number {
  return halfPt / 2;
}

function parseXmlAttr(xml: string, tagPattern: RegExp, attrName: string): string | null {
  const tagMatch = xml.match(tagPattern);
  if (!tagMatch) return null;
  const attrMatch = tagMatch[0].match(new RegExp(`${attrName}="([^"]*)"`, "i"));
  return attrMatch ? attrMatch[1] : null;
}

function extractTextFromXml(xml: string): string {
  // Extract all <w:t> text content
  const textParts: string[] = [];
  const regex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let m;
  while ((m = regex.exec(xml)) !== null) {
    textParts.push(m[1]);
  }
  return textParts.join("");
}

async function parseDocxTemplate(tmpl: any, fileData: Blob): Promise<TemplateData | null> {
  try {
    const arrayBuffer = await fileData.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    // ── Parse word/document.xml ──
    const documentXml = await zip.file("word/document.xml")?.async("string");
    if (!documentXml) {
      console.error("No word/document.xml found in template DOCX");
      return null;
    }

    // ── Parse word/styles.xml ──
    const stylesXml = await zip.file("word/styles.xml")?.async("string") || "";

    // ── Extract page layout from sectPr ──
    const pageLayout = extractPageLayout(documentXml);
    console.log(`Template page layout: ${JSON.stringify(pageLayout)}`);

    // ── Extract styles ──
    const styles = extractStyles(stylesXml);
    console.log(`Template styles: ${styles.length} styles extracted`);

    // ── Extract headings with their styles ──
    const parsedHeadings = extractDocxHeadings(documentXml);
    console.log(`Template headings: ${parsedHeadings.length} headings extracted`);

    // ── Extract full text ──
    const templateText = extractFullText(documentXml);

    const templateHeadings = parsedHeadings.map(h => h.text);

    return {
      id: tmpl.id,
      name: tmpl.name,
      category: tmpl.category,
      file_url: tmpl.file_url,
      templateText: templateText.substring(0, 15000),
      templateSections: templateHeadings,
      templateHeadings,
      parsedHeadings,
      styles,
      pageLayout,
    };
  } catch (err) {
    console.error("DOCX template parsing error:", err);
    return null;
  }
}

function extractPageLayout(documentXml: string): TemplatePageLayout {
  const layout: TemplatePageLayout = {};

  // Find the last <w:sectPr> (main section properties)
  const sectPrMatches = documentXml.match(/<w:sectPr[^>]*>[\s\S]*?<\/w:sectPr>/g);
  if (!sectPrMatches || sectPrMatches.length === 0) return layout;

  const sectPr = sectPrMatches[sectPrMatches.length - 1];

  // Page size: <w:pgSz w:w="11906" w:h="16838" />
  const pgSzMatch = sectPr.match(/<w:pgSz[^>]*\/>/);
  if (pgSzMatch) {
    const wMatch = pgSzMatch[0].match(/w:w="(\d+)"/);
    const hMatch = pgSzMatch[0].match(/w:h="(\d+)"/);
    if (wMatch) layout.pageWidth = twipsToCm(parseInt(wMatch[1]));
    if (hMatch) layout.pageHeight = twipsToCm(parseInt(hMatch[1]));
  }

  // Margins: <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" ... />
  const pgMarMatch = sectPr.match(/<w:pgMar[^>]*\/>/);
  if (pgMarMatch) {
    const attrs = ["top", "right", "bottom", "left"];
    for (const attr of attrs) {
      const m = pgMarMatch[0].match(new RegExp(`w:${attr}="(\\d+)"`));
      if (m) {
        const key = `margin${attr.charAt(0).toUpperCase() + attr.slice(1)}` as keyof TemplatePageLayout;
        (layout as any)[key] = twipsToCm(parseInt(m[1]));
      }
    }
  }

  return layout;
}

function extractStyles(stylesXml: string): TemplateStyle[] {
  const styles: TemplateStyle[] = [];
  if (!stylesXml) return styles;

  // Match each <w:style> block
  const styleRegex = /<w:style\s[^>]*>[\s\S]*?<\/w:style>/g;
  let m;
  while ((m = styleRegex.exec(stylesXml)) !== null) {
    const block = m[0];

    const typeMatch = block.match(/w:type="([^"]*)"/);
    if (typeMatch && typeMatch[1] !== "paragraph" && typeMatch[1] !== "character") continue;

    const styleIdMatch = block.match(/w:styleId="([^"]*)"/);
    const nameMatch = block.match(/<w:name\s+w:val="([^"]*)"/);
    if (!styleIdMatch || !nameMatch) continue;

    const style: TemplateStyle = {
      name: nameMatch[1],
      styleId: styleIdMatch[1],
    };

    // Font size: <w:sz w:val="24" /> (half-points)
    const szMatch = block.match(/<w:sz\s+w:val="(\d+)"/);
    if (szMatch) style.fontSize = halfPtToPt(parseInt(szMatch[1]));

    // Bold: <w:b/> or <w:b w:val="true"/>
    if (/<w:b\s*\/>/.test(block) || /<w:b\s+w:val="(?:true|1)"/.test(block)) {
      style.bold = true;
    } else if (/<w:b\s+w:val="(?:false|0)"/.test(block)) {
      style.bold = false;
    }

    // Font family: <w:rFonts w:ascii="Times New Roman" />
    const fontMatch = block.match(/<w:rFonts[^>]*w:ascii="([^"]*)"/);
    if (fontMatch) style.fontFamily = fontMatch[1];

    // Alignment: <w:jc w:val="center" />
    const jcMatch = block.match(/<w:jc\s+w:val="([^"]*)"/);
    if (jcMatch) style.alignment = jcMatch[1];

    // Line spacing: <w:spacing w:line="360" />
    const lineMatch = block.match(/<w:spacing[^>]*w:line="(\d+)"/);
    if (lineMatch) style.lineSpacing = parseInt(lineMatch[1]) / 20; // twips-to-pt

    // Space after: <w:spacing w:after="160" />
    const afterMatch = block.match(/<w:spacing[^>]*w:after="(\d+)"/);
    if (afterMatch) style.spaceAfter = parseInt(afterMatch[1]) / 20;

    // Space before
    const beforeMatch = block.match(/<w:spacing[^>]*w:before="(\d+)"/);
    if (beforeMatch) style.spaceBefore = parseInt(beforeMatch[1]) / 20;

    styles.push(style);
  }

  return styles;
}

function extractDocxHeadings(documentXml: string): TemplateHeading[] {
  const headings: TemplateHeading[] = [];

  // Match each paragraph <w:p>...</w:p>
  const paraRegex = /<w:p\b[^>]*>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = paraRegex.exec(documentXml)) !== null) {
    const paraXml = m[0];

    // Check paragraph style reference
    const pStyleMatch = paraXml.match(/<w:pStyle\s+w:val="([^"]*)"/);
    if (!pStyleMatch) continue;

    const styleName = pStyleMatch[1];

    // Detect heading levels
    let level = -1;
    const headingMatch = styleName.match(/^Heading\s*(\d+)$/i) || styleName.match(/^heading(\d+)$/i);
    if (headingMatch) {
      level = parseInt(headingMatch[1]);
    } else if (/^TOC\s*Heading$/i.test(styleName) || /^Title$/i.test(styleName)) {
      level = 0;
    }

    if (level < 0) continue;

    const text = extractTextFromXml(paraXml).trim();
    if (text.length < 2) continue;

    headings.push({ text, level, styleName });
  }

  return headings;
}

function extractFullText(documentXml: string): string {
  const paragraphs: string[] = [];
  const paraRegex = /<w:p\b[^>]*>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = paraRegex.exec(documentXml)) !== null) {
    const text = extractTextFromXml(m[0]).trim();
    if (text.length > 0) paragraphs.push(text);
  }
  return paragraphs.join("\n");
}

function runTemplateSectionRules(text: string, headings: any[], refLists: ReferenceLists, templateData?: TemplateData, docxMeta?: any): RuleResult[] {
  const results: RuleResult[] = [];

  // R-TMP-001: Declaration page wording
  const declFound = headings.some((h: any) => /declaration/i.test(h.text));
  if (!declFound) {
    results.push(r("R-TMP-001", "ERROR", "FAIL",
      "Declaration page must exist and match template wording", "Declaration section",
      ["No Declaration section found in document headings"],
      ["Front matter"], "Add a Declaration of Original Work page matching the official template."));
  } else if (refLists.declaration_template) {
    const declBody = extractSectionText(text, /declaration\s*of\s*original\s*work/i, [/advisory/i, /approval/i, /abstract/i]);
    const normTemplate = refLists.declaration_template.replace(/\[.*?\]/g, '___').replace(/\s+/g, ' ').trim().toLowerCase();
    const normBody = declBody.replace(/\s+/g, ' ').trim().toLowerCase();
    const templatePhrases = normTemplate.split('___').filter(p => p.trim().length > 10);
    const missingPhrases = templatePhrases.filter(p => !normBody.includes(p.trim()));
    const templateMatch = missingPhrases.length === 0 && declBody.length > 20;

    if (!templateMatch && declBody.length >= 20) {
      results.push(r("R-TMP-001", "ERROR", "FAIL",
        "Declaration page must match template wording", "Template text comparison",
        [`${missingPhrases.length} template phrase(s) not found in declaration body`],
        ["Declaration page"],
        "Compare declaration text against official template. Only editable fields should differ."));
    }
  }

  // R-TMP-002: Approval page committee roles
  const approvalFound = headings.some((h: any) => /approval|examination\s*committee/i.test(h.text));
  if (!approvalFound) {
    results.push(r("R-TMP-002", "ERROR", "FAIL",
      "Approval page must exist", "Approval section presence",
      ["No Approval/Examination Committee section found"],
      ["Front matter"], "Add an Approval page with required committee roles."));
  } else {
    const approvalText = extractSectionText(text, /approval|examination\s*committee/i, [/abstract/i, /acknowledg/i]);
    if (approvalText.length > 20) {
      const requiredRoles = ["advisor", "committee", "examiner"];
      const missingRoles = requiredRoles.filter(role => !new RegExp(role, "i").test(approvalText));
      if (missingRoles.length > 0) {
        results.push(r("R-TMP-002", "WARNING", "FAIL",
          "Approval page must include required committee roles", "Committee role presence",
          [`Missing role(s) on approval page: ${missingRoles.join(", ")}`],
          ["Approval page"],
          "Add all required committee roles to the approval page."));
      }
    }
  }

  // R-TMP-003: Author contributions Roman numerals
  const authContrib = headings.some((h: any) => /author.*contribution/i.test(h.text));
  if (authContrib) {
    const authText = extractSectionText(text, /author.*contribution/i, [/acknowledg/i, /dedication/i, /abstract/i, /table\s*of\s*contents/i]);
    const hasRomanNumerals = /\b(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.\s/m.test(authText);
    if (authText.length >= 20 && !hasRomanNumerals) {
      results.push(r("R-TMP-003", "ERROR", "FAIL",
        "Author contributions must use Roman numerals (I., II., III.)",
        "Roman numeral enumeration",
        ["Roman numeral format not detected in Author's Contribution"],
        ["Author's Contribution"],
        "List contributions using Roman numerals (I., II., III.)."));
    }
  }

  // R-TMP-004: Template file section comparison (when a template is selected)
  if (templateData && templateData.templateHeadings.length > 0) {
    const templateHeadingsLower = templateData.templateHeadings.map(h => h.toLowerCase().replace(/\s+/g, ' ').trim());
    const docHeadingsLower = headings.map((h: any) => h.text.toLowerCase().replace(/\s+/g, ' ').trim());

    // Check which template sections are missing from the document
    const missingSections: string[] = [];
    for (const tHeading of templateData.templateHeadings) {
      const tNorm = tHeading.toLowerCase().replace(/\s+/g, ' ').trim();
      const found = docHeadingsLower.some(dh => dh.includes(tNorm) || tNorm.includes(dh));
      if (!found && tNorm.length > 3) {
        missingSections.push(tHeading);
      }
    }

    if (missingSections.length > 0) {
      results.push(r("R-TMP-004", "ERROR", "FAIL",
        "Document must include all sections from the selected template", "Template section comparison",
        [`${missingSections.length} section(s) from template "${templateData.name}" are missing: ${missingSections.slice(0, 8).join("; ")}`],
        ["Document structure"],
        `Add the missing sections required by the "${templateData.name}" template.`));
    }

    // Check section order
    const matchedDocOrder: number[] = [];
    const matchedTemplateIndices: number[] = [];
    for (let ti = 0; ti < templateHeadingsLower.length; ti++) {
      for (let di = 0; di < docHeadingsLower.length; di++) {
        if (docHeadingsLower[di].includes(templateHeadingsLower[ti]) || templateHeadingsLower[ti].includes(docHeadingsLower[di])) {
          matchedDocOrder.push(di);
          matchedTemplateIndices.push(ti);
          break;
        }
      }
    }

    const outOfOrder: string[] = [];
    for (let i = 1; i < matchedDocOrder.length; i++) {
      if (matchedDocOrder[i] < matchedDocOrder[i - 1]) {
        outOfOrder.push(`"${templateData.templateHeadings[matchedTemplateIndices[i]]}" appears before "${templateData.templateHeadings[matchedTemplateIndices[i - 1]]}" but template expects the reverse`);
      }
    }

    if (outOfOrder.length > 0) {
      results.push(r("R-TMP-004", "WARNING", "FAIL",
        "Document section order must follow template", "Section order comparison",
        outOfOrder.slice(0, 5),
        ["Document structure"],
        `Reorder sections to match the "${templateData.name}" template order.`));
    }

    // R-TMP-005: Page layout comparison (template vs document)
    const tLayout = templateData.pageLayout;
    const docSections = docxMeta?.sections || [];
    if (tLayout && docSections.length > 0) {
      const docMain = docSections[0];
      const layoutIssues: string[] = [];

      if (tLayout.pageWidth && docMain?.pageWidth && Math.abs(tLayout.pageWidth - docMain.pageWidth) > 0.3) {
        layoutIssues.push(`Page width: document is ${docMain.pageWidth}cm, template requires ${tLayout.pageWidth}cm`);
      }
      if (tLayout.pageHeight && docMain?.pageHeight && Math.abs(tLayout.pageHeight - docMain.pageHeight) > 0.3) {
        layoutIssues.push(`Page height: document is ${docMain.pageHeight}cm, template requires ${tLayout.pageHeight}cm`);
      }
      const marginChecks = [
        { key: "marginLeft", label: "Left margin" },
        { key: "marginRight", label: "Right margin" },
        { key: "marginTop", label: "Top margin" },
        { key: "marginBottom", label: "Bottom margin" },
      ];
      for (const mc of marginChecks) {
        const tVal = (tLayout as any)[mc.key];
        const dVal = docMain?.[mc.key];
        if (tVal && dVal && Math.abs(tVal - dVal) > 0.1) {
          layoutIssues.push(`${mc.label}: document is ${dVal}cm, template requires ${tVal}cm`);
        }
      }

      if (layoutIssues.length > 0) {
        results.push(r("R-TMP-005", "ERROR", "FAIL",
          "Page layout does not match template", "Template layout comparison",
          layoutIssues,
          ["Document layout"],
          `Adjust page layout to match the "${templateData.name}" template.`));
      }
    }

    // R-TMP-006: Style comparison (template heading styles vs document styles)
    if (templateData.styles.length > 0) {
      const tStyles = templateData.styles;

      // Compare heading styles
      const headingStyleNames = ["Heading1", "Heading2", "Heading3", "heading1", "heading2", "heading3"];
      for (const tStyle of tStyles) {
        if (!headingStyleNames.some(h => tStyle.styleId.toLowerCase().replace(/\s/g, '') === h.toLowerCase())) continue;

        const docStyles = docxMeta?.styles || [];
        const docStyle = docStyles.find((ds: any) =>
          ds.styleId?.toLowerCase().replace(/\s/g, '') === tStyle.styleId.toLowerCase().replace(/\s/g, '')
        );

        if (!docStyle) continue;

        const issues: string[] = [];

        // Font size comparison
        if (tStyle.fontSize && docStyle.fontSize && Math.abs(tStyle.fontSize - docStyle.fontSize) > 0.5) {
          issues.push(`${tStyle.name} font size: document uses ${docStyle.fontSize}pt, template requires ${tStyle.fontSize}pt`);
        }

        // Bold comparison
        if (tStyle.bold === true && docStyle.bold !== true) {
          issues.push(`${tStyle.name} must be bold per template, but document style is not bold`);
        }

        // Font family comparison
        if (tStyle.fontFamily && docStyle.fontFamily && tStyle.fontFamily.toLowerCase() !== docStyle.fontFamily.toLowerCase()) {
          issues.push(`${tStyle.name} font: document uses "${docStyle.fontFamily}", template requires "${tStyle.fontFamily}"`);
        }

        if (issues.length > 0) {
          results.push(r("R-TMP-006", "ERROR", "FAIL",
            `Heading style "${tStyle.name}" does not match template`, "Template style comparison",
            issues,
            ["Heading styles"],
            `Update "${tStyle.name}" to match the template: ${tStyle.fontSize ? tStyle.fontSize + 'pt' : ''} ${tStyle.bold ? 'bold' : ''} ${tStyle.fontFamily || ''}.`.trim()));
        }
      }

      // Compare Normal/body text style
      const tNormal = tStyles.find(s => s.styleId === "Normal" || s.name === "Normal");
      if (tNormal) {
        const docNormal = (docxMeta?.styles || []).find((ds: any) => ds.styleId === "Normal" || ds.name === "Normal");
        if (docNormal) {
          const bodyIssues: string[] = [];
          if (tNormal.fontSize && docNormal.fontSize && Math.abs(tNormal.fontSize - docNormal.fontSize) > 0.5) {
            bodyIssues.push(`Body text font size: document uses ${docNormal.fontSize}pt, template requires ${tNormal.fontSize}pt`);
          }
          if (tNormal.fontFamily && docNormal.fontFamily && tNormal.fontFamily.toLowerCase() !== docNormal.fontFamily.toLowerCase()) {
            bodyIssues.push(`Body text font: document uses "${docNormal.fontFamily}", template requires "${tNormal.fontFamily}"`);
          }
          if (tNormal.lineSpacing && docNormal.lineSpacing && Math.abs(tNormal.lineSpacing - docNormal.lineSpacing) > 1) {
            bodyIssues.push(`Line spacing: document uses ${docNormal.lineSpacing}pt, template requires ${tNormal.lineSpacing}pt`);
          }
          if (bodyIssues.length > 0) {
            results.push(r("R-TMP-006", "ERROR", "FAIL",
              "Body text style does not match template", "Normal style comparison",
              bodyIssues,
              ["Body text"],
              `Update body text to match template: ${tNormal.fontSize || 12}pt ${tNormal.fontFamily || 'Times New Roman'}, ${tNormal.lineSpacing || 18}pt line spacing.`));
          }
        }
      }
    }
    // No template selected — fallback to basic required section checks
    const requiredSections = [
      { pattern: /abstract/i, name: "Abstract" },
      { pattern: /acknowledg/i, name: "Acknowledgements" },
      { pattern: /table\s*of\s*contents/i, name: "Table of Contents" },
    ];

    for (const section of requiredSections) {
      const found = headings.some((h: any) => section.pattern.test(h.text)) || section.pattern.test(text.substring(0, 15000));
      if (!found) {
        results.push(r("R-TMP-004", "WARNING", "FAIL",
          `Required section missing: ${section.name}`, "Template structure",
          [`${section.name} section not found in document`],
          ["Front matter"],
          `Add a ${section.name} section as required by the template.`));
      }
    }
  }

  return results;
}

// ══════════════════════════════════════════════════════
// AI-POWERED FIGURE ANALYSIS (Vision)
// ══════════════════════════════════════════════════════

async function runAiFigureAnalysis(embeddedImages: any[], lovableApiKey: string, pageMargins: { left: number; right: number; top: number; bottom: number }): Promise<RuleResult[]> {
  // Only analyze images that have base64 data
  const imagesWithData = (embeddedImages || []).filter((img: any) => img.base64);
  if (imagesWithData.length === 0) return [];

  try {
    const aiAbort = new AbortController();
    const aiTimeout = setTimeout(() => aiAbort.abort(), 45000);

    // Build multimodal message with images
    const userContent: any[] = [
      {
        type: "text",
        text: `You are a thesis compliance reviewer analyzing ${imagesWithData.length} embedded figure(s) from an academic dissertation. 
Page margins: Left=${pageMargins.left}cm, Right=${pageMargins.right}cm, Top=${pageMargins.top}cm, Bottom=${pageMargins.bottom}cm.

For each figure, evaluate:
1. READABILITY (R-FIG-001): Is text in the figure legible? Are axis labels, legends, and data points clearly visible? Would it be readable when printed at A4 size?
2. QUALITY: Is the image high-resolution or pixelated/blurry? Are there compression artifacts?
3. PROFESSIONAL APPEARANCE: Is this suitable for an academic thesis? Are colors appropriate? Is the figure properly cropped?

Report ONLY actual problems you can see. Be specific about which figure and what the issue is.`
      }
    ];

    imagesWithData.forEach((img: any, idx: number) => {
      userContent.push({
        type: "text",
        text: `\n--- Figure ${idx + 1}: "${img.fileName}" (${img.widthCm}×${img.heightCm} cm) Context: "${img.paragraphContext || 'N/A'}" ---`
      });
      userContent.push({
        type: "image_url",
        image_url: { url: img.base64 }
      });
    });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: aiAbort.signal,
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        temperature: 0,
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: userContent,
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "report_figure_issues",
            description: "Report quality and compliance issues found in thesis figures",
            parameters: {
              type: "object",
              properties: {
                figure_issues: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      figure_index: { type: "number", description: "1-based index of the figure" },
                      file_name: { type: "string" },
                      severity: { type: "string", enum: ["ERROR", "WARNING"] },
                      issue_type: { type: "string", enum: ["readability", "quality", "appearance"] },
                      issue: { type: "string", description: "Specific description of what's wrong" },
                      fix: { type: "string", description: "How to fix the issue" },
                    },
                    required: ["figure_index", "file_name", "severity", "issue_type", "issue", "fix"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["figure_issues"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "report_figure_issues" } },
      }),
    });

    clearTimeout(aiTimeout);

    if (!response.ok) {
      console.error("AI figure analysis failed:", response.status);
      return [];
    }

    const result = await response.json();
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) return [];

    const parsed = JSON.parse(toolCall.function.arguments);
    const figureIssues = parsed.figure_issues || [];

    return figureIssues.map((issue: any) => {
      const ruleId = issue.issue_type === "readability" ? "R-FIG-001"
        : issue.issue_type === "quality" ? "R-FIG-001"
        : "R-FIG-002";
      
      const img = imagesWithData[issue.figure_index - 1];
      const location = img?.paragraphContext || `Figure ${issue.figure_index}`;
      
      return r(
        ruleId + "-AI",
        issue.severity === "ERROR" ? "ERROR" : "WARNING",
        "FAIL",
        issue.issue.substring(0, 100),
        issue.issue,
        [`[AI Vision] ${issue.issue}`],
        [location],
        issue.fix,
      );
    });
  } catch (err) {
    console.error("AI figure analysis error:", err);
    return [];
  }
}

// ══════════════════════════════════════════════════════
// AI-POWERED 3-STAGE COMPLIANCE SCAN
// ══════════════════════════════════════════════════════

function getTemplateRequirements(degreeLevel: string): string {
  const isPhD = degreeLevel === "phd" || degreeLevel === "doctorate";
  
  const common = `
UNIVERSITY: United Arab Emirates University (UAEU)
PAGE SIZE: A4 (21 × 29.7 cm)
MARGINS: Left = Right = Top = 2.3 cm, Bottom = 2.5 cm
LINE SPACING: 1.5 (body text)
PARAGRAPH SPACING AFTER: 8 pt
FONT: Times New Roman 12pt (body), Heading 1 = 15pt bold, Heading 2 = 13pt bold
PAGE NUMBERS: Footer only, not on title page, Roman numerals for front matter, Arabic for body
FIGURES: Numbered by chapter (Figure 2.1), caption below figure
TABLES: Numbered by chapter (Table 3.1), caption above table
EQUATIONS: Numbered by chapter, right-aligned (3.1)
REFERENCES: APA/IEEE as selected, left-aligned, hanging indent
ABBREVIATIONS: Must have a List of Abbreviations, define on first use`;

  if (isPhD) {
    return `${common}
DEGREE: Doctorate / PhD
IDENTIFIER LINE: "DOCTORATE DISSERTATION NO. ___"
REQUIRED FRONT MATTER: Title page, Declaration of Original Work, Copyright, Advisory Committee, Approval, Abstract (English + Arabic), Acknowledgements, Dedication (optional), Table of Contents, List of Tables, List of Figures, List of Abbreviations
COMMITTEE: Advisor, Co-Advisor (if applicable), Committee Members (minimum 3), External Examiner
ABSTRACT: Max 350 words (English), must include Arabic translation
MINIMUM CHAPTERS: 5 (Introduction, Literature Review, Methodology, Results, Conclusion)`;
  }
  
  return `${common}
DEGREE: Master's
IDENTIFIER LINE: "MASTER THESIS NO. ___"
REQUIRED FRONT MATTER: Title page, Declaration of Original Work, Copyright, Advisory Committee, Approval, Abstract (English + Arabic), Acknowledgements, Dedication (optional), Table of Contents, List of Tables, List of Figures, List of Abbreviations
COMMITTEE: Advisor, Co-Advisor (if applicable), Committee Members (minimum 2)
ABSTRACT: Max 250 words (English), must include Arabic translation
MINIMUM CHAPTERS: 5 (Introduction, Literature Review, Methodology, Results, Conclusion)`;
}

interface ThreeStageResult {
  structural_violations: StageViolation[];
  formatting_violations: StageViolation[];
  reviewer_comments: StageViolation[];
}

async function runAiComplianceScan(text: string, lovableApiKey: string, settings: ScanSettings, templateData?: TemplateData): Promise<{ ruleResults: RuleResult[]; threeStage: ThreeStageResult }> {
  const docSample = text.substring(0, 25000);
  const templateReqs = getTemplateRequirements(settings.degree_level);

  // Build template context for the AI prompt
  let templateContext = "";
  if (templateData) {
    const layoutStr = templateData.pageLayout
      ? `Page: ${templateData.pageLayout.pageWidth || '?'}×${templateData.pageLayout.pageHeight || '?'}cm, Margins: L=${templateData.pageLayout.marginLeft || '?'}cm R=${templateData.pageLayout.marginRight || '?'}cm T=${templateData.pageLayout.marginTop || '?'}cm B=${templateData.pageLayout.marginBottom || '?'}cm`
      : "Layout not extracted";

    const styleStr = templateData.styles.length > 0
      ? templateData.styles
          .filter(s => /heading|normal|title/i.test(s.name))
          .map(s => `${s.name}: ${s.fontSize ? s.fontSize + 'pt' : ''} ${s.bold ? 'bold' : ''} ${s.fontFamily || ''} ${s.alignment || ''}`.trim())
          .join("\n")
      : "Styles not extracted";

    templateContext = `
SELECTED TEMPLATE: "${templateData.name}" (${templateData.category})

TEMPLATE PAGE LAYOUT (extracted from actual template file):
${layoutStr}

TEMPLATE STYLES (extracted from actual template file):
${styleStr}

TEMPLATE EXPECTED SECTIONS (in order):
${templateData.templateHeadings.map((h, i) => `${i + 1}. ${h}`).join("\n")}`;
  }

  const systemPrompt = `You are ThesisGuard Advanced Compliance Reviewer for United Arab Emirates University.

TEMPLATE REQUIREMENTS FOR THIS ${settings.degree_level === "phd" || settings.degree_level === "doctorate" ? "DOCTORAL DISSERTATION" : "MASTER'S THESIS"}:
${templateReqs}
${templateContext}

Perform a 3-stage evaluation:

STAGE 1 — STRUCTURAL TEMPLATE COMPLIANCE
Verify strict template requirements: page layout, margins, page numbering, figure numbering, table numbering, caption location, equation numbering, reference formatting, required front matter sections, identifier line, committee page.${templateData ? " Also compare document structure against the selected template's expected sections and order." : ""}
Return all violations found.

STAGE 2 — FORMATTING AND STYLE RULES
Detect formatting inconsistencies: incorrect heading styles, headings missing from TOC, inconsistent indentation, misuse of bold text, misuse of italics, incorrect capitalization, abbreviation inconsistency, incorrect spacing, extra blank lines, wrong font usage.
Return each violation with explanation.

STAGE 3 — HUMAN REVIEWER SIMULATION
Detect issues that human reviewers normally flag: inconsistent paragraph formatting, figure outside margins, caption readability, uneven spacing, layout imbalance, unclear figures, inconsistent caption indentation, TOC mismatch, missing sections.
Return reviewer-style comments.

CRITICAL RULES:
- Report ONLY violations grounded in the provided document text.
- Every violation MUST include an exact_quote copied verbatim from the document (5-180 chars).
- If you cannot find a valid quote, exclude the violation.
- Be specific about location (section name, paragraph, heading text).
- Do NOT generate speculative warnings or checklist placeholders.`;

  const userPrompt = `Analyze this ${settings.degree_level === "phd" || settings.degree_level === "doctorate" ? "doctoral dissertation" : "master's thesis"} document. Thesis type: ${settings.thesis_type}. Citation style: ${settings.citation_style}. Language mode: ${settings.language_mode}.${templateData ? ` Selected template: "${templateData.name}".` : ""}

Report all violations found across all 3 stages:

${docSample}`;

  const toolSchema = {
    type: "function",
    function: {
      name: "report_three_stage_compliance",
      description: "Report all compliance violations found across 3 stages",
      parameters: {
        type: "object",
        properties: {
          structural_violations: {
            type: "array",
            description: "Stage 1: Structural template compliance violations",
            items: {
              type: "object",
              properties: {
                rule_id: { type: "string", description: "Rule ID like R-LAY-001, R-TITLE-001, R-H-003, R-CAP-001, R-TAB-001, R-EQ-002, R-REF-001, R-TMP-001, etc." },
                severity: { type: "string", enum: ["ERROR", "WARNING"] },
                location: { type: "string", description: "Exact location: section name, page area, or heading text" },
                issue: { type: "string", description: "Specific violation description" },
                fix: { type: "string", description: "How to fix the violation" },
                exact_quote: { type: "string", description: "Exact quote from document text (5-180 chars)" },
              },
              required: ["rule_id", "severity", "location", "issue", "fix", "exact_quote"],
              additionalProperties: false,
            },
          },
          formatting_violations: {
            type: "array",
            description: "Stage 2: Formatting and style rule violations",
            items: {
              type: "object",
              properties: {
                rule_id: { type: "string", description: "Rule ID like R-FMT-001, R-PARA-001, R-TEXT-001, R-H-001, etc." },
                severity: { type: "string", enum: ["ERROR", "WARNING"] },
                location: { type: "string", description: "Exact location" },
                issue: { type: "string", description: "Specific formatting issue with evidence" },
                fix: { type: "string", description: "How to fix" },
                exact_quote: { type: "string", description: "Exact quote from document text (5-180 chars)" },
              },
              required: ["rule_id", "severity", "location", "issue", "fix", "exact_quote"],
              additionalProperties: false,
            },
          },
          reviewer_comments: {
            type: "array",
            description: "Stage 3: Human reviewer simulation comments",
            items: {
              type: "object",
              properties: {
                rule_id: { type: "string", description: "Rule ID like R-REV-001, R-REV-002, etc." },
                severity: { type: "string", enum: ["ERROR", "WARNING"] },
                location: { type: "string", description: "Exact location" },
                issue: { type: "string", description: "What a human reviewer would flag" },
                fix: { type: "string", description: "Recommendation" },
                exact_quote: { type: "string", description: "Exact quote from document text (5-180 chars)" },
              },
              required: ["rule_id", "severity", "location", "issue", "fix", "exact_quote"],
              additionalProperties: false,
            },
          },
        },
        required: ["structural_violations", "formatting_violations", "reviewer_comments"],
        additionalProperties: false,
      },
    },
  };

  const makeRequest = async (seed: number): Promise<ThreeStageResult | null> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${lovableApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          temperature: 0,
          seed,
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          tools: [toolSchema],
          tool_choice: { type: "function", function: { name: "report_three_stage_compliance" } },
        }),
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        console.error(`AI compliance pass (seed=${seed}) failed: ${response.status} - ${errBody}`);
        if (response.status === 402) throw new Error("AI_CREDITS_EXHAUSTED");
        if (response.status === 429) throw new Error("AI_RATE_LIMITED");
        return null;
      }

      const result = await response.json();
      const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
      if (!toolCall) return null;

      const parsed = JSON.parse(toolCall.function.arguments);
      const normalizedDoc = normalizeTextForMatch(text);

      const validateAndFilter = (violations: any[]): StageViolation[] => {
        return (violations || []).filter((v: any) => {
          const quote = normalizeTextForMatch(v?.exact_quote || "");
          return quote.length >= 5 && normalizedDoc.includes(quote);
        }).map((v: any) => ({
          rule_id: v.rule_id,
          severity: v.severity === "ERROR" ? "ERROR" as const : "WARNING" as const,
          location: v.location,
          issue: v.issue,
          recommendation: v.fix,
          exact_quote: v.exact_quote,
          confidence: "medium" as const, // single-pass default; upgraded to "high" after intersection
        }));
      };

      return {
        structural_violations: validateAndFilter(parsed.structural_violations),
        formatting_violations: validateAndFilter(parsed.formatting_violations),
        reviewer_comments: validateAndFilter(parsed.reviewer_comments),
      };
    } catch (err) {
      clearTimeout(timeout);
      console.error(`AI compliance pass (seed=${seed}) error:`, err);
      return null;
    }
  };

  try {
    // ── Try single pass first (saves credits), upgrade to dual-pass if successful ──
    console.log("Starting AI compliance scan (pass 1, seed 42)...");
    let pass1: ThreeStageResult | null = null;
    try {
      pass1 = await makeRequest(42);
    } catch (err: any) {
      if (err?.message === "AI_CREDITS_EXHAUSTED") {
        console.error("AI credits exhausted (402) — skipping AI compliance scan");
        return { ruleResults: [], threeStage: { structural_violations: [], formatting_violations: [], reviewer_comments: [] }, aiStatus: "credits_exhausted" };
      }
      if (err?.message === "AI_RATE_LIMITED") {
        console.error("AI rate limited (429) — skipping AI compliance scan");
        return { ruleResults: [], threeStage: { structural_violations: [], formatting_violations: [], reviewer_comments: [] }, aiStatus: "rate_limited" };
      }
      throw err;
    }

    if (!pass1) {
      console.error("AI compliance pass 1 returned null");
      return { ruleResults: [], threeStage: { structural_violations: [], formatting_violations: [], reviewer_comments: [] }, aiStatus: "failed" };
    }

    // Pass 1 succeeded — run pass 2 for dual-pass intersection
    console.log("Pass 1 succeeded, starting pass 2 (seed 137)...");
    let pass2: ThreeStageResult | null = null;
    try {
      pass2 = await makeRequest(137);
    } catch (err: any) {
      // If pass 2 fails due to credits/rate limit, use pass 1 as single-pass fallback
      console.warn(`Pass 2 failed (${err?.message}) — using single-pass results`);
    }

    if (!pass2) {
      console.warn("Using single-pass results (pass 2 failed or returned null)");
      const singlePass = pass1;
      const allRuleResults = [...singlePass.structural_violations, ...singlePass.formatting_violations, ...singlePass.reviewer_comments].map((v) => r(
        v.rule_id, v.severity, "FAIL", v.issue.substring(0, 100), v.issue,
        [`${v.issue}${v.exact_quote ? ` | Quote: "${v.exact_quote}"` : ""}`],
        [v.location], v.recommendation,
      ));
      return { ruleResults: allRuleResults, threeStage: singlePass, aiStatus: "partial" };
    }

    // ── Intersect: Only keep violations found in BOTH passes ──
    const intersectViolations = (a: StageViolation[], b: StageViolation[]): StageViolation[] => {
      return a.filter(va => {
        const vaKey = normalizeTextForMatch(va.rule_id) + "|" + normalizeTextForMatch(va.exact_quote || "");
        return b.some(vb => {
          const vbKey = normalizeTextForMatch(vb.rule_id) + "|" + normalizeTextForMatch(vb.exact_quote || "");
          if (vaKey === vbKey) return true;
          if (normalizeTextForMatch(va.rule_id) === normalizeTextForMatch(vb.rule_id)) {
            const issueOverlap = normalizeTextForMatch(va.issue).includes(normalizeTextForMatch(vb.issue).substring(0, 30))
              || normalizeTextForMatch(vb.issue).includes(normalizeTextForMatch(va.issue).substring(0, 30));
            const quoteOverlap = va.exact_quote && vb.exact_quote &&
              (normalizeTextForMatch(va.exact_quote).includes(normalizeTextForMatch(vb.exact_quote).substring(0, 20))
              || normalizeTextForMatch(vb.exact_quote).includes(normalizeTextForMatch(va.exact_quote).substring(0, 20)));
            return issueOverlap || quoteOverlap;
          }
          return false;
        });
      }).map(v => ({ ...v, confidence: "high" as const }));
    };

    // Collect violations found in only ONE pass as low-confidence
    const onlyInOnePass = (a: StageViolation[], b: StageViolation[], intersected: StageViolation[]): StageViolation[] => {
      const intersectedKeys = new Set(intersected.map(v => normalizeTextForMatch(v.rule_id) + "|" + normalizeTextForMatch(v.exact_quote || "")));
      return a.filter(va => {
        const key = normalizeTextForMatch(va.rule_id) + "|" + normalizeTextForMatch(va.exact_quote || "");
        return !intersectedKeys.has(key);
      }).map(v => ({ ...v, confidence: "low" as const }));
    };

    const structural = intersectViolations(pass1.structural_violations, pass2.structural_violations);
    const formatting = intersectViolations(pass1.formatting_violations, pass2.formatting_violations);
    const reviewer = intersectViolations(pass1.reviewer_comments, pass2.reviewer_comments);

    const structuralLow = onlyInOnePass(pass1.structural_violations, pass2.structural_violations, structural);
    const formattingLow = onlyInOnePass(pass1.formatting_violations, pass2.formatting_violations, formatting);
    const reviewerLow = onlyInOnePass(pass1.reviewer_comments, pass2.reviewer_comments, reviewer);

    // Combine high + low confidence violations
    const allStructural = [...structural, ...structuralLow];
    const allFormatting = [...formatting, ...formattingLow];
    const allReviewer = [...reviewer, ...reviewerLow];

    console.log(`Dual-pass results: Pass1=[${pass1.structural_violations.length}S,${pass1.formatting_violations.length}F,${pass1.reviewer_comments.length}R] Pass2=[${pass2.structural_violations.length}S,${pass2.formatting_violations.length}F,${pass2.reviewer_comments.length}R] High=[${structural.length}S,${formatting.length}F,${reviewer.length}R] Low=[${structuralLow.length}S,${formattingLow.length}F,${reviewerLow.length}R]`);

    const allRuleResults = [...allStructural, ...allFormatting, ...allReviewer].map((v) => r(
      v.rule_id, v.severity, "FAIL", v.issue.substring(0, 100), v.issue,
      [`${v.issue}${v.exact_quote ? ` | Quote: "${v.exact_quote}"` : ""}`],
      [v.location], v.recommendation,
    ));

    return {
      ruleResults: allRuleResults,
      threeStage: { structural_violations: allStructural, formatting_violations: allFormatting, reviewer_comments: allReviewer },
    };
  } catch (err) {
    console.error("AI compliance scan error:", err);
    return { ruleResults: [], threeStage: { structural_violations: [], formatting_violations: [], reviewer_comments: [] } };
  }
}

// ══════════════════════════════════════════════════════
// MERGE & DEDUPLICATE
// ══════════════════════════════════════════════════════

function mergeRuleResults(ruleResults: RuleResult[], aiResults: RuleResult[]): RuleResult[] {
  const merged = [...ruleResults];
  const seen = new Set(
    ruleResults
      .filter((r) => r.status === "FAIL")
      .map((r) => `${normalizeRuleId(r.rule_id)}|${(r.location || []).join("|").toLowerCase()}|${(r.evidence?.[0] || "").toLowerCase()}`)
  );

  for (const aiRule of aiResults) {
    const key = `${normalizeRuleId(aiRule.rule_id)}|${(aiRule.location || []).join("|").toLowerCase()}|${(aiRule.evidence?.[0] || "").toLowerCase()}`;
    if (!seen.has(key)) {
      merged.push(aiRule);
      seen.add(key);
    }
  }

  return merged;
}

// ══════════════════════════════════════════════════════
// GROUP 14 — DEEP OOXML CHECKS (fonts, numbering, indentation)
// ══════════════════════════════════════════════════════

function runDeepOoxmlRules(docxMeta: any, settings: ScanSettings): RuleResult[] {
  const results: RuleResult[] = [];
  if (!docxMeta) return results;

  const docDefaults = docxMeta.docDefaults || {};
  const themeFonts = docxMeta.themeFonts || {};
  const runDetails: any[] = docxMeta.paragraphRunDetails || [];
  const numberingDefs: any[] = docxMeta.numberingDefinitions || [];

  // R-DEEP-001: Default body font must be Times New Roman 12pt
  const expectedFont = "Times New Roman";
  const expectedSize = 12;
  const actualDefaultFont = docDefaults.defaultFont || themeFonts.minorLatin;
  const actualDefaultSize = docDefaults.defaultFontSize;

  if (actualDefaultFont && !actualDefaultFont.toLowerCase().includes("times")) {
    results.push(r("R-DEEP-001", "ERROR", "FAIL",
      `Default body font must be ${expectedFont}`, "Document default font",
      [`Default font is "${actualDefaultFont}" (expected "${expectedFont}")`],
      ["Document defaults / styles.xml"],
      `Set the default document font to ${expectedFont}.`));
  }
  if (actualDefaultSize && Math.abs(actualDefaultSize - expectedSize) > 0.5) {
    results.push(r("R-DEEP-001", "ERROR", "FAIL",
      `Default body font size must be ${expectedSize}pt`, "Document default font size",
      [`Default font size is ${actualDefaultSize}pt (expected ${expectedSize}pt)`],
      ["Document defaults / styles.xml"],
      `Set the default document font size to ${expectedSize}pt.`));
  }

  // R-DEEP-002: Body paragraphs using wrong font at the run level
  const normalRuns = runDetails.filter((p: any) =>
    (p.styleId === "Normal" || p.styleId === "BodyText" || p.styleId === "ListParagraph") &&
    p.fonts && p.fonts.length > 0
  );
  const wrongFontRuns = normalRuns.filter((p: any) =>
    p.fonts.some((f: string) => f && !f.toLowerCase().includes("times") && f !== "Symbol" && f !== "Wingdings")
  );
  if (wrongFontRuns.length > 0) {
    const examples = wrongFontRuns.slice(0, 3).map((p: any) =>
      `"${p.text.substring(0, 50)}…" uses [${p.fonts.join(", ")}]`
    );
    results.push(r("R-DEEP-002", "ERROR", "FAIL",
      "Body text runs must use Times New Roman", "Run-level font override detection",
      [`${wrongFontRuns.length} paragraph(s) contain runs with non-standard fonts. Examples: ${examples.join("; ")}`],
      ["Body text"],
      "Select all body text and change the font to Times New Roman. Check for pasted text from other sources."));
  }

  // R-DEEP-003: Body paragraphs using wrong font size at the run level
  const wrongSizeRuns = normalRuns.filter((p: any) =>
    p.fontSizes && p.fontSizes.some((s: number) => Math.abs(s - expectedSize) > 0.5)
  );
  if (wrongSizeRuns.length > 0) {
    const examples = wrongSizeRuns.slice(0, 3).map((p: any) =>
      `"${p.text.substring(0, 50)}…" uses [${p.fontSizes.join(", ")}]pt`
    );
    results.push(r("R-DEEP-003", "ERROR", "FAIL",
      "Body text must be 12pt", "Run-level font size check",
      [`${wrongSizeRuns.length} paragraph(s) contain runs with non-12pt sizes. Examples: ${examples.join("; ")}`],
      ["Body text"],
      "Select all body text and set font size to 12pt."));
  }

  // R-DEEP-004: First-line indentation consistency
  const indentedParas = normalRuns.filter((p: any) => p.indentFirstLine !== undefined);
  const nonIndentedParas = normalRuns.filter((p: any) => p.indentFirstLine === undefined && p.indentHanging === undefined);
  // If document has some indented and some not, flag inconsistency
  if (indentedParas.length > 5 && nonIndentedParas.length > 5) {
    const indentPct = Math.round((indentedParas.length / normalRuns.length) * 100);
    results.push(r("R-DEEP-004", "WARNING", "FAIL",
      "First-line indentation must be consistent", "Paragraph indentation consistency",
      [`${indentedParas.length} paragraphs have first-line indent, ${nonIndentedParas.length} do not (${indentPct}% indented)`],
      ["Body text"],
      "Apply consistent first-line indentation to all body paragraphs (typically 1.27 cm / 36pt)."));
  }

  // R-DEEP-005: Heading numbering format validation from numbering.xml
  if (numberingDefs.length > 0) {
    // Find numbering definitions used by headings
    const headingNumIds = new Set(
      runDetails.filter((p: any) => /^Heading/i.test(p.styleId) && p.numId).map((p: any) => p.numId)
    );
    for (const numId of headingNumIds) {
      const def = numberingDefs.find((d: any) => d.numId === numId);
      if (def && def.levels) {
        // Check level 0 (chapter level) uses decimal format
        const lvl0 = def.levels.find((l: any) => l.level === 0);
        if (lvl0 && lvl0.numFmt !== "decimal") {
          results.push(r("R-DEEP-005", "ERROR", "FAIL",
            "Chapter numbering must use decimal format", "Numbering definition format",
            [`Heading numbering (numId ${numId}) level 0 uses "${lvl0.numFmt}" format instead of "decimal"`],
            ["Heading numbering"],
            "Change heading numbering to use decimal format (1, 2, 3…)."));
        }
      }
    }
  }

  // R-DEEP-006: Theme fonts should match expected fonts
  if (themeFonts.majorLatin && !themeFonts.majorLatin.toLowerCase().includes("times")) {
    results.push(r("R-DEEP-006", "WARNING", "FAIL",
      "Theme heading font should be Times New Roman", "Theme font (majorLatin)",
      [`Theme heading font is "${themeFonts.majorLatin}" — headings may inherit this instead of Times New Roman`],
      ["Document theme"],
      "Update the document theme's major (heading) font to Times New Roman."));
  }
  if (themeFonts.minorLatin && !themeFonts.minorLatin.toLowerCase().includes("times")) {
    results.push(r("R-DEEP-006", "WARNING", "FAIL",
      "Theme body font should be Times New Roman", "Theme font (minorLatin)",
      [`Theme body font is "${themeFonts.minorLatin}" — body text may inherit this instead of Times New Roman`],
      ["Document theme"],
      "Update the document theme's minor (body) font to Times New Roman."));
  }

  // R-DEEP-007: Default line spacing from docDefaults
  if (docDefaults.defaultLineSpacing) {
    const expectedLineSpacing = 18; // 1.5 spacing = 18pt
    if (Math.abs(docDefaults.defaultLineSpacing - expectedLineSpacing) > 1) {
      results.push(r("R-DEEP-007", "ERROR", "FAIL",
        "Default line spacing must be 1.5 (18pt)", "Document default line spacing",
        [`Default line spacing is ${docDefaults.defaultLineSpacing}pt (expected 18pt / 1.5 spacing)`],
        ["Document defaults / styles.xml"],
        "Set the default paragraph line spacing to 1.5 (18pt)."));
    }
  }

  return results;
}

// ══════════════════════════════════════════════════════
// MAIN RULE RUNNER
// ══════════════════════════════════════════════════════

function runAllRules(docxMeta: any, text: string, settings: ScanSettings, refLists: ReferenceLists, templateData?: TemplateData): RuleResult[] {
  const hasRichDocxMeta = Array.isArray(docxMeta?.headings) && docxMeta.headings.length > 0;
  const headings = hasRichDocxMeta ? (docxMeta?.headings || []) : extractHeadingsFromText(text);
  const sections = docxMeta?.sections || [];
  const styles = docxMeta?.styles || [];
  const actualSizes = docxMeta?.actualHeadingFontSizes || {};
  const tocEntries = docxMeta?.tocEntries || [];
  const paragraphSpacings = docxMeta?.paragraphSpacings || [];

  const allRules: RuleResult[] = [
    ...runPageLayoutRules(sections, docxMeta),
    ...runTitlePageRules(text, settings),
    ...runHeadingRules(headings, styles, actualSizes, tocEntries),
    ...runParagraphRules(styles, text, paragraphSpacings),
    ...runCaptionRules(text, docxMeta),
    ...runTableRules(text, docxMeta),
    ...runTypographyRules(text),
    ...runTextFormattingRules(text, docxMeta, headings),
    ...runFigureRules(text, docxMeta),
    ...runEquationRules(text, docxMeta),
    ...runAbbreviationRules(text, docxMeta),
    ...runReferenceRules(text),
    ...runTemplateSectionRules(text, headings, refLists, templateData, docxMeta),
    ...runDeepOoxmlRules(docxMeta, settings),
  ];

  return allRules;
}

// ══════════════════════════════════════════════════════
// MAIN HANDLER
// ══════════════════════════════════════════════════════

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!lovableApiKey) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { text, scanId, docxMetadata, settings, templateId } = await req.json();

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return new Response(JSON.stringify({ error: "No text provided" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!scanId) {
      return new Response(JSON.stringify({ error: "No scanId provided" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const scanSettings: ScanSettings = {
      degree_level: settings?.degree_level || "masters",
      thesis_type: settings?.thesis_type || "monograph",
      language_mode: settings?.language_mode || "english_only",
      citation_style: settings?.citation_style || "APA",
      has_appendices: settings?.has_appendices || false,
      has_author_profile: settings?.has_author_profile || false,
    };

    const includeAiDetection = settings?.include_ai_detection !== false;

    const words = text.trim().split(/\s+/);
    const wordCount = words.length;
    const paragraphs = text.split(/\n\s*\n/).filter((p: string) => p.trim().length > 0);
    const paragraphCount = paragraphs.length;
    const truncatedText = text.substring(0, 30000);

    await supabase.from("scans").update({ status: "processing" }).eq("id", scanId).eq("user_id", user.id);

    // ── Fetch admin reference lists ──
    const { data: refRows } = await supabase
      .from("admin_reference_lists")
      .select("list_type, value");

    const refLists: ReferenceLists = {
      colleges: (refRows || []).filter((r: any) => r.list_type === "college").map((r: any) => r.value),
      departments: (refRows || []).filter((r: any) => r.list_type === "department").map((r: any) => r.value),
      deans: (refRows || []).filter((r: any) => r.list_type === "dean").map((r: any) => r.value),
      religious_phrases: (refRows || []).filter((r: any) => r.list_type === "religious_phrase").map((r: any) => r.value),
      declaration_template: (refRows || []).find((r: any) => r.list_type === "declaration_template")?.value || "",
    };
    console.log(`Reference lists loaded: ${refLists.colleges.length} colleges, ${refLists.deans.length} deans, ${refLists.religious_phrases.length} phrases`);

    // ── Fetch template data if a template was selected ──
    let templateData: TemplateData | null = null;
    if (templateId) {
      templateData = await fetchTemplateData(supabase, templateId);
      if (templateData) {
        console.log(`Template loaded: "${templateData.name}" (${templateData.category}), ${templateData.templateHeadings.length} headings`);
      } else {
        console.warn(`Template ${templateId} could not be loaded — proceeding without template comparison`);
      }
    }

    // ── Step 1: Run rule engine ──
    const ruleResults = runAllRules(docxMetadata, text, scanSettings, refLists, templateData || undefined);
    console.log(`Rule engine: ${ruleResults.length} rules evaluated, ${ruleResults.filter(r => r.status === "FAIL").length} failures`);

    // ── Step 2: Run AI compliance scan + AI figure analysis + AI detection in parallel ──
    const aiCompliancePromise = runAiComplianceScan(text, lovableApiKey, scanSettings, templateData || undefined);
    
    // AI figure analysis using vision
    const embeddedImages = docxMetadata?.embeddedImages || [];
    const mainSection = (docxMetadata?.sections || [])[0];
    const pageMargins = {
      left: mainSection?.marginLeft || 2.3,
      right: mainSection?.marginRight || 2.3,
      top: mainSection?.marginTop || 2.3,
      bottom: mainSection?.marginBottom || 2.5,
    };
    const aiFigurePromise = runAiFigureAnalysis(embeddedImages, lovableApiKey, pageMargins);

    let overallScore = 0;
    let sentenceScores: any[] = [];
    let aiDetectionStatus = includeAiDetection ? "success" : "skipped";

    let aiDetectionPromise: Promise<void>;
    if (includeAiDetection) {
      aiDetectionPromise = (async () => {
        const sentences = truncatedText
          .replace(/\n+/g, " ")
          .split(/(?<=[.!?])\s+/)
          .filter((s: string) => s.trim().length > 10)
          .slice(0, 30);

        const sentenceList = sentences.map((s: string, i: number) => `[${i}] ${s.trim()}`).join("\n");

        const aiAbort = new AbortController();
        const aiTimeout = setTimeout(() => aiAbort.abort(), 90000);

        let aiResponse: Response;
        try {
          aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            signal: aiAbort.signal,
            headers: {
              Authorization: `Bearer ${lovableApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              temperature: 0,
              seed: 42,
              model: "google/gemini-2.5-flash",
              messages: [
                {
                  role: "system",
                  content: `You are an expert academic integrity analyst specializing in detecting AI-generated text in academic theses and dissertations.

Your task is to analyze each sentence and determine the probability it was generated by AI (like ChatGPT, Claude, Gemini, etc.).

SCORING GUIDELINES:
- Score 0.0-0.2: Clearly human-written.
- Score 0.2-0.4: Likely human.
- Score 0.4-0.6: Ambiguous.
- Score 0.6-0.8: Likely AI-generated.
- Score 0.8-1.0: Almost certainly AI-generated.

IMPORTANT RULES:
- Ignore headers, section titles, figure/table captions, references.
- Academic formality alone is NOT an AI indicator.
- The overall_score (0-100) MUST be a weighted average of sentence scores × 100.
- Be conservative: when unsure, lean toward lower scores.`
                },
                { role: "user", content: `Analyze these sentences from a ${wordCount}-word academic document:\n\n${sentenceList}` }
              ],
              tools: [{
                type: "function",
                function: {
                  name: "report_ai_detection",
                  description: "Report AI detection results",
                  parameters: {
                    type: "object",
                    properties: {
                      overall_score: { type: "number", description: "AI probability 0-100" },
                      sentence_scores: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            index: { type: "number" }, score: { type: "number" }, sentence: { type: "string" }
                          },
                          required: ["index", "score", "sentence"], additionalProperties: false
                        }
                      }
                    },
                    required: ["overall_score", "sentence_scores"], additionalProperties: false
                  }
                }
              }],
              tool_choice: { type: "function", function: { name: "report_ai_detection" } },
            }),
          });
        } catch (fetchErr) {
          clearTimeout(aiTimeout);
          console.error("AI fetch failed:", fetchErr);
          aiDetectionStatus = "timeout";
          return;
        }
        clearTimeout(aiTimeout);

        if (aiResponse?.ok) {
          try {
            const aiResult = await aiResponse.json();
            const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
            if (toolCall) {
              const detection = JSON.parse(toolCall.function.arguments);
              overallScore = Math.round(Math.min(100, Math.max(0, detection.overall_score)));
              sentenceScores = (detection.sentence_scores || []).map((s: any) => ({
                sentence: s.sentence, score: s.score
              }));
            }
          } catch (parseErr) {
            console.error("AI parse error:", parseErr);
            aiDetectionStatus = "parse_error";
          }
        } else if (aiResponse) {
          const status = aiResponse.status;
          const errBody = await aiResponse.text().catch(() => "");
          console.error(`AI detection error: ${status} - ${errBody}`);
          aiDetectionStatus = status === 402 ? "credits_exhausted" : status === 429 ? "rate_limited" : "api_error";
        }
      })();
    } else {
      aiDetectionPromise = Promise.resolve();
      console.log("AI detection skipped — compliance-only scan");
    }

    // Wait for all AI calls to complete
    const [aiComplianceResult, aiFigureResults] = await Promise.all([aiCompliancePromise, aiFigurePromise]);
    await aiDetectionPromise;
    console.log(`AI 3-stage scan: ${aiComplianceResult.ruleResults.length} violations, structural=${aiComplianceResult.threeStage.structural_violations.length}, formatting=${aiComplianceResult.threeStage.formatting_violations.length}, reviewer=${aiComplianceResult.threeStage.reviewer_comments.length}`);
    console.log(`AI figure analysis: ${aiFigureResults.length} figure issues found`);

    // ── Step 3: Merge + validate results ──
    const allAiResults = [...aiComplianceResult.ruleResults, ...aiFigureResults];
    const mergedResults = mergeRuleResults(ruleResults, allAiResults);
    const validatedResults = mergedResults.filter((rule) => isEvidenceBackedViolation(rule));
    console.log(`Total after merge: ${mergedResults.length} rules, ${mergedResults.filter(r => r.status === "FAIL").length} failures`);
    console.log(`After evidence validation: ${validatedResults.length} rules, ${validatedResults.filter(r => r.status === "FAIL").length} failures`);

    // ── Step 4: Calculate compliance score using 3-stage scoring ──
    const processingTime = Date.now() - startTime;
    let riskLevel = "low";
    if (overallScore >= 60) riskLevel = "high";
    else if (overallScore >= 30) riskLevel = "medium";

    const detectedIssues = toComplianceIssues(validatedResults);
    const failedRules = validatedResults.filter(r => r.status === "FAIL");
    const errorCount = failedRules.filter(r => r.severity === "ERROR").length;
    const warningCount = failedRules.filter(r => r.severity === "WARNING").length;
    const passCount = validatedResults.filter(r => r.status === "PASS").length;
    const needsReviewCount = validatedResults.filter(r => r.status === "NEEDS_REVIEW").length;
    const totalRulesEvaluated = validatedResults.length;

    // 3-stage scoring: -5 structural, -3 formatting, -2 reviewer
    const threeStage = aiComplianceResult.threeStage;
    const structuralDeductions = threeStage.structural_violations.length * 5;
    const formattingDeductions = threeStage.formatting_violations.length * 3;
    const reviewerDeductions = threeStage.reviewer_comments.length * 2;
    const complianceScore = Math.round(Math.max(0, Math.min(100, 100 - structuralDeductions - formattingDeductions - reviewerDeductions)));

    const violationRules = validatedResults.filter(r => r.status === "FAIL");

    const complianceData = {
      rules: violationRules,
      issues: detectedIssues,
      structural_violations: threeStage.structural_violations,
      formatting_violations: threeStage.formatting_violations,
      reviewer_comments: threeStage.reviewer_comments,
      message: detectedIssues.length === 0 && threeStage.structural_violations.length === 0 && threeStage.formatting_violations.length === 0 && threeStage.reviewer_comments.length === 0
        ? "Document fully complies with the dissertation template. No violations detected."
        : undefined,
      score: complianceScore,
      error_count: errorCount,
      warning_count: warningCount,
      needs_review_count: needsReviewCount,
      pass_count: passCount,
      total_rules: totalRulesEvaluated,
      settings: scanSettings,
      ai_detection_status: aiDetectionStatus,
      ai_compliance_status: (aiComplianceResult as any).aiStatus || "success",
      include_ai_detection: includeAiDetection,
      docx_metadata: docxMetadata ? {
        defaults: docxMetadata.defaults || null,
        themeFonts: docxMetadata.themeFonts || null,
        numberingDefs: docxMetadata.numberingDefs || null,
        paragraphs: (docxMetadata.paragraphs || []).slice(0, 10),
      } : null,
    };

    await supabase.from("scans").update({
      status: "completed",
      overall_score: overallScore,
      sentence_scores: sentenceScores,
      word_count: wordCount,
      paragraph_count: paragraphCount,
      processing_time_ms: processingTime,
      full_text: text.substring(0, 200000),
      full_analysis: complianceData,
      risk_level: riskLevel,
    }).eq("id", scanId).eq("user_id", user.id);

    // Increment profile scan counters
    const { data: profile } = await supabase
      .from("profiles")
      .select("scans_today, total_scans, scans_today_reset_at")
      .eq("user_id", user.id)
      .single();

    if (profile) {
      const today = new Date().toISOString().split("T")[0];
      const resetDate = profile.scans_today_reset_at || "";
      const scansToday = resetDate === today ? (profile.scans_today || 0) + 1 : 1;
      const totalScans = (profile.total_scans || 0) + 1;
      await supabase.from("profiles").update({
        scans_today: scansToday, total_scans: totalScans, scans_today_reset_at: today,
      }).eq("user_id", user.id);
    }

    return new Response(JSON.stringify({
      overallScore, sentenceScores, wordCount, paragraphCount,
      processingTimeMs: processingTime, scanId, riskLevel, compliance: complianceData,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (error) {
    console.error("Edge function error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
