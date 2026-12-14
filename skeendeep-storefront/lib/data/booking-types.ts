import "server-only"

export const ACUITY_OWNER_ID = "22271606"

export type BookingType = {
  id: string
  name: string
  category: string
  price: number | null
  durationMinutes: number | null
}

// The two consultations always come first, with the names we use on the site.
export const PINNED_TYPES: BookingType[] = [
  { id: "96099928", name: "Aesthetics Consultation", category: "Consultations", price: null, durationMinutes: null },
  { id: "21013705", name: "Dermatology Consultation", category: "Consultations", price: null, durationMinutes: null },
]

type AcuityType = {
  id: number
  name: string
  price: string
  duration: number
  active: boolean
  private: boolean
}

const tidy = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/([,.])(?=\S)/g, "$1 ")
    .replace(/\s+-\s*|\s*-\s+/g, " – ")
    .replace(/[\s,.–]+$/, "")
    .trim()

// Acuity sometimes uses the category field for notes; keep only its first phrase.
const tidyCategory = (category: string) => {
  const short = tidy(category.split(".")[0] ?? "")
  if (!short) return "Other treatments"
  return (short.charAt(0).toUpperCase() + short.slice(1).toLowerCase()).replace(/\biv\b/gi, "IV")
}

// Pulls the list out of Acuity's public scheduling page: the same list,
// prices and durations customers see when they book.
function extractTypes(html: string): Record<string, AcuityType[]> | null {
  const marker = html.indexOf('"appointmentTypes":')
  if (marker === -1) return null
  const start = html.indexOf("{", marker)
  let depth = 0
  let inString = false
  for (let i = start; i < html.length; i++) {
    const c = html[i]
    if (inString) {
      if (c === "\\") i++
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') inString = true
    else if (c === "{") depth++
    else if (c === "}" && --depth === 0) {
      try {
        return JSON.parse(html.slice(start, i + 1))
      } catch {
        return null
      }
    }
  }
  return null
}

export async function getBookingTypes(): Promise<BookingType[]> {
  try {
    const res = await fetch(
      `https://app.acuityscheduling.com/schedule.php?owner=${ACUITY_OWNER_ID}`,
      { next: { revalidate: 3600 } }
    )
    if (!res.ok) throw new Error(`Acuity responded ${res.status}`)
    const grouped = extractTypes(await res.text())
    if (!grouped) throw new Error("No appointment types found")

    const all: BookingType[] = Object.entries(grouped).flatMap(([category, types]) =>
      types
        .filter((t) => t.active && !t.private)
        .map((t) => {
          const price = Number.parseFloat(t.price)
          return {
            id: String(t.id),
            name: tidy(t.name),
            category: tidyCategory(category),
            price: Number.isFinite(price) && price > 0 ? price : null,
            durationMinutes: t.duration || null,
          }
        })
    )

    const pinned = PINNED_TYPES.map((p) => {
      const live = all.find((t) => t.id === p.id)
      return live ? { ...live, name: p.name, category: p.category } : p
    })
    const pinnedIds = new Set(pinned.map((p) => p.id))
    const rest = all
      .filter((t) => !pinnedIds.has(t.id))
      .sort((a, b) =>
        a.category === b.category
          ? a.name.localeCompare(b.name)
          : a.category === "Other treatments"
            ? 1
            : b.category === "Other treatments"
              ? -1
              : a.category.localeCompare(b.category)
      )

    return [...pinned, ...rest]
  } catch (error) {
    console.error("Could not load booking types from Acuity:", error)
    return PINNED_TYPES
  }
}
