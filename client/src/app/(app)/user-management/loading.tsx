import {
  RouteLoadingShell,
  TablePageLoadingSkeleton,
} from "@/components/layout/route-loading-skeletons"

export default function UserManagementLoading() {
  return (
    <RouteLoadingShell label="Loading users">
      <TablePageLoadingSkeleton
        toolbarActions={1}
        filterSlots={1}
        cols={8}
        rows={3}
        hasAvatars
      />
    </RouteLoadingShell>
  )
}
