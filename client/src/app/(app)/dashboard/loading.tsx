import {
  DashboardLoadingSkeleton,
  RouteLoadingShell,
} from "@/components/layout/route-loading-skeletons"

export default function DashboardLoading() {
  return (
    <RouteLoadingShell label="Loading dashboard">
      <DashboardLoadingSkeleton />
    </RouteLoadingShell>
  )
}
