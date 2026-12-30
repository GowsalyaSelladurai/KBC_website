
"use client";

import { useState } from "react";
import {
  Bell,
  Search,
  UserCircle,
  ChevronDown,
  Settings,
  LogOut,
} from "lucide-react";

export default function AdminHeader() {
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#393d36] bg-[#171a18] text-[#f5f3e8]">
      <div className="flex min-h-20 items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">

        {/* Left Section */}
        <div className="min-w-0 flex-1 pl-12 sm:pl-12 lg:pl-0">
          <h1 className="truncate font-serif text-sm font-semibold tracking-wide text-[#EFE8A8] sm:text-lg lg:text-xl">
            KBC SALOON ACADEMY
          </h1>

          <p className="mt-1 hidden text-xs text-[#aaa995] sm:block">
            Admin Control Panel
          </p>
        </div>

        {/* Right Section */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">

          {/* Search */}
          <div className="hidden items-center gap-2 rounded-lg border border-[#393d36] bg-[#222522] px-3 py-2 lg:flex">
            <Search size={17} className="text-[#aaa995]" />
            <input
              type="text"
              placeholder="Search..."
              aria-label="Search"
              className="w-36 bg-transparent text-sm text-[#f5f3e8] outline-none placeholder:text-[#aaa995] xl:w-48"
            />
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfile(false);
              }}
              className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#393d36] bg-[#222522] text-[#EFE8A8] transition hover:bg-[#30352e]"
              aria-label="Notifications"
              aria-expanded={showNotifications}
            >
              <Bell size={19} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#b9d69b]" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 z-50 w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border border-[#393d36] bg-[#1b1e1c] p-4 shadow-xl">
                <h3 className="mb-3 font-semibold text-[#EFE8A8]">
                  Notifications
                </h3>
                <p className="text-sm text-[#aaa995]">
                  You are all caught up!
                </p>
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowProfile(!showProfile);
                setShowNotifications(false);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-[#393d36] bg-[#222522] px-2 py-2 transition hover:bg-[#30352e] sm:gap-2 sm:px-3"
              aria-label="Admin profile"
              aria-expanded={showProfile}
            >
              <UserCircle size={24} className="shrink-0 text-[#EFE8A8]" />

              <div className="hidden text-left sm:block">
                <p className="text-sm font-medium text-[#f5f3e8]">
                  Admin
                </p>
                <p className="text-xs text-[#aaa995]">
                  Administrator
                </p>
              </div>

              <ChevronDown size={15} className="hidden text-[#aaa995] sm:block" />
            </button>

            {showProfile && (
              <div className="absolute right-0 top-14 z-50 w-52 overflow-hidden rounded-xl border border-[#393d36] bg-[#1b1e1c] shadow-xl">
                <div className="border-b border-[#393d36] p-3">
                  <p className="text-sm font-semibold text-[#EFE8A8]">
                    Admin Account
                  </p>
                  <p className="text-xs text-[#aaa995]">
                    KBC Saloon Academy
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    window.location.href = "/admin/settings";
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm text-[#f5f3e8] transition hover:bg-[#30352e]"
                >
                  <Settings size={16} className="text-[#EFE8A8]" />
                  Settings
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    window.location.href = "/";
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm text-[#e6a39a] transition hover:bg-[#30352e]"
                >
                  <LogOut size={16} />
                  Back to Website
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
