import {
  listSuperAdminRecipientsUseCase,
  type OnboardingApplicationDto,
  submitOnboardingApplicationUseCase,
} from "@workspace/api"
import {
  sendApplicationSubmittedEmail,
  sendOnboardingRequestEmail,
} from "@workspace/transactional"

import { getApplicationReviewUrl } from "./admin-review-url"

export async function submitApplication(input: unknown) {
  const application = await submitOnboardingApplicationUseCase(input)
  // Neither notification is allowed to fail the request: the record is already
  // written, and a super admin can still find it in the review queue.
  await Promise.all([
    notifyApplicant(application),
    notifySuperAdmins(application),
  ])
}
async function notifyApplicant(application: OnboardingApplicationDto) {
  await sendApplicationSubmittedEmail({
    to: application.email,
    fullName: application.fullName,
    companyName: application.companyName,
  }).catch((error) => {
    console.error("Demo request confirmation email failed", error)
  })
}

async function notifySuperAdmins(application: OnboardingApplicationDto) {
  try {
    const superAdmins = await listSuperAdminRecipientsUseCase()
    if (!superAdmins.length) {
      console.error("Demo request has no super admin to notify", application.id)
      return
    }

    const result = await sendOnboardingRequestEmail({
      to: superAdmins.map((admin) => admin.email),
      fullName: application.fullName,
      companyName: application.companyName,
      personalEmail: application.email,
      reviewUrl: getApplicationReviewUrl(application.id),
      submittedAt: application.createdAt,
      companyWebsite: application.companyWebsite,
      industry: application.industry,
      country: application.country,
      phone: application.phone,
      teamSize: application.teamSize,
      useCase: application.useCase,
    })
    if (result.failed.length)
      console.error("Demo request email partially failed", result.failed)
  } catch (error) {
    console.error("Demo request notification failed", error)
  }
}
