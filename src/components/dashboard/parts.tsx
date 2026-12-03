import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import type { Reservation } from '@/payload-types'

// Shared pieces of the custom admin screens (dashboard, service, statistics).

export const STATUS: Record<Reservation['status'], { label: string; dot: string }> = {
  pending: { label: 'À valider', dot: 'tw:bg-warning' },
  confirmed: { label: 'Confirmée', dot: 'tw:bg-chart-1' },
  seated: { label: 'Arrivée', dot: 'tw:bg-success' },
  'no-show': { label: 'Absent', dot: 'tw:bg-destructive' },
  declined: { label: 'Refusée', dot: 'tw:bg-muted-foreground' },
  cancelled: { label: 'Annulée', dot: 'tw:bg-muted-foreground' },
}

/** Status as a dot plus words: never color alone. */
export function StatusBadge({ status }: { status: Reservation['status'] }) {
  return (
    <Badge variant="outline" className="tw:gap-1.5 tw:font-normal" data-testid="status">
      <span aria-hidden className={`tw:size-2 tw:rounded-full ${STATUS[status].dot}`} />
      {STATUS[status].label}
    </Badge>
  )
}

/** "+12 %" with an arrow and the period it compares to; neutral colors, the words carry the meaning. */
export function Trend({ value, unit = ' %', suffix }: { value: number | null; unit?: string; suffix: string }) {
  if (value === null) return <span className="tw:text-muted-foreground">Pas de comparaison possible</span>
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus
  return (
    <span className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-1 tw:text-muted-foreground">
      <span className="tw:inline-flex tw:items-center tw:gap-1 tw:font-medium tw:whitespace-nowrap tw:text-foreground">
        <Icon aria-hidden className="tw:size-4" />
        {value > 0 ? '+' : value < 0 ? '−' : ''}
        {Math.abs(value)}
        {unit}
      </span>
      {suffix}
    </span>
  )
}

export function Kpi({ title, value, icon, footer }: { title: string; value: ReactNode; icon: ReactNode; footer: ReactNode }) {
  return (
    <Card className="tw:gap-3" data-testid="kpi">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="tw:text-2xl tw:font-semibold tw:tabular-nums tw:sm:text-3xl">{value}</CardTitle>
        <CardAction className="tw:rounded-lg tw:bg-muted tw:p-2 tw:text-muted-foreground">{icon}</CardAction>
      </CardHeader>
      <CardFooter className="tw:text-xs tw:sm:text-sm">{footer}</CardFooter>
    </Card>
  )
}

