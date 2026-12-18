// Metro can load just the five icons we use. Hugeicons publishes its types at the root.
declare module "@hugeicons/core-free-icons/*" {
  const icon: typeof import("@hugeicons/core-free-icons").DashboardSquare02Icon
  export default icon
}
