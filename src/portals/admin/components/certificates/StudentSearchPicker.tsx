"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Search, User } from "lucide-react";
import {
  searchAdminStudents,
  type AdminStudentOption,
} from "@/portals/admin/services/certificates/adminCertificateClient";

type StudentSearchPickerProps = {
  selectedStudent: AdminStudentOption | null;
  onSelect: (student: AdminStudentOption) => void;
};

export default function StudentSearchPicker({
  selectedStudent,
  onSelect,
}: StudentSearchPickerProps) {
  const [query, setQuery] = useState("");
  const [students, setStudents] = useState<AdminStudentOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await searchAdminStudents(query);
        if (active) setStudents(list);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to search students.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
        Select Existing Student <span className="text-rose-600">*</span>
      </label>

      {selectedStudent && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C5A052] bg-[#FAF5ED] px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#171714] text-[#C5A052]">
              <User className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#171714]">
                {selectedStudent.name}
              </p>
              <p className="truncate text-[11px] text-[#6B6255]">
                {selectedStudent.email}
                {selectedStudent.phone ? ` · ${selectedStudent.phone}` : ""}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
            <Check className="h-3 w-3" /> Selected
          </span>
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A742B]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search student by name, email, or phone..."
          className="w-full rounded-xl border border-[#DFD2BE] bg-white py-2.5 pl-9 pr-9 text-sm text-[#171714] placeholder:text-[#9A8E7D] focus:border-[#C5A052] focus:outline-none"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#9A742B]" />
        )}
      </div>

      {error && (
        <p className="text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}

      <div className="max-h-40 overflow-y-auto rounded-xl border border-[#EFE6D8] bg-[#FFFCF8] divide-y divide-[#F3ECE0]">
        {!loading && students.length === 0 ? (
          <p className="px-3.5 py-3 text-xs text-[#7D7364]">
            No matching students found.
          </p>
        ) : (
          students.map((student) => {
            const isSelected = selectedStudent?.id === student.id;
            return (
              <button
                key={student.id}
                type="button"
                onClick={() => onSelect(student)}
                className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-xs transition ${
                  isSelected
                    ? "bg-[#EFE4CE]/70 font-semibold text-[#171714]"
                    : "hover:bg-[#FAF5ED]"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#171714]">
                    {student.name}
                  </p>
                  <p className="truncate text-[11px] text-[#7D7364]">
                    {student.email}
                    {student.phone ? ` · ${student.phone}` : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    student.status === "ACTIVE" || student.status === "active"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-stone-100 text-stone-600"
                  }`}
                >
                  ID #{student.id}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
