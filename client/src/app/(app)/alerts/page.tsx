import { redirect } from "next/navigation"

/** Alerts hub removed — notifications live in the header bell. */
export default function AlertsPage() {
  redirect("/dashboard")
}
