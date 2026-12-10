
import Link from "next/link";

export default function Footer() {
  return (
    <>
      {/* SMALL GOLDEN GAP ABOVE FOOTER */}
      <div className="relative h-4 bg-[#090908]">
        <div className="absolute left-1/2 top-1/2 h-px w-24 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-transparent via-[#C9A45C] to-transparent shadow-[0_0_10px_rgba(201,164,92,0.5)]" />
      </div>

      {/* FOOTER */}
      <footer className="mt-0 border-t border-line py-8 text-sm text-mute">
        <div className="wrap flex flex-wrap justify-between gap-3">
          <span>
            © 2026 KBC Saloon Academy (Kavyas Beauty Centre)
          </span>

          <Link href="/admin" className="hover:text-gold">
            Admin portal
          </Link>
        </div>
      </footer>
    </>
  );
}
