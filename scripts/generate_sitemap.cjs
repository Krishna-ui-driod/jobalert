const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Parse .env if running locally and process.env is not populated
function loadEnv() {
  const envPath = path.resolve(__dirname, '../.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const idx = trimmed.indexOf('=');
        if (idx !== -1) {
          const key = trimmed.slice(0, idx).trim();
          const val = trimmed.slice(idx + 1).trim();
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    });
  }
}

loadEnv();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://ryxzetvfydtpaoqhhxdu.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_tw6MSpn5uUTHa51YBZvjew_Ux_CUU2x';
const BASE_URL = 'https://jobalety.me';

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/latest-jobs', priority: '0.9', changefreq: 'daily' },
  { path: '/category', priority: '0.9', changefreq: 'daily' },
  { path: '/results', priority: '0.9', changefreq: 'daily' },
  { path: '/admit-card', priority: '0.9', changefreq: 'daily' },
  { path: '/syllabus', priority: '0.8', changefreq: 'weekly' },
  { path: '/answer-key', priority: '0.8', changefreq: 'weekly' },
  { path: '/about', priority: '0.5', changefreq: 'monthly' },
  { path: '/contact', priority: '0.5', changefreq: 'monthly' },
  { path: '/privacy-policy', priority: '0.3', changefreq: 'yearly' },
  { path: '/terms-of-use', priority: '0.3', changefreq: 'yearly' },
  { path: '/disclaimer', priority: '0.3', changefreq: 'yearly' },
  { path: '/sitemap', priority: '0.4', changefreq: 'monthly' },
];

async function generateSitemap() {
  console.log('--- Generating Dynamic Sitemap for JobAlert (jobalety.me) ---');
  const today = new Date().toISOString().split('T')[0];
  let examUrls = [];

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: exams, error } = await supabase
      .from('exams')
      .select('slug, status, application_end, updated_at, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[Sitemap Generator] Supabase error fetching exams:', error.message);
    } else if (exams && exams.length > 0) {
      const now = Date.now();
      const activeExams = exams.filter((e) => {
        if (!e.slug) return false;
        if (e.status === 'closed') return false;
        if (e.application_end && String(e.application_end).trim()) {
          const end = new Date(e.application_end);
          if (!isNaN(end.getTime())) {
            end.setHours(23, 59, 59, 999);
            if (now > end.getTime()) return false;
          }
        }
        return true;
      });

      console.log(`[Sitemap Generator] Found ${activeExams.length} active (non-expired) exams out of ${exams.length} total.`);

      examUrls = activeExams.map((exam) => {
        let lastmod = today;
        if (exam.updated_at) {
          lastmod = new Date(exam.updated_at).toISOString().split('T')[0];
        } else if (exam.created_at) {
          lastmod = new Date(exam.created_at).toISOString().split('T')[0];
        }
        return {
          loc: `${BASE_URL}/exam/${encodeURIComponent(exam.slug)}`,
          lastmod,
          changefreq: 'daily',
          priority: '0.8',
        };
      });
    }
  } catch (err) {
    console.error('[Sitemap Generator] Error during Supabase fetch:', err);
  }

  // Build XML
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n\n`;

  xml += `  <!-- Main Portal & Static Canonical Pages -->\n`;
  for (const route of STATIC_ROUTES) {
    xml += `  <url>\n`;
    xml += `    <loc>${BASE_URL}${route.path}</loc>\n`;
    xml += `    <lastmod>${today}</lastmod>\n`;
    xml += `    <changefreq>${route.changefreq}</changefreq>\n`;
    xml += `    <priority>${route.priority}</priority>\n`;
    xml += `  </url>\n`;
  }

  if (examUrls.length > 0) {
    xml += `\n  <!-- Live Government Exam Notifications (${examUrls.length} active listings) -->\n`;
    for (const exam of examUrls) {
      xml += `  <url>\n`;
      xml += `    <loc>${exam.loc}</loc>\n`;
      xml += `    <lastmod>${exam.lastmod}</lastmod>\n`;
      xml += `    <changefreq>${exam.changefreq}</changefreq>\n`;
      xml += `    <priority>${exam.priority}</priority>\n`;
      xml += `  </url>\n`;
    }
  }

  xml += `\n</urlset>\n`;

  const publicDir = path.resolve(__dirname, '../public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const sitemapPath = path.join(publicDir, 'sitemap.xml');
  fs.writeFileSync(sitemapPath, xml, 'utf8');
  console.log(`[Sitemap Generator] Successfully written sitemap to ${sitemapPath}`);
  console.log(`[Sitemap Generator] Total URLs in sitemap: ${STATIC_ROUTES.length + examUrls.length}`);
}

generateSitemap();
