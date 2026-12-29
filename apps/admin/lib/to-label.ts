/** "super_admin" as people read it: "Super admin". */
export function toLabel(value: string) {
  const words = value.replace(/_/g, " ").toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
