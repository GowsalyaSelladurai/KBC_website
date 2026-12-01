import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import StudentLoginForm from "@/components/auth/StudentLoginForm";
import StudentDashboard from "@/components/Student/StudentDashboard";

export const dynamic = "force-dynamic";

const shortDate = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

// /student  → Student Login screen (kbc_academy2) for signed-out visitors,
//             the Student Dashboard with the student's own enrolments once authenticated.
export default async function Student() {
  const u = await getUser();
  if (!u || u.role !== "student") return <StudentLoginForm />;

  const rows = await q(
    `select e.course_id, c.name, c.icon, c.duration_days as days, c.price::float as price, e.payment_status,
            (extract(epoch from (e.expires_at-now()))*1000)::float8 as ms_left,
            (select count(*)::int from video_progress p join videos v on v.id=p.video_id
              where p.user_id=e.user_id and v.course_id=c.id and p.completed) as done,
            coalesce((select json_agg(v.title order by v.position, v.id) from videos v where v.course_id=c.id), '[]'::json) as videos
       from enrollments e join courses c on c.id=e.course_id
      where e.user_id=$1 order by e.enrolled_at desc`,
    [u.id],
  );

  const recs = await q(
    `select r.id, r.title, r.created_at, c.name as course
       from recordings r left join courses c on c.id=r.course_id
      where r.course_id in (select course_id from enrollments where user_id=$1 and expires_at>now() and payment_status='paid')
      order by r.created_at desc`,
    [u.id],
  );

  const catalog = rows.map((r: any) => ({ id: r.course_id, name: r.name, days: r.days, price: r.price, icon: r.icon, videos: r.videos as string[] }));
  const enrolled = rows.map((r: any) => ({ courseId: r.course_id, msLeft: r.ms_left, done: r.done, pending: r.payment_status === "pending" }));
  const recordings = recs.map((r: any) => ({ id: r.id, title: r.title, when: shortDate(r.created_at), course: r.course ?? "Not added" }));

  return <StudentDashboard studentName={u.name.split(" ")[0]} studentFullName={u.name} enrolled={enrolled} catalog={catalog} recordings={recordings} />;
}
