import type { Context } from "https://edge.netlify.com";

declare const Netlify: {
  env: {
    get(key: string): string | undefined;
  };
};

export default async (request: Request, context: Context) => {
  const url = new URL(request.url);

  // Normalize trailing slash on /exam/<slug>/ -> 301 to /exam/<slug> (matches canonical)
  if (url.pathname.length > 6 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/+$/, "");
    return Response.redirect(url.toString(), 301);
  }

  // Let Netlify serve pre-rendered static HTML if present
  const response = await context.next();
  if (response.status === 200) {
    return response;
  }

  // Not in static dist/ — check Supabase to distinguish new exams from deleted exams
  const slug = decodeURIComponent(
    url.pathname.replace(/^\/exam\//, "").replace(/\/+$/, "")
  );

  if (slug) {
    const supabaseUrl =
      Netlify.env.get("VITE_SUPABASE_URL") ||
      "https://ryxzetvfydtpaoqhhxdu.supabase.co";
    const supabaseKey =
      Netlify.env.get("VITE_SUPABASE_ANON_KEY") ||
      "sb_publishable_tw6MSpn5uUTHa51YBZvjew_Ux_CUU2x";

    try {
      const apiRes = await fetch(
        `${supabaseUrl}/rest/v1/exams?slug=eq.${encodeURIComponent(slug)}&select=id&limit=1`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
          },
        }
      );
      if (apiRes.ok) {
        const rows = await apiRes.json();
        if (Array.isArray(rows) && rows.length > 0) {
          return context.rewrite("/index.html");
        }
      }
    } catch {
      // Fall through to 410 on lookup error
    }
  }

  const body = await response.text().catch(() => "");
  return new Response(
    body ||
      `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>410 — Exam Removed | JobAlert</title><meta name="robots" content="noindex, nofollow"></head><body><h1>410 — This exam notification has been removed</h1><p><a href="/">Return to JobAlert</a></p></body></html>`,
    {
      status: 410,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-robots-tag": "noindex, nofollow",
      },
    }
  );
};
