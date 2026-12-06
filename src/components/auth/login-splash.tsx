// Startup splash, as in the login design: a full-screen ink board where one
// dot pops in, splits into two eyes that look around and blink, then the
// splash fades to reveal the page. CSS only, so it plays before hydration.
// Decorative: hidden from assistive technology, never blocks a click, and
// skipped entirely for people who prefer reduced motion.
export function LoginSplash() {
  return (
    <div
      data-slot="splash"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 hidden place-items-center bg-brand motion-safe:grid motion-safe:animate-splash-out"
    >
      <div className="flex gap-4 motion-safe:animate-splash-look">
        <span className="size-7 rounded-full bg-brand-foreground motion-safe:animate-splash-eye-left" />
        <span className="size-7 rounded-full bg-brand-foreground motion-safe:animate-splash-eye-right" />
      </div>
    </div>
  );
}
