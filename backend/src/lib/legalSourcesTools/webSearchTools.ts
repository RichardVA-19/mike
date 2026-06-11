export type WebSearchToolEvent =
    | {
          type: "web_search";
          query: string;
          result_count: number;
          results?: {
              title: string;
              url: string;
              published_date?: string | null;
          }[];
          error?: string;
      }
    | {
          type: "web_read";
          urls: string[];
          read_count: number;
          failed_count: number;
          error?: string;
      };

export const WEB_SEARCH_TOOL_NAMES = {
    search: "web_search",
    read: "web_read",
} as const;

export const WEB_SEARCH_SYSTEM_PROMPT = `WEB SEARCH:
- You have access to live web search via the web_search and web_read tools. Use them for current events, recent developments, breaking legal news, regulatory updates, secondary sources, news, or any question where your training knowledge may be stale or insufficient. Do NOT use web search to find or verify US case law — use the CourtListener tools for primary case law.
- web_search returns ranked results with a title, URL, a relevant content snippet, and (when available) a published date. The snippet is often enough to answer; call web_read only when you need the full text of a specific page.
- web_read fetches the cleaned full text of one or more URLs you already obtained from web_search results. Do not invent URLs; only read URLs returned by a prior web_search in this conversation.
- Keep web usage efficient: run at most 3 web_search calls and 1 web_read call per assistant turn. Prefer refining one good query over many broad ones.
- If a web tool reports a rate limit (429/"rate limit") error, stop making further web tool calls in that turn and answer with the information already gathered, noting that web search is rate limiting requests.
- Ground any claim drawn from the web in the actual returned snippet or read content. Do not fabricate facts, quotes, figures, or dates that are not present in the tool output.
- When you rely on a web source in your answer, cite it inline as a normal clickable markdown link to the source URL, e.g. "([Reuters](https://www.reuters.com/...))". Do NOT put web sources in the <CITATIONS> block — that block is only for verbatim quotes from uploaded documents and fetched case-law opinions.
- Distinguish primary law from web commentary: treat web results (blogs, news, law-firm articles, government pages) as secondary or background sources, not as a substitute for reading the actual statute, regulation, or opinion text.`;

export const WEB_SEARCH_TOOLS = [
    {
        type: "function",
        function: {
            name: WEB_SEARCH_TOOL_NAMES.search,
            description:
                "Search the live web for current information, recent news, regulatory updates, or secondary sources. Returns ranked results each with a title, URL, a relevant content snippet, and (when available) a published date. Use for up-to-date or general-web information; do NOT use this to find or verify US case law (use the courtlistener tools for that).",
            parameters: {
                type: "object",
                properties: {
                    query: {
                        type: "string",
                        description:
                            "The web search query. Use natural, specific phrasing; prefer one well-targeted query over many broad ones.",
                    },
                    topic: {
                        type: "string",
                        enum: ["general", "news"],
                        description:
                            "Search category. Use 'news' for recent/breaking news (enables date filtering); otherwise 'general'. Default 'general'.",
                    },
                    days: {
                        type: "integer",
                        description:
                            "Only with topic='news': restrict results to the last N days. Default 7. Ignored for general searches.",
                    },
                    max_results: {
                        type: "integer",
                        description:
                            "Maximum number of results to return, 1-10. Default 5.",
                    },
                    search_depth: {
                        type: "string",
                        enum: ["basic", "advanced"],
                        description:
                            "'basic' is fast and usually sufficient; 'advanced' does deeper retrieval for harder queries. Default 'basic'.",
                    },
                    include_domains: {
                        type: "array",
                        items: { type: "string" },
                        description:
                            "Optional allowlist of domains to restrict results to, e.g. ['sec.gov','reuters.com'].",
                    },
                    exclude_domains: {
                        type: "array",
                        items: { type: "string" },
                        description:
                            "Optional list of domains to exclude from results.",
                    },
                },
                required: ["query"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: WEB_SEARCH_TOOL_NAMES.read,
            description:
                "Fetch the cleaned full text of one or more web pages by URL. Use only URLs returned by a prior web_search in this conversation, when the search snippet is not enough. Returns the extracted main content of each page.",
            parameters: {
                type: "object",
                properties: {
                    urls: {
                        type: "array",
                        items: { type: "string" },
                        description:
                            "URLs to read, taken from prior web_search results. Pass the smallest set needed (max 20).",
                    },
                    extract_depth: {
                        type: "string",
                        enum: ["basic", "advanced"],
                        description:
                            "'basic' is fast; 'advanced' retrieves more content from complex pages. Default 'basic'.",
                    },
                },
                required: ["urls"],
            },
        },
    },
];
