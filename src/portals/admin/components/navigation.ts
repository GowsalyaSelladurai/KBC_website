import {
  Award,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  GraduationCap,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Radio,
  Receipt,
  Scissors,
  Settings,
  ShieldCheck,
  UserRoundCog,
  Users,
  Video,
  Wallet,
} from "lucide-react";

// ==========================================
// ADMIN SIDEBAR NAVIGATION DATA
// (moved verbatim from Navbar.tsx so the Admin Portal no longer imports
//  from the Visitor Portal)
// ==========================================

export const navigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Students", href: "/admin/students", icon: Users },
      { label: "Enrollment Requests", href: "/admin/enrollments", icon: Receipt },
      { label: "Courses & Programs", href: "/admin/courses", icon: GraduationCap },
      { label: "Live Classes", href: "/admin/live", icon: Radio },
      { label: "Video Library", href: "/admin/videos", icon: Video },
      { label: "Appointments", href: "/admin/appointments", icon: CalendarDays },
      { label: "Salon Services", href: "/admin/salon-services", icon: Scissors },
    ],
  },

  {
    title: "BUSINESS MANAGEMENT",
    items: [
      {
        label: "Revenue & Income",
        href: "/admin/revenue",
        icon: Wallet,
      },
      {
        label: "Expenses & Payments",
        href: "/admin/expenses-payments",
        icon: Receipt,
      },
      {
        label: "Staff & Instructors",
        href: "/admin/staff",
        icon: UserRoundCog,
      },
      {
        label: "Inventory & Products",
        href: "/admin/inventory",
        icon: Package,
      },
      {
        label: "Customers",
        href: "/admin/customers",
        icon: Users,
      },
      {
        label: "Reports & Analytics",
        href: "/admin/reports",
        icon: ChartNoAxesCombined,
      },
    ],
  },

  {
    title: "SYSTEM MANAGEMENT",
    items: [
      {
        label: "Notifications",
        href: "/admin/notifications",
        icon: Bell,
      },
      {
        label: "Security & Devices",
        href: "/admin/security",
        icon: ShieldCheck,
      },
      {
        label: "Certificates & Documents",
        href: "/admin/documents",
        icon: Award,
      },
      {
        label: "Enquiries & Leads",
        href: "/admin/enquiries",
        icon: MessageSquareText,
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
      },
    ],
  },
];
