'use client'
import { Header } from '@/payload-types'
import { RowLabelProps, useRowLabel } from '@payloadcms/ui'

export const RowLabel: React.FC<RowLabelProps> = () => {
  const data = useRowLabel<NonNullable<Header['navItems']>[number]>()

  const childCount = data?.data?.children?.length ?? 0
  const suffix = childCount > 0 ? ` (${childCount} submenu ${childCount === 1 ? 'item' : 'items'})` : ''
  const label = data?.data?.link?.label
    ? `Nav item ${data.rowNumber !== undefined ? data.rowNumber + 1 : ''}: ${data?.data?.link?.label}${suffix}`
    : 'Row'

  return <div>{label}</div>
}
