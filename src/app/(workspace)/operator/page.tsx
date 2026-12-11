import { redirect } from "next/navigation";

export default function OperatorOverviewRedirect() {
  redirect("/dashboard?view=operating");
}
