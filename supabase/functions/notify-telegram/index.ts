// =============================================================================
// Supabase Edge Function: notify-telegram
// Broadcasts updates to Telegram Channel when exams or notifications are added
// =============================================================================

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const TELEGRAM_BOT_TOKEN =
  Deno.env.get("TELEGRAM_BOT_TOKEN") || "8814717040:AAEk9Q3HtzZjn9p-smtvDLK-vBkxh22SNiM";
const TELEGRAM_CHANNEL_ID =
  Deno.env.get("TELEGRAM_CHANNEL_ID") || "-1003858978389";
const SITE_DOMAIN = Deno.env.get("SITE_DOMAIN") || "https://jobalety.me";

// Utility: Escape HTML characters for Telegram HTML parse_mode
function escapeHtml(text: string | null | undefined): string {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatDate(isoStr: string | null | undefined): string {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return isoStr;
  }
}

// Send message via Telegram Bot API
async function sendTelegramMessage(text: string) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHANNEL_ID,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: false,
    }),
  });

  const resJson = await response.json();
  return { ok: response.ok && resJson.ok, status: response.status, data: resJson };
}

serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    const payload = await req.json();
    console.log("[notify-telegram] Received webhook/broadcast payload:", JSON.stringify(payload));

    const table = payload.table || (payload.record?.type ? "notifications" : "exams");
    const record = payload.record || payload;

    if (!record || (!record.title && !record.name)) {
      return new Response(JSON.stringify({ error: "Invalid record in payload" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ── CASE 1: EXAM INSERTION ───────────────────────────────────────────────
    if (table === "exams" || (!record.type && record.slug)) {
      // Skip draft / pending review
      if (record.status === "pending_review") {
        console.log("[notify-telegram] Skipped broadcast: exam is pending_review");
        return new Response(
          JSON.stringify({ message: "Skipped: exam is pending_review" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      const title = escapeHtml(record.title);
      const department = escapeHtml(record.department || "सरकारी विभाग (Govt Department)");
      const vacancies = record.vacancy_count ? `${record.vacancy_count} पद` : "नोटिफिकेशन देखें";
      const appStart = formatDate(record.application_start);
      const appEnd = formatDate(record.application_end);
      const examDate = formatDate(record.exam_date);
      const examUrl = `${SITE_DOMAIN}/exam/${record.slug}`;
      const officialLink = record.official_link ? escapeHtml(record.official_link) : "";

      let datesLine = "";
      if (appStart && appEnd) {
        datesLine = `📅 <b>आवेदन की तिथि:</b> ${appStart} से ${appEnd}\n`;
      } else if (appEnd) {
        datesLine = `📅 <b>आवेदन की अंतिम तिथि:</b> ${appEnd}\n`;
      }

      let examDateLine = "";
      if (examDate) {
        examDateLine = `🎯 <b>परीक्षा तिथि:</b> ${examDate}\n`;
      }

      let officialLinkLine = "";
      if (officialLink) {
        officialLinkLine = `🌐 <b>ऑनलाइन आवेदन लिंक (Official Apply Link):</b>\n${officialLink}\n\n`;
      }

      const message =
        `🔥 <b>नई सरकारी भर्ती सूचना (New Govt Job Alert)</b> 🔥\n\n` +
        `🏛️ <b>पद / परीक्षा:</b> ${title}\n` +
        `🏢 <b>विभाग / संगठन:</b> ${department}\n` +
        `👥 <b>कुल पद (Vacancies):</b> ${vacancies}\n` +
        `${datesLine}` +
        `${examDateLine}\n` +
        `${officialLinkLine}` +
        `📌 <b>पूरी जानकारी, पात्रता व सिलेबस देखें:</b>\n` +
        `${examUrl}\n\n` +
        `━━━━━━━━━━━━━━━━━━━\n` +
        `👉 <b>सबसे तेज सरकारी नौकरी अपडेट के लिए हमारे टेलीग्राम से जुड़ें:</b> @jobalertin`;

      const telegramRes = await sendTelegramMessage(message);
      console.log("[notify-telegram] Telegram API Response:", JSON.stringify(telegramRes));

      return new Response(JSON.stringify(telegramRes), {
        status: telegramRes.ok ? 200 : 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ── CASE 2: NOTIFICATIONS (Result, Admit Card, Answer Key, Syllabus) ────
    if (table === "notifications" || record.type) {
      const notifType = record.type || "result";
      const title = escapeHtml(record.title);
      const releaseDate = formatDate(record.release_date || record.published_at);
      const deadlineDate = formatDate(record.deadline_date);
      const actionLink = record.action_link || record.link_url || "";
      const pdfUrl = record.pdf_url || "";

      // Look up linked exam title & slug if exam_id is present
      let linkedExamTitle = "";
      let linkedExamSlug = "";
      if (record.exam_id) {
        try {
          const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
          const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
          if (supabaseUrl && supabaseServiceKey) {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            const { data: examData } = await supabase
              .from("exams")
              .select("title, slug")
              .eq("id", record.exam_id)
              .single();
            if (examData) {
              linkedExamTitle = escapeHtml(examData.title);
              linkedExamSlug = examData.slug;
            }
          }
        } catch (e) {
          console.warn("[notify-telegram] Could not fetch linked exam:", e);
        }
      }

      let header = "📢 <b>महत्वपूर्ण सरकारी अपडेट जारी (Official Update)</b> 📢";
      let actionLabel = "ऑफिशियल लिंक";
      let pageRoute = "results";

      if (notifType === "result") {
        header = "🎉 <b>परीक्षा परिणाम / रिजल्ट जारी (Result Declared)</b> 🎉";
        actionLabel = "रिजल्ट / मेरिट लिस्ट यहाँ देखें";
        pageRoute = "results";
      } else if (notifType === "admit_card") {
        header = "🎟️ <b>एडमिट कार्ड / प्रवेश पत्र जारी (Admit Card Out)</b> 🎟️";
        actionLabel = "एडमिट कार्ड यहाँ से डाउनलोड करें";
        pageRoute = "admit-card";
      } else if (notifType === "answer_key") {
        header = "🔑 <b>उत्तर कुंजी (Answer Key) जारी</b> 🔑";
        actionLabel = "आंसर की व रिस्पॉन्स शीट यहाँ देखें";
        pageRoute = "answer-key";
      } else if (notifType === "syllabus") {
        header = "📚 <b>नया सिलेबस व परीक्षा पैटर्न जारी (Syllabus Out)</b> 📚";
        actionLabel = "ऑफिशियल सिलेबस यहाँ देखें";
        pageRoute = "syllabus";
      }

      let examLine = "";
      if (linkedExamTitle) {
        examLine = `🏛️ <b>संबंधित परीक्षा (Exam):</b> ${linkedExamTitle}\n`;
      }

      let releaseDateLine = "";
      if (releaseDate) {
        releaseDateLine = `📅 <b>जारी होने की तिथि:</b> ${releaseDate}\n`;
      }

      let deadlineLine = "";
      if (deadlineDate) {
        if (notifType === "admit_card") {
          deadlineLine = `🗓️ <b>परीक्षा तिथि:</b> ${deadlineDate}\n`;
        } else if (notifType === "answer_key") {
          deadlineLine = `⚠️ <b>आपत्ति दर्ज करने की अंतिम तिथि:</b> ${deadlineDate}\n`;
        } else {
          deadlineLine = `⏳ <b>अंतिम तिथि:</b> ${deadlineDate}\n`;
        }
      }

      let linkSection = "";
      if (actionLink) {
        linkSection = `🔗 <b>${actionLabel}:</b>\n${actionLink}\n\n`;
      }

      let pdfSection = "";
      if (pdfUrl) {
        pdfSection = `📄 <b>ऑफिशियल नोटिस PDF डाउनलोड करें:</b>\n${pdfUrl}\n\n`;
      }

      const portalUrl = linkedExamSlug
        ? `${SITE_DOMAIN}/exam/${linkedExamSlug}`
        : `${SITE_DOMAIN}/${pageRoute}`;

      const message =
        `${header}\n\n` +
        `📌 <b>अपडेट:</b> ${title}\n` +
        `${examLine}` +
        `${releaseDateLine}` +
        `${deadlineLine}\n` +
        `${linkSection}` +
        `${pdfSection}` +
        `🌐 <b>पूरी जानकारी व कट-ऑफ JobAlert पर देखें:</b>\n` +
        `${portalUrl}\n\n` +
        `━━━━━━━━━━━━━━━━━━━\n` +
        `👉 <b>सरकारी रिजल्ट व एडमिट कार्ड के सबसे तेज अपडेट के लिए जुड़ें:</b> @jobalertin`;

      const telegramRes = await sendTelegramMessage(message);
      console.log("[notify-telegram] Telegram API Response:", JSON.stringify(telegramRes));

      return new Response(JSON.stringify(telegramRes), {
        status: telegramRes.ok ? 200 : 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ message: "No matching broadcast rule found" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("[notify-telegram] Edge function error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
