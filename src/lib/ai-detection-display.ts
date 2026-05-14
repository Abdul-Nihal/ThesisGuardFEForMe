/** Clamp to 0–100 for gauge / PDF display. */
function clampPercent(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(100, Math.max(0, n)));
}

/**
 * Reads AI probability from persisted scan `full_analysis` (Claude `AiDetectorAsync` payload
 * merged by the client: `ai_probability` and/or `ai_detection.totalPercentage`).
 */
export function getAiProbabilityPercent(fullAnalysis: unknown): number {
  if (fullAnalysis == null || typeof fullAnalysis !== "object") return 0;
  const fa = fullAnalysis as Record<string, unknown>;
  if (typeof fa.ai_probability === "number") {
    return clampPercent(fa.ai_probability);
  }
  const det = fa.ai_detection;
  if (typeof det === "number") {
    return clampPercent(det);
  }
  if (det != null && typeof det === "object") {
    const d = det as Record<string, unknown>;
    const td = d.totalPercentage ?? d.TotalPercentage;
    if (typeof td === "number") {
      return clampPercent(td);
    }
  }
  return 0;
}
