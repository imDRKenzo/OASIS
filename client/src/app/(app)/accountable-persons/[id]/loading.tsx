import {
  DetailPageLoadingSkeleton,
  RouteLoadingShell,
} from "@/components/layout/route-loading-skeletons"

export default function AccountablePersonDetailLoading() {
  return (
    <RouteLoadingShell label="Loading person">
      <DetailPageLoadingSkeleton />
    </RouteLoadingShell>
  )
}
