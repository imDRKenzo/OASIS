import {
  ReportsLoadingSkeleton,
  RouteLoadingShell,
} from "@/components/layout/route-loading-skeletons"

export default function ReportsLoading() {
  return (
    <RouteLoadingShell label="Loading reports">
      <ReportsLoadingSkeleton />
    </RouteLoadingShell>
  )
}
