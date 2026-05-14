import JSZip from "jszip";

export interface EmbeddedImageInfo {
  rId: string;
  fileName: string;
  widthEmu: number;
  heightEmu: number;
  widthCm: number;
  heightCm: number;
  contentType: string;
  base64?: string; // only for first N images sent to AI
  anchorType: "inline" | "anchor" | "unknown";
  paragraphContext: string; // nearby text for context
}

export interface DocxMetadata {
  sections: SectionProps[];
  headings: HeadingInfo[];
  styles: StyleInfo[];
  fonts: string[];
  tableCount: number;
  boldCount: number;
  nonStandardFontCount: number;
  actualHeadingFontSizes: Record<string, number>;
  wordCount: number;
  tableFormats: TableFormatInfo[];
  hasColoredText: boolean;
  coloredTextCount: number;
  colorSamples: string[];
  tocEntries: string[];
  figureLabels: string[];
  tableLabels: string[];
  paragraphSpacings: ParagraphSpacingInfo[];
  listOfFiguresEntries: string[];
  listOfTablesEntries: string[];
  hasListOfAbbreviations: boolean;
  abbreviationListEntries: string[];
  equationLabels: string[];
  footerHasPageNumber: boolean;
  headerHasPageNumber: boolean;
  firstPageHasPageNumber: boolean;
  embeddedImages: EmbeddedImageInfo[];
  // Deep OOXML fields
  docDefaults: DocDefaults;
  numberingDefinitions: NumberingDefinition[];
  paragraphRunDetails: ParagraphRunDetail[];
  themeFonts: ThemeFonts;
}

export interface DocDefaults {
  defaultFont?: string;
  defaultFontSize?: number; // points
  defaultSpaceBefore?: number;
  defaultSpaceAfter?: number;
  defaultLineSpacing?: number;
}

export interface NumberingDefinition {
  abstractNumId: string;
  numId: string;
  levels: NumberingLevel[];
}

export interface NumberingLevel {
  level: number;
  numFmt: string; // decimal, lowerLetter, upperRoman, bullet, etc.
  lvlText: string; // e.g. "%1.", "%1.%2"
  start: number;
  indent?: number; // points
  font?: string;
}

export interface ParagraphRunDetail {
  styleId: string;
  text: string; // first 100 chars
  fonts: string[];
  fontSizes: number[]; // points
  bold: boolean;
  italic: boolean;
  indentLeft?: number; // points
  indentRight?: number; // points
  indentFirstLine?: number; // points
  indentHanging?: number; // points
  numId?: string;
  numLevel?: number;
}

export interface ThemeFonts {
  majorLatin?: string; // headings
  minorLatin?: string; // body
  majorEastAsia?: string;
  minorEastAsia?: string;
  majorComplexScript?: string;
  minorComplexScript?: string;
}

export interface ParagraphSpacingInfo {
  styleId: string;
  lineSpacing?: number;
  spaceAfter?: number;
  spaceBefore?: number;
  alignment?: string;
  text: string;
}

export interface TableFormatInfo {
  index: number;
  borders: { top?: string; bottom?: string; left?: string; right?: string; insideH?: string; insideV?: string };
  headerShading?: string;
  cellFont?: string;
  cellFontSize?: number;
  cellAlignment?: string;
  cellPadding?: { top?: number; bottom?: number; left?: number; right?: number };
}

export interface SectionProps {
  index: number;
  pageWidth: number;
  pageHeight: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  orientation?: string;
  titlePg?: boolean;
}

export interface HeadingInfo {
  text: string;
  level: number;
  styleName: string;
}

export interface StyleInfo {
  styleId: string;
  name: string;
  type: string;
  font?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  spaceBefore?: number;
  spaceAfter?: number;
  lineSpacing?: number;
  alignment?: string;
}

function twipsToCm(twips: number): number {
  return Math.round((twips / 1440) * 2.54 * 100) / 100;
}

function halfPtsToPoints(halfPts: number): number {
  return halfPts / 2;
}

function twentiethsToPoints(val: number): number {
  return val / 20;
}

function getAttr(xml: string, tag: string, attr: string): string | null {
  const tagPattern = new RegExp(`<${tag}[^>]*\\s${attr}="([^"]*)"`, "i");
  const match = xml.match(tagPattern);
  return match ? match[1] : null;
}

function getAttrFromElement(element: string, attr: string): string | null {
  const pattern = new RegExp(`${attr}="([^"]*)"`, "i");
  const match = element.match(pattern);
  return match ? match[1] : null;
}

function extractSections(documentXml: string): SectionProps[] {
  const sections: SectionProps[] = [];
  const sectPrRegex = /<w:sectPr[\s>][\s\S]*?<\/w:sectPr>/g;
  let match;
  let index = 0;

  while ((match = sectPrRegex.exec(documentXml)) !== null) {
    const sectPr = match[0];

    const pgSzW = getAttr(sectPr, "w:pgSz", "w:w");
    const pgSzH = getAttr(sectPr, "w:pgSz", "w:h");
    const mTop = getAttr(sectPr, "w:pgMar", "w:top");
    const mBottom = getAttr(sectPr, "w:pgMar", "w:bottom");
    const mLeft = getAttr(sectPr, "w:pgMar", "w:left");
    const mRight = getAttr(sectPr, "w:pgMar", "w:right");
    const orient = getAttr(sectPr, "w:pgSz", "w:orient");
    const titlePg = /<w:titlePg\s*\/>/.test(sectPr);

    sections.push({
      index: index + 1,
      pageWidth: pgSzW ? twipsToCm(parseInt(pgSzW)) : 0,
      pageHeight: pgSzH ? twipsToCm(parseInt(pgSzH)) : 0,
      marginTop: mTop ? twipsToCm(parseInt(mTop)) : 0,
      marginBottom: mBottom ? twipsToCm(parseInt(mBottom)) : 0,
      marginLeft: mLeft ? twipsToCm(parseInt(mLeft)) : 0,
      marginRight: mRight ? twipsToCm(parseInt(mRight)) : 0,
      orientation: orient || "portrait",
      titlePg,
    });
    index++;
  }

  return sections;
}

function extractHeadings(documentXml: string): HeadingInfo[] {
  const headings: HeadingInfo[] = [];
  const paraRegex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  let match;

  while ((match = paraRegex.exec(documentXml)) !== null) {
    const para = match[0];
    const pStyleMatch = para.match(/<w:pStyle\s+w:val="([^"]*)"/)
    if (!pStyleMatch) continue;

    const styleName = pStyleMatch[1];
    const headingMatch = styleName.match(/^Heading(\d+)$/i) || styleName.match(/^heading\s*(\d+)$/i);
    if (!headingMatch) continue;

    const level = parseInt(headingMatch[1]);
    const textParts: string[] = [];
    const tRegex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
    let tMatch;
    while ((tMatch = tRegex.exec(para)) !== null) {
      textParts.push(tMatch[1]);
    }

    const text = textParts.join("").trim();
    if (text) {
      headings.push({ text, level, styleName });
    }
  }

  return headings;
}

function extractStyles(stylesXml: string): StyleInfo[] {
  const styles: StyleInfo[] = [];
  const styleRegex = /<w:style[\s][\s\S]*?<\/w:style>/g;
  let match;

  while ((match = styleRegex.exec(stylesXml)) !== null) {
    const style = match[0];
    const styleId = getAttrFromElement(style, "w:styleId");
    const type = getAttrFromElement(style, "w:type");
    if (!styleId) continue;

    const nameMatch = style.match(/<w:name\s+w:val="([^"]*)"/);
    const name = nameMatch ? nameMatch[1] : styleId;
    if (type !== "paragraph" && type !== "character") continue;

    const fontMatch = style.match(/<w:rFonts[^>]*w:ascii="([^"]*)"/);
    const font = fontMatch ? fontMatch[1] : undefined;
    const szMatch = style.match(/<w:sz\s+w:val="([^"]*)"/);
    const fontSize = szMatch ? halfPtsToPoints(parseInt(szMatch[1])) : undefined;
    const bold = /<w:b(?:\s|\/|>)/.test(style) && !/<w:b\s+w:val="(?:0|false)"/.test(style);
    const italic = /<w:i(?:\s|\/|>)/.test(style) && !/<w:i\s+w:val="(?:0|false)"/.test(style);

    const spacingMatch = style.match(/<w:spacing[^>]*>/);
    let spaceBefore: number | undefined;
    let spaceAfter: number | undefined;
    let lineSpacing: number | undefined;

    if (spacingMatch) {
      const sp = spacingMatch[0];
      const beforeMatch = sp.match(/w:before="(\d+)"/);
      const afterMatch = sp.match(/w:after="(\d+)"/);
      const lineMatch = sp.match(/w:line="(\d+)"/);
      if (beforeMatch) spaceBefore = twentiethsToPoints(parseInt(beforeMatch[1]));
      if (afterMatch) spaceAfter = twentiethsToPoints(parseInt(afterMatch[1]));
      if (lineMatch) lineSpacing = twentiethsToPoints(parseInt(lineMatch[1]));
    }

    const jcMatch = style.match(/<w:jc\s+w:val="([^"]*)"/);
    const alignment = jcMatch ? jcMatch[1] : undefined;

    styles.push({ styleId, name, type: type || "unknown", font, fontSize, bold, italic, spaceBefore, spaceAfter, lineSpacing, alignment });
  }

  return styles;
}

function countFormatting(documentXml: string): { boldCount: number; fonts: string[]; nonStandardFontCount: number } {
  const boldMatches = documentXml.match(/<w:b(?:\s|\/|>)/g) || [];
  const boldCount = boldMatches.length;
  const fontSet = new Set<string>();
  const fontRegex = /w:ascii="([^"]*)"/g;
  let m;
  while ((m = fontRegex.exec(documentXml)) !== null) {
    fontSet.add(m[1]);
  }
  const nonStdRegex = /<w:rFonts[^>]*>/g;
  const nonStandardFontCount = (documentXml.match(nonStdRegex) || []).length;
  return { boldCount, fonts: Array.from(fontSet), nonStandardFontCount };
}

function countTables(documentXml: string): number {
  return (documentXml.match(/<w:tbl[\s>]/g) || []).length;
}

function extractTableFormats(documentXml: string): TableFormatInfo[] {
  const tables: TableFormatInfo[] = [];
  const tblRegex = /<w:tbl[\s>][\s\S]*?<\/w:tbl>/g;
  let m;
  let idx = 0;
  while ((m = tblRegex.exec(documentXml)) !== null) {
    idx++;
    const tbl = m[0];
    const info: TableFormatInfo = { index: idx, borders: {} };

    const bordersMatch = tbl.match(/<w:tblBorders>([\s\S]*?)<\/w:tblBorders>/);
    if (bordersMatch) {
      const b = bordersMatch[1];
      const getBorder = (side: string) => {
        const sideM = b.match(new RegExp(`<w:${side}[^>]*w:val="([^"]*)"`, "i"));
        return sideM ? sideM[1] : undefined;
      };
      info.borders = {
        top: getBorder("top"), bottom: getBorder("bottom"),
        left: getBorder("left"), right: getBorder("right"),
        insideH: getBorder("insideH"), insideV: getBorder("insideV"),
      };
    }

    const firstRowMatch = tbl.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/);
    if (firstRowMatch) {
      const shadingMatch = firstRowMatch[0].match(/<w:shd[^>]*w:fill="([^"]*)"/);
      if (shadingMatch && shadingMatch[1] !== "auto") info.headerShading = shadingMatch[1];
    }

    const cellFontMatch = tbl.match(/<w:rFonts[^>]*w:ascii="([^"]*)"/);
    if (cellFontMatch) info.cellFont = cellFontMatch[1];
    const cellSzMatch = tbl.match(/<w:sz\s+w:val="([^"]*)"/);
    if (cellSzMatch) info.cellFontSize = halfPtsToPoints(parseInt(cellSzMatch[1]));
    const jcMatch = tbl.match(/<w:tc[\s>][\s\S]*?<w:jc\s+w:val="([^"]*)"/);
    if (jcMatch) info.cellAlignment = jcMatch[1];

    const cellMarMatch = tbl.match(/<w:tblCellMar>([\s\S]*?)<\/w:tblCellMar>/);
    if (cellMarMatch) {
      const cm = cellMarMatch[1];
      const getMargin = (side: string) => {
        const sM = cm.match(new RegExp(`<w:${side}[^>]*w:w="(\\d+)"`, "i"));
        return sM ? twentiethsToPoints(parseInt(sM[1])) : undefined;
      };
      info.cellPadding = {
        top: getMargin("top"), bottom: getMargin("bottom"),
        left: getMargin("left") || getMargin("start"),
        right: getMargin("right") || getMargin("end"),
      };
    }

    tables.push(info);
  }
  return tables;
}

function extractActualHeadingFontSizes(documentXml: string): Record<string, number> {
  const result: Record<string, number> = {};
  const regex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  let m;
  while ((m = regex.exec(documentXml)) !== null) {
    const para = m[0];
    const ps = para.match(/<w:pStyle\s+w:val="([^"]*)"/);
    if (!ps) continue;
    const hm = ps[1].match(/^Heading(\d+)$/i);
    if (!hm) continue;
    const styleName = ps[1];
    if (result[styleName]) continue;
    const rprMatch = para.match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
    if (rprMatch) {
      const szMatch = rprMatch[0].match(/<w:sz\s+w:val="([^"]*)"/);
      if (szMatch) {
        result[styleName] = halfPtsToPoints(parseInt(szMatch[1]));
      }
    }
  }
  return result;
}

function countWords(documentXml: string): number {
  const texts: string[] = [];
  const tr = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let tm;
  while ((tm = tr.exec(documentXml)) !== null) texts.push(tm[1]);
  return texts.join(" ").split(/\s+/).filter(Boolean).length;
}

function extractColorInfo(documentXml: string): { hasColoredText: boolean; coloredTextCount: number; colorSamples: string[] } {
  const colorRegex = /<w:color\s+w:val="([^"]*)"[^>]*>/gi;
  let match;
  let count = 0;
  const samples: string[] = [];
  while ((match = colorRegex.exec(documentXml)) !== null) {
    const color = match[1].toUpperCase();
    if (color !== "000000" && color !== "AUTO" && color !== "FFFFFF") {
      count++;
      if (samples.length < 5) samples.push(color);
    }
  }
  return { hasColoredText: count > 0, coloredTextCount: count, colorSamples: samples };
}

function extractTocEntries(documentXml: string): string[] {
  const entries: string[] = [];
  // TOC paragraphs typically use styles like TOC1, TOC2, etc.
  const paraRegex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  let match;
  while ((match = paraRegex.exec(documentXml)) !== null) {
    const para = match[0];
    const pStyleMatch = para.match(/<w:pStyle\s+w:val="([^"]*)"/);
    if (!pStyleMatch) continue;
    const styleName = pStyleMatch[1];
    if (/^TOC\d$/i.test(styleName) || /^toc\s*\d$/i.test(styleName)) {
      const textParts: string[] = [];
      const tRegex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
      let tMatch;
      while ((tMatch = tRegex.exec(para)) !== null) {
        textParts.push(tMatch[1]);
      }
      const text = textParts.join("").trim();
      if (text) entries.push(text);
    }
  }
  return entries;
}

function extractLabelsFromText(documentXml: string, prefix: string): string[] {
  const labels: string[] = [];
  const fullText = extractAllText(documentXml);
  const regex = new RegExp(`${prefix}\\s+\\d+[\\.]?\\d*`, "gi");
  let m;
  while ((m = regex.exec(fullText)) !== null) {
    labels.push(m[0].trim());
  }
  return [...new Set(labels)];
}

function extractAllText(documentXml: string): string {
  const texts: string[] = [];
  const tr = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let tm;
  while ((tm = tr.exec(documentXml)) !== null) texts.push(tm[1]);
  return texts.join(" ");
}

function extractListOfSection(documentXml: string, sectionName: string): string[] {
  // Extract entries from "List of Figures", "List of Tables", etc.
  const entries: string[] = [];
  const fullText = extractAllText(documentXml);
  const lines = fullText.split(/\n/);
  let inSection = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (new RegExp(`list\\s+of\\s+${sectionName}`, "i").test(trimmed)) {
      inSection = true;
      continue;
    }
    if (inSection) {
      if (/^(chapter|list\s+of|table\s+of\s+contents|abstract|acknowledg|dedication)/i.test(trimmed)) {
        break;
      }
      if (trimmed.length > 3) entries.push(trimmed);
    }
  }
  return entries;
}

function extractAbbreviationList(documentXml: string): { hasSection: boolean; entries: string[] } {
  const fullText = extractAllText(documentXml);
  const lines = fullText.split(/\s{2,}|\n/);
  let inSection = false;
  const entries: string[] = [];
  let hasSection = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/list\s+of\s+abbreviations/i.test(trimmed)) {
      inSection = true;
      hasSection = true;
      continue;
    }
    if (inSection) {
      if (/^(chapter|list\s+of|table\s+of\s+contents|abstract|acknowledg|dedication|introduction)/i.test(trimmed)) {
        break;
      }
      // Abbreviation entries typically start with uppercase letters
      const abbrMatch = trimmed.match(/^([A-Z][A-Z0-9]{1,10})\b/);
      if (abbrMatch) entries.push(abbrMatch[1]);
    }
  }
  return { hasSection, entries };
}

function extractEquationLabels(documentXml: string): string[] {
  const fullText = extractAllText(documentXml);
  const labels: string[] = [];
  // Match patterns like (3.1), (3.2), (4.1) at end of lines or after equations
  const regex = /\((\d+\.\d+)\)/g;
  let m;
  while ((m = regex.exec(fullText)) !== null) {
    labels.push(m[1]);
  }
  return labels;
}

function extractHeaderFooterInfo(zip: JSZip): { footerHasPageNumber: boolean; headerHasPageNumber: boolean; firstPageHasPageNumber: boolean } {
  let footerHasPageNumber = false;
  let headerHasPageNumber = false;
  let firstPageHasPageNumber = false;

  // Check all footer files
  const footerFiles = Object.keys(zip.files).filter(f => /^word\/footer\d*\.xml$/i.test(f));
  const headerFiles = Object.keys(zip.files).filter(f => /^word\/header\d*\.xml$/i.test(f));

  // We'll check synchronously by looking at file names - actual content check happens in async
  return { footerHasPageNumber, headerHasPageNumber, firstPageHasPageNumber };
}

async function extractHeaderFooterInfoAsync(zip: JSZip): Promise<{ footerHasPageNumber: boolean; headerHasPageNumber: boolean; firstPageHasPageNumber: boolean }> {
  let footerHasPageNumber = false;
  let headerHasPageNumber = false;
  let firstPageHasPageNumber = false;

  const footerFiles = Object.keys(zip.files).filter(f => /^word\/footer\d*\.xml$/i.test(f));
  const headerFiles = Object.keys(zip.files).filter(f => /^word\/header\d*\.xml$/i.test(f));

  for (const f of footerFiles) {
    const content = await zip.file(f)?.async("text");
    if (content && /<w:fldChar[^>]*w:fldCharType="begin"/.test(content) && /PAGE/i.test(content)) {
      footerHasPageNumber = true;
    }
    // Also check for simple page number field
    if (content && /<w:fldSimple[^>]*PAGE/i.test(content)) {
      footerHasPageNumber = true;
    }
  }

  for (const f of headerFiles) {
    const content = await zip.file(f)?.async("text");
    if (content && /<w:fldChar[^>]*w:fldCharType="begin"/.test(content) && /PAGE/i.test(content)) {
      headerHasPageNumber = true;
    }
    if (content && /<w:fldSimple[^>]*PAGE/i.test(content)) {
      headerHasPageNumber = true;
    }
  }

  return { footerHasPageNumber, headerHasPageNumber, firstPageHasPageNumber };
}

function extractParagraphSpacings(documentXml: string): ParagraphSpacingInfo[] {
  const spacings: ParagraphSpacingInfo[] = [];
  const paraRegex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  let match;
  let count = 0;

  while ((match = paraRegex.exec(documentXml)) !== null && count < 200) {
    const para = match[0];
    const pStyleMatch = para.match(/<w:pStyle\s+w:val="([^"]*)"/);
    const styleId = pStyleMatch ? pStyleMatch[1] : "Normal";

    // Skip heading styles
    if (/^Heading/i.test(styleId) || /^TOC/i.test(styleId)) continue;

    const textParts: string[] = [];
    const tRegex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
    let tMatch;
    while ((tMatch = tRegex.exec(para)) !== null) {
      textParts.push(tMatch[1]);
    }
    const text = textParts.join("").trim();
    if (text.length < 10) continue;

    // Extract paragraph-level spacing overrides
    const pPrMatch = para.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/);
    let lineSpacing: number | undefined;
    let spaceAfter: number | undefined;
    let spaceBefore: number | undefined;
    let alignment: string | undefined;

    if (pPrMatch) {
      const pPr = pPrMatch[1];
      const spacingMatch = pPr.match(/<w:spacing[^>]*>/);
      if (spacingMatch) {
        const sp = spacingMatch[0];
        const lineMatch = sp.match(/w:line="(\d+)"/);
        const afterMatch = sp.match(/w:after="(\d+)"/);
        const beforeMatch = sp.match(/w:before="(\d+)"/);
        if (lineMatch) lineSpacing = twentiethsToPoints(parseInt(lineMatch[1]));
        if (afterMatch) spaceAfter = twentiethsToPoints(parseInt(afterMatch[1]));
        if (beforeMatch) spaceBefore = twentiethsToPoints(parseInt(beforeMatch[1]));
      }
      const jcMatch = pPr.match(/<w:jc\s+w:val="([^"]*)"/);
      if (jcMatch) alignment = jcMatch[1];
    }

    if (lineSpacing || spaceAfter || spaceBefore || alignment) {
      spacings.push({ styleId, lineSpacing, spaceAfter, spaceBefore, alignment, text: text.substring(0, 80) });
      count++;
    }
  }

  return spacings;
}

function emuToCm(emu: number): number {
  return Math.round((emu / 914400) * 2.54 * 100) / 100;
}

function extractEmbeddedImages(documentXml: string): Omit<EmbeddedImageInfo, 'base64' | 'contentType'>[] {
  const images: Omit<EmbeddedImageInfo, 'base64' | 'contentType'>[] = [];
  
  // Match drawing elements containing images
  const drawingRegex = /<w:drawing>([\s\S]*?)<\/w:drawing>/g;
  let drawMatch;
  
  while ((drawMatch = drawingRegex.exec(documentXml)) !== null) {
    const drawing = drawMatch[1];
    
    // Get image relationship ID
    const blipMatch = drawing.match(/<a:blip[^>]*r:embed="([^"]*)"/);
    if (!blipMatch) continue;
    const rId = blipMatch[1];
    
    // Get dimensions from extent
    const extentMatch = drawing.match(/<wp:extent\s+cx="(\d+)"\s+cy="(\d+)"/);
    const widthEmu = extentMatch ? parseInt(extentMatch[1]) : 0;
    const heightEmu = extentMatch ? parseInt(extentMatch[2]) : 0;
    
    // Determine anchor type
    const anchorType = /<wp:inline/.test(drawing) ? "inline" as const
      : /<wp:anchor/.test(drawing) ? "anchor" as const
      : "unknown" as const;
    
    // Get nearby paragraph text for context
    const drawingPos = drawMatch.index;
    const surroundingStart = Math.max(0, drawingPos - 200);
    const surroundingEnd = Math.min(documentXml.length, drawingPos + drawMatch[0].length + 200);
    const surrounding = documentXml.substring(surroundingStart, surroundingEnd);
    const textParts: string[] = [];
    const tRegex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
    let tMatch;
    while ((tMatch = tRegex.exec(surrounding)) !== null) {
      textParts.push(tMatch[1]);
    }
    const paragraphContext = textParts.join(" ").trim().substring(0, 150);
    
    images.push({
      rId,
      fileName: "",
      widthCm: emuToCm(widthEmu),
      heightCm: emuToCm(heightEmu),
      widthEmu,
      heightEmu,
      anchorType,
      paragraphContext,
    });
  }
  
  return images;
}

async function resolveImageFiles(
  zip: JSZip,
  documentXml: string,
  imageInfos: Omit<EmbeddedImageInfo, 'base64' | 'contentType'>[],
  maxImagesToExtract: number = 5
): Promise<EmbeddedImageInfo[]> {
  // Parse relationships to map rId -> file path
  const relsFile = zip.file("word/_rels/document.xml.rels");
  const relsXml = relsFile ? await relsFile.async("text") : "";
  
  const relMap: Record<string, string> = {};
  const relRegex = /<Relationship[^>]*Id="([^"]*)"[^>]*Target="([^"]*)"[^>]*Type="[^"]*image"[^>]*>/gi;
  // Also try alternate attribute order
  const relRegex2 = /<Relationship[^>]*Type="[^"]*image"[^>]*Id="([^"]*)"[^>]*Target="([^"]*)"[^>]*>/gi;
  
  let relMatch;
  while ((relMatch = relRegex.exec(relsXml)) !== null) {
    relMap[relMatch[1]] = relMatch[2];
  }
  while ((relMatch = relRegex2.exec(relsXml)) !== null) {
    relMap[relMatch[1]] = relMatch[2];
  }
  
  // Also try a more generic parse
  const genericRelRegex = /<Relationship[^>]+>/g;
  while ((relMatch = genericRelRegex.exec(relsXml)) !== null) {
    const rel = relMatch[0];
    if (/image/i.test(rel)) {
      const idMatch = rel.match(/Id="([^"]*)"/);
      const targetMatch = rel.match(/Target="([^"]*)"/);
      if (idMatch && targetMatch) {
        relMap[idMatch[1]] = targetMatch[1];
      }
    }
  }
  
  const result: EmbeddedImageInfo[] = [];
  let extractedCount = 0;
  
  for (const info of imageInfos) {
    const target = relMap[info.rId];
    const fileName = target ? target.replace(/^.*\//, '') : `unknown_${info.rId}`;
    const filePath = target ? (target.startsWith('/') ? target.substring(1) : `word/${target}`) : '';
    
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    const contentType = ext === 'png' ? 'image/png'
      : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
      : ext === 'gif' ? 'image/gif'
      : ext === 'emf' ? 'image/x-emf'
      : ext === 'wmf' ? 'image/x-wmf'
      : `image/${ext}`;
    
    let base64: string | undefined;
    
    // Only extract base64 for first N images, skip EMF/WMF (not useful for AI vision)
    if (extractedCount < maxImagesToExtract && filePath && !['emf', 'wmf'].includes(ext)) {
      const imageFile = zip.file(filePath);
      if (imageFile) {
        try {
          const data = await imageFile.async("base64");
          // Cap at 500KB base64 (~375KB raw) to keep payload reasonable
          if (data.length < 500000) {
            base64 = `data:${contentType};base64,${data}`;
            extractedCount++;
          }
        } catch (e) {
          console.warn(`Could not extract image ${fileName}:`, e);
        }
      }
    }
    
    result.push({
      ...info,
      fileName,
      contentType,
      base64,
    });
  }
  
  return result;
}

// ── Extract document defaults from styles.xml ──
function extractDocDefaults(stylesXml: string): DocDefaults {
  const defaults: DocDefaults = {};
  const docDefaultsMatch = stylesXml.match(/<w:docDefaults>([\s\S]*?)<\/w:docDefaults>/);
  if (!docDefaultsMatch) return defaults;
  const block = docDefaultsMatch[1];

  // Default run properties
  const rPrMatch = block.match(/<w:rPrDefault>([\s\S]*?)<\/w:rPrDefault>/);
  if (rPrMatch) {
    const rPr = rPrMatch[1];
    const fontMatch = rPr.match(/<w:rFonts[^>]*w:ascii="([^"]*)"/);
    if (fontMatch) defaults.defaultFont = fontMatch[1];
    const szMatch = rPr.match(/<w:sz\s+w:val="([^"]*)"/);
    if (szMatch) defaults.defaultFontSize = halfPtsToPoints(parseInt(szMatch[1]));
  }

  // Default paragraph properties
  const pPrMatch = block.match(/<w:pPrDefault>([\s\S]*?)<\/w:pPrDefault>/);
  if (pPrMatch) {
    const pPr = pPrMatch[1];
    const spacingMatch = pPr.match(/<w:spacing[^>]*>/);
    if (spacingMatch) {
      const sp = spacingMatch[0];
      const beforeMatch = sp.match(/w:before="(\d+)"/);
      const afterMatch = sp.match(/w:after="(\d+)"/);
      const lineMatch = sp.match(/w:line="(\d+)"/);
      if (beforeMatch) defaults.defaultSpaceBefore = twentiethsToPoints(parseInt(beforeMatch[1]));
      if (afterMatch) defaults.defaultSpaceAfter = twentiethsToPoints(parseInt(afterMatch[1]));
      if (lineMatch) defaults.defaultLineSpacing = twentiethsToPoints(parseInt(lineMatch[1]));
    }
  }

  return defaults;
}

// ── Extract numbering definitions from word/numbering.xml ──
function extractNumberingDefs(numberingXml: string): NumberingDefinition[] {
  if (!numberingXml) return [];
  const defs: NumberingDefinition[] = [];

  // Parse abstractNum elements
  const abstractMap: Record<string, NumberingLevel[]> = {};
  const abstractRegex = /<w:abstractNum\s+w:abstractNumId="([^"]*)">([\s\S]*?)<\/w:abstractNum>/g;
  let am;
  while ((am = abstractRegex.exec(numberingXml)) !== null) {
    const abstractId = am[1];
    const body = am[2];
    const levels: NumberingLevel[] = [];

    const lvlRegex = /<w:lvl\s+w:ilvl="([^"]*)"[^>]*>([\s\S]*?)<\/w:lvl>/g;
    let lm;
    while ((lm = lvlRegex.exec(body)) !== null) {
      const level = parseInt(lm[1]);
      const lvlBody = lm[2];

      const numFmtMatch = lvlBody.match(/<w:numFmt\s+w:val="([^"]*)"/);
      const lvlTextMatch = lvlBody.match(/<w:lvlText\s+w:val="([^"]*)"/);
      const startMatch = lvlBody.match(/<w:start\s+w:val="([^"]*)"/);
      const indMatch = lvlBody.match(/<w:ind[^>]*w:left="(\d+)"/);
      const fontMatch = lvlBody.match(/<w:rFonts[^>]*w:ascii="([^"]*)"/);

      levels.push({
        level,
        numFmt: numFmtMatch ? numFmtMatch[1] : "decimal",
        lvlText: lvlTextMatch ? lvlTextMatch[1] : "",
        start: startMatch ? parseInt(startMatch[1]) : 1,
        indent: indMatch ? twentiethsToPoints(parseInt(indMatch[1])) : undefined,
        font: fontMatch ? fontMatch[1] : undefined,
      });
    }
    abstractMap[abstractId] = levels;
  }

  // Parse num elements (map numId -> abstractNumId)
  const numRegex = /<w:num\s+w:numId="([^"]*)"[^>]*>([\s\S]*?)<\/w:num>/g;
  let nm;
  while ((nm = numRegex.exec(numberingXml)) !== null) {
    const numId = nm[1];
    const numBody = nm[2];
    const abstractRef = numBody.match(/<w:abstractNumId\s+w:val="([^"]*)"/);
    const abstractNumId = abstractRef ? abstractRef[1] : "";
    defs.push({
      numId,
      abstractNumId,
      levels: abstractMap[abstractNumId] || [],
    });
  }

  return defs;
}

// ── Extract per-paragraph run-level details (fonts, sizes, indentation) ──
function extractParagraphRunDetails(documentXml: string): ParagraphRunDetail[] {
  const details: ParagraphRunDetail[] = [];
  const paraRegex = /<w:p[\s>][\s\S]*?<\/w:p>/g;
  let match;
  let count = 0;

  while ((match = paraRegex.exec(documentXml)) !== null && count < 300) {
    const para = match[0];

    // Extract text
    const textParts: string[] = [];
    const tRegex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
    let tMatch;
    while ((tMatch = tRegex.exec(para)) !== null) {
      textParts.push(tMatch[1]);
    }
    const text = textParts.join("").trim();
    if (text.length < 5) continue;

    // Style
    const pStyleMatch = para.match(/<w:pStyle\s+w:val="([^"]*)"/);
    const styleId = pStyleMatch ? pStyleMatch[1] : "Normal";

    // Paragraph properties
    const pPrMatch = para.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/);
    let indentLeft: number | undefined;
    let indentRight: number | undefined;
    let indentFirstLine: number | undefined;
    let indentHanging: number | undefined;
    let numId: string | undefined;
    let numLevel: number | undefined;

    if (pPrMatch) {
      const pPr = pPrMatch[1];
      const indMatch = pPr.match(/<w:ind([^>]*)>/);
      if (indMatch) {
        const ind = indMatch[1];
        const leftM = ind.match(/w:left="(\d+)"/);
        const rightM = ind.match(/w:right="(\d+)"/);
        const firstLineM = ind.match(/w:firstLine="(\d+)"/);
        const hangingM = ind.match(/w:hanging="(\d+)"/);
        if (leftM) indentLeft = twentiethsToPoints(parseInt(leftM[1]));
        if (rightM) indentRight = twentiethsToPoints(parseInt(rightM[1]));
        if (firstLineM) indentFirstLine = twentiethsToPoints(parseInt(firstLineM[1]));
        if (hangingM) indentHanging = twentiethsToPoints(parseInt(hangingM[1]));
      }

      // Numbering reference
      const numPrMatch = pPr.match(/<w:numPr>([\s\S]*?)<\/w:numPr>/);
      if (numPrMatch) {
        const numPr = numPrMatch[1];
        const numIdM = numPr.match(/<w:numId\s+w:val="([^"]*)"/);
        const ilvlM = numPr.match(/<w:ilvl\s+w:val="([^"]*)"/);
        if (numIdM) numId = numIdM[1];
        if (ilvlM) numLevel = parseInt(ilvlM[1]);
      }
    }

    // Run-level fonts and sizes
    const fonts = new Set<string>();
    const fontSizes = new Set<number>();
    let hasBold = false;
    let hasItalic = false;

    const runRegex = /<w:r[\s>][\s\S]*?<\/w:r>/g;
    let rMatch;
    while ((rMatch = runRegex.exec(para)) !== null) {
      const run = rMatch[0];
      // Only process runs that have text
      if (!/<w:t[^>]*>[^<]+<\/w:t>/.test(run)) continue;

      const rPrMatch = run.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/);
      if (rPrMatch) {
        const rPr = rPrMatch[1];
        const fontM = rPr.match(/<w:rFonts[^>]*w:ascii="([^"]*)"/);
        if (fontM) fonts.add(fontM[1]);
        // Also check cs (complex script) and eastAsia fonts
        const csFontM = rPr.match(/<w:rFonts[^>]*w:cs="([^"]*)"/);
        if (csFontM) fonts.add(csFontM[1]);

        const szM = rPr.match(/<w:sz\s+w:val="([^"]*)"/);
        if (szM) fontSizes.add(halfPtsToPoints(parseInt(szM[1])));

        if (/<w:b(?:\s|\/|>)/.test(rPr) && !/<w:b\s+w:val="(?:0|false)"/.test(rPr)) hasBold = true;
        if (/<w:i(?:\s|\/|>)/.test(rPr) && !/<w:i\s+w:val="(?:0|false)"/.test(rPr)) hasItalic = true;
      }
    }

    details.push({
      styleId,
      text: text.substring(0, 100),
      fonts: Array.from(fonts),
      fontSizes: Array.from(fontSizes),
      bold: hasBold,
      italic: hasItalic,
      indentLeft,
      indentRight,
      indentFirstLine,
      indentHanging,
      numId,
      numLevel,
    });
    count++;
  }

  return details;
}

// ── Extract theme fonts from word/theme/theme1.xml ──
function extractThemeFonts(themeXml: string): ThemeFonts {
  const result: ThemeFonts = {};
  if (!themeXml) return result;

  const majorMatch = themeXml.match(/<a:majorFont>([\s\S]*?)<\/a:majorFont>/);
  if (majorMatch) {
    const block = majorMatch[1];
    const latinM = block.match(/<a:latin\s+typeface="([^"]*)"/);
    const eaM = block.match(/<a:ea\s+typeface="([^"]*)"/);
    const csM = block.match(/<a:cs\s+typeface="([^"]*)"/);
    if (latinM) result.majorLatin = latinM[1];
    if (eaM) result.majorEastAsia = eaM[1];
    if (csM) result.majorComplexScript = csM[1];
  }

  const minorMatch = themeXml.match(/<a:minorFont>([\s\S]*?)<\/a:minorFont>/);
  if (minorMatch) {
    const block = minorMatch[1];
    const latinM = block.match(/<a:latin\s+typeface="([^"]*)"/);
    const eaM = block.match(/<a:ea\s+typeface="([^"]*)"/);
    const csM = block.match(/<a:cs\s+typeface="([^"]*)"/);
    if (latinM) result.minorLatin = latinM[1];
    if (eaM) result.minorEastAsia = eaM[1];
    if (csM) result.minorComplexScript = csM[1];
  }

  return result;
}

export async function extractDocxMetadata(file: File | ArrayBuffer): Promise<DocxMetadata> {
  const arrayBuffer = file instanceof File ? await file.arrayBuffer() : file;
  const zip = await JSZip.loadAsync(arrayBuffer);

  const documentFile = zip.file("word/document.xml");
  const stylesFile = zip.file("word/styles.xml");
  const numberingFile = zip.file("word/numbering.xml");
  const themeFile = zip.file("word/theme/theme1.xml");

  if (!documentFile) {
    throw new Error("Invalid DOCX: missing word/document.xml");
  }

  const [documentXml, stylesXml, numberingXml, themeXml] = await Promise.all([
    documentFile.async("text"),
    stylesFile ? stylesFile.async("text") : Promise.resolve(""),
    numberingFile ? numberingFile.async("text") : Promise.resolve(""),
    themeFile ? themeFile.async("text") : Promise.resolve(""),
  ]);

  const sections = extractSections(documentXml);
  const headings = extractHeadings(documentXml);
  const styles = extractStyles(stylesXml);
  const { boldCount, fonts, nonStandardFontCount } = countFormatting(documentXml);
  const tableCount = countTables(documentXml);
  const actualHeadingFontSizes = extractActualHeadingFontSizes(documentXml);
  const wordCount = countWords(documentXml);
  const tableFormats = extractTableFormats(documentXml);
  const { hasColoredText, coloredTextCount, colorSamples } = extractColorInfo(documentXml);
  const tocEntries = extractTocEntries(documentXml);
  const figureLabels = extractLabelsFromText(documentXml, "Figure");
  const tableLabels = extractLabelsFromText(documentXml, "Table");
  const paragraphSpacings = extractParagraphSpacings(documentXml);
  const listOfFiguresEntries = extractListOfSection(documentXml, "figures");
  const listOfTablesEntries = extractListOfSection(documentXml, "tables");
  const { hasSection: hasListOfAbbreviations, entries: abbreviationListEntries } = extractAbbreviationList(documentXml);
  const equationLabels = extractEquationLabels(documentXml);
  const headerFooterInfo = await extractHeaderFooterInfoAsync(zip);
  
  // Extract embedded image info + base64 for AI analysis
  const rawImageInfos = extractEmbeddedImages(documentXml);
  const embeddedImages = await resolveImageFiles(zip, documentXml, rawImageInfos, 5);

  // Deep OOXML extraction
  const docDefaults = extractDocDefaults(stylesXml);
  const numberingDefinitions = extractNumberingDefs(numberingXml);
  const paragraphRunDetails = extractParagraphRunDetails(documentXml);
  const themeFonts = extractThemeFonts(themeXml);

  return {
    sections,
    headings,
    styles,
    fonts,
    tableCount,
    boldCount,
    nonStandardFontCount,
    actualHeadingFontSizes,
    wordCount,
    tableFormats,
    hasColoredText,
    coloredTextCount,
    colorSamples,
    tocEntries,
    figureLabels,
    tableLabels,
    paragraphSpacings,
    listOfFiguresEntries,
    listOfTablesEntries,
    hasListOfAbbreviations,
    abbreviationListEntries,
    equationLabels,
    embeddedImages,
    docDefaults,
    numberingDefinitions,
    paragraphRunDetails,
    themeFonts,
    ...headerFooterInfo,
  };
}
