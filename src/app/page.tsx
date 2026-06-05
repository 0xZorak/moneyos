import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { dashboardFixture } from "@/lib/demo/dashboard-fixture";

export const metadata = {
  title: "Wei-Agent — Your Crypto Portfolio Command Centre",
  description: "Track your multi-chain EVM wallet and assets. Ask AI questions grounded in your real-time on-chain data.",
};

export default function Home() {
  // Pass the fixture as the initial shape — all real data is fetched client-side on mount.
  // The fixture userName will be overwritten by the real profile name immediately.
  return <DashboardShell snapshot={{ ...dashboardFixture, userName: "" }} />;
}
