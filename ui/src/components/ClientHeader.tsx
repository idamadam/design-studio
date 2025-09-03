"use client";

import { useAuth, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import MasqueradeDropdown from "./MasqueradeDropdown";
import { useUserUsage } from "../hooks/useUserUsage";

export default function ClientHeader() {
  const { userId } = useAuth();
  const { usage } = useUserUsage();
  
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center">
            <a href={userId ? "/studio" : "/"} className="text-xl font-semibold text-gray-900">
              Design Studio
            </a>
          </div>
          <div className="flex items-center space-x-4">
            {userId ? (
              <>
                {usage && (
                  <div className="text-sm text-gray-600">
                    Today: ${usage.totalSpentToday.toFixed(2)} | Month: ${usage.totalSpentMonth.toFixed(2)}
                  </div>
                )}
                <MasqueradeDropdown />
                <UserButton />
              </>
            ) : (
              <>
                <SignInButton mode="modal">
                  <button className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                    Sign Up
                  </button>
                </SignUpButton>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}