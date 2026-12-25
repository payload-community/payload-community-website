import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { isAdmin } from '@/access'
import type { SyncRun } from '@/payload-types'

import { SYNC_TASKS, type SyncTaskSlug } from '../queue'
import { loadPostSourcesForSync, loadSyncHistory, loadSyncSummaries, SYNC_STATUS_PAGE_SIZE } from '../status'
import { SyncNowButton } from './SyncNowButton'
import { SyncStatusPoller } from './SyncStatusPoller'

import './index.scss'

type T = (key: string, vars?: Record<string, unknown>) => string

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

const formatDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '–'

const formatDuration = (durationMs: number, t: T) => {
  const totalSeconds = durationMs / 1000
  if (totalSeconds < 60) {
    const count = totalSeconds < 10 ? Math.round(totalSeconds * 10) / 10 : Math.round(totalSeconds)
    return t('plc:syncDurationSeconds', { count })
  }
  const rounded = Math.round(totalSeconds)
  const hours = Math.floor(rounded / 3600)
  const minutes = Math.floor((rounded % 3600) / 60)
  const seconds = rounded % 60
  if (hours > 0) return t('plc:syncDurationHours', { hours, minutes })
  return t('plc:syncDurationMinutes', { minutes, seconds })
}

const TASK_KEYS: Record<SyncTaskSlug, 'contributors' | 'posts' | 'projects'> = {
  syncContributors: 'contributors',
  syncPosts: 'posts',
  syncProjects: 'projects',
}

const TASK_LABEL: Record<SyncTaskSlug, string> = {
  syncContributors: 'plc:syncStatusContributors',
  syncPosts: 'plc:syncStatusPosts',
  syncProjects: 'plc:syncStatusProjects',
}

const STATE_LABEL = {
  idle: 'plc:syncStateIdle',
  queued: 'plc:syncStateQueued',
  running: 'plc:syncStateRunning',
  scheduled: 'plc:syncStateScheduled',
} as const

const formatStats = (stats: SyncRun['stats']) => {
  if (!stats || typeof stats !== 'object') return '–'
  return JSON.stringify(stats)
}

/** `/admin/sync`: current sync state, last runs and history (admins only). */
export async function SyncStatusView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { locale, permissions, req, visibleEntities } = initPageResult
  const { i18n, payload, user } = req
  const adminRoute = payload.config.routes.admin

  if (!user) redirect(`${adminRoute}/login?redirect=${encodeURIComponent(`${adminRoute}/sync`)}`)
  if (!isAdmin(user)) notFound()

  const t = i18n.t as T
  const requestedTask = first(searchParams?.task as string | string[] | undefined)
  const task = (Object.values(SYNC_TASKS) as string[]).includes(requestedTask ?? '')
    ? (requestedTask as SyncTaskSlug)
    : undefined
  const page = Math.max(1, Number.parseInt(first(searchParams?.page as string | undefined) ?? '1', 10) || 1)

  const [summaries, history, sources] = await Promise.all([
    loadSyncSummaries(payload),
    loadSyncHistory(payload, { page, task }),
    loadPostSourcesForSync(payload),
  ])
  const pages = Math.max(1, Math.ceil(history.total / SYNC_STATUS_PAGE_SIZE))
  const active = summaries.some((summary) => summary.state === 'queued' || summary.state === 'running')
  const revision = [
    ...summaries.map(
      (summary) =>
        `${summary.task}:${summary.state}:${summary.lastRun?.id ?? ''}:${summary.lastRun?.finishedAt ?? ''}`,
    ),
    history.docs[0]?.id ?? '',
    String(history.total),
  ].join('|')
  const href = (query: { page?: number; task?: SyncTaskSlug }) => {
    const search = new URLSearchParams()
    if (query.task) search.set('task', query.task)
    if (query.page && query.page > 1) search.set('page', String(query.page))
    const qs = search.toString()
    return `${adminRoute}/sync${qs ? `?${qs}` : ''}`
  }

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter className="plc-sync-status">
        <SyncStatusPoller active={active} revision={revision} />
        <h1>{t('plc:syncStatusTitle')}</h1>

        <div className="plc-sync-status__cards">
          {summaries.map((summary) => (
            <section className="plc-sync-status__card" key={summary.task}>
              <h2>{t(TASK_LABEL[summary.task])}</h2>
              <p>
                {t(STATE_LABEL[summary.state])}
                {summary.nextScheduledAt ? ` · ${t('plc:syncNextRun', { time: formatDate(summary.nextScheduledAt) })}` : ''}
              </p>
              {summary.lastRun ? (
                <p className="plc-sync-status__last">
                  {t('plc:syncLastRun')}: {summary.lastRun.status} ·{' '}
                  {formatDate(summary.lastRun.finishedAt ?? summary.lastRun.startedAt)}
                  {summary.lastRun.error ? ` · ${summary.lastRun.error}` : ''}
                </p>
              ) : (
                <p className="plc-sync-status__last">{t('plc:syncNoRuns')}</p>
              )}
              <SyncNowButton task={TASK_KEYS[summary.task]} />
            </section>
          ))}
        </div>

        <h2>{t('plc:syncSources')}</h2>
        <div className="table">
          <table cellPadding="0" cellSpacing="0">
            <thead>
              <tr>
                <th>{t('plc:syncColumnSource')}</th>
                <th>{t('plc:syncColumnStatus')}</th>
                <th>{t('plc:syncColumnFinished')}</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((source) => (
                <tr key={source.id}>
                  <td>
                    <Link href={`${adminRoute}/collections/post-sources/${source.id}`}>{source.name}</Link>
                  </td>
                  <td>{source.lastSyncStatus ?? '–'}</td>
                  <td>{formatDate(source.lastSyncedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2>{t('plc:syncHistory')}</h2>
        <nav className="plc-sync-status__filters">
          <Link aria-current={!task ? 'page' : undefined} href={href({})}>
            {t('plc:syncHistoryAll')}
          </Link>
          {(Object.values(SYNC_TASKS) as SyncTaskSlug[]).map((slug) => (
            <Link aria-current={task === slug ? 'page' : undefined} href={href({ task: slug })} key={slug}>
              {t(TASK_LABEL[slug])}
            </Link>
          ))}
        </nav>

        {history.docs.length === 0 ? (
          <p className="plc-sync-status__empty">{t('plc:syncNoRuns')}</p>
        ) : (
          <div className="table">
            <table cellPadding="0" cellSpacing="0">
              <thead>
                <tr>
                  <th>{t('plc:syncColumnTask')}</th>
                  <th>{t('plc:syncColumnTrigger')}</th>
                  <th>{t('plc:syncColumnStatus')}</th>
                  <th>{t('plc:syncColumnStarted')}</th>
                  <th>{t('plc:syncColumnFinished')}</th>
                  <th>{t('plc:syncColumnDuration')}</th>
                  <th>{t('plc:syncColumnError')}</th>
                </tr>
              </thead>
              <tbody>
                {history.docs.map((run) => (
                  <tr key={run.id}>
                    <td>{t(TASK_LABEL[run.task])}</td>
                    <td>{t(run.trigger === 'manual' ? 'plc:syncTriggerManual' : 'plc:syncTriggerSchedule')}</td>
                    <td>
                      {run.status}
                      <div className="plc-sync-status__stats">{formatStats(run.stats)}</div>
                    </td>
                    <td>{formatDate(run.startedAt)}</td>
                    <td>{formatDate(run.finishedAt)}</td>
                    <td>
                      {run.durationMs != null ? formatDuration(run.durationMs, t) : '–'}
                    </td>
                    <td>{run.error ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <nav className="plc-sync-status__pages">
            {page > 1 && <Link href={href({ page: page - 1, task })}>{t('general:previous')}</Link>}
            <span>
              {page} / {pages}
            </span>
            {page < pages && <Link href={href({ page: page + 1, task })}>{t('general:next')}</Link>}
          </nav>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
