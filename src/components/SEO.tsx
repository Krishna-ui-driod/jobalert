import { Helmet } from "react-helmet-async";

export interface SEOProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: "website" | "article";
  ogImage?: string;
  publishedTime?: string;
  modifiedTime?: string;
  jsonLd?: Record<string, any> | Record<string, any>[];
  noindex?: boolean;
}

const DOMAIN = "https://jobalety.me";
const DEFAULT_OG_IMAGE = "https://jobalety.me/logo.svg";

/**
 * Normalizes title to ensure clean branding without domain suffixes
 */
function formatTitle(title: string): string {
  const clean = title.replace(/\s*\|\s*JobAlert(\.in)?$/i, "").trim();
  return clean.includes("JobAlert") ? clean : `${clean} | JobAlert`;
}

/**
 * Formats meta description ensuring clean whitespace and proper length
 */
function formatDescription(desc: string): string {
  return desc.replace(/\s+/g, " ").trim();
}

/**
 * Builds full canonical URL on the primary non-www https://jobalety.me domain
 */
function buildCanonicalUrl(path?: string): string {
  if (!path || path === "/") return `${DOMAIN}/`;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${DOMAIN}${cleanPath.replace(/\/$/, "")}`;
}

export function SEO({
  title,
  description,
  canonicalPath,
  ogType = "website",
  ogImage = DEFAULT_OG_IMAGE,
  publishedTime,
  modifiedTime,
  jsonLd,
  noindex = false,
}: SEOProps) {
  const fullTitle = formatTitle(title);
  const cleanDesc = formatDescription(description);
  const canonicalUrl = buildCanonicalUrl(canonicalPath);

  return (
    <Helmet>
      {/* Primary HTML Meta Tags */}
      <title>{fullTitle}</title>
      <meta name="description" content={cleanDesc} />
      <link rel="canonical" href={canonicalUrl} />
      <meta
        name="robots"
        content={noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"}
      />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={ogType} />
      <meta property="og:site_name" content="JobAlert" />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={cleanDesc} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:image" content={ogImage} />
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={cleanDesc} />
      <meta name="twitter:image" content={ogImage} />

      {/* Structured Data (JSON-LD) */}
      {jsonLd && (
        <script type="application/ld+json">
          {JSON.stringify(jsonLd)}
        </script>
      )}
    </Helmet>
  );
}

export default SEO;
