"use client";

import {
  ChevronDown,
  SlidersHorizontal,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import {
  readChoice,
  setChoice,
  subscribe,
} from "@/components/theme/theme-store";
import { setLocale } from "@/i18n/actions";
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { THEME_CHOICES, type ThemeChoice } from "@/lib/theme";
import { cn } from "@/lib/utils";

/*
 * Settings, until accounts live on a server: the profile, alerts and formats
 * are kept in this browser, and the team is sample data the page says is.
 */

const STORAGE_KEY = "ubook.settings";

type Prefs = {
  name: string;
  phone: string;
  email: string;
  notes: Record<NoteKey, boolean>;
  formats: Record<FormatKey, string>;
};
type NoteKey = "booking" | "cancel" | "noshow" | "daily";
type FormatKey = "money" | "time" | "date" | "week";
type Role = "manager" | "host" | "waiter";
type Member = {
  name: string;
  email: string;
  role: Role;
  you?: boolean;
  invited?: boolean;
};

const DEFAULTS: Prefs = {
  name: "Malika Yusupova",
  phone: "+998 90 123 45 67",
  email: "malika@bahorkitchen.uz",
  notes: { booking: true, cancel: true, noshow: true, daily: false },
  formats: { money: "short", time: "24", date: "dmy", week: "mon" },
};
const TEAM: Member[] = [
  {
    name: "Malika Yusupova",
    email: "malika@bahorkitchen.uz",
    role: "manager",
    you: true,
  },
  { name: "Sardor Mirzaev", email: "sardor@bahorkitchen.uz", role: "manager" },
  { name: "Nilufar Akhmedova", email: "nilufar@bahorkitchen.uz", role: "host" },
  { name: "Jasur Bakirov", email: "jasur@bahorkitchen.uz", role: "waiter" },
  {
    name: "Kamola Rashidova",
    email: "kamola@bahorkitchen.uz",
    role: "waiter",
    invited: true,
  },
];
const NOTES: NoteKey[] = ["booking", "cancel", "noshow", "daily"];
const FORMATS: {
  key: FormatKey;
  options: { value: string; label: string; example: string }[];
}[] = [
  {
    key: "money",
    options: [
      { value: "short", label: "short", example: "820.3 mln so'm" },
      { value: "full", label: "full", example: "820 300 000 so'm" },
    ],
  },
  {
    key: "time",
    options: [
      { value: "24", label: "h24", example: "19:30" },
      { value: "12", label: "h12", example: "7:30 PM" },
    ],
  },
  {
    key: "date",
    options: [
      { value: "dmy", label: "dayFirst", example: "03.12.2026" },
      { value: "mdy", label: "monthFirst", example: "12/03/2026" },
    ],
  },
  {
    key: "week",
    options: [
      { value: "mon", label: "monday", example: "Mon … Sun" },
      { value: "sun", label: "sunday", example: "Sun … Sat" },
    ],
  },
];
const SECTIONS: { key: "account" | "team" | "prefs"; Icon: LucideIcon }[] = [
  { key: "account", Icon: User },
  { key: "team", Icon: Users },
  { key: "prefs", Icon: SlidersHorizontal },
];
const THEME_SWATCH: Record<ThemeChoice, [string, string]> = {
  system: ["#f8f4f1", "#1b1614"],
  light: ["#f8f4f1", "#fdfbf8"],
  dark: ["#120e0c", "#1b1614"],
};

const CARD =
  "enter-fade flex flex-col gap-5 rounded-2xl bg-card p-4 shadow-[0_1px_2px_color-mix(in_oklab,var(--shade)_18%,transparent),inset_0_0_0_1px_var(--color-border)] sm:p-6";
const H2 = "text-lg font-semibold";
const SUB = "mt-1 text-muted-foreground";
const FIELD = "flex min-w-0 flex-col gap-1.5 text-sm font-medium";
const INPUT =
  "h-11 w-full min-w-0 rounded-[10px] border border-input bg-card px-3 text-base font-normal transition-colors hover:border-foreground";
const SEG =
  "grid w-full auto-cols-fr grid-flow-col gap-0.5 rounded-[10px] bg-secondary p-1 sm:inline-flex sm:w-auto";
const SEG_BUTTON =
  "min-h-9 rounded-[7px] px-2 py-1 leading-tight font-medium text-muted-foreground sm:px-3.5 sm:whitespace-nowrap transition-colors hover:text-foreground aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-press aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-press";
const PRIMARY =
  "inline-flex h-11 items-center justify-center rounded-[10px] bg-primary px-[18px] font-medium whitespace-nowrap text-primary-foreground shadow-press transition-transform hover:-translate-y-px active:scale-[.98]";
const GHOST =
  "inline-flex h-11 items-center rounded-[10px] border border-border bg-card px-4 font-medium whitespace-nowrap transition-colors hover:border-foreground";
const ROW =
  "flex items-center gap-4 border-t border-border py-4 first:border-t-0 first:pt-0";

/**
 * A role picker. The browser's own arrow sits against the border, so it is
 * hidden and drawn here with room on both sides.
 */
function RoleSelect({
  className,
  wrapClassName,
  ...props
}: ComponentProps<"select"> & { wrapClassName?: string }) {
  const t = useTranslations("settings.page");
  return (
    <span className={cn("relative flex", wrapClassName)}>
      <select
        {...props}
        className={cn(
          INPUT,
          "cursor-pointer appearance-none pr-10 disabled:cursor-default disabled:opacity-60",
          className,
        )}
      >
        {(["manager", "host", "waiter"] as const).map((r) => (
          <option key={r} value={r}>
            {t(`roles.${r}`)}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        strokeWidth={1.8}
      />
    </span>
  );
}

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const value = JSON.parse(raw) as Partial<Prefs>;
    return {
      ...DEFAULTS,
      ...value,
      notes: { ...DEFAULTS.notes, ...value.notes },
      formats: { ...DEFAULTS.formats, ...value.formats },
    };
  } catch {
    return DEFAULTS;
  }
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function SettingsPage() {
  const t = useTranslations("settings.page");
  const tTheme = useTranslations("theme");
  const locale = useLocale();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const theme = useSyncExternalStore(subscribe, readChoice, () => "system");

  const [section, setSection] =
    useState<(typeof SECTIONS)[number]["key"]>("account");
  const [saved, setSaved] = useState<Prefs>(DEFAULTS);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [passOpen, setPassOpen] = useState(false);
  const [team, setTeam] = useState(TEAM);
  const [invite, setInvite] = useState({ email: "", role: "host" as Role });
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Stored settings exist only in the browser: read them after the first paint.
  useEffect(() => {
    const stored = loadPrefs();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable after hydration
    setSaved(stored);
    setPrefs(stored);
    return () => clearTimeout(timer.current);
  }, []);

  const flash = (text: string) => {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2600);
  };
  const dirty = JSON.stringify(prefs) !== JSON.stringify(saved);
  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Kept for this visit only.
    }
    setSaved(prefs);
    flash(t("saved"));
  };

  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-4 pt-6 pb-32 text-[15px] sm:px-8"
    >
      <header>
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em]">
          {t("title")}
        </h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav
          aria-label={t("sections")}
          className="-mx-4 flex [scrollbar-width:none] gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:sticky lg:top-6 lg:flex-col"
        >
          {SECTIONS.map(({ key, Icon }) => (
            <button
              key={key}
              type="button"
              aria-current={section === key}
              onClick={() => setSection(key)}
              className="flex min-h-11 shrink-0 items-center gap-3 rounded-[10px] px-3 py-2 text-left font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground aria-[current=true]:bg-card aria-[current=true]:text-foreground aria-[current=true]:shadow-press lg:min-h-12 lg:w-full lg:whitespace-normal"
            >
              <Icon
                data-anim="bob"
                aria-hidden="true"
                className="size-[18px] shrink-0"
                strokeWidth={1.7}
              />
              <span className="flex flex-col leading-snug">
                {t(key)}
                <span className="text-[13px] font-normal text-muted-foreground max-lg:hidden">
                  {key === "team"
                    ? t("teamMeta", { count: team.length })
                    : t(`${key}Meta`)}
                </span>
              </span>
            </button>
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-4">
          {section === "account" && (
            <>
              <section aria-labelledby="s-profile" className={CARD}>
                <div>
                  <h2 id="s-profile" className={H2}>
                    {t("profile")}
                  </h2>
                  <p className={SUB}>{t("profileBody")}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="grid size-16 shrink-0 place-items-center rounded-full bg-primary text-[22px] font-semibold text-primary-foreground"
                  >
                    {initials(prefs.name || "?")}
                  </span>
                  <span className="text-lg font-medium">{prefs.name}</span>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-4">
                  <label className={FIELD}>
                    {t("fullName")}
                    <input
                      className={INPUT}
                      value={prefs.name}
                      autoComplete="name"
                      onChange={(e) =>
                        setPrefs({ ...prefs, name: e.target.value })
                      }
                    />
                  </label>
                  <label className={FIELD}>
                    {t("phone")}
                    <input
                      className={cn(INPUT, "font-mono")}
                      type="tel"
                      value={prefs.phone}
                      autoComplete="tel"
                      onChange={(e) =>
                        setPrefs({ ...prefs, phone: e.target.value })
                      }
                    />
                  </label>
                  <label className={cn(FIELD, "col-span-full")}>
                    {t("email")}
                    <input
                      className={INPUT}
                      type="email"
                      value={prefs.email}
                      autoComplete="email"
                      onChange={(e) =>
                        setPrefs({ ...prefs, email: e.target.value })
                      }
                    />
                  </label>
                </div>
              </section>

              <section
                aria-labelledby="s-pass"
                className={CARD}
                style={{ animationDelay: "40ms" }}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-[1_1_240px]">
                    <h2 id="s-pass" className={H2}>
                      {t("password")}
                    </h2>
                    <p className={SUB}>{t("passwordBody")}</p>
                  </div>
                  {!passOpen && (
                    <button
                      type="button"
                      className={GHOST}
                      onClick={() => setPassOpen(true)}
                    >
                      {t("changePassword")}
                    </button>
                  )}
                </div>
                {passOpen && (
                  <form
                    className="enter-fade grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setPassOpen(false);
                    }}
                  >
                    <label className={cn(FIELD, "col-span-full")}>
                      {t("currentPassword")}
                      <input
                        className={INPUT}
                        type="password"
                        autoComplete="current-password"
                      />
                    </label>
                    <label className={FIELD}>
                      {t("newPassword")}
                      <input
                        className={INPUT}
                        type="password"
                        minLength={8}
                        autoComplete="new-password"
                      />
                      <span className="text-[13px] font-normal text-muted-foreground">
                        {t("newHint")}
                      </span>
                    </label>
                    <label className={FIELD}>
                      {t("repeatPassword")}
                      <input
                        className={INPUT}
                        type="password"
                        minLength={8}
                        autoComplete="new-password"
                      />
                    </label>
                    <div className="col-span-full flex gap-2">
                      <button type="submit" className={PRIMARY}>
                        {t("updatePassword")}
                      </button>
                      <button
                        type="button"
                        className={GHOST}
                        onClick={() => setPassOpen(false)}
                      >
                        {t("cancel")}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </>
          )}

          {section === "team" && (
            <>
              <section aria-labelledby="s-invite" className={CARD}>
                <div>
                  <h2 id="s-invite" className={H2}>
                    {t("invite")}
                  </h2>
                  <p className={SUB}>{t("inviteBody")}</p>
                </div>
                <form
                  noValidate
                  className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto]"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const email = invite.email.trim();
                    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
                      flash(t("inviteBad"));
                      return;
                    }
                    setTeam([
                      ...team,
                      {
                        name: email.split("@")[0],
                        email,
                        role: invite.role,
                        invited: true,
                      },
                    ]);
                    setInvite({ ...invite, email: "" });
                    flash(t("invited", { email }));
                  }}
                >
                  <label className={FIELD}>
                    {t("email")}
                    <input
                      className={INPUT}
                      type="email"
                      value={invite.email}
                      autoComplete="off"
                      onChange={(e) =>
                        setInvite({ ...invite, email: e.target.value })
                      }
                    />
                  </label>
                  <label className={FIELD}>
                    {t("role")}
                    <RoleSelect
                      value={invite.role}
                      onChange={(e) =>
                        setInvite({ ...invite, role: e.target.value as Role })
                      }
                    />
                  </label>
                  <button type="submit" className={PRIMARY}>
                    {t("sendInvite")}
                  </button>
                </form>
              </section>

              <section
                aria-labelledby="s-team"
                className={CARD}
                style={{ animationDelay: "40ms" }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h2 id="s-team" className={H2}>
                    {t("teamTitle")}
                  </h2>
                  <span className="text-sm text-muted-foreground">
                    {t("sample")}
                  </span>
                </div>
                <ul>
                  {team.map((member, i) => (
                    <li
                      key={member.email}
                      className="grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[40px_minmax(0,1fr)_auto]"
                    >
                      <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold"
                      >
                        {initials(member.name)}
                      </span>
                      <span className="flex min-w-0 flex-col leading-snug">
                        <span className="font-medium">
                          {member.name} {member.you && t("you")}
                        </span>
                        <span className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
                          {member.email}
                        </span>
                      </span>
                      <span className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-2 sm:col-start-auto sm:flex-nowrap">
                        {member.invited && (
                          <span className="text-sm text-muted-foreground">
                            {t("invitedStatus")}
                          </span>
                        )}
                        <RoleSelect
                          aria-label={t("roleFor", { name: member.name })}
                          value={member.role}
                          disabled={member.you}
                          onChange={(e) => {
                            const role = e.target.value as Role;
                            setTeam(
                              team.map((m, j) =>
                                j === i ? { ...m, role } : m,
                              ),
                            );
                            flash(
                              t("roleChanged", {
                                name: member.name,
                                role: t(`roles.${role}`),
                              }),
                            );
                          }}
                          className="h-10"
                          wrapClassName="min-w-36 flex-1 sm:w-40 sm:flex-none"
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section
                aria-labelledby="s-roles"
                className={CARD}
                style={{ animationDelay: "80ms" }}
              >
                <h2 id="s-roles" className={H2}>
                  {t("rolesTitle")}
                </h2>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
                  {(["manager", "host", "waiter"] as const).map((r) => (
                    <div
                      key={r}
                      className="flex flex-col items-start gap-2.5 rounded-xl bg-muted p-4"
                    >
                      <span className="inline-flex h-7 items-center rounded-full bg-card px-2.5 text-[13px] font-medium">
                        {t(`roles.${r}`)}
                      </span>
                      <p className="text-sm">{t(`roleText.${r}`)}</p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {section === "prefs" && (
            <>
              <section aria-labelledby="s-look" className={CARD}>
                <div>
                  <h2 id="s-look" className={H2}>
                    {t("look")}
                  </h2>
                  <p className={SUB}>{t("lookBody")}</p>
                </div>
                <div
                  role="radiogroup"
                  aria-label={t("look")}
                  className="flex flex-col gap-2"
                >
                  <div className={cn(SEG, "self-start")}>
                    {LOCALES.map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        lang={value}
                        aria-checked={locale === value}
                        onClick={() => {
                          if (value === locale) return;
                          startTransition(async () => {
                            await setLocale(value);
                            router.refresh();
                          });
                        }}
                        className={SEG_BUTTON}
                      >
                        {LOCALE_NAMES[value]}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  role="radiogroup"
                  aria-label={tTheme("label")}
                  className="flex flex-col gap-2"
                >
                  <span className="text-sm font-medium">{tTheme("label")}</span>
                  <div className="grid grid-cols-[repeat(3,minmax(0,132px))] gap-3">
                    {THEME_CHOICES.map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={theme === value}
                        onClick={() => setChoice(value)}
                        className="flex flex-col gap-2.5 rounded-[14px] border border-border bg-card p-2.5 text-left font-medium transition-[border-color,box-shadow] hover:border-input aria-checked:border-foreground aria-checked:shadow-[inset_0_0_0_1px_var(--color-foreground)]"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-16 overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_var(--color-border)]"
                        >
                          <span
                            className="flex-1"
                            style={{ background: THEME_SWATCH[value][0] }}
                          />
                          <span
                            className="flex-1"
                            style={{ background: THEME_SWATCH[value][1] }}
                          />
                        </span>
                        {tTheme(value)}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section
                aria-labelledby="s-notes"
                className={cn(CARD, "gap-1")}
                style={{ animationDelay: "40ms" }}
              >
                <div className="pb-3">
                  <h2 id="s-notes" className={H2}>
                    {t("notifications")}
                  </h2>
                  <p className={SUB}>
                    {t("notificationsBody", { email: prefs.email })}
                  </p>
                </div>
                {NOTES.map((key) => (
                  <div key={key} className={ROW}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span id={`note-${key}`} className="font-medium">
                        {t(`notes.${key}.label`)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {t(`notes.${key}.meta`)}
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={prefs.notes[key]}
                      aria-labelledby={`note-${key}`}
                      onClick={() =>
                        setPrefs({
                          ...prefs,
                          notes: { ...prefs.notes, [key]: !prefs.notes[key] },
                        })
                      }
                      className="relative h-[26px] w-11 shrink-0 rounded-full bg-input transition-colors duration-200 after:absolute after:top-[3px] after:left-[3px] after:size-5 after:rounded-full after:bg-white after:shadow-[0_1px_2px_rgba(0,0,0,.25)] after:transition-transform after:duration-200 aria-checked:bg-foreground aria-checked:after:translate-x-[18px] aria-checked:after:bg-background"
                    />
                  </div>
                ))}
              </section>

              <section
                aria-labelledby="s-formats"
                className={cn(CARD, "gap-1")}
                style={{ animationDelay: "80ms" }}
              >
                <div className="pb-3">
                  <h2 id="s-formats" className={H2}>
                    {t("formats")}
                  </h2>
                  <p className={SUB}>{t("formatsBody")}</p>
                </div>
                {FORMATS.map(({ key, options }) => (
                  <div key={key} className={cn(ROW, "flex-wrap")}>
                    <span className="flex min-w-0 flex-[1_1_200px] flex-col">
                      <span className="font-medium">{t(key)}</span>
                      <span className="font-mono text-sm text-muted-foreground">
                        {
                          options.find((o) => o.value === prefs.formats[key])
                            ?.example
                        }
                      </span>
                    </span>
                    <div role="group" aria-label={t(key)} className={SEG}>
                      {options.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          aria-pressed={prefs.formats[key] === o.value}
                          onClick={() =>
                            setPrefs({
                              ...prefs,
                              formats: { ...prefs.formats, [key]: o.value },
                            })
                          }
                          className={SEG_BUTTON}
                        >
                          {t(o.label)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            </>
          )}
        </div>
      </div>

      {dirty && (
        <div className="enter-fade fixed inset-x-4 bottom-4 z-40 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-foreground py-2.5 pr-2.5 pl-[18px] text-background shadow-lift sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2">
          <span className="w-full font-medium sm:mr-auto sm:w-auto">
            {t("unsaved")}
          </span>
          <button
            type="button"
            onClick={() => setPrefs(saved)}
            className="h-9 flex-1 rounded-[10px] border border-background/35 px-3.5 font-medium sm:flex-none"
          >
            {t("discard")}
          </button>
          <button
            type="button"
            onClick={save}
            className="h-9 flex-1 rounded-[10px] bg-background px-3.5 font-medium text-foreground sm:flex-none"
          >
            {t("save")}
          </button>
        </div>
      )}
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-none fixed left-1/2 z-40 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-[14px] bg-foreground px-[18px] py-3 text-center font-medium [overflow-wrap:anywhere] text-background shadow-lift transition-[opacity,translate] duration-200",
          dirty ? "bottom-32 sm:bottom-24" : "bottom-4 sm:bottom-6",
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        )}
      >
        {toast}
      </div>
    </main>
  );
}
