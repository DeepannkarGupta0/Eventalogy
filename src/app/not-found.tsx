import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] bg-[#FAF8F5] px-4 sm:px-6 lg:px-8 flex items-center">
      <div className="mx-auto max-w-xl text-center space-y-5 py-20">
        <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">Page not found</p>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#18181B]">
          We couldn&apos;t find that page
        </h1>
        <p className="text-base text-slate-600">
          The venue, vendor or page you were looking for may have moved or is no longer listed.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/browse"
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
          >
            Browse venues &amp; vendors
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3 text-sm font-bold text-[#18181B] hover:border-[#B8860B] transition-colors"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
