import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { VenueSetup } from "@/components/venue/venue-setup";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("venue.setup");
  return { title: t("title") };
}

export default function Page() {
  return <VenueSetup />;
}
