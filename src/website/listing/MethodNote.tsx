import Link from 'next/link'
import React from 'react'

export const MethodNote: React.FC<{
  href: string
  linkLabel: string
  text: string
}> = ({ href, linkLabel, text }) => (
  <>
    {text}{' '}
    <Link className="underline underline-offset-2 hover:text-foreground" href={href}>
      {linkLabel}
    </Link>
  </>
)
