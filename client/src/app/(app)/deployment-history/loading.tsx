import {
  RouteLoadingShell,
  TablePageLoadingSkeleton,
} from "@/components/layout/route-loading-skeletons"

export default function DeploymentHistoryLoading() {
  return (
    <RouteLoadingShell label="Loading deployment history">
      <TablePageLoadingSkeleton
        toolbarActions={0}
        filterSlots={3}
        cols={7}
        rows={6}
      />
    </RouteLoadingShell>
  )
}
