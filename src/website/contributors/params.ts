import {
  createLoader,
  createSerializer,
  type inferParserType,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs/server'

import { DEFAULT_PERIOD_PARAM, PERIOD_PARAMS } from '@/contributors/score'

import { normalizePage, normalizeQuery } from '../listing/params'

const common = {
  org: parseAsString,
  page: parseAsInteger.withDefault(1),
  period: parseAsStringLiteral(PERIOD_PARAMS).withDefault(DEFAULT_PERIOD_PARAM),
  q: parseAsString.withDefault(''),
}

export const contributorParsers = {
  core: common,
  ecosystem: { ...common, project: parseAsString },
}

export const organizationParsers = {
  page: parseAsInteger.withDefault(1),
  period: parseAsStringLiteral(PERIOD_PARAMS).withDefault(DEFAULT_PERIOD_PARAM),
  q: parseAsString.withDefault(''),
}

export const contributorLoaders = {
  core: createLoader(contributorParsers.core),
  ecosystem: createLoader(contributorParsers.ecosystem),
}

export const contributorSerializers = {
  core: createSerializer(contributorParsers.core),
  ecosystem: createSerializer(contributorParsers.ecosystem),
}

export const organizationLoader = createLoader(organizationParsers)
export const organizationSerializer = createSerializer(organizationParsers)

export type EcosystemParams = inferParserType<typeof contributorParsers.ecosystem>
export type CoreParams = inferParserType<typeof contributorParsers.core>
export type OrganizationParams = inferParserType<typeof organizationParsers>

export { normalizePage, normalizeQuery }
