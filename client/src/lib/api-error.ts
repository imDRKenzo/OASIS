/** Best-effort message from axios / Nest error responses for user-facing toasts. */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { message?: string | string[]; error?: string } }
    message?: string
  }
  const data = err?.response?.data
  if (data?.message) {
    const m = data.message
    return Array.isArray(m) ? m.join(", ") : String(m)
  }
  if (data?.error && typeof data.error === "string") return data.error
  if (err?.message && err.message !== "Network Error") return err.message
  return fallback
}
