import { type Metadata } from "next"
import { ACUITY_OWNER_ID, getBookingTypes } from "@/lib/data/booking-types"
import BookingClient from "./booking-client"

export const metadata: Metadata = {
  title: "Book an Appointment",
  description:
    "Book an aesthetics or dermatology consultation, or choose a treatment, and pick a time that suits you.",
}

export default async function BookingPage(props: {
  searchParams: Promise<{ type?: string }>
}) {
  const [{ type }, types] = await Promise.all([props.searchParams, getBookingTypes()])

  return <BookingClient types={types} ownerId={ACUITY_OWNER_ID} initialTypeId={type} />
}
