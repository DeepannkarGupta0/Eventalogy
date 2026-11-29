import { redirect } from "next/navigation";

export default function VenuesRedirectPage() {
  redirect("/browse?tab=venues");
}
