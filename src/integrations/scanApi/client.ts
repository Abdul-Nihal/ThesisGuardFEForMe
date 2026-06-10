/**
 * Client for the local Scan .NET API (auth + profile + scans).
 * Use when VITE_USE_SCAN_API is true to work fully with the local API.
 */

const DEFAULT_API = "http://localhost:5201";
const FALLBACK_API = "http://127.0.0.1:5201";
// const DEFAULT_API = "https://scanapi-latest-3.onrender.com";
// const FALLBACK_API = "https://scanapi-latest-3.onrender.com";
let resolvedBaseUrl: string | null = null;

const getBaseUrl = (): string => {
  if (resolvedBaseUrl) return resolvedBaseUrl;
  const url =
    import.meta.env.VITE_SCAN_API_URL ??
    import.meta.env.VITE_API_BASE_URL ??
    DEFAULT_API;
  return String(url).replace(/\/$/, "");
};

const getToken = (): string | null => {
  try {
    return typeof localStorage !== "undefined"
      ? localStorage.getItem("scan_api_token")
      : null;
  } catch {
    return null;
  }
};

export interface ScanUser {
  id: string;
  email: string;
  fullName?: string | null;
  isAdmin: boolean;
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  expiresInMinutes: number;
  user: ScanUser;
}

export interface ProfileResponse {
  id: string;
  userId: string;
  fullName: string | null;
  avatarUrl: string | null;
  college: string | null;
  department: string | null;
  studentId: string | null;
  scansToday: number;
  totalScans: number;
}

export interface ScanResponse {
  id: string;
  userId: string;
  fileName: string;
  fileSize: number;
  status: string;
  degreeLevel: string | null;
  thesisType: string | null;
  languageMode: string | null;
  citationStyle: string | null;
  overallScore: number | null;
  wordCount: number | null;
  paragraphCount: number | null;
  riskLevel: string | null;
  createdAt: string;
}

export interface ScanDetailResponse extends ScanResponse {
  sentenceScoresJson?: string | null;
  processingTimeMs?: number | null;
  fullText?: string | null;
  fullAnalysisJson?: string | null;
}

export interface AnalysisRequest {
  text: string;
  degreeLevel?: string | null;
  thesisType?: string | null;
  languageMode?: string | null;
  citationStyle?: string | null;
  hasAppendices: boolean;
  hasAuthorProfile: boolean;
  includeAiDetection: boolean;
}

export interface AnalysisResult {
  overallScore: number;
  riskLevel: string;
  sentenceScores: { sentence: string; score: number }[];
  wordCount: number;
  paragraphCount: number;
  processingTimeMs: number;
  fullAnalysis: any;
  /** Format / logic pipeline errors JSON (checklist response). */
  logicErrorsJson?: string | null;
  /** LLM checklist errors JSON (checklist response). */
  llmErrorsJson?: string | null;
}

export const API_NOT_RUNNING_MSG =
  "Scan API is not running. Open the ScanAPI folder in VS Code and press F5, or run: dotnet run --launch-profile http. Then try again.";

/** Thrown when POST /api/scans returns 403 with code SCAN_LIMIT_EXCEEDED (non-admin scan cap). */
export class ScanLimitExceededError extends Error {
  readonly code = "SCAN_LIMIT_EXCEEDED" as const;
  constructor(message?: string) {
    super(message ?? "You have reached your scan limit. Subscribe for more scans.");
    this.name = "ScanLimitExceededError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** True ONLY when we explicitly threw API_NOT_RUNNING_MSG (strict match). */
export function isApiNotRunningError(message: string): boolean {
  return typeof message === "string" && message.trim() === API_NOT_RUNNING_MSG;
}

async function request<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, ...init } = options;
  const base = getBaseUrl();
  const url = `${base}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (!skipAuth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        "Analysis timed out (over 5 minutes). Try a shorter document and retry."
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Could not reach Scan API at ${base}. Network error: ${msg}`);
  }
  if (!res.ok) {
    const body = await res.text();
    let j:
      | {
          error?: string;
          message?: string;
          title?: string;
          detail?: string;
          code?: string;
        }
      | null = null;
    try {
      j = JSON.parse(body) as {
        error?: string;
        message?: string;
        title?: string;
        detail?: string;
        code?: string;
      };
    } catch {
      // use body as message
    }
    if (res.status === 403 && j?.code === "SCAN_LIMIT_EXCEEDED") {
      throw new ScanLimitExceededError(j.error);
    }
    let message = body;
    if (j) {
      message = j.detail ?? j.title ?? j.error ?? j.message ?? body;
    }
    if (res.status === 401) {
      message = message || "Please log in again to run analysis.";
    }
    if (res.status === 502 || res.status === 504) {
      message =
        message ||
        "Request took too long or the API is not responding. Ensure the Scan API is running and try again.";
    }
    const fallback = `API error ${res.status} (${
      res.statusText || "Unknown"
    }) at ${path}`;
    throw new Error(message && message.trim() ? message : fallback);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const scanApi = {
  getBaseUrl,

  /** Call before scan/analyze. Returns true if the Scan API is up. Tries localhost then 127.0.0.1. */
  async checkHealth(): Promise<boolean> {
    const bases = [getBaseUrl()];
    if (!bases.includes(FALLBACK_API)) bases.push(FALLBACK_API);
    if (!bases.includes(DEFAULT_API)) bases.push(DEFAULT_API);
    for (const base of bases) {
      try {
        const res = await fetch(`${base}/api/health`, { method: "GET" });
        if (res.ok) {
          const data = (await res.json()) as { status?: string };
          if (data?.status === "ok") {
            resolvedBaseUrl = base;
            return true;
          }
        }
      } catch {
        continue;
      }
    }
    return false;
  },

  isConfigured(): boolean {
    return !!(
      import.meta.env.VITE_USE_SCAN_API === "true" ||
      import.meta.env.VITE_SCAN_API_URL ||
      import.meta.env.VITE_API_BASE_URL
    );
  },

  useScanApiAuth(): boolean {
    return true;
  },

  async login(email: string, password: string): Promise<LoginResponse> {
    return request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    });
  },

  async register(
    email: string,
    password: string,
    fullName?: string | null
  ): Promise<LoginResponse> {
    return request<LoginResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, fullName: fullName ?? null }),
      skipAuth: true,
    });
  },

  async me(): Promise<ScanUser> {
    return request<ScanUser>("/api/auth/me");
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return request("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async forgotPassword(email: string): Promise<void> {
    return request("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
      skipAuth: true,
    });
  },

  setToken(token: string | null): void {
    try {
      if (typeof localStorage === "undefined") return;
      if (token) localStorage.setItem("scan_api_token", token);
      else localStorage.removeItem("scan_api_token");
    } catch {
      // Cursor/embedded browser may block storage
    }
  },

  getToken(): string | null {
    return getToken();
  },

  async getProfile(): Promise<ProfileResponse | null> {
    try {
      return await request<ProfileResponse>("/api/profile");
    } catch {
      return null;
    }
  },

  async updateProfile(updates: {
    fullName?: string | null;
    avatarUrl?: string | null;
    college?: string | null;
    department?: string | null;
    studentId?: string | null;
  }): Promise<ProfileResponse> {
    return request<ProfileResponse>("/api/profile", {
      method: "PUT",
      body: JSON.stringify(updates),
    });
  },

  async getScans(limit?: number, offset?: number, includeAll?: boolean): Promise<ScanResponse[]> {
    const params = new URLSearchParams();
    if (limit != null) params.set("limit", String(limit));
    if (offset != null) params.set("offset", String(offset));
    if (includeAll) params.set("includeAll", "true");
    const q = params.toString() ? `?${params}` : "";
    return request<ScanResponse[]>(`/api/scans${q}`);
  },

  async getScan(id: string): Promise<ScanDetailResponse | null> {
    try {
      return await request<ScanDetailResponse>(`/api/scans/${id}`);
    } catch {
      return null;
    }
  },

  async analyzeDocument(
    form: FormData,
    endpoint = "/api/analysis/analyze",
    signal?: AbortSignal
  ): Promise<AnalysisResult> {
    const base = getBaseUrl();
    const url = `${base}${endpoint}`;
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url, {
      method: "POST",
      body: form,
      headers,
      signal,
    });
    if (!res.ok) {
      const text = await res.text();
      let message = text;
      try {
        const j = JSON.parse(text) as {
          error?: string;
          message?: string;
          title?: string;
          detail?: string;
        };
        message = j.detail ?? j.title ?? j.error ?? j.message ?? text;
      } catch {}
      throw new Error(message || `Analysis failed (${res.status})`);
    }
    return res.json() as Promise<AnalysisResult>;
  },

  async validateChecklist(
    form: FormData,
    signal?: AbortSignal
  ): Promise<AnalysisResult> {
    // Previous (same endpoint today): return this.validateChecklistWithOpenAi(form, signal);
    // Previous: return this.validateChecklistWithOllama(form, signal);
    return this.analyzeDocument(form, "/api/analysis/checklist", signal);
  },

  async validateChecklistWithOpenAi(
    form: FormData,
    signal?: AbortSignal
  ): Promise<AnalysisResult> {
    // Previous: POST /api/analysis/openai-checklist (if routed separately from FileValidator pipeline)
    // return this.analyzeDocument(form, "/api/analysis/openai-checklist", signal);
    return this.analyzeDocument(form, "/api/analysis/checklist", signal);
  },

  async validateChecklistWithOllama(
    form: FormData,
    signal?: AbortSignal
  ): Promise<AnalysisResult> {
    // Previous: dedicated Ollama checklist route when distinct from /checklist
    // return this.analyzeDocument(form, "/api/analysis/analyze", signal);
    return this.analyzeDocument(form, "/api/analysis/checklist", signal);
  },

  async detectAi(
    form: FormData,
    signal?: AbortSignal
  ): Promise<AnalysisResult> {
    return this.analyzeDocument(form, "/api/analysis/ai-detection", signal);
  },

  async createScan(data: {
    fileName: string;
    fileSize: number;
    degreeLevel?: string | null;
    thesisType?: string | null;
    languageMode?: string | null;
    citationStyle?: string | null;
  }): Promise<ScanResponse> {
    return request<ScanResponse>("/api/scans", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateScanResult(
    id: string,
    data: {
      status: string;
      overallScore?: number | null;
      sentenceScoresJson?: string | null;
      wordCount?: number | null;
      paragraphCount?: number | null;
      processingTimeMs?: number | null;
      fullText?: string | null;
      fullAnalysisJson?: string | null;
      riskLevel?: string | null;
      errorMessage?: string | null;
      fileName?: string | null;
      fileSize?: number | null;
      logicErrorsJson?: string | null;
      llmErrorsJson?: string | null;
    }
  ): Promise<void> {
    return request(`/api/scans/${id}/result`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async deleteScan(id: string): Promise<void> {
    return request(`/api/scans/${id}`, { method: "DELETE" });
  },

  getTemplateFileUrl(id: string): string {
    return `${getBaseUrl()}/api/templates/${id}/file`;
  },

  async getTemplates(): Promise<TemplateResponse[]> {
    return request<TemplateResponse[]>("/api/templates");
  },

  async uploadTemplate(form: FormData): Promise<TemplateResponse> {
    const base = getBaseUrl();
    const url = `${base}/api/templates`;
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url, { method: "POST", body: form, headers });
    if (!res.ok) {
      const text = await res.text();
      let msg = text;
      try {
        const j = JSON.parse(text) as { error?: string };
        msg = j.error ?? text;
      } catch {}
      if (res.status === 404) {
        msg = `Template API not found (404). Ensure the Scan API is running at ${base} (e.g. http://localhost:5201) and VITE_SCAN_API_URL in .env points to the API, not the app.`;
      }
      throw new Error(msg || `Upload failed ${res.status}`);
    }
    return res.json();
  },

  async updateTemplate(id: string, form: FormData): Promise<TemplateResponse> {
    const base = getBaseUrl();
    const url = `${base}/api/templates/${id}`;
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url, { method: "PUT", body: form, headers });
    if (!res.ok) {
      const text = await res.text();
      let msg = text;
      try {
        const j = JSON.parse(text) as { error?: string };
        msg = j.error ?? text;
      } catch {}
      if (res.status === 404) {
        msg = `Template not found (404). The template may have been created elsewhere. Try adding it as a new template, or ensure the API is running at ${base} (e.g. http://localhost:5201).`;
      }
      throw new Error(msg || `Update failed ${res.status}`);
    }
    return res.json();
  },

  async deleteTemplate(id: string): Promise<void> {
    return request(`/api/templates/${id}`, { method: "DELETE" });
  },

  async toggleTemplateActive(id: string): Promise<void> {
    return request(`/api/templates/${id}/toggle-active`, { method: "PATCH" });
  },

  async getAdminUsers(): Promise<AdminUserResponse[]> {
    return request<AdminUserResponse[]>("/api/admin/users");
  },

  async createAdminUser(data: { email: string; password: string; full_name?: string }): Promise<void> {
    return request("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email: data.email,
        password: data.password,
        fullName: data.full_name ?? null,
      }),
    });
  },

  async updateAdminUser(userId: string, data: { full_name?: string | null; university?: string | null; field_of_study?: string | null }): Promise<void> {
    return request(`/api/admin/users/${userId}`, {
      method: "PUT",
      body: JSON.stringify({
        fullName: data.full_name ?? null,
        university: data.university ?? null,
        fieldOfStudy: data.field_of_study ?? null,
      }),
    });
  },

  async deleteAdminUser(userId: string): Promise<void> {
    return request(`/api/admin/users/${userId}`, { method: "DELETE" });
  },

  async getAdminReferenceLists(): Promise<AdminReferenceListItem[]> {
    return request<AdminReferenceListItem[]>("/api/admin/reference-lists");
  },

  async addAdminReferenceListItem(listType: string, value: string): Promise<void> {
    return request("/api/admin/reference-lists", {
      method: "POST",
      body: JSON.stringify({ listType, value }),
    });
  },

  async updateAdminReferenceListItem(id: string, value: string): Promise<void> {
    return request(`/api/admin/reference-lists/${id}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    });
  },

  async deleteAdminReferenceListItem(id: string): Promise<void> {
    return request(`/api/admin/reference-lists/${id}`, { method: "DELETE" });
  },

  async getTemplateFileBlobUrl(id: string): Promise<string> {
    const url = `${getBaseUrl()}/api/templates/${id}/file`;
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("Download failed");
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
};

export interface TemplateResponse {
  id: string;
  name: string;
  description: string | null;
  category: string;
  file_name: string;
  file_url: string;
  file_size: number;
  is_active: boolean;
  created_at: string;
}

export interface AdminUserResponse {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  subscription_status: string | null;
  total_scans: number | null;
  created_at: string;
  university: string | null;
  field_of_study: string | null;
}

export interface AdminReferenceListItem {
  id: string;
  list_type: string;
  value: string;
}
