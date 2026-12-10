import CourseEditorForm from "@/portals/admin/components/courses/CourseEditorForm";

export const dynamic = "force-dynamic";

export default function Page() {
  return <CourseEditorForm mode="create" />;
}
