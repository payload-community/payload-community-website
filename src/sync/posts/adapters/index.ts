import type { PostSource } from '@/payload-types'

import type { PostSourceAdapter } from '../types'
import { payloadRestAdapter } from './payloadRest'

export const postSourceAdapters: Record<PostSource['type'], PostSourceAdapter> = {
  'payload-rest': payloadRestAdapter,
}
