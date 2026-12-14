"use client"
import Spinner from "@/components/common/icons/spinner"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import Script from "next/script"
import { useMemo, useState } from "react"
import posthog from "posthog-js"

type BookingType = {
  id: string
  name: string
  category: string
  price: number | null
  durationMinutes: number | null
}

const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
  }).format(price)

export default function BookingClient({
  types,
  ownerId,
  initialTypeId,
}: {
  types: BookingType[]
  ownerId: string
  initialTypeId?: string
}) {
  const [loading, setLoading] = useState(true)
  const [appointmentType, setAppointmentType] = useState<string>(
    types.some((t) => t.id === initialTypeId) ? initialTypeId! : types[0].id
  )

  const groups = useMemo(() => {
    const map = new Map<string, BookingType[]>()
    for (const type of types) {
      map.set(type.category, [...(map.get(type.category) ?? []), type])
    }
    return [...map.entries()]
  }, [types])

  const selected = types.find((t) => t.id === appointmentType)

  const selectType = (id: string) => {
    if (id === appointmentType) return
    setLoading(true)
    setAppointmentType(id)
    posthog.capture("appointment_type_selected", {
      appointment_type: types.find((type) => type.id === id)?.name,
    })
  }

  return (
    <div className="min-h-screen overflow-hidden bg-white border-0 shadow-none">
      <div className="container mx-auto px-6 pt-10">
        <div className="mx-auto w-full max-w-xl">
          <label
            htmlFor="booking-type"
            className="block text-sm font-medium text-foreground mb-2"
          >
            What would you like to book?
          </label>
          <Select value={appointmentType} onValueChange={selectType}>
            <SelectTrigger
              id="booking-type"
              className="w-full !h-12 rounded-full bg-secondary border-border px-5 text-base text-foreground"
            >
              <SelectValue placeholder="Choose a treatment">
                {selected?.name}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-[min(28rem,var(--radix-select-content-available-height))]">
              {groups.map(([category, items], index) => (
                <SelectGroup key={category}>
                  {index > 0 && <SelectSeparator />}
                  <SelectLabel className="font-medium uppercase tracking-wide">
                    {category}
                  </SelectLabel>
                  {items.map((type) => (
                    <SelectItem key={type.id} value={type.id} className="py-2">
                      <span className="flex w-full items-baseline justify-between gap-4">
                        <span className="whitespace-normal text-left">{type.name}</span>
                        {type.price !== null && (
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {formatPrice(type.price)}
                          </span>
                        )}
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          {selected && (selected.durationMinutes || selected.price !== null) && (
            <p className="mt-2 px-5 text-sm text-muted-foreground" aria-live="polite">
              {[
                selected.durationMinutes && `${selected.durationMinutes} minutes`,
                selected.price !== null && formatPrice(selected.price),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center min-h-screen">
          <Spinner />
        </div>
      )}
      <div
        className={`w-full relative overflow-hidden scrollbar-hide ${
          loading ? "invisible h-0" : ""
        }`}
      >
        <iframe
          key={appointmentType}
          src={`https://app.acuityscheduling.com/schedule.php?owner=${ownerId}&ref=embedded_csp&appointmentType=${appointmentType}`}
          title="Schedule Appointment"
          onLoad={() => setLoading(false)}
          className="w-full min-h-screen border-0 -mt-[60px] overflow-hidden scrollbar-hide"
        />
      </div>
      <Script src="https://embed.acuityscheduling.com/js/embed.js" />
    </div>
  )
}
