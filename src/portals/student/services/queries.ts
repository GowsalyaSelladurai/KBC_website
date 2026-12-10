import { q } from "@/shared/services/db";

export async function getCourse(id: number) {
  if (!Number.isInteger(id)) return null;
  const [c] = await q(
    "select id,name,icon,duration_days as days,price::float as price from courses where id=$1 and active",
    [id],
  );
  if (!c) return null;
  c.videos = await q(
    "select id,title,duration_min from videos where course_id=$1 order by position,id",
    [id],
  );
  return c;
}
