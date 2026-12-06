import type { Metadata } from "next";

import { BrandPanel } from "@/components/auth/brand-panel";
import { GazeProvider } from "@/components/auth/gaze";
import { LoginForm } from "@/components/auth/login-form";
import { LoginSplash } from "@/components/auth/login-splash";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <GazeProvider>
      <LoginSplash />
      <ThemeToggle className="fixed top-3 right-3 z-40 sm:top-6 sm:right-6" />
      <main className="flex flex-1 items-center justify-center p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-8">
        <div className="grid w-full max-w-5xl animate-in rounded-[20px] bg-card p-2.5 shadow-sheet duration-300 fade-in slide-in-from-bottom-2 lg:min-h-[620px] lg:grid-cols-[1.1fr_1fr]">
          <BrandPanel />
          <div className="flex min-w-0 items-center justify-center px-4 py-10 sm:px-10 lg:py-14">
            <div className="w-full max-w-sm">
              <LoginForm />
            </div>
          </div>
        </div>
      </main>
    </GazeProvider>
  );
}
