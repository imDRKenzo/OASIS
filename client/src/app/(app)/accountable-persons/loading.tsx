import {
  RouteLoadingShell,
  TablePageLoadingSkeleton,
} from "@/components/layout/route-loading-skeletons"

export default function AccountablePersonsLoading() {
  return (
    <RouteLoadingShell label="Loading accountable persons">
      <TablePageLoadingSkeleton
        toolbarActions={1}
        filterSlots={2}
        cols={6}
        rows={5}
        hasAvatars
      />
    </RouteLoadingShell>
  )
}
