import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar"

/** The sidebar footer: who is signed in, and one line about them. */
export function AccountRow({
  name,
  image,
  detail,
  initials,
}: {
  name: string
  image: string | null
  detail: string
  initials: string
}) {
  return (
    <div className="flex items-center gap-2.5 px-1.5 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
      <Avatar title={name}>
        {image ? <AvatarImage src={image} alt="" /> : null}
        <AvatarFallback className="bg-primary/10 font-medium text-primary text-xs dark:text-sidebar-primary">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
        <p className="break-words font-medium text-sidebar-foreground text-sm leading-5">
          {name}
        </p>
        <p className="text-muted-foreground text-xs leading-4">{detail}</p>
      </div>
    </div>
  )
}
