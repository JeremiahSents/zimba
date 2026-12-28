export type {
  FanOutEmailResult,
  SendApplicationApprovedEmailProps,
  SendApplicationRejectedEmailProps,
  SendApplicationSubmittedEmailProps,
  SendDocumentShareEmailProps,
  SendEmailVerificationEmailProps,
  SendMagicLinkEmailProps,
  SendMemberInviteEmailProps,
  SendOnboardingRequestEmailProps,
  SendOwnershipTransferEmailProps,
  SendResetPasswordEmailProps,
  SendSubscriptionBillEmailProps,
  SendSuperAdminInviteEmailProps,
} from "./email"
export {
  sendApplicationApprovedEmail,
  sendApplicationRejectedEmail,
  sendApplicationSubmittedEmail,
  sendDocumentShareEmail,
  sendEmailVerificationEmail,
  sendMagicLinkEmail,
  sendMemberInviteEmail,
  sendOnboardingRequestEmail,
  sendOwnershipTransferEmail,
  sendResetPasswordEmail,
  sendSubscriptionBillEmail,
  sendSuperAdminInviteEmail,
} from "./email"
export {
  ApplicationApprovedEmail,
  type ApplicationApprovedEmailProps,
} from "./emails/application-approved"
export {
  ApplicationRejectedEmail,
  type ApplicationRejectedEmailProps,
} from "./emails/application-rejected"
export {
  ApplicationSubmittedEmail,
  type ApplicationSubmittedEmailProps,
} from "./emails/application-submitted"
export {
  DocumentShareEmail,
  type DocumentShareEmailProps,
} from "./emails/document-share"
export {
  EmailVerificationEmail,
  type EmailVerificationEmailProps,
} from "./emails/email-verification"
export { MagicLinkEmail, type MagicLinkEmailProps } from "./emails/magic-link"
export {
  MemberInviteEmail,
  type MemberInviteEmailProps,
} from "./emails/member-invite"
export {
  OnboardingRequestEmail,
  type OnboardingRequestEmailProps,
} from "./emails/onboarding-request"
export {
  OwnershipTransferEmail,
  type OwnershipTransferEmailProps,
} from "./emails/ownership-transfer"
export {
  ResetPasswordEmail,
  type ResetPasswordEmailProps,
} from "./emails/reset-password"
export {
  SubscriptionBillEmail,
  type SubscriptionBillEmailProps,
} from "./emails/subscription-bill"
export {
  SuperAdminInviteEmail,
  type SuperAdminInviteEmailProps,
} from "./emails/super-admin-invite"
export {
  type EmailAttachment,
  getFromAddress,
  getResend,
  type SendEmailResult,
  sendEmail,
} from "./resend"
