'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Reloads the server-rendered status page while a sync is queued or running. */
export function SyncStatusPoller({ active, revision }: { active: boolean; revision: string }) {
  const router = useRouter()
  useEffect(() => {
    if (!active) return
    const id = window.setTimeout(() => router.refresh(), 2000)
    return () => window.clearTimeout(id)
  }, [active, revision, router])
  return null
}
