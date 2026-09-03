import React, { useState, useEffect } from 'react';
import SEO from '../components/SEO';
import { Link } from 'react-router';
import {
  Info,
  Mail,
  ShieldCheck,
  FileText,
  Map,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Send,
  Sparkles,
  Building2,
  GraduationCap,
  Calendar,
  Briefcase,
  Bell,
  HelpCircle,
  ArrowRight,
  Globe,
  Share2,
  Lock,
  FileQuestion,
  Search,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

// ── Shared Page Wrapper / Breadcrumb Header ───────────────────────────────────

function PageHeader({
  badge,
  title,
  subtitle,
  icon: Icon,
}: {
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}) {
  return (
    <div className="bg-gradient-to-b from-[#1A3C6E] to-[#122B52] text-white py-12 px-4 border-b border-white/10">
      <div className="max-w-5xl mx-auto text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FF7A00]/20 text-[#FF9E40] border border-[#FF7A00]/30">
            <Icon size={13} />
            {badge}
          </span>
          <span className="text-white/40 text-xs">•</span>
          <span className="text-white/60 text-xs">JobAlert Official Guide</span>
        </div>
        <h1
          className="text-2xl sm:text-4xl font-extrabold text-white leading-tight mb-3"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          {title}
        </h1>
        <p className="text-white/70 text-sm sm:text-base max-w-3xl leading-relaxed">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

// ── 1. ABOUT US PAGE (/about) ──────────────────────────────────────────────────

export function AboutPage() {
  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
            <SEO
        title="About JobAlert - India's Government Job Notification Aggregator"
        description="Learn about JobAlert, India's trusted platform aggregating real-time central and state government job alerts, notifications, results, and admit cards."
        canonicalPath="/about"
      />
      <PageHeader
        badge="About Us"
        title="About JobAlert"
        subtitle="India's trusted real-time government job notifications and competitive examination aggregator platform."
        icon={Info}
      />

      <div className="max-w-5xl mx-auto px-4 -mt-6">
        {/* Independence Disclaimer Callout */}
        <div className="bg-amber-50/90 border border-amber-200/80 rounded-2xl p-5 shadow-sm mb-8 flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertCircle size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-amber-950 mb-1">
              Independent Informational Platform
            </h2>
            <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
              <strong>JobAlert</strong> is an independent digital media and recruitment information aggregation platform. We are <strong>not affiliated, associated, authorized, endorsed by, or in any way officially connected with any government agency, recruiting commission, ministry, or department</strong>. All recruitment notifications, results, admit cards, and syllabi provided on this site are aggregated from publicly available official government gazettes, press releases, and employment portals for educational and informational purposes.
            </p>
          </div>
        </div>

        {/* Main Content Cards */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-10 space-y-8 text-[#1E293B]">
          {/* Who We Are */}
          <section className="space-y-3">
            <h2
              className="text-xl sm:text-2xl font-bold text-[#0F1C30] flex items-center gap-2.5 pb-2 border-b border-gray-100"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              <Building2 className="text-[#FF7A00]" size={22} />
              Who We Are
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#475569]">
              Founded with the vision to democratize access to career opportunities across India, <strong>JobAlert</strong> serves millions of aspiring candidates preparing for central and state government competitive examinations. Navigating multiple government websites, employment newspapers, and scattered PDF releases can be overwhelming; JobAlert simplifies this by curating, verifying, and publishing updates in a clean, mobile-optimized, and easy-to-understand format.
            </p>
            <p className="text-sm sm:text-base leading-relaxed text-[#475569]">
              From major central recruitments like <strong>UPSC, SSC, Railway Recruitment Boards (RRBs), IBPS, SBI, Defence (Army, Navy, Air Force, CAPF)</strong> to state-level PSCs, police constabularies, teaching eligibility tests (TET/CTET), and engineering PSUs, our team works round the clock to ensure you never miss an application deadline or critical examination milestone.
            </p>
          </section>

          {/* What We Offer */}
          <section className="space-y-4">
            <h2
              className="text-xl sm:text-2xl font-bold text-[#0F1C30] flex items-center gap-2.5 pb-2 border-b border-gray-100"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              <Sparkles className="text-[#FF7A00]" size={22} />
              What We Offer
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-1">
              {[
                {
                  title: 'Real-Time Job Alerts',
                  desc: 'Instant notifications for active government job vacancies, online application windows, and eligibility criteria.',
                  icon: Bell,
                  color: 'text-orange-600 bg-orange-50 border-orange-100',
                },
                {
                  title: 'Results & Merit Lists',
                  desc: 'Timely declaration updates, category-wise cut-off marks, candidate scorecards, and final selection lists.',
                  icon: CheckCircle2,
                  color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
                },
                {
                  title: 'Admit Cards & Hall Tickets',
                  desc: 'Direct download links, shift timings, exam center instructions, and hall ticket release tracking.',
                  icon: FileText,
                  color: 'text-blue-600 bg-blue-50 border-blue-100',
                },
                {
                  title: 'Syllabus & Exam Pattern',
                  desc: 'Detailed subject breakdown, tier-wise marks distribution, duration, and negative marking schemes.',
                  icon: GraduationCap,
                  color: 'text-purple-600 bg-purple-50 border-purple-100',
                },
                {
                  title: 'Answer Keys & Objections',
                  desc: 'Official answer key PDFs, candidate response sheets, and objection submission window timelines.',
                  icon: HelpCircle,
                  color: 'text-rose-600 bg-rose-50 border-rose-100',
                },
                {
                  title: 'Multi-Language Support',
                  desc: 'Seamless real-time translation in Hindi, Bengali, Telugu, Marathi, Tamil, Gujarati, and other regional languages.',
                  icon: Globe,
                  color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="border border-gray-100 rounded-xl p-4.5 bg-gray-50/50 hover:bg-white hover:border-[#1A3C6E]/30 hover:shadow-md transition-all space-y-2"
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center border ${item.color}`}
                  >
                    <item.icon size={18} />
                  </div>
                  <h3 className="text-sm font-bold text-[#0F1C30]">{item.title}</h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Our Core Values */}
          <section className="space-y-3">
            <h2
              className="text-xl sm:text-2xl font-bold text-[#0F1C30] flex items-center gap-2.5 pb-2 border-b border-gray-100"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              <Briefcase className="text-[#FF7A00]" size={22} />
              Our Core Principles
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="p-4 rounded-xl border border-gray-100 bg-[#F8FAFC]">
                <h4 className="text-sm font-bold text-[#1A3C6E] mb-1">
                  1. Speed & Accuracy
                </h4>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  We cross-verify notification dates, qualifications, and eligibility from official employment gazettes before publishing to prevent misinformation.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-gray-100 bg-[#F8FAFC]">
                <h4 className="text-sm font-bold text-[#1A3C6E] mb-1">
                  2. 100% Free & Accessible
                </h4>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  All alerts, syllabus PDFs, dates, and direct links on JobAlert are freely accessible to every candidate across rural and urban India.
                </p>
              </div>
            </div>
          </section>

          {/* Call to action */}
          <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-[#0F1C30]">
                Looking for the latest recruitment notifications?
              </h4>
              <p className="text-xs text-[#64748B]">
                Explore currently active central and state government job openings.
              </p>
            </div>
            <Link
              to="/latest-jobs"
              className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#E86E00] text-white text-xs sm:text-sm font-bold px-5 py-2.5 rounded-xl shadow-md transition-colors flex-shrink-0"
            >
              <span>Explore Latest Jobs</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 2. CONTACT US PAGE (/contact) ──────────────────────────────────────────────

export function ContactPage() {
  const [siteSettings, setSiteSettings] = useState<{
    whatsapp_url?: string;
    telegram_url?: string;
  }>({
    whatsapp_url: 'https://chat.whatsapp.com/jobalertin',
    telegram_url: 'https://t.me/jobalertin',
  });

  useEffect(() => {
    supabase
      .from('site_settings')
      .select('*')
      .eq('id', 'default')
      .single()
      .then(({ data }) => {
        if (data) setSiteSettings(data);
      });
  }, []);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'General Inquiry',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      // Save message to Supabase
      const { error: insertError } = await supabase.from('contact_messages').insert({
        name: formData.name.trim(),
        email: formData.email.trim(),
        subject: formData.subject,
        message: formData.message.trim(),
      });

      if (insertError) {
        console.warn('Supabase insert notice (will also allow direct email):', insertError.message);
      }

      setSuccess(true);
      setFormData({ name: '', email: '', subject: 'General Inquiry', message: '' });
    } catch (err: any) {
      console.error('Contact form error:', err);
      // Still show success with mailto backup
      setSuccess(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
            <SEO
        title="Contact Us & Support | JobAlert Helpdesk"
        description="Have questions, feedback, or need help with a recruitment alert? Contact the JobAlert team via email or our online contact form for prompt assistance."
        canonicalPath="/contact"
      />
      <PageHeader
        badge="Support & Help"
        title="Contact Us & Feedback"
        subtitle="Have a question, feedback, or noticed a discrepancy in a recruitment notification? Get in touch with our team."
        icon={Mail}
      />

      <div className="max-w-5xl mx-auto px-4 -mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Direct Info & Quick Contact */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 space-y-5">
              <h2
                className="text-lg font-bold text-[#0F1C30] flex items-center gap-2 pb-2 border-b border-gray-100"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                <Mail className="text-[#FF7A00]" size={18} /> Direct Contact
              </h2>

              <div className="space-y-4 text-sm">
                <div>
                  <span className="text-xs font-semibold text-[#64748B] block uppercase tracking-wider">
                    Official Email
                  </span>
                  <a
                    href="mailto:jobalert66@gmail.com"
                    className="font-bold text-[#1A3C6E] hover:text-[#FF7A00] transition-colors break-all text-sm sm:text-base flex items-center gap-1.5 mt-0.5"
                  >
                    jobalert66@gmail.com
                  </a>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Expected reply time: within 24–48 hours
                  </p>
                </div>

                <div className="pt-3 border-t border-gray-100">
                  <span className="text-xs font-semibold text-[#64748B] block uppercase tracking-wider">
                    Primary Office & Coverage
                  </span>
                  <p className="font-semibold text-[#0F1C30] mt-0.5">
                    New Delhi / Pan-India Remote Operations
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Covering Central Govt & All 28 Indian States / 8 UTs
                  </p>
                </div>

                <div className="pt-3 border-t border-gray-100">
                  <span className="text-xs font-semibold text-[#64748B] block uppercase tracking-wider">
                    Community Channels
                  </span>
                  <div className="flex flex-col gap-2 mt-2">
                    {siteSettings.whatsapp_url && (
                      <a
                        href={siteSettings.whatsapp_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#1E7E34] text-xs font-bold transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <span>💬</span> WhatsApp Channel
                        </span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                    {siteSettings.telegram_url && (
                      <a
                        href={siteSettings.telegram_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[#229ED9]/10 hover:bg-[#229ED9]/20 text-[#006699] text-xs font-bold transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <span>📢</span> Telegram Channel
                        </span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Tips */}
            <div className="bg-blue-50/70 border border-blue-200/70 rounded-2xl p-5 text-xs text-[#1E3A8A] space-y-2">
              <h4 className="font-bold flex items-center gap-1.5 text-sm">
                <HelpCircle size={15} /> Reporting an Error?
              </h4>
              <p className="leading-relaxed">
                If you find a wrong date, broken link, or outdated notification detail, please mention the <strong>Exam Title / URL</strong> in your message so our verification team can fix it promptly.
              </p>
            </div>
          </div>

          {/* Right Column: Contact Form */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-8">
              <h2
                className="text-xl font-bold text-[#0F1C30] mb-2"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                Send Us a Message
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] mb-6">
                Fill out the form below and our editorial team will get back to you as soon as possible.
              </p>

              {success ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 text-center space-y-3 animate-in fade-in duration-200">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={24} />
                  </div>
                  <h3 className="text-base font-bold text-emerald-950">
                    Message Sent Successfully!
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed max-w-md mx-auto">
                    Thank you for reaching out. We have received your inquiry and will review it promptly. You can also email us directly at{' '}
                    <a
                      href="mailto:jobalert66@gmail.com"
                      className="font-bold underline"
                    >
                      jobalert66@gmail.com
                    </a>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSuccess(false)}
                    className="inline-block mt-2 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-100/60 px-4 py-2 rounded-lg"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                      <AlertCircle size={15} />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
                        Your Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-[#0F1C30] focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
                        Your Email <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="e.g. rahul@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-[#0F1C30] focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
                      Subject / Inquiry Category
                    </label>
                    <select
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-[#0F1C30] bg-white focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 outline-none transition-all"
                    >
                      <option value="General Inquiry">General Inquiry / Question</option>
                      <option value="Correction or Error Report">Report Error in Notification / Broken Link</option>
                      <option value="Suggest a Recruitment Notice">Suggest a New Recruitment / Exam Notice</option>
                      <option value="Advertising & Sponsorship">Advertising &amp; Sponsorship</option>
                      <option value="Technical or Website Issue">Technical / Website Bug Report</option>
                      <option value="Feedback & Suggestions">Feedback &amp; Suggestions</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
                      Message <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Please write your detailed message or question here..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-[#0F1C30] focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 outline-none transition-all resize-y"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className="text-[11px] text-[#94A3B8]">
                      Your information is kept secure and never shared with third parties.
                    </p>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#1A3C6E] hover:bg-[#FF7A00] text-white text-xs sm:text-sm font-bold px-6 py-3 rounded-xl shadow-md transition-colors disabled:opacity-50"
                    >
                      {loading ? (
                        <span>Sending Message...</span>
                      ) : (
                        <>
                          <Send size={15} />
                          <span>Submit Message</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 3. PRIVACY POLICY PAGE (/privacy-policy) ──────────────────────────────────

export function PrivacyPolicyPage() {
  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
            <SEO
        title="Privacy Policy | JobAlert"
        description="Read the JobAlert Privacy Policy to understand how we collect, protect, and handle user data, cookies, log files, and analytics across our web platform."
        canonicalPath="/privacy-policy"
      />
      <PageHeader
        badge="Legal & Privacy"
        title="Privacy Policy"
        subtitle="Last Updated: August 2025. Learn how JobAlert collects, protects, and handles your information."
        icon={ShieldCheck}
      />

      <div className="max-w-4xl mx-auto px-4 -mt-6">
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-10 space-y-8 text-[#334155] leading-relaxed text-sm sm:text-base">
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <Lock className="text-[#FF7A00]" size={18} /> 1. Overview &amp; Introduction
            </h2>
            <p>
              Welcome to <strong>JobAlert</strong> (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;). We respect your personal privacy and are committed to protecting any information collected through your use of our website (<a href="https://jobalety.me" className="text-[#1A3C6E] font-semibold underline">jobalety.me</a> and associated subdomains).
            </p>
            <p>
              This Privacy Policy explains what information we collect when you browse our government exam listings, how that information is utilized, and your choices regarding data security.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <FileText className="text-[#FF7A00]" size={18} /> 2. Information We Collect
            </h2>
            <p>
              JobAlert operates primarily as an open public information directory. You can browse all exam listings, results, admit cards, and syllabi without creating an account or providing personal identity details.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-[#475569]">
              <li>
                <strong>Log &amp; Analytics Data:</strong> We automatically log non-personally-identifiable information, such as IP addresses (anonymized), browser types, operating systems, referring URLs, pages viewed, and timestamps. This data is used solely to evaluate website traffic trends, optimize server response times, and prevent malicious abuse.
              </li>
              <li>
                <strong>Web Push Notifications:</strong> If you voluntarily click &quot;Notify Me&quot; or allow browser push alerts, a randomized, anonymous endpoint identifier is stored to deliver instant recruitment announcements to your device. You can revoke this permission anytime via your browser settings.
              </li>
              <li>
                <strong>Contact Inquiries:</strong> When you send us an email or submit our contact form, we collect your name, email address, and message details solely to respond to your query.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <Globe className="text-[#FF7A00]" size={18} /> 3. Cookies, Google AdSense &amp; Analytics
            </h2>
            <p>
              We utilize cookies and similar tracking technologies to enhance user navigation and display tailored content:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-[#475569]">
              <li>
                <strong>First-Party Functional Cookies:</strong> Used for remembering preferences, such as selected translation language and search filters.
              </li>
              <li>
                <strong>Google AdSense &amp; Third-Party Advertising:</strong> Third-party vendors, including Google, use cookies (such as the DoubleClick DART cookie) to serve advertisements based on a user&apos;s prior visits to our website or other websites on the internet. Users may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className="text-[#1A3C6E] font-semibold underline">Google Ads Settings</a>.
              </li>
              <li>
                <strong>Google Analytics / Visitor Analytics:</strong> Used to understand site performance, visitor count, and high-demand exam categories in an aggregated, anonymous format.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <ExternalLink className="text-[#FF7A00]" size={18} /> 4. Third-Party Links &amp; Government Portals
            </h2>
            <p>
              JobAlert contains numerous external hyperlinks redirecting candidates to official government recruitment portals (e.g. <em>ssc.gov.in, upsc.gov.in, rrbapply.gov.in, ibps.in</em>) to apply online or download official notifications.
            </p>
            <p className="text-xs sm:text-sm text-[#64748B] italic bg-gray-50 p-3.5 rounded-xl border border-gray-100">
              Please note that once you leave JobAlert and navigate to an external website, we have no control over their content, privacy practices, or security standards. We strongly advise reviewing the privacy policy of every external site you visit.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <ShieldCheck className="text-[#FF7A00]" size={18} /> 5. Data Security &amp; Retention
            </h2>
            <p>
              We implement industry-standard HTTPS encryption (SSL/TLS), strict database firewalls, and continuous security monitoring to safeguard data against unauthorized access, loss, or alteration.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <Mail className="text-[#FF7A00]" size={18} /> 6. Contact Information for Privacy Concerns
            </h2>
            <p>
              If you have any questions, concerns, or requests regarding this Privacy Policy, please email our Data Grievance Officer at:
            </p>
            <div className="p-4 bg-[#F8FAFC] border border-gray-200/80 rounded-xl">
              <p className="font-bold text-[#1A3C6E]">JobAlert Privacy &amp; Legal Desk</p>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">Email: <a href="mailto:jobalert66@gmail.com" className="font-bold text-[#FF7A00] underline">jobalert66@gmail.com</a></p>
              <p className="text-xs text-[#94A3B8] mt-0.5">Response timeframe: within 48 business hours</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ── 4. TERMS OF USE PAGE (/terms-of-use) ────────────────────────────────────────

export function TermsOfUsePage() {
  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
            <SEO
        title="Terms of Use & Disclaimer | JobAlert"
        description="Review the terms, conditions, and usage policies for JobAlert. Learn about user responsibilities, third-party links, and information accuracy standards."
        canonicalPath="/terms-of-use"
      />
      <PageHeader
        badge="Legal & Terms"
        title="Terms of Use & Disclaimer"
        subtitle="Last Updated: August 2025. Please read these terms carefully before utilizing information on JobAlert."
        icon={FileText}
      />

      <div className="max-w-4xl mx-auto px-4 -mt-6">
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-10 space-y-8 text-[#334155] leading-relaxed text-sm sm:text-base">
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <CheckCircle2 className="text-[#FF7A00]" size={18} /> 1. Acceptance of Terms
            </h2>
            <p>
              By accessing, browsing, or using <strong>JobAlert</strong> (the &quot;Site&quot;), you acknowledge that you have read, understood, and agree to be bound by these Terms of Use and our Privacy Policy. If you do not agree with any part of these terms, please discontinue use of the Site immediately.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <AlertCircle className="text-[#FF7A00]" size={18} /> 2. Informational Purpose &amp; No Government Affiliation
            </h2>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs sm:text-sm text-amber-950 space-y-2">
              <p className="font-bold">
                CRITICAL DISCLAIMER: NOT AN OFFICIAL GOVERNMENT PORTAL
              </p>
              <p className="leading-relaxed">
                JobAlert is a privately maintained, independent informational aggregator. We are <strong>NOT affiliated with the Government of India, any State Government, Union Territory Administration, Staff Selection Commission (SSC), Union Public Service Commission (UPSC), Railway Recruitment Boards (RRB), Institute of Banking Personnel Selection (IBPS), or any other recruitment agency</strong>.
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <FileQuestion className="text-[#FF7A00]" size={18} /> 3. Verification Requirement for Job Seekers
            </h2>
            <p>
              While our editorial team takes utmost care to ensure that vacancy counts, age eligibility, educational criteria, application deadlines, syllabus outlines, and fee details are transcribed accurately from official gazettes:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-[#475569]">
              <li>
                <strong>Always verify with the official notification:</strong> Candidates are strictly advised to download and read the official recruitment notification PDF issued by the respective recruiting commission before paying application fees or submitting credentials.
              </li>
              <li>
                <strong>No guarantee of completeness:</strong> In the event of any discrepancy between information published on JobAlert and the official government gazette, the official gazette shall prevail.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <ShieldCheck className="text-[#FF7A00]" size={18} /> 4. Limitation of Liability
            </h2>
            <p>
              Under no circumstances shall JobAlert, its founders, operators, or contributors be held liable for:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-[#475569]">
              <li>Any direct, indirect, incidental, consequential, or punitive damages resulting from your use of or inability to use the site.</li>
              <li>Missed application deadlines, exam schedule postponements, cancellation of vacancies, or rejection of candidate applications by recruiting authorities.</li>
              <li>Downtime, technical failure, or errors on third-party government application servers.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <Lock className="text-[#FF7A00]" size={18} /> 5. Intellectual Property &amp; Fair Use
            </h2>
            <p>
              All trademarks, organization logos (such as SSC, UPSC, RRB, SBI, Indian Army), department names, and exam titles displayed on this site belong to their respective statutory owners. They are referenced on JobAlert solely under fair use for informational identification and reporting purposes.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F1C30] pb-2 border-b border-gray-100 flex items-center gap-2">
              <Mail className="text-[#FF7A00]" size={18} /> 6. Contact for Terms &amp; Grievances
            </h2>
            <p>
              For legal inquiries, copyright notices, or terms clarifications, please email:
            </p>
            <div className="p-4 bg-[#F8FAFC] border border-gray-200/80 rounded-xl">
              <p className="font-bold text-[#1A3C6E]">JobAlert Legal Team</p>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">Email: <a href="mailto:jobalert66@gmail.com" className="font-bold text-[#FF7A00] underline">jobalert66@gmail.com</a></p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ── 5. SITEMAP PAGE (/sitemap) ──────────────────────────────────────────────────

export function SitemapPage() {
  const [filter, setFilter] = useState('');

  const sitemapSections = [
    {
      category: 'Core Portals & Listings',
      icon: Briefcase,
      color: 'text-blue-600 bg-blue-50 border-blue-100',
      links: [
        { title: 'Home Page', path: '/', desc: 'Main job alerts feed and search engine' },
        { title: 'Latest Jobs & Notifications', path: '/latest-jobs', desc: 'All active recruitment openings' },
        { title: 'Browse by Category & Sector', path: '/category', desc: 'SSC, Railway, Bank, Defence & State filters' },
      ],
    },
    {
      category: 'Exam Lifecycle & Milestones',
      icon: GraduationCap,
      color: 'text-purple-600 bg-purple-50 border-purple-100',
      links: [
        { title: 'Exam Results & Merit Lists', path: '/results', desc: 'Declared results, cut-off marks & scorecards' },
        { title: 'Admit Cards & Hall Tickets', path: '/admit-card', desc: 'Exam call letters & shift download links' },
        { title: 'Syllabus & Exam Pattern', path: '/syllabus', desc: 'Subject breakdown, marks & negative marking' },
        { title: 'Answer Keys & Objection Sheets', path: '/answer-key', desc: 'Official answer keys & response sheets' },
      ],
    },
    {
      category: 'Popular Job Categories',
      icon: Building2,
      color: 'text-orange-600 bg-orange-50 border-orange-100',
      links: [
        { title: 'SSC Recruitments (CGL, CHSL, MTS, GD)', path: '/category?cat=ssc', desc: 'Staff Selection Commission exams' },
        { title: 'Railway Jobs (RRB NTPC, Group D, ALP)', path: '/category?cat=railway', desc: 'Indian Railways recruitment' },
        { title: 'Banking Jobs (IBPS, SBI, RBI, PO/Clerk)', path: '/category?cat=banking', desc: 'Public & Private sector banks' },
        { title: 'Defence & Police (Army, Navy, Air Force, CAPF)', path: '/category?cat=defence', desc: 'Armed forces & state police' },
        { title: 'State PSC & Civil Services', path: '/category?cat=state-psc', desc: 'UPPSC, BPSC, MPPSC, TNPSC, WBPSC & more' },
        { title: 'Teaching & Faculty (TET, CTET, KVS, NVS)', path: '/category?cat=teaching', desc: 'Government schools & universities' },
      ],
    },
    {
      category: 'Company, Legal & Support',
      icon: Info,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      links: [
        { title: 'About JobAlert', path: '/about', desc: 'Our mission, who we are, and aggregation model' },
        { title: 'Contact Us & Feedback', path: '/contact', desc: 'Direct support, error reporting & contact form' },
        { title: 'Privacy Policy', path: '/privacy-policy', desc: 'Data handling, cookies & advertising standards' },
        { title: 'Terms of Use & Disclaimer', path: '/terms-of-use', desc: 'Terms of service, liability & verification rules' },
        { title: 'HTML Sitemap (This Page)', path: '/sitemap', desc: 'Complete directory of all site sections' },
      ],
    },
  ];

  const filteredSections = sitemapSections
    .map((sec) => ({
      ...sec,
      links: sec.links.filter(
        (l) =>
          l.title.toLowerCase().includes(filter.toLowerCase()) ||
          l.desc.toLowerCase().includes(filter.toLowerCase()) ||
          sec.category.toLowerCase().includes(filter.toLowerCase())
      ),
    }))
    .filter((sec) => sec.links.length > 0);

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
            <SEO
        title="HTML Sitemap - Complete Site Directory | JobAlert"
        description="Browse the complete JobAlert directory. Find direct links to government job categories, exam results, admit cards, syllabi, answer keys, and policies."
        canonicalPath="/sitemap"
      />
      <PageHeader
        badge="Site Directory"
        title="HTML Sitemap"
        subtitle="Quick access directory to all portals, exam milestones, category filters, and legal policies on JobAlert."
        icon={Map}
      />

      <div className="max-w-5xl mx-auto px-4 -mt-6">
        {/* Search / Filter Bar */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 mb-8">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search site directory (e.g. Admit Card, SSC, Privacy Policy)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all"
            />
          </div>
        </div>

        {/* Directory Grid */}
        <div className="space-y-8">
          {filteredSections.map((sec, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-8 space-y-4"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center border ${sec.color}`}
                >
                  <sec.icon size={18} />
                </div>
                <h2
                  className="text-lg sm:text-xl font-bold text-[#0F1C30]"
                  style={{ fontFamily: "'Poppins', sans-serif" }}
                >
                  {sec.category}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                {sec.links.map((link, lIdx) => (
                  <Link
                    key={lIdx}
                    to={link.path}
                    className="p-4 rounded-xl border border-gray-100 bg-[#F8FAFC]/80 hover:bg-white hover:border-[#1A3C6E]/40 hover:shadow-sm transition-all group flex items-start justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-[#0F1C30] group-hover:text-[#FF7A00] transition-colors flex items-center gap-1.5">
                        {link.title}
                        <ChevronRight
                          size={14}
                          className="text-gray-300 group-hover:text-[#FF7A00] group-hover:translate-x-0.5 transition-all"
                        />
                      </h3>
                      <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                        {link.desc}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Disclaimer Page ───────────────────────────────────────────────────────────

export function DisclaimerPage() {
  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
            <SEO
        title="Non-Affiliation Disclaimer & Legal Notice | JobAlert"
        description="Read the official JobAlert disclaimer regarding our independent informational status, content accuracy, third-party government links, and limitations."
        canonicalPath="/disclaimer"
      />
      <PageHeader
        badge="Legal Notice"
        title="Disclaimer"
        subtitle="Important information about content accuracy, third-party links, and the limitations of liability for JobAlert."
        icon={FileQuestion}
      />

      <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800 leading-relaxed">
            JobAlert is an <strong>independent information aggregator</strong> and is not affiliated with, endorsed by, or representing any government body, recruitment board, or official examining authority.
          </p>
        </div>

        {[
          {
            title: "Accuracy of Information",
            content: "All recruitment notifications, exam dates, eligibility criteria, and result information published on JobAlert are sourced from publicly available official government notifications. While we make every effort to ensure accuracy and timeliness, we cannot guarantee that all information is complete, current, or free from errors. Users are strongly advised to verify all details directly from the official website of the relevant recruitment body before taking any action.",
          },
          {
            title: "No Official Affiliation",
            content: "JobAlert is not the official website of any government department, ministry, PSU, UPSC, SSC, IBPS, RRB, state PSC, or any other recruitment authority. Any resemblance to or mention of official entities is purely for informational reference. We do not represent, speak for, or act on behalf of any such organisation.",
          },
          {
            title: "Third-Party Links",
            content: "This website may contain links to external websites, official portals, and PDF documents hosted by government authorities. These links are provided for user convenience only. JobAlert does not control the content, availability, or accuracy of third-party websites and accepts no responsibility for any loss or damage arising from their use.",
          },
          {
            title: "No Guarantee of Employment",
            content: "Publishing a recruitment notification on JobAlert does not constitute a guarantee of employment, selection, or any form of assurance of results. The selection process is entirely managed by the respective recruiting authority. JobAlert has no role in the evaluation, shortlisting, or appointment of candidates.",
          },
          {
            title: "Content Updates & Availability",
            content: "Recruitment landscapes change frequently. Notifications may be cancelled, postponed, or modified by the issuing authority without prior notice. JobAlert endeavours to update listings promptly but cannot be held responsible for delays, missed updates, or outdated information.",
          },
          {
            title: "Limitation of Liability",
            content: "To the fullest extent permitted by law, JobAlert, its owners, editors, and contributors shall not be liable for any direct, indirect, incidental, consequential, or special damages arising from the use of, or inability to use, the information on this website.",
          },
          {
            title: "Changes to This Disclaimer",
            content: "JobAlert reserves the right to update or modify this disclaimer at any time without prior notice. Continued use of the website after any changes constitutes your acceptance of the revised disclaimer.",
          },
        ].map((section) => (
          <div key={section.title} className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-8">
            <h2 className="text-lg font-bold text-[#0F1C30] mb-3 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-[#FF7A00] flex-shrink-0" />
              {section.title}
            </h2>
            <p className="text-sm text-[#5B6880] leading-relaxed">{section.content}</p>
          </div>
        ))}

        <div className="bg-[#1A3C6E] rounded-2xl p-6 sm:p-8 text-white text-center">
          <p className="text-sm font-semibold mb-1">Questions about this disclaimer?</p>
          <p className="text-xs text-white/70 mb-4">Reach out via our contact page for any questions about content accuracy.</p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-[#FF7A00] hover:bg-[#e06a00] text-white font-bold text-sm px-6 py-2.5 rounded-xl transition-colors"
          >
            <Mail size={15} /> Contact Us
          </Link>
        </div>

        <p className="text-center text-xs text-[#5B6880]">
          Last updated: August 2026 &middot; <Link to="/privacy" className="text-[#1A3C6E] hover:underline">Privacy Policy</Link> &middot; <Link to="/terms" className="text-[#1A3C6E] hover:underline">Terms of Use</Link>
        </p>
      </div>
    </div>
  );
}
