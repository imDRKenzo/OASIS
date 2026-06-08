import {
  DetailPageLoadingSkeleton,
  RouteLoadingShell,
} from "@/components/layout/route-loading-skeletons"

export default function DeploymentDetailLoading() {
  return (
    <RouteLoadingShell label="Loading deployment">
      <DetailPageLoadingSkeleton />
    </RouteLoadingShell>
  )
}
