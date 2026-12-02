export default function StudentDashboardLoading() {
  return (
    <main className="relative flex min-h-screen overflow-x-hidden bg-[radial-gradient(ellipse_at_10%_5%,rgba(239,232,168,0.55),transparent_32%),radial-gradient(ellipse_at_90%_80%,rgba(201,164,92,0.22),transparent_35%),linear-gradient(135deg,#FFFCF5_0%,#F8EFDF_48%,#EADBC4_100%)] text-[#33291D]">
      <section className="relative min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-[1540px] animate-pulse space-y-8">
          <div className="h-32 rounded-[30px] border border-[#D4B77E]/60 bg-white/60" />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-40 rounded-[26px] border border-[#D4B77E]/50 bg-white/60"
              />
            ))}
          </div>

          <div className="space-y-4">
            <div className="h-7 w-48 rounded-lg bg-[#E6D8BF]/70" />
            <div className="flex gap-5 overflow-hidden">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-80 w-[320px] shrink-0 rounded-[28px] border border-[#D8C49C]/60 bg-white/70"
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
