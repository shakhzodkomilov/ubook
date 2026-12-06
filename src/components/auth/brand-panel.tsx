import { LoginCharacters } from "./login-characters";

// The illustrated side of the login card. Hidden on small screens so the
// form fits without scrolling.
export function BrandPanel() {
  return (
    <div className="relative hidden min-w-0 flex-col justify-between gap-8 overflow-hidden rounded-[10px] bg-muted bg-[radial-gradient(90%_120%_at_0%_30%,var(--card),transparent_62%)] p-10 lg:flex xl:p-12">
      <div className="flex flex-1 items-center justify-center">
        <LoginCharacters />
      </div>

      <div className="flex max-w-sm flex-col gap-2">
        <p className="text-3xl leading-[1.05] font-semibold tracking-display text-pretty">
          Run a calmer service.
        </p>
        <p className="text-muted-foreground">
          Floor, bookings and guest reviews, in one place.
        </p>
      </div>
    </div>
  );
}
