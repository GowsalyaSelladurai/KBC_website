
"use client";

import { Trophy, Medal, Crown, Star } from "lucide-react";

export type LeaderboardStudent = {
  id: string;
  name: string;
  points: number;
  coursesCompleted: number;
  lessonsCompleted: number;
};

type StudentLeaderboardProps = {
  students?: LeaderboardStudent[];
  currentStudentId?: string;
};

export default function StudentLeaderboard({
  students = [],
  currentStudentId,
}: StudentLeaderboardProps) {
  const rankedStudents = [...students].sort(
    (a, b) => b.points - a.points
  );

  const currentRank =
    rankedStudents.findIndex((student) => student.id === currentStudentId) + 1;

  const topThree = rankedStudents.slice(0, 3);
  const remainingStudents = rankedStudents.slice(3);

  return (
    <div className="space-y-7 text-[#F5F0E7]">
      <div>
        <div className="mb-2 flex items-center gap-3">
          <div className="rounded-xl bg-[#C9A45C]/15 p-3">
            <Trophy className="text-[#D8B56B]" size={25} />
          </div>
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#E8D8B5]">
              Student Leaderboard
            </h1>
            <p className="mt-1 text-sm text-white/50">
              Celebrate your learning progress and achievements.
            </p>
          </div>
        </div>
      </div>

      {rankedStudents.length === 0 ? (
        <div className="rounded-3xl border border-[#C9A45C]/20 bg-[#171918] px-6 py-16 text-center">
          <Trophy className="mx-auto mb-4 text-[#C9A45C]" size={48} />
          <h2 className="font-serif text-xl text-[#E8D8B5]">
            The leaderboard is getting ready!
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/45">
            Student rankings will appear here when learning activity and points
            are available.
          </p>
        </div>
      ) : (
        <>
          {/* Current student rank */}
          {currentStudentId && (
            <div className="rounded-2xl border border-[#C9A45C]/30 bg-gradient-to-r from-[#C9A45C]/15 to-[#171918] p-5">
              <p className="text-xs font-semibold tracking-widest text-[#C9A45C]">
                YOUR CURRENT POSITION
              </p>
              <div className="mt-2 flex items-center justify-between gap-4">
                <div>
                  <p className="font-serif text-3xl font-bold text-[#F0D89E]">
                    {currentRank > 0 ? `#${currentRank}` : "Not ranked"}
                  </p>
                  <p className="mt-1 text-sm text-white/50">
                    Keep learning and earning points!
                  </p>
                </div>
                <Trophy size={36} className="text-[#C9A45C]" />
              </div>
            </div>
          )}

          {/* Top three */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {topThree.map((student, index) => {
              const isFirst = index === 0;
              const Icon = isFirst ? Crown : Medal;

              return (
                <div
                  key={student.id}
                  className={`rounded-2xl border p-6 text-center ${
                    isFirst
                      ? "border-[#C9A45C]/50 bg-gradient-to-b from-[#C9A45C]/20 to-[#171918]"
                      : "border-white/10 bg-[#171918]"
                  }`}
                >
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#C9A45C]/40 bg-[#C9A45C]/10">
                    <Icon
                      size={28}
                      className="text-[#D8B56B]"
                    />
                  </div>

                  <p className="text-xs tracking-widest text-[#C9A45C]">
                    RANK #{index + 1}
                  </p>

                  <h3 className="mt-2 truncate font-serif text-xl font-semibold text-[#E8D8B5]">
                    {student.name}
                  </h3>

                  <p className="mt-3 text-2xl font-bold text-white">
                    {student.points.toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs text-white/40">POINTS</p>

                  <div className="mt-4 flex justify-center gap-4 text-xs text-white/50">
                    <span>{student.coursesCompleted} courses</span>
                    <span>{student.lessonsCompleted} lessons</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Remaining rankings */}
          {remainingStudents.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-[#C9A45C]/20 bg-[#171918]">
              <div className="border-b border-white/10 px-5 py-4">
                <h2 className="font-serif text-xl text-[#E8D8B5]">
                  All Rankings
                </h2>
              </div>

              <div className="divide-y divide-white/5">
                {remainingStudents.map((student, index) => {
                  const rank = index + 4;
                  const isCurrent = student.id === currentStudentId;

                  return (
                    <div
                      key={student.id}
                      className={`flex items-center justify-between gap-4 px-5 py-4 ${
                        isCurrent ? "bg-[#C9A45C]/10" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <span className="w-8 shrink-0 text-center font-semibold text-[#C9A45C]">
                          #{rank}
                        </span>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#E8D8B5]">
                            {student.name}
                            {isCurrent && (
                              <span className="ml-2 text-xs text-[#C9A45C]">
                                You
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-xs text-white/40">
                            {student.coursesCompleted} courses ·{" "}
                            {student.lessonsCompleted} lessons
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-bold text-[#D8B56B]">
                          {student.points.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] text-white/40">POINTS</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-[#C9A45C]/15 bg-[#C9A45C]/5 p-4">
        <Star className="mt-0.5 shrink-0 text-[#C9A45C]" size={18} />
        <p className="text-xs leading-5 text-white/50">
          Rankings should be calculated from verified course progress,
          completed lessons, and other academy-approved learning activities.
        </p>
      </div>
    </div>
  );
}
