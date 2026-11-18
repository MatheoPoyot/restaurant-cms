import type { SlotGroup } from '@/reservations/options'

/** Time slots grouped by service, as radio chips (name="time"); full slots are disabled. */
export function SlotChips({ groups, defaultTime, fullLabel }: { groups: SlotGroup[]; defaultTime?: string; fullLabel: string }) {
  return (
    <div className="mt-4 space-y-6">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="kicker text-ink-soft">{group.label}</p>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
            {group.slots.map((slot) => (
              <label key={slot.time} className="chip px-0">
                <input type="radio" name="time" value={slot.time} disabled={slot.full} defaultChecked={defaultTime === slot.time} className="sr-only" />
                {slot.time}
                {slot.full ? <span className="sr-only"> ({fullLabel})</span> : null}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
