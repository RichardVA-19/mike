// ---------------------------------------------------------------------------
// Tavily web search / extract client
// ---------------------------------------------------------------------------
// Thin wrapper around the Tavily API (https://docs.tavily.com). Mirrors the
// auth/error conventions used by ./courtlistener.ts: callers may pass a
// per-user API key; otherwise we fall back to the TAVILY_API_KEY env var.

const TAVILY_BASE = "https://api.tavily.com";

export type TavilySearchResult = {
    title: string;
    url: string;
    content: string;
    score?: number;
    published_date?: string | null;
    raw_content?: string | null;
};

export type TavilySearchResponse = {
    query: string;
    answer?: string | null;
    results: TavilySearchResult[];
    response_time?: number;
    error?: string;
};

export type TavilyExtractResult = {
    url: string;
    raw_content: string;
};

export type TavilyExtractResponse = {
    results: TavilyExtractResult[];
    failed_results: { url: string; error: string }[];
    error?: string;
};

function resolveApiKey(apiKey?: string | null): string {
    const key = apiKey?.trim() || process.env.TAVILY_API_KEY?.trim();
    if (!key) {
        throw new Error("TAVILY_API_KEY must be set to use web search tools.");
    }
    return key;
}

async function tavilyFetch(
    path: string,
    body: Record<string, unknown>,
    apiKey?: string | null,
): Promise<unknown> {
    const key = resolveApiKey(apiKey);
    const response = await fetch(`${TAVILY_BASE}${path}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify(body),
    });

    if (response.status === 429) {
        throw new Error("Tavily rate limit exceeded.");
    }
    if (response.status === 401 || response.status === 403) {
        throw new Error("Tavily API key is invalid or unauthorized.");
    }
    if (!response.ok) {
        let detail = "";
        try {
            detail = await response.text();
        } catch {
            /* ignore */
        }
        throw new Error(
            `Tavily request failed (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`,
        );
    }
    return response.json();
}

export type WebSearchArgs = {
    query: string;
    maxResults?: number;
    topic?: "general" | "news";
    days?: number;
    searchDepth?: "basic" | "advanced";
    includeDomains?: string[];
    excludeDomains?: string[];
    apiKey?: string | null;
};

export async function tavilySearch(
    args: WebSearchArgs,
): Promise<TavilySearchResponse> {
    const query = args.query?.trim();
    if (!query) {
        return { query: "", results: [], error: "Empty query." };
    }
    const maxResults = clampInt(args.maxResults, 5, 1, 10);
    const body: Record<string, unknown> = {
        query,
        search_depth: args.searchDepth === "advanced" ? "advanced" : "basic",
        topic: args.topic === "news" ? "news" : "general",
        max_results: maxResults,
        include_answer: false,
        include_raw_content: false,
    };
    if (args.topic === "news" && typeof args.days === "number") {
        body.days = clampInt(args.days, 7, 1, 365);
    }
    if (args.includeDomains?.length) body.include_domains = args.includeDomains;
    if (args.excludeDomains?.length) body.exclude_domains = args.excludeDomains;

    const raw = (await tavilyFetch("/search", body, args.apiKey)) as
        | TavilySearchResponse
        | undefined;
    const results = Array.isArray(raw?.results) ? raw!.results : [];
    return {
        query,
        answer: raw?.answer ?? null,
        results: results.map((r) => ({
            title: typeof r.title === "string" ? r.title : "",
            url: typeof r.url === "string" ? r.url : "",
            content: typeof r.content === "string" ? r.content : "",
            score: typeof r.score === "number" ? r.score : undefined,
            published_date: r.published_date ?? null,
        })),
    };
}

export type WebReadArgs = {
    urls: string[];
    extractDepth?: "basic" | "advanced";
    apiKey?: string | null;
};

export async function tavilyExtract(
    args: WebReadArgs,
): Promise<TavilyExtractResponse> {
    const urls = (args.urls ?? [])
        .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
        .slice(0, 20);
    if (urls.length === 0) {
        return { results: [], failed_results: [], error: "No URLs provided." };
    }
    const body: Record<string, unknown> = {
        urls,
        extract_depth: args.extractDepth === "advanced" ? "advanced" : "basic",
    };
    const raw = (await tavilyFetch("/extract", body, args.apiKey)) as
        | TavilyExtractResponse
        | undefined;
    return {
        results: Array.isArray(raw?.results)
            ? raw!.results.map((r) => ({
                  url: typeof r.url === "string" ? r.url : "",
                  raw_content:
                      typeof r.raw_content === "string" ? r.raw_content : "",
              }))
            : [],
        failed_results: Array.isArray(raw?.failed_results)
            ? raw!.failed_results
            : [],
    };
}

function clampInt(
    value: unknown,
    fallback: number,
    min: number,
    max: number,
): number {
    const n =
        typeof value === "number" && Number.isFinite(value) ? value : fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
}
