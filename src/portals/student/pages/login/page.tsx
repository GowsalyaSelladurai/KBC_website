import StudentLoginForm from "@/portals/student/components/auth/StudentLoginForm";
import { getAcademyEnrollmentConfig } from "@/shared/modules/enrollment";

export const dynamic = "force-dynamic";

export default async function Login() {
  const config = await getAcademyEnrollmentConfig();
  return <StudentLoginForm adminWhatsappNumber={config.whatsappNumber} />;
}
