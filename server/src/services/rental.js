export const unitFee = 100 // Whole Sri Lankan rupees per copy.
const rentalDays = 14

export function rentalDates() {
  const orderDate = new Date()
  const dueDate = new Date(orderDate)
  // Calculate in UTC so the host's local time zone cannot change the rental period.
  dueDate.setUTCDate(dueDate.getUTCDate() + rentalDays)
  return { orderDate, dueDate }
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Colombo', day: 'numeric', month: 'short', year: 'numeric',
})

export function dateLabels({ orderDate, dueDate }) {
  return { rented: dateFormat.format(orderDate), due: dateFormat.format(dueDate) }
}
