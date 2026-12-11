import { DashboardFrame } from "@/components/dashboard/dashboard-frame";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <DashboardFrame>{children}</DashboardFrame>;
}
