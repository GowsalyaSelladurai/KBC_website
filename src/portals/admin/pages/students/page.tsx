import StudentManager from "@/portals/admin/components/StudentManager";
import { q } from "@/shared/services/db";
import { requireAdminPage } from "@/portals/admin/services/admin-guard";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireAdminPage();
  const students = await q(`select u.id,u.name,u.email,u.phone,u.status,coalesce(json_agg(json_build_object('enrollmentId',e.id,'name',c.name,'active',(e.payment_status='paid' and e.expires_at>now()),'payment',e.payment_status) order by e.enrolled_at desc) filter (where c.id is not null),'[]') as courses from users u left join enrollments e on e.user_id=u.id left join courses c on c.id=e.course_id where u.role='student' group by u.id order by u.id desc`);
  const courses = await q("select id,name,duration_days as days from courses where active order by id");
  return <StudentManager students={students} courses={courses} />;
}