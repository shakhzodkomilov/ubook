"use client";

import { LayoutTemplate, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";

import { SAMPLE_PLAN } from "@/lib/venue/sample";
import {
  parseVenue,
  readVenueRaw,
  saveVenue,
  subscribeVenue,
} from "@/lib/venue/storage";

import { VenueBuilder } from "./venue-builder";

/** The server can't see this browser's storage: wait for the client. */
const PENDING = null;

/**
 * Opens the editor on the venue saved in this browser. With none saved yet,
 * offers the setup wizard, or the sample layout to look around first.
 */
export function VenuePage() {
  const t = useTranslations("venue");
  const raw = useSyncExternalStore(subscribeVenue, readVenueRaw, () => PENDING);
  const saved = useMemo(
    () => (raw === PENDING ? null : parseVenue(raw)),
    [raw],
  );

  if (raw === PENDING) {
    return (
      <main id="main" className="grid min-h-dvh place-items-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </main>
    );
  }

  if (!saved) {
    return (
      <main id="main" className="grid min-h-dvh place-items-center px-6 py-12">
        <div className="enter-fade flex max-w-md flex-col items-start gap-5">
          <span className="grid size-14 place-items-center rounded-2xl bg-muted">
            <LayoutTemplate
              aria-hidden="true"
              className="size-7"
              strokeWidth={1.5}
            />
          </span>
          <div>
            <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em]">
              {t("empty.title")}
            </h1>
            <p className="mt-2 text-muted-foreground">{t("empty.body")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/venue/setup"
              className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-primary px-5 font-medium text-primary-foreground shadow-press transition-transform hover:-translate-y-px active:scale-[.98]"
            >
              <Sparkles
                data-anim="spin"
                aria-hidden="true"
                className="size-4"
                strokeWidth={1.8}
              />
              {t("empty.start")}
            </Link>
            <button
              type="button"
              onClick={() =>
                saveVenue({
                  name: "Bahor Kitchen",
                  plan: SAMPLE_PLAN,
                  published: SAMPLE_PLAN,
                })
              }
              className="inline-flex h-11 items-center rounded-[10px] border border-border bg-card px-4 font-medium transition-colors hover:border-foreground"
            >
              {t("empty.sample")}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return <VenueBuilder initial={saved} />;
}
