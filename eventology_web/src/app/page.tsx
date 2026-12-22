import { redirect } from "next/navigation";

export default function HomePage() {
  const target = process.env.NEXT_PUBLIC_MAIN_SITE_URL || "https://eventology-website.vercel.app/releases";
  redirect(target);
}
