"use client";

import { ChevronsUpDown, LogOut, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";

import { cn } from "@/lib/utils";

const ITEM =
  "relative flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[15px] outline-none select-none data-[highlighted]:bg-secondary data-[disabled]:opacity-40";

/**
 * The account button at the foot of the sidebar. It opens a short menu:
 * a link to all settings and signing out. Language and theme live on the
 * settings page.
 */
export function AccountMenu({
  compact = false,
  className,
}: {
  /** The sidebar is collapsed: show the avatar only. */
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("settings");
  const router = useRouter();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={t("open")}
        className={cn(
          "group flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-secondary data-[state=open]:bg-secondary",
          compact && "lg:justify-center lg:px-0",
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
        >
          BK
        </span>
        <span
          className={cn(
            "flex min-w-0 flex-1 flex-col leading-tight max-lg:hidden",
            compact && "lg:hidden",
          )}
        >
          <span className="truncate font-medium">Bahor Kitchen</span>
          <span className="text-sm text-muted-foreground">{t("role")}</span>
        </span>
        <ChevronsUpDown
          data-anim="bob"
          aria-hidden="true"
          className={cn(
            "size-4 text-muted-foreground max-lg:hidden",
            compact && "lg:hidden",
          )}
          strokeWidth={1.8}
        />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="enter-pop z-50 w-72 origin-(--radix-dropdown-menu-content-transform-origin) rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-sheet ring-1 ring-border"
        >
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground"
            >
              BK
            </span>
            <div className="min-w-0">
              <div className="truncate font-semibold">Bahor Kitchen</div>
              <div className="text-sm text-muted-foreground">{t("role")}</div>
            </div>
          </div>
          <DropdownMenu.Separator className="mx-1 mb-1 h-px bg-border" />

          <DropdownMenu.Item asChild className={ITEM}>
            <Link href="/dashboard/settings">
              <Settings
                data-anim="spin"
                aria-hidden="true"
                className="size-4"
                strokeWidth={1.7}
              />
              <span className="flex-1">{t("all")}</span>
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="mx-1 my-1 h-px bg-border" />
          <DropdownMenu.Item
            onSelect={() => router.push("/login")}
            className={cn(
              ITEM,
              "text-destructive data-[highlighted]:bg-destructive/10",
            )}
          >
            <LogOut
              data-anim="nudge-right"
              aria-hidden="true"
              className="size-4"
              strokeWidth={1.8}
            />
            {t("signOut")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
