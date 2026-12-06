import { getTranslations } from "next-intl/server";

import { Sidebar } from "@/components/dashboard/sidebar";

/** The manager's dashboard: navigation on the left (a top bar on small screens) beside the page. */
export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations("nav");
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground lg:flex-row">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("skip")}
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
