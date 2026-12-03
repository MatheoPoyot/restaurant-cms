'use client'

import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'

export type CoversRow = { day: string } & Record<`s${number}`, number>

const RANGES = [7, 30, 90] as const
const short = (day: string) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))
const long = (day: string) =>
  new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

/** Covers per day, stacked by service, over the last 7, 30 or 90 days (series colors follow the service order). */
export function CoversChart({ rows, series }: { rows: CoversRow[]; series: string[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30)
  const data = rows.slice(-range)
  const config: ChartConfig = Object.fromEntries(series.map((label, i) => [`s${i}`, { label, color: `var(--chart-${(i % 3) + 1})` }]))
  const total = data.reduce((sum, row) => sum + series.reduce((s, _, i) => s + (row[`s${i}`] ?? 0), 0), 0)

  return (
    <Card className="tw:h-full">
      <CardHeader>
        <CardTitle className="tw:text-base">Couverts par jour</CardTitle>
        <CardDescription>
          {total.toLocaleString('fr')} couverts sur les {range} derniers jours
        </CardDescription>
        <CardAction>
          <div role="group" aria-label="Période" className="tw:flex tw:gap-1 tw:rounded-lg tw:bg-muted tw:p-1">
            {RANGES.map((r) => (
              <Button
                key={r}
                type="button"
                size="sm"
                variant={r === range ? 'outline' : 'ghost'}
                aria-pressed={r === range}
                onClick={() => setRange(r)}
                className="tw:h-7 tw:px-2.5"
              >
                {r} j
              </Button>
            ))}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="tw:flex-1 tw:px-2 tw:sm:px-6">
        <ChartContainer config={config} className="tw:aspect-auto tw:h-full tw:min-h-64 tw:w-full">
          <AreaChart data={data} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} tickFormatter={short} />
            <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <ChartTooltip cursor={{ strokeWidth: 1 }} content={<ChartTooltipContent indicator="line" labelFormatter={(value) => long(String(value))} />} />
            {series.map((_, i) => (
              <Area
                key={i}
                dataKey={`s${i}`}
                type="monotone"
                stackId="covers"
                stroke={`var(--color-s${i})`}
                strokeWidth={2}
                fill={`var(--color-s${i})`}
                fillOpacity={0.18}
              />
            ))}
            <ChartLegend content={<ChartLegendContent />} />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
