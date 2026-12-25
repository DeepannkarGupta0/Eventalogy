import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">

      <div className="py-12 md:py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-10">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8860B] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Eventalogy Home</span>
          </Link>

          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            <span>Data Governance &amp; Compliance</span>
          </div>

          <h1 className="font-outfit text-3xl sm:text-5xl font-black text-[#18181B] tracking-tight">
            Privacy Policy &ndash; Eventalogy
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Last updated: 24 December 2026 &bull; Eventalogy
          </p>
        </div>

        <div className="rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-10 shadow-sm space-y-8 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-[#18181B]">1. Introduction</h2>
            <p>
              <strong>1.1</strong> This Privacy Policy, effective as of 1st March 2025, is established by &ldquo;Eventalogy India&rdquo; to outline the collection, use, disclosure, protection, and management of personal data related to its event-tech services, including event planning, setup, and management services. This policy complies with the &ldquo;Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011&rdquo; and other relevant Indian data protection laws and regulations.
            </p>
            <p>
              WHEREAS, &ldquo;Eventalogy India&rdquo; serves a wide range of events such as weddings, college fests, private parties, childbirth celebrations, and more, catering to both individual users and businesses;
            </p>
            <p>
              WHEREAS, &ldquo;Eventalogy India&rdquo; is committed to protecting the integrity and confidentiality of its users&apos; data. Its policy is designed to limit data sharing with third-party service providers and to use reputable providers bound by appropriate safeguards.
            </p>
            <p>
              NOW, THEREFORE, &ldquo;Eventalogy India&rdquo; outlines through this Privacy Policy the principles and procedures governing the collection, use, disclosure, protection, and management of personal data to ensure compliance, transparency, and user trust.
            </p>
            <p><strong>1.2</strong> This Privacy Policy outlines how Eventalogy (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) collects, uses, processes, shares, and secures your information.</p>
            <p><strong>1.3</strong> We are committed to protecting your privacy and complying with applicable Indian laws, including the Information Technology Act, 2000, and its associated rules.</p>
            <p><strong>1.4</strong> By using our platform, you consent to the Terms &amp; Conditions outlined in this policy.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">2. Scope and Applicability</h2>
            <p><strong>2.1</strong> This Privacy Policy applies to:</p>
            <ul className="space-y-1 pl-5 list-disc">
              <li>2.1.1 Users visiting or registering on Eventalogy&apos;s website/app</li>
              <li>2.1.2 Clients using our event management and coordination services</li>
              <li>2.1.3 Vendors, planners, and other service partners</li>
            </ul>
            <p><strong>2.2</strong> This policy is applicable in India and is subject to Indian jurisdiction.</p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-[#18181B]">3. Information We Collect</h2>
            <div>
              <p className="font-semibold text-[#18181B]">3.1 Personal Information</p>
              <ul className="pl-5 list-disc space-y-0.5 mt-1">
                <li>3.1.1 Name</li>
                <li>3.1.2 Email address</li>
                <li>3.1.3 Phone number</li>
                <li>3.1.4 Postal address</li>
                <li>3.1.5 Location data (via GPS/IP)</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#18181B]">3.2 Sensitive Personal Information</p>
              <ul className="pl-5 list-disc space-y-0.5 mt-1">
                <li>3.2.1 Religion (for event customization)</li>
                <li>3.2.2 Health-related information (e.g., dietary or accessibility needs)</li>
                <li>3.2.3 Biometric info (if ever used for security/access control)</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#18181B]">3.3 Financial Information</p>
              <ul className="pl-5 list-disc space-y-0.5 mt-1">
                <li>3.3.1 Credit/debit card details (processed via third-party gateways)</li>
                <li>3.3.2 UPI or digital wallet IDs</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#18181B]">3.4 Technical and Usage Data</p>
              <ul className="pl-5 list-disc space-y-0.5 mt-1">
                <li>3.4.1 Browser type, device identifiers (only when analytics consent is given)</li>
                <li>3.4.2 Pages viewed, session durations (stored in our own database)</li>
                <li>3.4.3 Referring URLs and button clicks (no form field values)</li>
                <li>3.4.4 A random session ID kept in your browser to group page views</li>
              </ul>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">4. Purpose of Collection</h2>
            <ul className="pl-5 list-disc space-y-1">
              <li>4.1 To deliver and manage event services</li>
              <li>4.2 To personalize the user experience</li>
              <li>4.3 To process payments securely</li>
              <li>4.4 To detect and prevent fraud</li>
              <li>4.5 To comply with legal and regulatory obligations</li>
              <li>4.6 For customer support and dispute resolution</li>
              <li>4.7 For research, analytics, and improvement</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">5. Legal Basis for Processing</h2>
            <p><strong>5.1</strong> We collect and process your data based on:</p>
            <ul className="pl-5 list-disc space-y-1">
              <li>5.1.1 Consent (explicit user permission)</li>
              <li>5.1.2 Contractual necessity</li>
              <li>5.1.3 Legal obligations</li>
              <li>5.1.4 Legitimate interests in improving services</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-[#18181B]">6. Data Sharing and Disclosure</h2>
            <div>
              <p className="font-semibold text-[#18181B]">6.1 Third-Party Service Providers</p>
              <ul className="pl-5 list-disc space-y-0.5 mt-1">
                <li>6.1.1 Payment gateways (e.g., Razorpay, Paytm)</li>
                <li>6.1.2 Analytics: our own first-party analytics database (no Google Analytics, Meta Pixel or ad networks)</li>
                <li>6.1.3 Hosting and infrastructure providers</li>
                <li>6.1.4 Event vendors and subcontractors</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#18181B]">6.2 Data Security Clauses</p>
              <ul className="pl-5 list-disc space-y-0.5 mt-1">
                <li>6.2.1 Third parties are contractually obligated to handle data responsibly</li>
                <li>6.2.2 Data sharing is on a strict &ldquo;need-to-know&rdquo; basis</li>
              </ul>
            </div>
            <p><strong>6.3</strong> We do not sell or rent personal data to any party.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">7. Data Storage and Retention</h2>
            <p><strong>7.1</strong> Data is stored only on servers physically located in India.</p>
            <p><strong>7.2</strong> Retention periods:</p>
            <ul className="pl-5 list-disc space-y-1">
              <li>7.2.1 Personal data: until service usage ends + 1 year</li>
              <li>7.2.2 Financial transaction records: 5 years</li>
              <li>7.2.3 Analytics/cookie data: 2 years</li>
            </ul>
            <p><strong>7.3</strong> Anonymized data may be retained for longer for research or reporting.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">8. Cookies and Tracking Technologies</h2>
            <p><strong>8.1</strong> We use cookies to: (8.1.1) Track sessions, (8.1.2) Understand usage patterns, and (8.1.3) Personalize recommendations.</p>
            <p><strong>8.2</strong> Types of cookies: (8.2.1) Essential cookies, (8.2.2) Analytics cookies, and (8.2.3) Marketing cookies.</p>
            <p><strong>8.3</strong> Users can manage or disable cookies via browser settings.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">9. User Rights</h2>
            <p><strong>9.1</strong> You have the right to: (9.1.1) Access your data, (9.1.2) Rectify errors or outdated information, (9.1.3) Withdraw consent, and (9.1.4) Delete your account and data (subject to legal limits).</p>
            <p><strong>9.2</strong> All requests can be made via email to: <a href="mailto:privacy@eventalogy.com" className="text-[#B8860B] font-semibold hover:underline">privacy@eventalogy.com</a></p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">10. Children&apos;s Privacy</h2>
            <p><strong>10.1</strong> Our services are not directed to minors under the age of 13.</p>
            <p><strong>10.2</strong> We do not knowingly collect data from children without verified parental consent.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">11. Grievance Redressal</h2>
            <p><strong>11.1</strong> In compliance with Indian law, we have appointed a Grievance Officer:</p>
            <ul className="pl-5 list-disc space-y-1">
              <li>Grievance Officer, Eventalogy</li>
              <li>Email: <a href="mailto:privacy@eventalogy.com" className="text-[#B8860B] font-semibold hover:underline">privacy@eventalogy.com</a></li>
              <li>Response Time: Within 15 days</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">12. Data Breach and Security Incidents</h2>
            <p><strong>12.1</strong> In case of a breach: (12.1.1) We will notify affected users and authorities within 72 hours, and (12.1.2) We will provide details of impacted data and containment steps.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">13. Changes to this Policy</h2>
            <p><strong>13.1</strong> We may update this policy from time to time.</p>
            <p><strong>13.2</strong> Users will be notified via email or platform banner upon major updates.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">14. First-party Analytics &amp; Consent</h2>
            <p><strong>14.1</strong> Our website and apps ask for consent before sending analytics. If you decline, page views and clicks are not recorded.</p>
            <p><strong>14.2</strong> When you allow analytics, we store the page path, event name, button label, app surface, a random session ID and the time of the action in our own database. We do not store passwords, payment details or text typed into forms.</p>
            <p><strong>14.3</strong> We do not use third-party advertising trackers. You can withdraw consent at any time by clearing site or app data, which resets the consent choice.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">15. Contact Information</h2>
            <p>
              <strong>15.1</strong> For any queries, contact us at:{" "}
              <a href="mailto:privacy@eventalogy.com" className="text-[#B8860B] font-semibold hover:underline">privacy@eventalogy.com</a>{" "}
              or{" "}
              <a href="https://wa.me/918000093812" className="text-[#B8860B] font-semibold hover:underline">WhatsApp +91 80000 93812</a>
              <br />
              Phone: <span className="font-semibold text-[#18181B]">+91 80000 93812</span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
