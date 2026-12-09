const fs = require('fs');
const path = require('path');
const dns = require('dns');
try { dns.setDefaultResultOrder('ipv4first'); } catch (e) {}
const { createClient } = require('@supabase/supabase-js');

// ── Environment Loading ────────────────────────────────────────────────────────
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
const SITE_NAME = 'JobAlert';

// ── Markdown Parser Helper ──────────────────────────────────────────────────
function markdownToHtml(md) {
  if (!md) return '';
  let html = md.trim();

  // Escape HTML tags to prevent XSS
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Headings
  html = html.replace(/^### (.*$)/gim, '<h3 class="text-lg font-bold text-gray-900 mt-4 mb-2">$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold text-gray-900 mt-6 mb-3 pb-1 border-b border-gray-200">$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h2 class="text-2xl font-bold text-gray-900 mt-6 mb-3">$1</h2>');

  // Bold & Italic
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-blue-600 underline font-medium hover:text-blue-800" rel="noopener noreferrer">$1</a>');

  // Lists
  const lines = html.split('\n');
  let inList = false;
  let inOrderedList = false;
  const resultLines = [];

  for (let line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
      if (!inList) {
        resultLines.push('<ul class="list-disc list-inside my-3 space-y-1 text-gray-700">');
        inList = true;
      }
      resultLines.push(`  <li>${trimmed.substring(2)}</li>`);
    } else if (/^\d+\.\s/.test(trimmed)) {
      if (!inOrderedList) {
        resultLines.push('<ol class="list-decimal list-inside my-3 space-y-1 text-gray-700">');
        inOrderedList = true;
      }
      resultLines.push(`  <li>${trimmed.replace(/^\d+\.\s/, '')}</li>`);
    } else {
      if (inList) {
        resultLines.push('</ul>');
        inList = false;
      }
      if (inOrderedList) {
        resultLines.push('</ol>');
        inOrderedList = false;
      }
      if (trimmed.length > 0) {
        if (!trimmed.startsWith('<h') && !trimmed.startsWith('<ul') && !trimmed.startsWith('<ol') && !trimmed.startsWith('</')) {
          resultLines.push(`<p class="mb-3 text-gray-700 leading-relaxed">${trimmed}</p>`);
        } else {
          resultLines.push(trimmed);
        }
      }
    }
  }

  if (inList) resultLines.push('</ul>');
  if (inOrderedList) resultLines.push('</ol>');

  return resultLines.join('\n');
}

// ── Shared Page Shells (Header & Footer) ──────────────────────────────────────
function renderHeader() {
  return `
    <header class="bg-[#0F1C30] text-white sticky top-0 z-50 shadow-md">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">
          <div class="flex items-center gap-3">
            <a href="/" class="flex items-center gap-2" title="JobAlert Home">
              <span class="bg-white rounded-xl p-1.5 flex items-center justify-center">
                <img src="/logo.svg" alt="JobAlert Logo" width="28" height="28" class="h-7 w-7 object-contain" />
              </span>
              <span class="text-xl font-bold tracking-tight text-white">JobAlert</span>
            </a>
          </div>
          <nav class="hidden md:flex items-center space-x-6 text-sm font-medium" aria-label="Main Navigation">
            <a href="/latest-jobs" class="text-gray-200 hover:text-white transition-colors">Latest Jobs</a>
            <a href="/admit-card" class="text-gray-200 hover:text-white transition-colors">Admit Card</a>
            <a href="/results" class="text-gray-200 hover:text-white transition-colors">Results</a>
            <a href="/syllabus" class="text-gray-200 hover:text-white transition-colors">Syllabus</a>
            <a href="/answer-key" class="text-gray-200 hover:text-white transition-colors">Answer Key</a>
            <a href="/category" class="text-gray-200 hover:text-white transition-colors">Categories</a>
          </nav>
        </div>
      </div>
      <!-- Mobile Navigation Quick Bar -->
      <div class="md:hidden flex overflow-x-auto gap-4 px-4 py-2 bg-[#17263c] text-xs whitespace-nowrap scrollbar-none">
        <a href="/latest-jobs" class="text-gray-200 hover:text-white">Latest Jobs</a>
        <a href="/admit-card" class="text-gray-200 hover:text-white">Admit Card</a>
        <a href="/results" class="text-gray-200 hover:text-white">Results</a>
        <a href="/syllabus" class="text-gray-200 hover:text-white">Syllabus</a>
        <a href="/answer-key" class="text-gray-200 hover:text-white">Answer Key</a>
        <a href="/category" class="text-gray-200 hover:text-white">Categories</a>
      </div>
    </header>
  `;
}

function renderFooter() {
  return `
    <footer class="bg-[#0A1220] text-gray-300 pt-12 pb-8 border-t border-gray-800 mt-16">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-8">
        <div class="lg:col-span-2">
          <div class="flex items-center gap-2 mb-4">
            <img src="/logo.svg" alt="JobAlert Logo" width="28" height="28" class="h-7 w-7 object-contain brightness-0 invert" />
            <span class="text-xl font-bold text-white tracking-tight">JobAlert</span>
          </div>
          <p class="text-sm text-gray-400 leading-relaxed mb-4 max-w-sm">
            India's premier portal for fast, verified government job notifications, exam dates, admit cards, answer keys, and results.
          </p>
          <div class="mt-4">
            <h4 class="text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">Connect &amp; Follow Alerts</h4>
            <div class="flex items-center gap-3 text-sm">
              <a href="https://t.me/jobalert_official" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5">
                <span>✈️ Telegram Channel</span>
              </a>
              <a href="https://whatsapp.com/channel/jobalert" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5">
                <span>💬 WhatsApp Group</span>
              </a>
              <a href="https://twitter.com/jobalert_in" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold transition-colors">
                <span>𝕏 Twitter</span>
              </a>
            </div>
          </div>
        </div>
        <div>
          <h3 class="text-sm font-semibold text-white uppercase tracking-wider mb-4">Quick Links</h3>
          <ul class="space-y-2 text-sm">
            <li><a href="/latest-jobs" class="hover:text-white transition-colors">Latest Govt Jobs</a></li>
            <li><a href="/admit-card" class="hover:text-white transition-colors">Admit Cards &amp; Hall Tickets</a></li>
            <li><a href="/results" class="hover:text-white transition-colors">Exam Results &amp; Cutoffs</a></li>
            <li><a href="/syllabus" class="hover:text-white transition-colors">Syllabus &amp; Exam Patterns</a></li>
            <li><a href="/answer-key" class="hover:text-white transition-colors">Official Answer Keys</a></li>
            <li><a href="/category" class="hover:text-white transition-colors">All Categories</a></li>
          </ul>
        </div>
        <div>
          <h3 class="text-sm font-semibold text-white uppercase tracking-wider mb-4">Official Portals</h3>
          <ul class="space-y-2 text-sm">
            <li><a href="https://upsc.gov.in" target="_blank" rel="noopener noreferrer" class="hover:text-white transition-colors">UPSC (upsc.gov.in) &nearr;</a></li>
            <li><a href="https://ssc.gov.in" target="_blank" rel="noopener noreferrer" class="hover:text-white transition-colors">SSC (ssc.gov.in) &nearr;</a></li>
            <li><a href="https://www.ibps.in" target="_blank" rel="noopener noreferrer" class="hover:text-white transition-colors">IBPS Banking &nearr;</a></li>
            <li><a href="https://indianrailways.gov.in" target="_blank" rel="noopener noreferrer" class="hover:text-white transition-colors">Indian Railways &nearr;</a></li>
            <li><a href="https://nta.ac.in" target="_blank" rel="noopener noreferrer" class="hover:text-white transition-colors">NTA Exams &nearr;</a></li>
          </ul>
        </div>
        <div>
          <h3 class="text-sm font-semibold text-white uppercase tracking-wider mb-4">Legal &amp; Support</h3>
          <ul class="space-y-2 text-sm">
            <li><a href="/about" class="hover:text-white transition-colors">About Us</a></li>
            <li><a href="/contact" class="hover:text-white transition-colors">Contact Support</a></li>
            <li><a href="/privacy-policy" class="hover:text-white transition-colors">Privacy Policy</a></li>
            <li><a href="/terms-of-use" class="hover:text-white transition-colors">Terms of Use</a></li>
            <li><a href="/disclaimer" class="hover:text-white transition-colors">Disclaimer</a></li>
            <li><a href="/sitemap" class="hover:text-white transition-colors">HTML Sitemap</a></li>
          </ul>
        </div>
      </div>
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-gray-800/60 text-center text-xs text-gray-500">
        <p>&copy; ${new Date().getFullYear()} JobAlert (jobalety.me). All rights reserved. An independent informational educational portal.</p>
      </div>
    </footer>
  `;
}

// ── HTML Document Assembler ───────────────────────────────────────────────────
function assembleHtml(baseTemplate, { title, description, canonicalUrl, jsonLd, bodyContent, noindex = false }) {
  let output = baseTemplate;

  // Remove existing injected canonical, og, twitter, and ld+json tags
  output = output.replace(/<link\s+rel="canonical"[^>]*>/gi, '');
  output = output.replace(/<meta\s+name="robots"[^>]*>/gi, '');
  output = output.replace(/<meta\s+property="og:[^>]*>/gi, '');
  output = output.replace(/<meta\s+name="twitter:[^>]*>/gi, '');
  output = output.replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');

  // Replace Title
  output = output.replace(/<title>.*?<\/title>/i, `<title>${title}</title>`);

  // Replace Meta Description
  if (output.includes('<meta name="description"')) {
    output = output.replace(/<meta\s+name="description"\s+content="[^"]*"/i, `<meta name="description" content="${escapeQuotes(description)}"`);
  } else {
    output = output.replace('</head>', `  <meta name="description" content="${escapeQuotes(description)}">\n</head>`);
  }

  // Canonical, Robots & OG tags
  const robotsContent = noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const metaTags = `
  ${!noindex && canonicalUrl ? `<link rel="canonical" href="${canonicalUrl}" />` : ''}
  <meta name="robots" content="${robotsContent}" />
  <meta property="og:title" content="${escapeQuotes(title)}" />
  <meta property="og:description" content="${escapeQuotes(description)}" />
  ${canonicalUrl ? `<meta property="og:url" content="${canonicalUrl}" />` : ''}
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeQuotes(title)}" />
  <meta name="twitter:description" content="${escapeQuotes(description)}" />
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ''}
`;

  output = output.replace('</head>', `${metaTags}\n</head>`);

  // Inject rendered semantic markup into root
  const wrappedBody = `
    <div class="min-h-screen flex flex-col bg-[#F4F5F7] text-gray-900 font-sans">
      ${renderHeader()}
      <main class="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        ${bodyContent}
      </main>
      ${renderFooter()}
    </div>
  `;

  output = output.replace(/<div id="root">[\s\S]*?<\/div>\s*<\/body>/i, `<div id="root">${wrappedBody}</div>\n</body>`);

  return output;
}

function escapeQuotes(str) {
  if (!str) return '';
  return str.replace(/"/g, '&quot;').replace(/\n/g, ' ');
}

function cleanPlainText(str, maxLength = 160) {
  if (!str) return '';
  let plain = str
    .replace(/^#+\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\|/g, ' ')
    .replace(/---+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length > maxLength) {
    return plain.slice(0, maxLength).trim() + '...';
  }
  return plain;
}

function isExamExpired(exam) {
  if (!exam) return false;
  if (exam.status === 'closed') return true;
  if (exam.application_end && String(exam.application_end).trim()) {
    const end = new Date(exam.application_end);
    if (!isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      if (Date.now() > end.getTime()) return true;
    }
  }
  return false;
}

// ── Formatters ────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return 'To be notified';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return dateStr;
  }
}

// ── Page Renderers ────────────────────────────────────────────────────────────

// 1. Home Page
function renderHomePage(exams, categories) {
  const topExams = exams.slice(0, 12);
  const homeShareUrl = encodeURIComponent(BASE_URL);
  const homeShareText = encodeURIComponent('Check out JobAlert for the latest Government Job Notifications, Admit Cards, and Results across India!');

  return `
    <section class="text-center py-8 md:py-12">
      <h1 class="text-3xl md:text-5xl font-extrabold text-[#0F1C30] tracking-tight mb-4">
        Latest Government Jobs, Exams &amp; Notifications in India
      </h1>
      <p class="text-base md:text-lg text-gray-600 max-w-3xl mx-auto mb-8 leading-relaxed">
        Find real-time, verified government job alerts, Sarkari recruitment notifications, admit cards, official answer keys, syllabus guides, and exam results across India for UPSC, SSC, Banking, Railways, Defence, Teaching, and State PSC vacancies.
      </p>
      
      <!-- Category Pills -->
      <div class="flex flex-wrap items-center justify-center gap-2 max-w-4xl mx-auto mb-10">
        ${categories.map(c => `
          <a href="/category/${c.slug}" class="inline-flex items-center px-4 py-2 rounded-full text-sm font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 shadow-sm transition-all">
            ${c.name}
          </a>
        `).join('')}
      </div>

      <!-- Quick Action Social & Telegram Banner -->
      <div class="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-2xl p-6 mb-10 max-w-4xl mx-auto shadow-md flex flex-col md:flex-row items-center justify-between gap-4 text-left">
        <div>
          <h2 class="text-xl font-bold mb-1">Get Instant Job Alerts on Your Phone</h2>
          <p class="text-xs md:text-sm text-blue-200">Join our verified Telegram &amp; WhatsApp channels to receive immediate notifications when new exams and admit cards are released.</p>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <a href="https://t.me/jobalert_official" target="_blank" rel="noopener noreferrer" class="px-5 py-2.5 bg-blue-500 hover:bg-blue-400 text-white text-sm font-bold rounded-xl shadow transition-colors inline-flex items-center gap-2">
            <span>✈️ Join Telegram</span>
          </a>
          <a href="https://whatsapp.com/channel/jobalert" target="_blank" rel="noopener noreferrer" class="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-bold rounded-xl shadow transition-colors inline-flex items-center gap-2">
            <span>💬 WhatsApp</span>
          </a>
        </div>
      </div>
    </section>

    <!-- Featured Exams Section -->
    <section class="mt-4 mb-12">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl font-bold text-[#0F1C30]">🔥 Trending Government Job Openings</h2>
        <a href="/latest-jobs" class="text-sm font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1">
          View All ${exams.length} Openings &rarr;
        </a>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${topExams.map(exam => renderExamCard(exam)).join('')}
      </div>
    </section>

    <!-- Social Share Bar Section -->
    <section class="mb-12 bg-blue-50/70 rounded-2xl border border-blue-100 p-6 text-center max-w-4xl mx-auto">
      <h2 class="text-lg font-bold text-gray-900 mb-2">📢 Share JobAlert with Fellow Aspirants</h2>
      <p class="text-xs md:text-sm text-gray-600 mb-4">Help your friends find official government vacancies and exam updates faster.</p>
      <div class="flex flex-wrap justify-center gap-2.5 text-xs font-semibold">
        <a href="https://api.whatsapp.com/send?text=${homeShareText}%20${homeShareUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5">
          <span>WhatsApp Share</span>
        </a>
        <a href="https://t.me/share/url?url=${homeShareUrl}&text=${homeShareText}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5">
          <span>Telegram</span>
        </a>
        <a href="https://twitter.com/intent/tweet?url=${homeShareUrl}&text=${homeShareText}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5">
          <span>Share on 𝕏</span>
        </a>
        <a href="https://www.facebook.com/sharer/sharer.php?u=${homeShareUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5">
          <span>Facebook</span>
        </a>
        <a href="https://www.linkedin.com/sharing/share-offsite/?url=${homeShareUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5">
          <span>LinkedIn</span>
        </a>
      </div>
    </section>

    <!-- Rich Editorial Information Section for Aspirants -->
    <section class="mt-12 bg-white rounded-2xl border border-gray-200 p-8 md:p-12 shadow-sm space-y-8">
      <div>
        <h2 class="text-2xl md:text-3xl font-bold text-gray-900 mb-4">
          Your Trusted Guide to Central &amp; State Government Jobs in India
        </h2>
        <p class="text-gray-700 leading-relaxed mb-4">
          Securing a government job (Sarkari Naukri) in India is one of the most prestigious career milestones. Every year, millions of candidates prepare for competitive examinations conducted by recruitment bodies like the Union Public Service Commission (<a href="https://upsc.gov.in" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-medium">UPSC</a>), Staff Selection Commission (<a href="https://ssc.gov.in" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-medium">SSC</a>), Railway Recruitment Boards (<a href="https://indianrailways.gov.in" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-medium">RRB</a>), Institute of Banking Personnel Selection (<a href="https://www.ibps.in" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-medium">IBPS</a>), State Public Service Commissions (PSCs), and public sector undertakings.
        </p>
        <p class="text-gray-700 leading-relaxed mb-4">
          JobAlert simplifies the entire recruitment journey by providing authentic, timely, and clutter-free alerts directly from official gazettes and recruitment boards. Whether you are searching for 10th pass jobs, 12th pass vacancies, graduate jobs, engineering openings, medical positions, or police constable recruitment, our portal curates all necessary details in one easy-to-read format.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-gray-100">
        <div class="bg-gray-50 rounded-xl p-5 border border-gray-200">
          <div class="text-base font-bold text-gray-900 mb-2">📑 Verified Notification Links</div>
          <p class="text-xs text-gray-600 leading-relaxed">
            Every exam listing provides direct access to the official PDF notification, eligibility criteria, vacancy breakdowns by category, and direct online application links.
          </p>
        </div>
        <div class="bg-gray-50 rounded-xl p-5 border border-gray-200">
          <div class="text-base font-bold text-gray-900 mb-2">🎫 Admit Card &amp; Hall Tickets</div>
          <p class="text-xs text-gray-600 leading-relaxed">
            Never miss an exam date. Access direct download links for call letters, exam city slips, and instructions for competitive tests as soon as released.
          </p>
        </div>
        <div class="bg-gray-50 rounded-xl p-5 border border-gray-200">
          <div class="text-base font-bold text-gray-900 mb-2">📊 Official Answer Keys &amp; Results</div>
          <p class="text-xs text-gray-600 leading-relaxed">
            Track provisional and final answer keys, response sheets, cutoff marks, and merit lists to monitor your examination performance accurately.
          </p>
        </div>
      </div>

      <!-- FAQ Section -->
      <div class="pt-6 border-t border-gray-100">
        <h2 class="text-2xl font-bold text-gray-900 mb-6">Frequently Asked Questions (FAQ)</h2>
        <div class="space-y-4">
          <div class="border border-gray-200 rounded-xl p-4">
            <div class="font-bold text-gray-900 text-sm md:text-base mb-1">How can I apply for government jobs online?</div>
            <p class="text-xs md:text-sm text-gray-600 leading-relaxed">
              Navigate to the specific exam page on JobAlert, review the eligibility criteria, qualification, and application dates, and click the direct "Apply Online" button to be redirected to the official recruitment authority's registration portal.
            </p>
          </div>
          <div class="border border-gray-200 rounded-xl p-4">
            <div class="font-bold text-gray-900 text-sm md:text-base mb-1">Are all job notifications on JobAlert free to access?</div>
            <p class="text-xs md:text-sm text-gray-600 leading-relaxed">
              Yes, 100% of the job updates, notifications, syllabus breakdowns, and download links on JobAlert are completely free of cost for all candidates.
            </p>
          </div>
          <div class="border border-gray-200 rounded-xl p-4">
            <div class="font-bold text-gray-900 text-sm md:text-base mb-1">How do I download my exam Admit Card?</div>
            <p class="text-xs md:text-sm text-gray-600 leading-relaxed">
              Visit our dedicated <a href="/admit-card" class="text-blue-600 underline font-semibold">Admit Card section</a>, search for your conducting body or exam name, and follow the direct link to enter your registration number and date of birth.
            </p>
          </div>
        </div>
      </div>
    </section>
  `;
}

// 2. Exam Card Component
function renderExamCard(exam) {
  const vacancies = exam.vacancy_count ? `${exam.vacancy_count.toLocaleString('en-IN')} Posts` : 'Various Posts';
  const lastDate = formatDate(exam.application_end);
  const cleanTitle = cleanPlainText(exam.title, 32);
  const expired = isExamExpired(exam);

  return `
    <article class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between gap-2 mb-3">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
            ${exam.department || 'Govt Organization'}
          </span>
          <span class="text-xs font-medium px-2 py-0.5 rounded ${expired ? 'bg-red-100 text-red-700 border border-red-200 font-bold' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'}">
            ${expired ? 'Expired' : (exam.status === 'active' ? 'Active' : exam.status)}
          </span>
        </div>
        <div class="text-lg font-bold text-gray-900 mb-2 leading-snug">
          <a href="/exam/${exam.slug}" class="hover:text-blue-600 transition-colors">
            ${exam.title}
          </a>
        </div>
        <p class="text-xs text-gray-500 mb-4 line-clamp-2">
          ${cleanPlainText(exam.description, 130) || `Apply for ${exam.title}. Check qualifications, age limits, and selection process.`}
        </p>
      </div>

      <div class="pt-4 border-t border-gray-100 mt-2">
        <div class="grid grid-cols-2 gap-2 text-xs text-gray-600 mb-4">
          <div>
            <span class="text-gray-400 block">Vacancies:</span>
            <span class="text-gray-900 font-semibold">${vacancies}</span>
          </div>
          <div>
            <span class="text-gray-400 block">Last Date:</span>
            <span class="text-gray-900 font-semibold">${lastDate}</span>
          </div>
        </div>
        <a href="/exam/${exam.slug}" class="block w-full text-center py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors shadow-sm">
          View ${cleanTitle} Details
        </a>
      </div>
    </article>
  `;
}

// 3. Exam Details Page
function renderExamPage(exam, relatedExams) {
  const details = exam.details || {};
  const vacancies = exam.vacancy_count ? `${exam.vacancy_count.toLocaleString('en-IN')} Vacancies` : 'As per notification';
  const startDate = formatDate(exam.application_start);
  const endDate = formatDate(exam.application_end);
  const examDate = formatDate(exam.exam_date);
  const expired = isExamExpired(exam);
  const cleanSummary = cleanPlainText(exam.description, 260) || `${exam.title} notification released. Candidates meeting the eligibility criteria can apply online before ${endDate}. Check vacancies, qualification, selection process, and direct application link below.`;

  return `
    <nav class="flex text-sm text-gray-500 mb-6" aria-label="Breadcrumb">
      <ol class="inline-flex items-center space-x-1 md:space-x-3">
        <li><a href="/" class="hover:text-gray-900">Home</a></li>
        <li><span>/</span></li>
        <li><a href="/latest-jobs" class="hover:text-gray-900">Latest Jobs</a></li>
        <li><span>/</span></li>
        <li class="font-semibold text-gray-900 truncate max-w-xs md:max-w-md" aria-current="page">${exam.title}</li>
      </ol>
    </nav>

    ${expired ? `
      <div class="mb-6 bg-red-50 border border-red-200 text-red-900 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm">
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-600 text-white uppercase tracking-wide shrink-0">Expired</span>
        <span class="text-xs sm:text-sm font-medium">The application deadline for this notification has passed${exam.application_end ? ` (${endDate})` : ''}. Kept archived for reference.</span>
      </div>
    ` : ''}

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <!-- Main Content Column -->
      <article class="lg:col-span-2 space-y-8">
        <!-- Header Card -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
          <div class="flex flex-wrap items-center gap-2 mb-4">
            ${expired ? '<span class="px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-200 uppercase">Expired</span>' : ''}
            <span class="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
              ${exam.department || 'Government Recruitment'}
            </span>
            ${!expired ? `
              <span class="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                Status: ${exam.status ? exam.status.toUpperCase() : 'ACTIVE'}
              </span>
            ` : ''}
            ${exam.is_all_india ? '<span class="px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100">All India</span>' : ''}
          </div>

          <h1 class="text-2xl md:text-4xl font-extrabold text-gray-900 leading-tight mb-4">
            ${exam.title}
          </h1>

          <p class="text-gray-600 text-base leading-relaxed mb-6">
            ${cleanSummary}
          </p>

          <!-- Quick Action Buttons -->
          <div class="flex flex-wrap gap-4 pt-4 border-t border-gray-100">
            ${exam.official_link ? `
              <a href="${exam.official_link}" target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition-colors inline-flex items-center gap-2">
                Apply Online &rarr;
              </a>
            ` : ''}
            <a href="#details" class="px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-sm transition-colors">
              Read Key Highlights
            </a>
          </div>
        </div>

        <!-- Key Highlights Table Card -->
        <div id="details" class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
          <h2 class="text-xl font-bold text-gray-900 mb-6 pb-2 border-b border-gray-100">
            📋 Important Highlights &amp; Exam Summary
          </h2>

          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left text-gray-700">
              <tbody class="divide-y divide-gray-100">
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900 w-1/3">Organization / Dept:</th>
                  <td class="py-3 px-4">${exam.department || 'Central / State Govt'}</td>
                </tr>
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900">Total Vacancies:</th>
                  <td class="py-3 px-4 font-bold text-blue-700">${vacancies}</td>
                </tr>
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900">Educational Qualification:</th>
                  <td class="py-3 px-4">${exam.qualification || 'Refer to official notification'}</td>
                </tr>
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900">Age Limit:</th>
                  <td class="py-3 px-4">${exam.age_limit || 'As per government norms'}</td>
                </tr>
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900">Application Start Date:</th>
                  <td class="py-3 px-4">${startDate}</td>
                </tr>
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900">Application Last Date:</th>
                  <td class="py-3 px-4 font-semibold text-red-600">${endDate}</td>
                </tr>
                <tr class="hover:bg-gray-50/80">
                  <th class="py-3 px-4 font-semibold text-gray-900">Exam Date:</th>
                  <td class="py-3 px-4">${examDate}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- In-depth Sections (Markdown rendered) -->
        ${details.overview ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
            <h2 class="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">📖 Overview &amp; Notification Summary</h2>
            <div class="prose max-w-none text-gray-700 text-sm">
              ${markdownToHtml(details.overview)}
            </div>
          </div>
        ` : ''}

        ${details.vacancy_details ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
            <h2 class="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">💼 Vacancy Breakdown</h2>
            <div class="prose max-w-none text-gray-700 text-sm">
              ${markdownToHtml(details.vacancy_details)}
            </div>
          </div>
        ` : ''}

        ${details.eligibility ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
            <h2 class="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">🎓 Eligibility &amp; Educational Qualification</h2>
            <div class="prose max-w-none text-gray-700 text-sm">
              ${markdownToHtml(details.eligibility)}
            </div>
          </div>
        ` : ''}

        ${details.selection_process ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
            <h2 class="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">📝 Selection Process &amp; Exam Pattern</h2>
            <div class="prose max-w-none text-gray-700 text-sm">
              ${markdownToHtml(details.selection_process)}
            </div>
          </div>
        ` : ''}

        ${details.how_to_apply ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
            <h2 class="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">📌 Step-by-Step: How to Apply Online</h2>
            <div class="prose max-w-none text-gray-700 text-sm">
              ${markdownToHtml(details.how_to_apply)}
            </div>
          </div>
        ` : ''}

        ${details.application_fee ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm">
            <h2 class="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">💳 Application Fee</h2>
            <div class="prose max-w-none text-gray-700 text-sm">
              ${markdownToHtml(details.application_fee)}
            </div>
          </div>
        ` : ''}
      </article>

      <!-- Sidebar Column -->
      <aside class="space-y-6">
        <!-- Important Links & Actions Card -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <h3 class="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">🔗 Important Actions</h3>
          <div class="space-y-3">
            ${exam.official_link ? `
              <a href="${exam.official_link}" target="_blank" rel="noopener noreferrer" class="block w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-center rounded-xl text-sm transition-colors shadow-sm">
                Official Apply Link &nearr;
              </a>
            ` : ''}
            <a href="/latest-jobs" class="block w-full py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-center rounded-xl text-sm transition-colors">
              Browse All Latest Jobs
            </a>
          </div>

          <!-- Social Share Buttons -->
          <div class="mt-6 pt-4 border-t border-gray-100">
            <h4 class="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">Share This Alert</h4>
            <div class="grid grid-cols-2 gap-2 text-xs">
              <a href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${exam.title} - Apply Online: https://jobalety.me/exam/${exam.slug}`)}" target="_blank" rel="noopener noreferrer" class="py-2 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-center transition-colors">
                WhatsApp
              </a>
              <a href="https://t.me/share/url?url=${encodeURIComponent(`https://jobalety.me/exam/${exam.slug}`)}&text=${encodeURIComponent(exam.title)}" target="_blank" rel="noopener noreferrer" class="py-2 px-3 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold text-center transition-colors">
                Telegram
              </a>
            </div>
          </div>
        </div>

        <!-- Related Exams Sidebar -->
        ${relatedExams && relatedExams.length > 0 ? `
          <div class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <h3 class="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">⚡ Related Active Openings</h3>
            <div class="space-y-4">
              ${relatedExams.map(rel => `
                <div class="border-b border-gray-100 pb-3 last:border-none last:pb-0">
                  <h4 class="font-semibold text-sm text-gray-900 hover:text-blue-600">
                    <a href="/exam/${rel.slug}">${rel.title}</a>
                  </h4>
                  <p class="text-xs text-gray-500 mt-1">Last Date: ${formatDate(rel.application_end)}</p>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </aside>
    </div>
  `;
}

// 4. Section List Page (Latest Jobs, Admit Card, Results, Syllabus, Answer Key)
function renderSectionPage({ title, headline, description, exams }) {
  return `
    <section class="mb-8">
      <h1 class="text-3xl md:text-4xl font-extrabold text-[#0F1C30] tracking-tight mb-3">${headline}</h1>
      <p class="text-gray-600 text-base max-w-3xl leading-relaxed">${description}</p>
    </section>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      ${exams.map(exam => renderExamCard(exam)).join('')}
    </div>
  `;
}

// 5. Category Page
function renderCategoryPage(category, exams) {
  return `
    <section class="mb-8">
      <nav class="flex text-sm text-gray-500 mb-4" aria-label="Breadcrumb">
        <ol class="inline-flex items-center space-x-1 md:space-x-2">
          <li><a href="/" class="hover:text-gray-900">Home</a></li>
          <li><span>/</span></li>
          <li><a href="/category" class="hover:text-gray-900">Categories</a></li>
          <li><span>/</span></li>
          <li class="font-semibold text-gray-900" aria-current="page">${category.name}</li>
        </ol>
      </nav>

      <h1 class="text-3xl md:text-4xl font-extrabold text-[#0F1C30] tracking-tight mb-3">
        ${category.name} Government Jobs &amp; Exam Notifications
      </h1>
      <p class="text-gray-600 text-base max-w-3xl leading-relaxed">
        ${category.description || `Find all latest and upcoming recruitment notifications, exam schedules, and vacancies under ${category.name}.`}
      </p>
    </section>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      ${exams.map(exam => renderExamCard(exam)).join('')}
    </div>
  `;
}

// 6. Categories Overview Page
function renderAllCategoriesPage(categories) {
  return `
    <section class="mb-8">
      <h1 class="text-3xl md:text-4xl font-extrabold text-[#0F1C30] tracking-tight mb-3">
        All Government Job Categories
      </h1>
      <p class="text-gray-600 text-base max-w-3xl leading-relaxed">
        Browse government exam notifications organized by category, industry sector, and job profile.
      </p>
    </section>

    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      ${categories.map(c => `
        <a href="/category/${c.slug}" class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between group">
          <div>
            <h2 class="text-lg font-bold text-gray-900 group-hover:text-blue-600 transition-colors mb-2">${c.name}</h2>
            <p class="text-xs text-gray-500 line-clamp-3">${c.description || `Explore current vacancies in ${c.name}.`}</p>
          </div>
          <span class="mt-4 text-xs font-semibold text-blue-600 group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
            Explore Openings &rarr;
          </span>
        </a>
      `).join('')}
    </div>
  `;
}

// 7. Static Legal & Informational Pages
function renderStaticPage(title, contentHtml) {
  return `
    <article class="bg-white rounded-2xl border border-gray-200 p-6 md:p-10 shadow-sm max-w-4xl mx-auto">
      <h1 class="text-2xl md:text-4xl font-extrabold text-gray-900 mb-6 pb-3 border-b border-gray-100">${title}</h1>
      <div class="prose max-w-none text-gray-700 text-sm leading-relaxed space-y-4">
        ${contentHtml}
      </div>
    </article>
  `;
}

// ── Main Build Execution ───────────────────────────────────────────────────────
async function runPrerender() {
  console.log('\n======================================================');
  console.log('🚀 Starting Static HTML Prerendering for JobAlert');
  console.log('======================================================\n');

  const distDir = path.resolve(__dirname, '../dist');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    console.error('❌ Error: dist/index.html not found! Please run `vite build` first.');
    process.exit(1);
  }

  const baseTemplate = fs.readFileSync(indexHtmlPath, 'utf8');

  // Fetch Supabase data
  console.log('📡 Fetching active exams and categories from Supabase...');
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  let exams = [];
  let categories = [];

  try {
    const [examsRes, catRes] = await Promise.all([
      supabase.from('exams').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name', { ascending: true })
    ]);

    if (examsRes.error) {
      console.warn('⚠️ Supabase error fetching exams:', examsRes.error.message);
    } else if (examsRes.data) {
      exams = examsRes.data;
      console.log(`✅ Loaded ${exams.length} active exams.`);
    }

    if (catRes.error) {
      console.warn('⚠️ Supabase error fetching categories:', catRes.error.message);
    } else if (catRes.data) {
      categories = catRes.data;
      console.log(`✅ Loaded ${categories.length} categories.`);
    }
  } catch (err) {
    console.error('❌ Error connecting to Supabase:', err);
  }

  // Helper to write static file as flat .html for clean non-trailing-slash URLs on Netlify
  function writePage(routePath, html) {
    let cleanPath = routePath.replace(/^\/+|\/+$/g, '');
    let targetFile = path.join(distDir, 'index.html');

    if (cleanPath && cleanPath !== '') {
      targetFile = path.join(distDir, `${cleanPath}.html`);
      const parentDir = path.dirname(targetFile);
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }
    }

    fs.writeFileSync(targetFile, html, 'utf8');
  }

  const activeExams = exams.filter(e => !isExamExpired(e));
  console.log(`📌 Active (non-expired) exams: ${activeExams.length} | Archived/Expired: ${exams.length - activeExams.length}`);

  let generatedCount = 0;

  // 1. Prerender Homepage
  console.log('⚙️ Prerendering Homepage (/)');
  const homeBody = renderHomePage(activeExams, categories);
  const homeHtml = assembleHtml(baseTemplate, {
    title: 'Govt Jobs & Exam Notifications 2026: Latest Alerts | JobAlert',
    description: 'Free, fast, and verified government job notifications in India. Apply for UPSC, SSC, Banking, Railways, Defence, and State PSC vacancies.',
    canonicalUrl: `${BASE_URL}/`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": SITE_NAME,
      "url": BASE_URL,
      "potentialAction": {
        "@type": "SearchAction",
        "target": `${BASE_URL}/latest-jobs?q={search_term_string}`,
        "query-input": "required name=search_term_string"
      }
    },
    bodyContent: homeBody
  });
  writePage('/', homeHtml);
  generatedCount++;

  // 2. Prerender Section Pages
  const sectionPages = [
    {
      route: '/latest-jobs',
      title: 'Latest Govt Jobs & Exam Notifications 2026 | JobAlert',
      headline: 'Latest Government Jobs & Vacancies',
      description: 'Explore all currently active recruitment alerts across Indian Central and State government departments.'
    },
    {
      route: '/admit-card',
      title: 'Download Admit Cards & Hall Tickets 2026 | JobAlert',
      headline: 'Admit Cards & Hall Tickets',
      description: 'Direct download links for government exam admit cards, call letters, and hall tickets.'
    },
    {
      route: '/results',
      title: 'Government Exam Results & Merit Lists 2026 | JobAlert',
      headline: 'Exam Results, Cutoffs & Merit Lists',
      description: 'Check declared exam results, selection scorecards, and final merit lists.'
    },
    {
      route: '/syllabus',
      title: 'Exam Syllabus & Pattern Guides 2026 | JobAlert',
      headline: 'Official Syllabus & Exam Patterns',
      description: 'Detailed syllabus, exam pattern breakdowns, and preparation outlines for major competitive exams.'
    },
    {
      route: '/answer-key',
      title: 'Official Exam Answer Keys & Solutions 2026 | JobAlert',
      headline: 'Official Answer Keys & Question Papers',
      description: 'Download official answer keys, question papers, and submit answer key objections.'
    }
  ];

  for (const sec of sectionPages) {
    console.log(`⚙️ Prerendering Section (${sec.route})`);
    const secBody = renderSectionPage({
      title: sec.title,
      headline: sec.headline,
      description: sec.description,
      exams: activeExams
    });
    const secHtml = assembleHtml(baseTemplate, {
      title: sec.title,
      description: sec.description,
      canonicalUrl: `${BASE_URL}${sec.route}`,
      bodyContent: secBody
    });
    writePage(sec.route, secHtml);
    generatedCount++;
  }

  // 3. Prerender Category Overview Page
  console.log('⚙️ Prerendering Category Archive (/category)');
  const catArchiveBody = renderAllCategoriesPage(categories);
  const catArchiveHtml = assembleHtml(baseTemplate, {
    title: 'All Government Job Categories | JobAlert',
    description: 'Browse government vacancies organized by sector: Banking, Railways, Defence, SSC, UPSC, Teaching, and State PSCs.',
    canonicalUrl: `${BASE_URL}/category`,
    bodyContent: catArchiveBody
  });
  writePage('/category', catArchiveHtml);
  generatedCount++;

  // 4. Prerender Individual Category Pages
  for (const cat of categories) {
    if (!cat.slug) continue;
    const catSlug = cat.slug.toLowerCase();
    const catExams = activeExams.filter(e => {
      if (e.category_id === cat.id) return true;
      const title = (e.title || '').toLowerCase();
      const dept = (e.department || '').toLowerCase();
      if (title.includes(cat.name.toLowerCase()) || dept.includes(cat.name.toLowerCase())) return true;
      if (catSlug === 'banking' && (/bank|ibps|sbi|rbi|pnb|bob|nabard|canara|union bank/i.test(title) || /bank/i.test(dept))) return true;
      if (catSlug === 'defence' && (/army|navy|air force|defence|drdo|hal|bel|coast guard|afcat|cds|nda/i.test(title) || /defence|army/i.test(dept))) return true;
      if (catSlug === 'police-paramilitary' && (/police|constable|si |sub inspector|bsf|crpf|cisf|itbp|ssb|assam rifles/i.test(title) || /police/i.test(dept))) return true;
      if (catSlug === 'railway' && (/railway|rrb|rrc|ntpc|group d|alp|irctc/i.test(title) || /railway/i.test(dept))) return true;
      if (catSlug === 'ssc' && (/ssc|cgl|chsl|mts|cpo|gd constable|stenographer/i.test(title) || /staff selection/i.test(dept))) return true;
      if (catSlug === 'upsc' && (/upsc|civil services|ias|ips|ifs|nda|cds|capf|epfo|apfc/i.test(title) || /union public/i.test(dept))) return true;
      if (catSlug === 'teaching' && (/teacher|faculty|professor|lecturer|tgt|pgt|prt|kvs|nvs|dsssb|tet|ctet|net|set/i.test(title) || /education|university/i.test(dept))) return true;
      if (catSlug === 'healthcare' && (/medical|doctor|nurse|aiims|pgimer|staff nurse|health|pharmacist|esic|cho/i.test(title) || /health/i.test(dept))) return true;
      if (catSlug === 'judiciary' && (/court|judge|advocate|judicial|law/i.test(title) || /court/i.test(dept))) return true;
      if (catSlug === 'psu' && (/bhel|iocl|ongc|ntpc|sail|gail|bpcl|hpcl|powergrid|coal india|isro|bel|drdo/i.test(title) || /psu|petroleum|energy/i.test(dept))) return true;
      if (catSlug === 'agriculture' && (/agriculture|krishi|icar|nabard|fci|seed/i.test(title) || /agriculture/i.test(dept))) return true;
      if (catSlug === 'insurance' && (/lic|gicl|niacl|nicl|oicl|uiic|irda/i.test(title) || /insurance/i.test(dept))) return true;
      if (catSlug === 'post-office' && (/post|dak|gds|india post/i.test(title) || /post/i.test(dept))) return true;
      if (catSlug === 'state-psc' && (/psc|vyapam|bssc|mppsc|uppsc|rpsc|kpsc|tnpsc|appsc|tspsc|wbpsc|gpsc|hpsc/i.test(title) || /public service/i.test(dept))) return true;
      return false;
    });
    console.log(`⚙️ Prerendering Category (/category/${cat.slug}) [${catExams.length} exams]`);
    const catBody = renderCategoryPage(cat, catExams.length > 0 ? catExams : activeExams.slice(0, 6));
    const catHtml = assembleHtml(baseTemplate, {
      title: `${cat.name} Government Jobs & Recruitment 2026 | JobAlert`,
      description: cat.description || `Find all latest and upcoming recruitment notifications, exam schedules, and vacancies under ${cat.name}.`,
      canonicalUrl: `${BASE_URL}/category/${cat.slug}`,
      bodyContent: catBody
    });
    writePage(`/category/${cat.slug}`, catHtml);
    generatedCount++;
  }

  // 5. Prerender Static Informational Pages
  const staticPages = [
    {
      route: '/about',
      title: 'About Us | JobAlert',
      content: `
        <p><strong>JobAlert</strong> (jobalety.me) is an independent informational portal dedicated to providing fast, reliable, and verified updates about government job vacancies, competitive examination schedules, admit cards, and results across India.</p>
        <p>Our mission is to empower job seekers by delivering accurate, clutter-free recruitment information with verified official links, detailed eligibility criteria, and step-by-step application guidance.</p>
      `
    },
    {
      route: '/contact',
      title: 'Contact Us | JobAlert',
      content: `
        <p>Have questions, feedback, or notice a discrepancy in any recruitment alert? We are here to help!</p>
        <p>Email us at: <a href="mailto:support@jobalety.me" class="text-blue-600 font-semibold underline">support@jobalety.me</a></p>
        <p>We aim to respond to all inquiries within 24–48 business hours.</p>
      `
    },
    {
      route: '/privacy-policy',
      title: 'Privacy Policy | JobAlert',
      content: `
        <p>At JobAlert, accessible from jobalety.me, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that is collected and recorded by JobAlert and how we use it.</p>
        <p>We do not sell, trade, or rent personal identification information to third parties. We use standard web analytics to understand website traffic and improve user experience.</p>
      `
    },
    {
      route: '/terms-of-use',
      title: 'Terms of Use | JobAlert',
      content: `
        <p>By accessing this website, you agree to be bound by these Terms and Conditions of Use, all applicable laws and regulations, and agree that you are responsible for compliance with any applicable local laws.</p>
        <p>All content provided on this website is for informational purposes only. While we make every effort to verify details, users are strongly advised to refer to the official government notifications before applying.</p>
      `
    },
    {
      route: '/disclaimer',
      title: 'Disclaimer | JobAlert',
      content: `
        <p><strong>Important Disclaimer:</strong> JobAlert (jobalety.me) is NOT affiliated, associated, authorized, endorsed by, or in any way officially connected with any government agency, recruitment board, or department.</p>
        <p>All official notices, trademarks, and logos belong to their respective government bodies. For authoritative and legally binding instructions, always refer to the official websites and gazette notifications.</p>
      `
    },
    {
      route: '/sitemap',
      title: 'HTML Sitemap | JobAlert',
      content: `
        <h2 class="text-xl font-bold text-gray-900 mb-4">Core Sections</h2>
        <ul class="list-disc list-inside space-y-2 mb-6">
          <li><a href="/" class="text-blue-600 underline">Homepage</a></li>
          <li><a href="/latest-jobs" class="text-blue-600 underline">Latest Jobs</a></li>
          <li><a href="/admit-card" class="text-blue-600 underline">Admit Cards</a></li>
          <li><a href="/results" class="text-blue-600 underline">Results</a></li>
          <li><a href="/syllabus" class="text-blue-600 underline">Syllabus</a></li>
          <li><a href="/answer-key" class="text-blue-600 underline">Answer Keys</a></li>
          <li><a href="/category" class="text-blue-600 underline">Categories Overview</a></li>
        </ul>
        <h2 class="text-xl font-bold text-gray-900 mb-4">Live Exam Listings</h2>
        <ul class="list-disc list-inside space-y-1">
          ${activeExams.map(e => `<li><a href="/exam/${e.slug}" class="text-blue-600 underline">${e.title}</a></li>`).join('')}
        </ul>
      `
    }
  ];

  for (const st of staticPages) {
    console.log(`⚙️ Prerendering Static Page (${st.route})`);
    const stBody = renderStaticPage(st.title, st.content);
    const stHtml = assembleHtml(baseTemplate, {
      title: st.title,
      description: `Official ${st.title} page for JobAlert (jobalety.me).`,
      canonicalUrl: `${BASE_URL}${st.route}`,
      bodyContent: stBody
    });
    writePage(st.route, stHtml);
    generatedCount++;
  }

  // 6. Prerender All Individual Exam Pages (/exam/[slug]) — includes archived/expired with Expired badge
  console.log(`\n⚙️ Prerendering ${exams.length} Individual Exam Pages (/exam/[slug])...`);
  for (let i = 0; i < exams.length; i++) {
    const exam = exams[i];
    if (!exam.slug) continue;

    // Pick 4 related active exams
    const related = activeExams.filter(e => e.id !== exam.id).slice(0, 4);

    const examBody = renderExamPage(exam, related);
    const examTitle = `${exam.title} Notification — Apply Online, Dates, Eligibility | JobAlert`;
    const examDesc = cleanPlainText(exam.description, 160) || `Check eligibility, vacancies, exam dates, syllabus, and official application link for ${exam.title}.`;

    const jobPostingSchema = {
      "@context": "https://schema.org",
      "@type": "JobPosting",
      "title": exam.title,
      "description": examDesc,
      "datePosted": exam.created_at || new Date().toISOString(),
      "validThrough": exam.application_end ? new Date(exam.application_end).toISOString() : undefined,
      "employmentType": "FULL_TIME",
      "hiringOrganization": {
        "@type": "Organization",
        "name": exam.department || "Government of India",
        "sameAs": BASE_URL
      },
      "jobLocation": {
        "@type": "Place",
        "address": {
          "@type": "PostalAddress",
          "addressCountry": "IN"
        }
      }
    };

    const examHtml = assembleHtml(baseTemplate, {
      title: examTitle,
      description: examDesc,
      canonicalUrl: `${BASE_URL}/exam/${encodeURIComponent(exam.slug)}`,
      jsonLd: jobPostingSchema,
      bodyContent: examBody
    });

    writePage(`/exam/${exam.slug}`, examHtml);
    generatedCount++;
  }

  // 7. Prerender 404.html (for deleted or nonexistent URLs — prevents Soft 404s)
  console.log('⚙️ Generating 404.html');
  const notFoundHtml = assembleHtml(baseTemplate, {
    title: '404 — Page Not Found | JobAlert',
    description: 'This job alert or page has been removed or does not exist.',
    canonicalUrl: '',
    noindex: true,
    bodyContent: `
      <div class="max-w-2xl mx-auto py-16 text-center bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
        <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-200 mb-4">HTTP 404 / Removed</span>
        <h1 class="text-2xl md:text-3xl font-extrabold text-gray-900 mb-3">Page Not Found or Removed</h1>
        <p class="text-sm text-gray-600 mb-6">
          The exam listing or page you requested has been removed or does not exist. Browse active government job notifications below.
        </p>
        <div class="flex flex-wrap justify-center gap-3">
          <a href="/" class="px-5 py-2.5 rounded-xl bg-[#1A3C6E] hover:bg-[#FF7A00] text-white font-semibold text-sm transition-colors">Go to Homepage</a>
          <a href="/latest-jobs" class="px-5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-sm transition-colors">Browse Latest Jobs</a>
        </div>
      </div>
    `
  });
  writePage('/404', notFoundHtml);
  generatedCount++;

  console.log('\n======================================================');
  console.log(`🎉 Prerendering complete! Generated ${generatedCount} static HTML pages.`);
  console.log('======================================================\n');
}

runPrerender().catch(err => {
  console.error('Fatal Prerender Error:', err);
  process.exit(1);
});
