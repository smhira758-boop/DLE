import { redirect } from "next/navigation";

export default function CreatorOverviewRedirect() {
  redirect("/dashboard?view=listing");
}
