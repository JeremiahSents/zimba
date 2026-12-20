import { isAccountDeactivatedUseCase } from "@workspace/api"
import { auth } from "@/core/auth/auth"
export async function mobileSession(request: Request) {
  const authorization = request.headers.get("authorization")
  if (!authorization?.startsWith("Bearer ")) return null
  // Browser cookies cannot authorize mobile requests.
  const session = await auth.api.getSession({
    headers: new Headers({ authorization }),
  })
  if (!session || (await isAccountDeactivatedUseCase(session.user.id)))
    return null
  return session
}
