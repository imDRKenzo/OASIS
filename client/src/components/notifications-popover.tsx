"use client"

import { useRouter } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell, Loader2 } from "lucide-react"
import { formatDistanceToNowPH as formatDistanceToNow } from "@/lib/date"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { notificationsApi } from "@/lib/api-client"
import { getApiErrorMessage } from "@/lib/api-error"
import { useAuth } from "@/hooks/use-auth"
import { toast } from "sonner"

export function NotificationsPopover() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const { data, isLoading, isError } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list(),
    enabled: !!user,
    refetchInterval: 60_000,
  })

  const unreadCount = data?.unreadCount ?? 0
  const notifications = data?.notifications ?? []

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Could not update notification"))
    },
  })

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Could not mark all as read"))
    },
  })

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "relative flex size-10 shrink-0 items-center justify-center rounded-full outline-none transition-colors sm:size-11",
          "border-0 bg-transparent text-foreground/90",
          "hover:bg-black/[0.06] dark:hover:bg-white/[0.08]",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        )}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
        title={unreadCount > 0 ? `${unreadCount} unread` : "Notifications"}
      >
        <Bell
          className="size-[1.35rem] stroke-[1.75] text-foreground sm:size-6"
          aria-hidden
        />
        {unreadCount > 0 ? (
          <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] translate-x-1/4 -translate-y-1/4 items-center justify-center rounded-full bg-[#c00] px-1 text-[11px] font-medium tabular-nums leading-none text-white antialiased sm:h-5 sm:min-w-5 sm:text-xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(100vw-2rem,380px)] border border-border/80 bg-background p-0 shadow-none"
      >
        <div className="flex items-center justify-between border-b border-border/70 px-3 py-2.5">
          <p className="text-sm font-semibold text-foreground">Notifications</p>
          {notifications.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs font-normal text-muted-foreground hover:text-foreground"
              disabled={markAllMutation.isPending || unreadCount === 0}
              onClick={() => markAllMutation.mutate()}
            >
              Mark all read
            </Button>
          ) : null}
        </div>
        <div className="max-h-[min(70vh,320px)] overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              Could not load notifications.
            </p>
          ) : notifications.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-muted-foreground">
              You&apos;re caught up. No notifications right now.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={cn(
                      "flex w-full flex-col gap-0.5 px-3 py-2.5 text-left text-sm transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.06]",
                      !n.read && "bg-black/[0.03] dark:bg-white/[0.04]"
                    )}
                    onClick={() => {
                      router.push(n.linkHref)
                      markReadMutation.mutate(n.id)
                    }}
                    disabled={markReadMutation.isPending}
                  >
                    <span className="font-medium leading-snug">{n.title}</span>
                    {n.body ? (
                      <span className="line-clamp-2 text-xs text-muted-foreground">
                        {n.body}
                      </span>
                    ) : null}
                    <span className="text-[11px] text-muted-foreground">
                      {formatDistanceToNow(new Date(n.createdAt), {
                        addSuffix: true,
                      })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
