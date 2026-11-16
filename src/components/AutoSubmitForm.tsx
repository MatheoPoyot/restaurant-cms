'use client'

import type { ComponentProps } from 'react'

/** A GET form that submits itself when a date chip is picked (one tap less on phones); still works without JS. */
export function AutoSubmitForm(props: ComponentProps<'form'>) {
  return (
    <form
      {...props}
      onChange={(event) => {
        const target = event.target
        if (target instanceof HTMLInputElement && target.type === 'radio' && target.name === 'date') event.currentTarget.requestSubmit()
      }}
    />
  )
}
