// Public surface of the Authentication module. Other modules (e.g. enrollment) import ONLY from here.
export * from "./contact";
export * from "./schemas";
export { findStudentForContact, resolveStudentAccount, findPendingStudent } from "./accounts";
export type { StudentAccount } from "./accounts";
export {
  verifyActivationCode,
  completeActivation,
  issueWhatsappActivationOtp,
} from "./activation";
export { removeStudent, isRemovedStudentIdentifier, STUDENT_REMOVED_MESSAGE } from "./removal";
export { createAdmin, createAdminSchema, listAdmins } from "./admins";
