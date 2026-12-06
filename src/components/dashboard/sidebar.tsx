"use client";

import { ChartColumn, ChevronsLeft, ChevronsRight, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";
import { readUi, readUiServer, setNavMin, subscribeUi } from "@/lib/ui-store";

import { AccountMenu } from "./account-menu";

const LINKS = [
  { href: "/dashboard", key: "overview", Icon: ChartColumn, anim: "grow" },
  { href: "/dashboard/venue", key: "venue", Icon: Layers, anim: "bob" },
] as const;

/** Visually hidden while the rail is collapsed, still read by screen readers. */
const LABEL = "lg:group-data-[min=true]/side:sr-only";

/** Scrolled this far (px) in one direction before the phone bar reacts. */
const SCROLL_SLACK = 8;

/**
 * Below 1024 px the top bar slides away while the page scrolls down and comes
 * back on the first scroll up, so small screens get the room. Never while
 * the bar holds focus or its menu is open.
 */
function useHideOnScroll() {
  const ref = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 1023.98px)");
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const bar = ref.current;
      const delta = y - last;
      if (!phone.matches || !bar || y <= bar.offsetHeight) {
        setHidden(false);
        last = y;
        return;
      }
      if (Math.abs(delta) < SCROLL_SLACK) return;
      const busy =
        bar.contains(document.activeElement) ||
        !!bar.querySelector('[data-state="open"]');
      setHidden(delta > 0 && !busy);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return { ref, hidden };
}

/**
 * Main navigation. A rail on the left from 1024 px that collapses to icons;
 * a bar across the top on smaller screens. Settings live behind the account
 * button at its end.
 */
export function Sidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { navMin, focus } = useSyncExternalStore(
    subscribeUi,
    readUi,
    readUiServer,
  );
  const min = navMin || focus;
  const bar = useHideOnScroll();

  return (
    <aside
      ref={bar.ref}
      data-min={min}
      data-hidden={bar.hidden}
      className="group/side sticky top-0 z-30 flex w-full items-center gap-2 border-b border-border bg-background px-3 py-2 transition-[width,translate] duration-200 ease-out motion-reduce:transition-none max-lg:data-[hidden=true]:not-focus-within:-translate-y-full sm:gap-3 lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:items-stretch lg:gap-6 lg:border-r lg:border-b-0 lg:px-3 lg:py-5 lg:data-[min=true]:w-[72px]"
    >
      <div className="flex h-10 items-center gap-2.5 px-2 max-[359px]:hidden lg:group-data-[min=true]/side:justify-center lg:group-data-[min=true]/side:px-0">
        <span
          aria-hidden="true"
          className="size-7 shrink-0 rounded-lg bg-primary lg:group-data-[min=true]/side:hidden"
        />
        <span
          className={cn(
            "flex-1 text-lg font-semibold tracking-[-0.02em] max-sm:sr-only",
            LABEL,
          )}
        >
          ubook
        </span>
        <button
          type="button"
          aria-label={min ? t("expand") : t("collapse")}
          title={min ? t("expand") : t("collapse")}
          aria-expanded={!min}
          onClick={() => {
            if (focus) return;
            setNavMin(!navMin);
          }}
          disabled={focus}
          className="hidden size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40 lg:grid"
        >
          {min ? (
            <ChevronsRight
              data-anim="nudge-right"
              aria-hidden="true"
              className="size-[18px]"
              strokeWidth={1.7}
            />
          ) : (
            <ChevronsLeft
              data-anim="nudge-left"
              aria-hidden="true"
              className="size-[18px]"
              strokeWidth={1.7}
            />
          )}
        </button>
      </div>

      <nav
        aria-label={t("main")}
        className="flex flex-1 gap-1 lg:flex-none lg:flex-col"
      >
        {LINKS.map(({ href, key, Icon, anim }) => {
          const current = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              title={t(key)}
              aria-current={current ? "page" : undefined}
              className="flex h-10 items-center gap-2.5 rounded-lg px-2.5 font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-press sm:px-3 lg:group-data-[min=true]/side:justify-center lg:group-data-[min=true]/side:px-0"
            >
              <Icon
                data-anim={anim}
                aria-hidden="true"
                className="size-[18px] shrink-0"
                strokeWidth={1.7}
              />
              <span className={LABEL}>{t(key)}</span>
            </Link>
          );
        })}
      </nav>

      <div className="lg:mt-auto lg:border-t lg:border-border lg:pt-3">
        <AccountMenu compact={min} />
      </div>
    </aside>
  );
}
