import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { VenuePage } from "@/components/venue/venue-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("venue");
  return { title: t("title") };
}

export default function Page() {
  return <VenuePage />;
}
