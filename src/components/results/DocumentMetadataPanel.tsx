import { FileType, Type, Hash, Indent, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

interface DocxMetadata {
  defaults?: {
    font?: string;
    fontSize?: number;
    lineSpacing?: number;
    spacingAfter?: number;
    spacingBefore?: number;
  } | null;
  themeFonts?: {
    majorFont?: string;
    minorFont?: string;
  } | null;
  numberingDefs?: Array<{
    abstractNumId: string;
    levels: Array<{
      level: number;
      numFmt: string;
      lvlText: string;
      start: number;
    }>;
  }> | null;
  paragraphs?: Array<{
    text: string;
    font?: string;
    fontSize?: number;
    indent?: number;
    numId?: string;
    numLevel?: number;
  }> | null;
}

interface Props {
  metadata: DocxMetadata | null | undefined;
}

const MetaItem = ({ icon: Icon, label, value }: { icon: any; label: string; value: string | number | undefined | null }) => {
  if (!value && value !== 0) return null;
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground truncate">{value}</p>
      </div>
    </div>
  );
};

const DocumentMetadataPanel = ({ metadata }: Props) => {
  const [expanded, setExpanded] = useState(false);

  if (!metadata) return null;

  const { defaults, themeFonts, numberingDefs, paragraphs } = metadata;
  const hasData = defaults || themeFonts || (numberingDefs && numberingDefs.length > 0);
  if (!hasData) return null;

  const lineSpacingLabel = defaults?.lineSpacing
    ? defaults.lineSpacing === 360 ? "1.5 lines" : defaults.lineSpacing === 480 ? "Double" : defaults.lineSpacing === 240 ? "Single" : `${defaults.lineSpacing / 240} lines`
    : undefined;

  // Summarize numbering
  const numberingSummary = numberingDefs && numberingDefs.length > 0
    ? numberingDefs.slice(0, 3).map((nd) => {
        const l0 = nd.levels.find(l => l.level === 0);
        return l0 ? `${l0.numFmt} (${l0.lvlText})` : nd.abstractNumId;
      }).join(", ")
    : undefined;

  // Sample unique fonts from paragraphs
  const usedFonts = paragraphs
    ? [...new Set(paragraphs.filter(p => p.font).map(p => p.font!))]
    : [];

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <FileType className="h-4 w-4 text-primary" />
          <h3 className="font-display text-sm font-semibold text-foreground">
            Document Properties
          </h3>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-0 border-t border-border">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y sm:divide-y-0 divide-border">
            <div className="space-y-1">
              <MetaItem icon={Type} label="Default Font" value={defaults?.font} />
              <MetaItem icon={Type} label="Default Font Size" value={defaults?.fontSize ? `${defaults.fontSize}pt` : undefined} />
              <MetaItem icon={Indent} label="Line Spacing" value={lineSpacingLabel} />
              {themeFonts?.majorFont && (
                <MetaItem icon={Type} label="Theme Heading Font" value={themeFonts.majorFont} />
              )}
              {themeFonts?.minorFont && (
                <MetaItem icon={Type} label="Theme Body Font" value={themeFonts.minorFont} />
              )}
            </div>
            <div className="space-y-1">
              <MetaItem icon={Hash} label="Numbering Formats" value={numberingSummary} />
              {usedFonts.length > 0 && (
                <MetaItem icon={Type} label="Fonts Used (sample)" value={usedFonts.slice(0, 5).join(", ")} />
              )}
              {defaults?.spacingAfter !== undefined && defaults.spacingAfter !== null && (
                <MetaItem icon={Indent} label="Paragraph Spacing After" value={`${defaults.spacingAfter / 20}pt`} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentMetadataPanel;
