# JobAlert — AI Memory & Context Storage

> **Purpose:** This file serves as persistent memory across conversations and sessions. It stores project architecture, conventions, decisions, user preferences, and state tracking.

---

## 📌 Project Overview

**JobAlert** is a high-performance web platform delivering government job and exam notifications, admit cards, results, and study resources across India.

### Tech Stack
- **Public Frontend:** React (Vite) + TypeScript + Tailwind CSS
- **Admin Portal:** Next.js 14 (App Router) + TypeScript + Tailwind CSS (`/admin`)
- **Backend & Database:** Supabase (PostgreSQL + RLS + Auth + Storage)
- **Deployment:** Netlify (Frontend) / Vercel or Node server (Admin)

---

## 🏗️ Architecture & Directory Structure

```
├── /src                    # Public Vite Frontend
│   ├── /app                # Router & App entry
│   ├── /components         # UI & shared components (SEO, Navbar, Footer, etc.)
│   ├── /lib                # Supabase client & utilities
│   ├── /pages              # Public pages (Home, Exam details, Categories, etc.)
│   └── /styles             # Global stylesheets
├── /admin                  # Next.js 14 Admin Portal
│   ├── /app                # App router (/admin/* routes, /login, api routes)
│   ├── /components         # Admin UI components (Modals, Tables, Forms, PDF extractor)
│   ├── /lib                # Server/browser Supabase SSR clients, actions, types
│   └── middleware.ts       # Auth guard for admin routes
├── /supabase               # Supabase migrations & seeds
│   ├── migrations/         # SQL schema migrations (RLS, functions, tables)
│   └── seed.sql            # Core categories, states & initial dataset
├── /public                 # Static assets (logo.svg, robots.txt, sitemaps)
└── MEMORY.md               # Agent memory & project state (this file)
```

---

## 🗄️ Database & Security (Supabase)

### Core Tables
1. `exams`: Exam listings (dates, qualifications, vacancies, status, links, notifications).
2. `categories`: Exam groupings (Banking, UPSC, SSC, Railways, State PSCs, etc.).
3. `states`: All Indian States and Union Territories.
4. `exam_states`: Junction table mapping exams to relevant states.
5. `notifications`: Real-time updates (admit card releases, answer keys, results).
6. `admins`: Admin role and permission management.
7. `subscriptions`: User preferences for alert notifications.

### Security & RLS Rules
- Row-Level Security (RLS) is enabled on all tables.
- `is_admin()` and `is_super_admin()` use PostgreSQL `SECURITY DEFINER` functions to prevent recursion and unauthorized escalation.
- Public read access for published exams/notifications; write access strictly restricted to authenticated admins.

---

## 🎨 Design & Frontend Guidelines

1. **Branding & Logo:** 
   - Logo located at `/public/logo.svg`.
   - In dark navy headers, wrap in rounded white badge (`bg-white rounded-xl`).
   - In footers, use white silhouette styling (`brightness(0) invert(1)`).
2. **SEO & Metadata:**
   - Dedicated `SEO.tsx` component managing dynamic title tags, meta descriptions, OpenGraph, and structured JSON-LD schemas.
3. **UI / Styling:**
   - Use Tailwind CSS with consistent spacing, clear visual hierarchy, and accessible contrast.
   - Status badges follow defined color coding (e.g., Active = Green, Closing Soon = Amber, Expired = Gray).

---

## 🔐 Admin Dashboard Guidelines

1. **Authentication:**
   - Uses `@supabase/ssr` for secure cookie-based auth.
   - Next.js `middleware.ts` guards all `/admin/*` routes.
2. **Features:**
   - PDF AI Extractor for automated exam notification parsing.
   - Dynamic Multi-select for state assignment and category tagging.
   - Supabase Storage bucket integration for official PDF notifications.

---

## 🧠 User Preferences & Decisions

- Keep code clean, modular, and strongly typed with TypeScript.
- Never hardcode sensitive API keys or credentials; use `.env` / `.env.local`.
- Prefer responsive and accessible designs without extraneous dependencies.

---

## 📝 Ongoing Tasks & Changelog

## 🚀 SEO & Pre-rendering Architecture

To solve the client-side SPA empty `<div id="root"></div>` indexing problem without framework migration, the project uses a build-time static HTML pre-rendering pipeline:

1. **Build Sequence (`npm run build`):**
   - `node scripts/generate_sitemap.cjs`: Connects to Supabase, queries active exams, and outputs `public/sitemap.xml`.
   - `vite build`: Bundles the React SPA into `dist/`.
   - `node scripts/prerender.cjs`: Reads `dist/index.html`, queries active exams and categories from Supabase, and pre-renders semantic HTML snapshots into `dist/[route]/index.html` (150+ static pages generated).
2. **Pre-rendered Pages Generated:**
   - **Static Routes:** `/`, `/latest-jobs`, `/results`, `/admit-card`, `/syllabus`, `/answer-key`, `/category`, `/about`, `/contact`, `/privacy-policy`, `/terms-of-use`, `/disclaimer`, `/sitemap`.
   - **Category Pages:** `/category/[slug]` with matched active exams per category.
   - **Exam Pages:** `/exam/[slug]` with full `<h1>`, meta description, OpenGraph, Canonical tags, JSON-LD (`JobPosting`), summary highlights table, full markdown details, official links, and related exams.
3. **Netlify CDN Serving:**
   - Netlify serves `dist/[route]/index.html` with full semantic content to any HTTP GET request (Googlebot, Seobility, Bing, social scrapers) instantly.
   - Browsers hydrate client-side seamlessly via React Router.

---

## 📝 Ongoing Tasks & Changelog

| Date | Topic / Feature | Status | Notes |
|---|---|---|---|
| 2026-07-28 | Database Schema & RLS | ✅ Completed | Migration & seed files created |
| 2026-07-28 | Frontend Logo Integration | ✅ Completed | Logo added to Header & Footer |
| 2026-07-28 | Admin Dashboard Scaffolding | 🔄 In Progress | Next.js 14 App Router setup, auth middleware, exam forms |
| 2026-09-11 | Persistent Memory Setup | ✅ Completed | Created `MEMORY.md` for AI memory storage |
| 2026-09-11 | Static HTML Pre-rendering (SEO) | ✅ Completed | Created `scripts/prerender.cjs`, updated `npm run build` to pre-render 150+ static pages |

---

> *Agents: Update this document whenever significant architectural changes, new user preferences, or major features are implemented.*
