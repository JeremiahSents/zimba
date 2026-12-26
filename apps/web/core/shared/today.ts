/** Today's date where the sites are, whatever time zone the server runs in. */
export const kampalaToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" })
