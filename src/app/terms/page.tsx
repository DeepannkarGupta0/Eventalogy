import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsOfServicePage() {
  return (
    <div className="bg-background text-textPrimary">
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-goldDark hover:text-textPrimary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to home</span>
        </Link>

        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand-goldDark">
          Legal
        </p>
        <h1 className="mt-3 font-playfair text-4xl font-bold tracking-tight text-textPrimary sm:text-5xl">
          Terms of Service
        </h1>
        <p className="mt-3 text-sm text-textSecondary">
          Last updated: 22 December 2026 · Jurisdiction: Raipur, Chhattisgarh, India
        </p>

        <div className="mt-10 space-y-9 border-t border-borderLight pt-10 text-sm leading-relaxed text-textSecondary">
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">1. Using Eventalogy</h2>
            <p>
              By using the Eventalogy website, planning studio or mobile app, you agree to these
              terms. The platform connects event organizers (&ldquo;customers&rdquo;), venues and
              production partners (&ldquo;vendors&rdquo;). Venue and vendor services are provided by
              those businesses, not by Eventalogy.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">2. Planning output and safety checks</h2>
            <p>
              Floorplans, budgets, schedules and other planning files generated in the studio are
              planning aids. They are not a guarantee of compliance with building, fire or electrical
              rules. Customers and vendors must confirm layout, load-in, power, rigging and safety
              requirements with the venue and qualified professionals before the event.
            </p>
            <p>
              Floorplans that flag an issue, such as a narrow exit or an overlapping layout, should
              be reviewed and corrected before booking or production starts.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">3. Quotes and payments</h2>
            <p>
              Vendor quotes are set by the vendor. When you accept a quote, a payment milestone is
              recorded for that booking. Payments are collected through our payment partner
              (Razorpay) and a booking is marked paid only after verification.
            </p>
            <p>
              Vendor settlements are recorded on the platform after the event team reviews the
              completion details for a booking. Actual bank transfers depend on the payout details
              the vendor has provided and on bank processing times.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">4. Cancellations and disputes</h2>
            <p>
              Cancellation and refund requests are reviewed against the vendor&apos;s policy and the
              payments already recorded for the booking. Disputes should first be raised with the
              other party through the booking. If they are not resolved, contact Eventalogy with the
              booking reference and supporting details so the event team can review the record.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">5. Accounts and acceptable use</h2>
            <p>
              Keep your login details private and give accurate information when creating an event
              brief or a vendor profile. Do not misuse the platform, upload unlawful content, or
              attempt to access accounts or records that are not yours.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">6. Governing law</h2>
            <p>
              These terms are governed by the laws of India. Disputes are subject to the exclusive
              jurisdiction of the courts of Raipur, Chhattisgarh, India.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-textPrimary">7. Contact</h2>
            <p>
              Questions about these terms can be sent on WhatsApp at{" "}
              <a
                href="https://wa.me/918000093812"
                className="font-semibold text-brand-goldDark hover:underline"
              >
                +91 80000 93812
              </a>{" "}
              or by email to{" "}
              <a
                href="mailto:privacy@eventalogy.com"
                className="font-semibold text-brand-goldDark hover:underline"
              >
                privacy@eventalogy.com
              </a>
              . See also our{" "}
              <Link href="/privacy" className="font-semibold text-brand-goldDark hover:underline">
                privacy policy
              </Link>{" "}
              and{" "}
              <Link href="/escrow" className="font-semibold text-brand-goldDark hover:underline">
                how payments work
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
