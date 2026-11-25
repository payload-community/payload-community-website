import type { Field, GroupField } from 'payload'

import { adminFieldOnly, noOne, syncFieldAccess } from '@/access'

import { PERIODS, type Period } from './score'

const systemOnly = { create: noOne, update: noOne }
const adminWrite = { create: adminFieldOnly, update: adminFieldOnly }

const numberField = (name: string, index = false): Field => ({
  name,
  type: 'number',
  access: systemOnly,
  admin: { readOnly: true },
  defaultValue: 0,
  ...(index ? { index: true } : {}),
})

/** One period's totals (score optionally indexed). */
export const periodTotalsFields = (indexScore: boolean): Field[] => [
  numberField('score', indexScore),
  numberField('commits'),
  numberField('pullRequests'),
  numberField('reviews'),
]

export const periodTotalsWithProjectsFields = (indexScore: boolean): Field[] => [
  ...periodTotalsFields(indexScore),
  numberField('projects'),
]

const periodGroup = (
  period: Period,
  fields: Field[],
): GroupField => ({
  name: period,
  type: 'group',
  fields,
})

/** `totals.{w1,m1,m3,y1,all}.{score,…}` for a contribution row. */
export const contributionTotalsGroup = (): GroupField => ({
  name: 'totals',
  type: 'group',
  access: systemOnly,
  admin: { readOnly: true },
  fields: PERIODS.map((period) => periodGroup(period, periodTotalsFields(true))),
})

/** `stats.ecosystem|core.{period}.{…}` for a contributor. */
export const contributorStatsGroup = (): GroupField => ({
  name: 'stats',
  type: 'group',
  access: systemOnly,
  admin: { readOnly: true },
  fields: [
    {
      name: 'ecosystem',
      type: 'group',
      fields: PERIODS.map((period) => periodGroup(period, periodTotalsWithProjectsFields(true))),
    },
    {
      name: 'core',
      type: 'group',
      fields: PERIODS.map((period) => periodGroup(period, periodTotalsFields(true))),
    },
  ],
})

/** Organization `rating` / `coreRating` groups. */
export const organizationRatingGroup = (name: 'rating' | 'coreRating'): GroupField => ({
  name,
  type: 'group',
  access: systemOnly,
  admin: { readOnly: true },
  fields: PERIODS.map((period) => numberField(period, true)),
})

export { adminWrite, syncFieldAccess, systemOnly }
