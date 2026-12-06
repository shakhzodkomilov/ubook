import type { Metadata, Viewport } from "next";
import { Geist_Mono, Onest } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

import "./globals.css";
import { Providers } from "./providers";

// Onest for all text: a warm grotesk with Latin and Cyrillic. Geist Mono for
// figures in columns, where Onest has no tabular numerals.
const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#120e0c" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "ubook Dashboard",
    template: "%s · ubook Dashboard",
  },
  description: "ubook dashboard",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${onest.variable} ${geistMono.variable} h-full antialiased`}
      // The head script sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
