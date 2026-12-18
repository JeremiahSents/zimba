const number = new Intl.NumberFormat("en-UG")
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})
export const money = (amount: number, currency = "UGX") =>
  `${currency} ${number.format(amount)}`
export const day = (value: string) => date.format(new Date(value))
export const label = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ")
