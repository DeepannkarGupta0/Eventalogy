import { redirect } from "next/navigation";

export default function VendorsRedirectPage() {
  redirect("/browse?tab=vendors");
}
