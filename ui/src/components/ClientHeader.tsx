"use client";

import { useAuth, SignInButton, UserButton } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import MasqueradeDropdown from "./MasqueradeDropdown";
import { useUserUsage } from "../hooks/useUserUsage";

export default function ClientHeader() {
  const { userId } = useAuth();
  const { usage } = useUserUsage();
  const pathname = usePathname();

  if (pathname?.startsWith('/prototype/')) {
    return null;
  }

  return (
    <header className="border-b border-neutral-100 bg-white/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="mx-auto px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center">
            <a href={userId ? "/studio" : "/"} className="text-lg font-semibold text-neutral-900 tracking-tight">
              Design Studio
            </a>
          </div>
          <div className="flex items-center space-x-6">
            {userId ? (
              <>
                {usage && (
                  <div className="text-sm text-neutral-500 font-medium">
                    Today: ${usage.totalSpentToday.toFixed(2)} · Month: ${usage.totalSpentMonth.toFixed(2)}
                  </div>
                )}
                <MasqueradeDropdown />
                <UserButton />
              </>
            ) : (
              <SignInButton mode="modal">
                <button className="px-4 py-2 text-sm font-medium text-neutral-700 hover:text-neutral-900 transition-colors">
                  Sign In
                </button>
              </SignInButton>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}