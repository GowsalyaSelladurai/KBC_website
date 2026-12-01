
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import DraftCurriculumEditor, {
  type EditorModule,
} from "./DraftCurriculumEditor";
import DeleteCourseModal from "./DeleteCourseModal";
import {
  validateMinimumCourseVideos,
  type VideoStatusValue,
} from "@/lib/courses/validation";

export type InitialCourseData = {
  id: string;
  courseCode: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  duration: string | null;
  price: string | number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  learningPoints: { id: string; content: string }[];
  modules: {
    id: string;
    title: string;
    sortOrder: number;
    lessons: {
      id: string;
      title: string;
      description: string | null;
      sortOrder: number;
      durationSeconds: number | null;
      isPreview: boolean;
      bunnyVideoId: string | null;
      videoStatus: VideoStatusValue;
    }[];
  }[];
};

interface CourseEditorFormProps {
  mode: "create" | "edit";
  initialCourse?: InitialCourseData;
}

const card =
  "rounded-2xl border border-[#E7D8C0] bg-white shadow-[0_4px_20px_rgba(40,30,10,0.035)]";

const input =
  "w-full rounded-xl border border-[#E5D6BF] bg-[#FCFAF6] px-3.5 py-3 text-sm text-[#27241F] outline-none transition placeholder:text-[#A69A87] focus:border-[#B8944E] focus:ring-2 focus:ring-[#B8944E]/10";

const goldButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#D5B66C] px-5 py-3 text-sm font-semibold text-[#252720] transition hover:bg-[#E2C783] disabled:cursor-not-allowed disabled:opacity-50";

const outlineButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5D6BF] bg-white px-4 py-3 text-sm font-medium text-[#514633] transition hover:bg-[#FAF5ED] disabled:cursor-not-allowed disabled:opacity-50";

export default function CourseEditorForm({
  mode,
  initialCourse,
}: CourseEditorFormProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);
  const descRef = useRef<HTMLTextAreaElement | null>(null);

  const [courseCode, setCourseCode] = useState(
    initialCourse?.courseCode ?? "",
  );

  const [title, setTitle] = useState(initialCourse?.title ?? "");

  const [description, setDescription] = useState(
    initialCourse?.description ?? "",
  );

  const [category, setCategory] = useState("Makeup");

  const [duration, setDuration] = useState(
    initialCourse?.duration || "7 Days",
  );

  const [price, setPrice] = useState(
    initialCourse ? String(initialCourse.price) : "",
  );

  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(
    initialCourse?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
  );

  const [learningPoints, setLearningPoints] = useState<string[]>(
    initialCourse && initialCourse.learningPoints.length > 0
      ? initialCourse.learningPoints.map((p) => p.content)
      : [""],
  );

  const [modules, setModules] = useState<EditorModule[]>(() =>
    (initialCourse?.modules ?? []).map((mod, modIndex) => ({
      clientId: mod.id,
      id: mod.id,
      title: mod.title,
      sortOrder: modIndex,
      lessons: (mod.lessons ?? []).map((lesson, lessonIndex) => ({
        clientId: lesson.id,
        id: lesson.id,
        title: lesson.title,
        description: lesson.description,
        sortOrder: lessonIndex,
        durationSeconds: lesson.durationSeconds,
        isPreview: lesson.isPreview,
        bunnyVideoId: lesson.bunnyVideoId,
        videoStatus: lesson.videoStatus,
      })),
    })),
  );

  const [savedImageUrl, setSavedImageUrl] = useState(
    initialCourse?.imageUrl ?? "",
  );

  const [imageFile, setImageFile] = useState<File | null>(null);

  const [imagePreview, setImagePreview] = useState(
    initialCourse?.imageUrl ?? "",
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  function generateCourseCode() {
    const num = Math.floor(100 + Math.random() * 900);
    setCourseCode(`KBC-${num}`);
  }

  function handleImageChange(file: File | null) {
    if (imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setImageFile(file);

    const preview = file ? URL.createObjectURL(file) : savedImageUrl;

    setImagePreview(preview);

    if (file) setImageError("");
  }

  function removeImage() {
    if (imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setImageFile(null);
    setImagePreview("");
    setSavedImageUrl("");
    setImageError("");
  }

  function applyDescriptionFormat(prefix: string, suffix = "") {
    const el = descRef.current;

    if (!el) {
      setDescription((prev) => `${prev}${prefix}${suffix}`);
      return;
    }

    const start = el.selectionStart ?? description.length;
    const end = el.selectionEnd ?? description.length;

    const selected = description.slice(start, end) || "text";

    const next =
      description.slice(0, start) +
      prefix +
      selected +
      suffix +
      description.slice(end);

    setDescription(next);
  }

  function addLearningPoint() {
    setLearningPoints((prev) => [...prev, ""]);
  }

  function updateLearningPoint(index: number, value: string) {
    setLearningPoints((prev) =>
      prev.map((p, i) => (i === index ? value : p)),
    );
  }

  function removeLearningPoint(index: number) {
    setLearningPoints((prev) =>
      prev.length === 1 ? [""] : prev.filter((_, i) => i !== index),
    );
  }

  async function handleFinalSave(targetStatus: "DRAFT" | "PUBLISHED") {
    if (isSubmittingRef.current || saving) return;

    setError("");
    setImageError("");

    if (!imageFile && !savedImageUrl.trim()) {
      setImageError("Course image is required.");
      setError("Course image is required.");
      return;
    }

    if (!courseCode.trim() || !title.trim() || price === "") {
      setError("Please enter a course title, course code, and price.");
      return;
    }

    if (!duration.trim()) {
      setError("Please enter the course duration.");
      return;
    }

    const numericPrice = Number(price);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Please enter a valid price.");
      return;
    }

    const videoRuleError = validateMinimumCourseVideos(duration, modules);

    if (videoRuleError) {
      setError(videoRuleError);
      return;
    }

    if (targetStatus === "PUBLISHED") {
      if (modules.length === 0) {
        setError("Add at least one module before publishing.");
        return;
      }

      const hasLesson = modules.some((m) => m.lessons.length > 0);

      if (!hasLesson) {
        setError("Add at least one lesson before publishing.");
        return;
      }
    }

    isSubmittingRef.current = true;
    setSaving(true);

    try {
      let imageUrl = savedImageUrl;

      if (imageFile) {
        const formData = new FormData();
        formData.append("file", imageFile);

        const uploadResponse = await fetch(
          "/api/admin/courses/upload",
          {
            method: "POST",
            body: formData,
          },
        );

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(
            uploadData.error ||
              "Could not upload cover image. Please try again.",
          );
        }

        imageUrl = uploadData.imageUrl;
        setSavedImageUrl(imageUrl);
        setImageFile(null);
      }

      const payload = {
        courseCode: courseCode.trim(),
        title: title.trim(),
        description: description.trim(),
        duration: duration.trim(),
        price: numericPrice,
        imageUrl: imageUrl || null,
        learningPoints: learningPoints
          .map((p) => p.trim())
          .filter(Boolean),

        modules: modules.map((mod, modIndex) => ({
          ...(mod.id ? { id: mod.id } : {}),
          title: mod.title.trim() || `Module ${modIndex + 1}`,
          sortOrder: modIndex,

          lessons: mod.lessons.map((lesson, lessonIndex) => ({
            ...(lesson.id ? { id: lesson.id } : {}),
            title: lesson.title.trim(),
            description: lesson.description,
            sortOrder: lessonIndex,
            durationSeconds: lesson.durationSeconds,
            isPreview: lesson.isPreview,
            bunnyVideoId: lesson.bunnyVideoId,
            videoStatus: lesson.videoStatus,
          })),
        })),
      };

      const isEdit = mode === "edit" && initialCourse?.id;

      const endpoint = isEdit
        ? `/api/admin/courses/${initialCourse.id}`
        : "/api/admin/courses";

      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const savedCourse = await response.json();

      if (!response.ok) {
        const validationErrors = savedCourse.errors;

        if (
          Array.isArray(validationErrors) &&
          validationErrors.length > 0
        ) {
          throw new Error(validationErrors.join(" "));
        }

        throw new Error(
          savedCourse.message || "Unable to save course right now.",
        );
      }

      const savedCourseId = savedCourse.id || initialCourse?.id;
      const currentSavedStatus = savedCourse.status || "DRAFT";

      if (savedCourseId && targetStatus !== currentSavedStatus) {
        const statusRes = await fetch(
          `/api/admin/courses/${savedCourseId}/status`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              status: targetStatus,
            }),
          },
        );

        const statusData = await statusRes.json().catch(() => ({}));

        if (!statusRes.ok) {
          throw new Error(
            statusData.error || "Course saved, but publish status failed.",
          );
        }
      }

      setStatus(targetStatus);

      router.push(
        isEdit
          ? `/admin/courses/${savedCourseId}`
          : "/admin/courses",
      );

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving the course.",
      );
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  }

  const backHref =
    mode === "edit" && initialCourse
      ? `/admin/courses/${initialCourse.id}`
      : "/admin/courses";

  const totalLessons = modules.reduce(
    (total, mod) => total + mod.lessons.length,
    0,
  );

  return (
    <div className="w-full space-y-8 rounded-2xl bg-[#FAF5ED] px-4 py-6 pb-28 sm:px-6 lg:px-8">
      {/* HEADER */}

      <div className="flex flex-col gap-5">
        {/* BACK NAVIGATION */}

        <Link
          href="/admin/courses"
          className="group inline-flex w-fit items-center gap-2 rounded-xl border border-[#E7D8C0] bg-white/80 px-3.5 py-2.5 text-sm font-medium text-[#806743] shadow-sm transition hover:border-[#D6B66C] hover:bg-white hover:text-[#252720]"
        >
          <ArrowLeft
            size={16}
            className="transition-transform group-hover:-translate-x-1"
          />
          <span>Back to Courses</span>
        </Link>

        {/* TITLE */}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#252720] sm:text-4xl">
                {mode === "edit" ? "Edit Course" : "Create New Course"}
              </h1>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  status === "PUBLISHED"
                    ? "bg-[#E7F0E4] text-[#54744B]"
                    : "bg-[#F3EADB] text-[#947343]"
                }`}
              >
                {status === "PUBLISHED" ? "Published" : "Draft"}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#897D6C]">
              {mode === "edit"
                ? "Manage course details, lessons and learning content."
                : "Build a beautiful learning experience for your students."}
            </p>
          </div>
        </div>
      </div>

      {/* MAIN WORKSPACE */}

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* LEFT COLUMN */}

        <div className="space-y-8">
          {/* COURSE DETAILS */}

          <section className={`${card} overflow-hidden`}>
            <div className="border-b border-[#F0E5D5] px-6 py-5 sm:px-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBD5] text-lg text-[#A17A37]">
                  ✦
                </div>

                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#252720]">
                    Course Details
                  </h2>

                  <p className="mt-1 text-xs text-[#8D806E]">
                    Basic information about your course
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="grid grid-cols-1 gap-7 lg:grid-cols-[240px_minmax(0,1fr)]">
                {/* IMAGE */}

                <div className="space-y-4">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E5D6BF] bg-[#FAF5ED]">
                    {imagePreview ? (
                      <>
                        <img
                          src={imagePreview}
                          alt="Course cover"
                          className="h-full w-full object-cover"
                        />

                        <button
                          type="button"
                          onClick={removeImage}
                          aria-label="Remove image"
                          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-red-600"
                        >
                          ✕
                        </button>

                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-8">
                          <p className="text-sm font-medium text-white">
                            Course Cover
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center p-5 text-center">
                        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F1E4C9] text-3xl text-[#B18B46]">
                          ✧
                        </div>

                        <p className="text-sm font-semibold text-[#554936]">
                          Add a course cover
                        </p>

                        <p className="mt-2 text-xs leading-relaxed text-[#8D806E]">
                          Upload an image to make your course stand out.
                        </p>
                      </div>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#D6B66C] bg-[#FAF5ED] px-4 py-3 text-sm font-semibold text-[#7C6130] transition hover:bg-[#F2E6CE]">
                    <span>↑</span>

                    <span>
                      {imagePreview ? "Change Cover" : "Upload Cover Image"}
                    </span>

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        handleImageChange(e.target.files?.[0] ?? null)
                      }
                      className="hidden"
                    />
                  </label>

                  <p className="text-center text-[11px] text-[#9A8C79]">
                    JPG, PNG or WEBP · Maximum 5 MB
                  </p>

                  {imageError && (
                    <p className="text-xs font-medium text-red-600">
                      {imageError}
                    </p>
                  )}
                </div>

                {/* FIELDS */}

                <div className="space-y-7">
                  {/* TITLE */}

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-sm font-semibold text-[#514633]">
                        Course Title
                        <span className="ml-1 text-red-500">*</span>
                      </label>

                      <span className="text-xs text-[#A29582]">
                        {title.length}/100
                      </span>
                    </div>

                    <input
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Enter your course title"
                      className={input}
                    />
                  </div>

                  {/* CODE + CATEGORY */}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#514633]">
                        Course Code
                        <span className="ml-1 text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <input
                          value={courseCode}
                          onChange={(e) => setCourseCode(e.target.value)}
                          placeholder="KBC-001"
                          className={`${input} pr-16`}
                        />

                        <button
                          type="button"
                          onClick={generateCourseCode}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-[#F0E4C8] px-3 py-1.5 text-xs font-semibold text-[#80602C] transition hover:bg-[#E6D3A7]"
                        >
                          Auto
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#514633]">
                        Category
                      </label>

                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className={input}
                      >
                        <option value="Makeup">Makeup</option>
                        <option value="Hair">Hair Styling</option>
                        <option value="Nails">Nail Art</option>
                        <option value="Skincare">Skincare</option>
                        <option value="Beauty">Styling &amp; Draping</option>
                      </select>
                    </div>
                  </div>

                  {/* PRICE + DURATION */}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#514633]">
                        Course Price
                        <span className="ml-1 text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#8D806E]">
                          ₹
                        </span>

                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                          placeholder="2999"
                          className={`${input} pl-9`}
                        />
                      </div>
                    </div>

                    {/* DURATION */}

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#514633]">
                        Course Duration
                        <span className="ml-1 text-red-500">*</span>
                      </label>

                      <input
                        type="text"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        placeholder="e.g. 7 Days, 2 Weeks, 1 Month"
                        className={input}
                      />
                    </div>
                  </div>

                  {/* DESCRIPTION */}

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-sm font-semibold text-[#514633]">
                        Course Description
                      </label>

                      <span className="text-xs text-[#A29582]">
                        {description.length}/500
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-[#E5D6BF] bg-[#FCFAF6] focus-within:border-[#B8944E] focus-within:ring-2 focus-within:ring-[#B8944E]/10">
                      <div className="flex items-center gap-2 border-b border-[#E5D6BF] bg-[#F7F1E7] px-3 py-2">
                        <button
                          type="button"
                          title="Bold"
                          onClick={() =>
                            applyDescriptionFormat("**", "**")
                          }
                          className="rounded-lg px-3 py-1.5 font-serif font-bold text-[#514633] hover:bg-[#E9DDBF]"
                        >
                          B
                        </button>

                        <button
                          type="button"
                          title="Italic"
                          onClick={() =>
                            applyDescriptionFormat("*", "*")
                          }
                          className="rounded-lg px-3 py-1.5 font-serif italic text-[#514633] hover:bg-[#E9DDBF]"
                        >
                          I
                        </button>

                        <button
                          type="button"
                          title="Bullet"
                          onClick={() =>
                            applyDescriptionFormat("\n- ")
                          }
                          className="rounded-lg px-3 py-1.5 text-xs text-[#514633] hover:bg-[#E9DDBF]"
                        >
                          • List
                        </button>
                      </div>

                      <textarea
                        ref={descRef}
                        rows={4}
                        maxLength={500}
                        value={description}
                        onChange={(e) =>
                          setDescription(e.target.value)
                        }
                        placeholder="Describe what this course offers and what students can expect..."
                        className="w-full resize-y bg-transparent px-4 py-3 text-sm leading-relaxed text-[#27241F] outline-none placeholder:text-[#A69A87]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CURRICULUM */}

          <section className={`${card} overflow-hidden`}>
            <div className="border-b border-[#F0E5D5] px-6 py-5 sm:px-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBD5] text-lg text-[#A17A37]">
                    ▤
                  </div>

                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#252720]">
                      Course Curriculum
                    </h2>

                    <p className="mt-1 text-xs text-[#8D806E]">
                      Organize modules, lessons and video content
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-xl border border-[#E5D6BF] bg-[#FAF5ED] px-3 py-2 text-xs font-semibold text-[#78613D]">
                    {totalLessons} Lessons
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <DraftCurriculumEditor
                duration={duration}
                courseImageUrl={imagePreview || null}
                modules={modules}
                onChange={setModules}
              />
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR */}

        <aside className="space-y-6 xl:sticky xl:top-5">
          {/* LEARNING OUTCOMES */}

          <section className={`${card} p-6`}>
            <div className="mb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBD5] text-lg text-[#A17A37]">
                  ✧
                </div>

                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#252720]">
                    Learning Outcomes
                  </h2>

                  <p className="mt-1 text-xs text-[#8D806E]">
                    Skills students will gain
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {learningPoints.map((point, index) => (
                <div
                  key={index}
                  className="group flex items-start gap-3 rounded-xl border border-[#E5D6BF] bg-[#FCFAF6] p-3 transition focus-within:border-[#B8944E]"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8D8A8] text-xs font-bold text-[#725526]">
                    ✓
                  </span>

                  <input
                    value={point}
                    onChange={(e) =>
                      updateLearningPoint(index, e.target.value)
                    }
                    placeholder={`Outcome ${index + 1}`}
                    className="min-w-0 flex-1 bg-transparent py-1 text-sm text-[#27241F] outline-none placeholder:text-[#A69A87]"
                  />

                  {learningPoints.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove outcome ${index + 1}`}
                      onClick={() => removeLearningPoint(index)}
                      className="rounded-lg px-2 py-1 text-[#A29582] transition hover:bg-red-50 hover:text-red-600"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addLearningPoint}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6B66C] bg-[#FAF5ED] px-4 py-3 text-sm font-semibold text-[#80602C] transition hover:border-solid hover:bg-[#F3E8D2]"
            >
              <span className="text-lg">+</span>
              Add Learning Outcome
            </button>
          </section>

          {/* PUBLISH SETTINGS */}

          <section className={`${card} p-6`}>
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBD5] text-lg text-[#A17A37]">
                ◉
              </div>

              <div>
                <h2 className="font-serif text-xl font-semibold text-[#252720]">
                  Publishing
                </h2>

                <p className="mt-1 text-xs text-[#8D806E]">
                  Control course visibility
                </p>
              </div>
            </div>

            {/* VISIBILITY */}

            <div className="rounded-2xl border border-[#E5D6BF] bg-[#FCFAF6] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#252720]">
                    Course Visibility
                  </p>

                  <p className="mt-1 text-xs text-[#8D806E]">
                    {status === "PUBLISHED"
                      ? "Visible to public students"
                      : "Hidden from public students"}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={status === "PUBLISHED"}
                  onClick={() =>
                    setStatus((prev) =>
                      prev === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                    )
                  }
                  className="flex shrink-0 items-center gap-2"
                >
                  <span className="text-xs font-semibold text-[#78613D]">
                    {status === "PUBLISHED" ? "Live" : "Draft"}
                  </span>

                  <span
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                      status === "PUBLISHED"
                        ? "bg-[#B8944E]"
                        : "bg-[#DED3C0]"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        status === "PUBLISHED"
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {/* STATUS DESCRIPTION */}

            <div
              className={`mt-4 rounded-xl p-4 ${
                status === "PUBLISHED"
                  ? "bg-[#EDF3E9]"
                  : "bg-[#F5EFE3]"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-sm">
                  {status === "PUBLISHED" ? "✓" : "○"}
                </span>

                <div>
                  <p
                    className={`text-sm font-semibold ${
                      status === "PUBLISHED"
                        ? "text-[#54744B]"
                        : "text-[#947343]"
                    }`}
                  >
                    {status === "PUBLISHED"
                      ? "Ready for students"
                      : "Saved privately"}
                  </p>

                  <p className="mt-1 text-xs leading-relaxed text-[#7D7465]">
                    {status === "PUBLISHED"
                      ? "Publishing makes the course available on the public course page."
                      : "Draft courses remain hidden from public students until published."}
                  </p>
                </div>
              </div>
            </div>

            {/* DELETE */}

            {mode === "edit" && initialCourse && (
              <div className="mt-5 border-t border-[#F0E5D5] pt-5">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100"
                >
                  <span>⌫</span>
                  Delete Course
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* ERROR */}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
          <div className="flex items-start gap-3">
            <span>⚠</span>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* BOTTOM ACTION BAR */}

      <div className="sticky bottom-4 z-20">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E5D6BF] bg-white/95 p-4 shadow-[0_8px_35px_rgba(30,25,15,0.10)] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={saving}
            onClick={() => router.push(backHref)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#8A7960] transition hover:text-[#252720]"
          >
            <ArrowLeft size={16} />
            Cancel and go back
          </button>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinalSave("DRAFT")}
              className={outlineButton}
            >
              {saving
                ? "Saving..."
                : mode === "edit"
                  ? "Save Changes"
                  : "Save Draft"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinalSave("PUBLISHED")}
              className={goldButton}
            >
              {saving
                ? "Saving..."
                : mode === "edit"
                  ? "Update & Publish"
                  : "Publish Course"}
            </button>
          </div>
        </div>
      </div>

      {/* DELETE MODAL */}

      {showDeleteModal && initialCourse && (
        <DeleteCourseModal
          courseId={initialCourse.id}
          courseTitle={title || initialCourse.title}
          onClose={() => setShowDeleteModal(false)}
          onDeleted={() => {
            setShowDeleteModal(false);
            router.push("/admin/courses");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
