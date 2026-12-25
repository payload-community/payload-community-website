import type { ServerProps } from 'payload'
import React from 'react'

import { isAdmin } from '@/access'

import { SyncNowButton } from './SyncNowButton'

/** Post Sources list: "Sync now" for all enabled post sources (admins only). */
export function SyncPostsNow({ user }: ServerProps) {
  return isAdmin(user) ? <SyncNowButton task="posts" /> : null
}

/** Projects list: "Sync now" for the GitHub/npm project sync (admins only). */
export function SyncProjectsNow({ user }: ServerProps) {
  return isAdmin(user) ? <SyncNowButton task="projects" /> : null
}

/** Contributors list: "Sync now" for the contributor rating sync (admins only). */
export function SyncContributorsNow({ user }: ServerProps) {
  return isAdmin(user) ? <SyncNowButton task="contributors" /> : null
}
