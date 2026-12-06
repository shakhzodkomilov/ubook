"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { useGaze } from "./gaze";

type Point = { x: number; y: number };
type Target = Point | null | "away";

// How far a face (`data-look` on its group) and a pupil inside it move toward
// what the characters look at, in SVG units. Pupils add to their face's move.
const FACE_REACH = 5;
const PUPIL_REACH = 3;
// Distance in screen pixels at which a face or pupil reaches its full offset.
const FULL_REACH_DISTANCE = 160;
// Fallback advance of one character in the email field, for when the text
// cannot be measured (no canvas).
const EMAIL_CHAR_WIDTH = 8.5;
// The characters start entering as the startup splash begins to fade
// (78% of its 1.7 s, see LoginSplash), so they arrive while it clears.
const ENTRANCE_START = 1330;

/**
 * Moves every `[data-look]` element in `svg` toward `target`: back to center
 * when null, hard left (away from the form) when "away".
 */
function aim(svg: SVGSVGElement, target: Target) {
  for (const part of svg.querySelectorAll<SVGElement>("[data-look]")) {
    const reach = Number(part.dataset.look);
    let dx = 0;
    let dy = 0;
    if (target === "away") {
      dx = -reach;
      dy = -reach / 4;
    } else if (target) {
      const rect = part.getBoundingClientRect();
      const vx = target.x - (rect.left + rect.width / 2);
      const vy = target.y - (rect.top + rect.height / 2);
      const distance = Math.hypot(vx, vy) || 1;
      const scaled = Math.min(distance / FULL_REACH_DISTANCE, 1) * reach;
      dx = (vx / distance) * scaled;
      dy = (vy / distance) * scaled;
    }
    part.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}

let measureContext: CanvasRenderingContext2D | null | undefined;

/** Width in pixels of the text typed into `input`, in the field's own font. */
function typedWidth(input: HTMLInputElement, length: number) {
  measureContext ??= (() => {
    try {
      return document.createElement("canvas").getContext("2d");
    } catch {
      return null;
    }
  })();
  if (!measureContext) return length * EMAIL_CHAR_WIDTH;
  measureContext.font = getComputedStyle(input).font;
  return measureContext.measureText(input.value.slice(0, length)).width;
}

/** The point the characters look at while `field` has focus. */
function fieldTarget(
  field: "email" | "password",
  emailLength: number,
): Point | null {
  const input = document.getElementById(field);
  if (!(input instanceof HTMLInputElement)) return null;
  const rect = input.getBoundingClientRect();
  const padding = parseFloat(getComputedStyle(input).paddingLeft) || 0;
  const x =
    field === "email"
      ? rect.left +
        Math.min(padding + typedWidth(input, emailLength), rect.width)
      : rect.left + rect.width / 2;
  return { x, y: rect.top + rect.height / 2 };
}

function Eye({
  cx,
  cy,
  sclera = true,
}: {
  cx: number;
  cy: number;
  sclera?: boolean;
}) {
  return (
    // Each character sets --blink-delay so they do not all blink at once.
    <g
      data-slot="eye"
      style={{ animationDelay: "var(--blink-delay, 0ms)" }}
      className="origin-center [transform-box:fill-box] motion-safe:animate-blink"
    >
      {sclera && <circle cx={cx} cy={cy} r={9} className="fill-sclera" />}
      <circle
        data-slot="pupil"
        data-look={PUPIL_REACH}
        cx={cx}
        cy={cy}
        r={sclera ? 4.5 : 5}
        className="fill-face transition-transform duration-150 ease-out"
      />
    </g>
  );
}

/** A mouth, nose or beak that swaps shape while the characters are sad. */
function Feature({ happy, sad }: { happy: ReactNode; sad: ReactNode }) {
  return (
    <>
      <g data-slot="feature" className="group-data-[sad=true]:hidden">
        {happy}
      </g>
      <g
        data-slot="feature-sad"
        className="hidden group-data-[sad=true]:inline"
      >
        {sad}
      </g>
    </>
  );
}

const line = {
  className: "fill-none stroke-face",
  strokeWidth: 5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/**
 * One character. The outer group plays the entrance; the inner group leans
 * toward the form while the user types; the face follows the gaze.
 */
function Character({
  name,
  entrance,
  delay,
  blinkDelay,
  body,
  face,
}: {
  name: string;
  entrance: "rise" | "drop";
  delay: number;
  blinkDelay: number;
  body: ReactNode;
  face: ReactNode;
}) {
  return (
    <g
      data-slot="character"
      data-character={name}
      style={{ animationDelay: `${ENTRANCE_START + delay}ms` }}
      className={`origin-bottom [transform-box:fill-box] ${
        entrance === "rise"
          ? "motion-safe:animate-enter-rise"
          : "motion-safe:animate-enter-drop"
      }`}
    >
      <g className="origin-bottom transition-transform duration-500 ease-out [transform-box:fill-box] group-data-[lean=true]:-skew-x-6">
        {body}
        <g
          data-slot="face"
          data-look={FACE_REACH}
          style={{ ["--blink-delay" as string]: `${blinkDelay}ms` }}
          className="transition-transform duration-200 ease-out"
        >
          {face}
        </g>
      </g>
    </g>
  );
}

/**
 * Four flat characters. Their faces follow the pointer and the typing in the
 * email field, look away to the left while the password is visible, lean
 * toward the form while a field has focus and turn sad after a failed sign-in.
 * Decorative only: hidden from assistive technology.
 */
export function LoginCharacters() {
  const { gaze } = useGaze();
  const { focus, emailLength, passwordVisible, sad } = gaze;
  const svgRef = useRef<SVGSVGElement>(null);
  const groundId = useId();

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    if (passwordVisible) {
      aim(svg, "away");
      return;
    }
    if (focus) {
      aim(svg, fieldTarget(focus, emailLength));
      return;
    }

    aim(svg, null);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    function onPointerMove(event: PointerEvent) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        aim(svg!, { x: event.clientX, y: event.clientY }),
      );
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [focus, emailLength, passwordVisible]);

  return (
    <div className="w-full">
      <svg
        ref={svgRef}
        data-slot="illustration"
        data-away={passwordVisible}
        data-lean={focus !== null && !passwordVisible}
        data-sad={sad}
        aria-hidden="true"
        viewBox="0 0 400 320"
        className="group mx-auto w-full max-w-md overflow-visible"
      >
        {/* Characters rise from behind the ground line, so clip below it. */}
        <clipPath id={groundId}>
          <rect x={-200} y={-600} width={800} height={900} />
        </clipPath>

        <g clipPath={`url(#${groundId})`}>
          <Character
            name="arch"
            entrance="rise"
            delay={0}
            blinkDelay={0}
            body={
              <path
                d="M70 300V115a55 55 0 0 1 110 0v185Z"
                className="fill-arch"
              />
            }
            face={
              <>
                <Eye cx={108} cy={118} />
                <Eye cx={142} cy={118} />
                <Feature
                  happy={<path d="M125 132v14" {...line} />}
                  sad={<path d="M115 146q10-9 20 0" {...line} />}
                />
              </>
            }
          />

          <Character
            name="block"
            entrance="drop"
            delay={90}
            blinkDelay={1300}
            body={
              <rect
                x={170}
                y={130}
                width={92}
                height={170}
                rx={6}
                className="fill-ink"
              />
            }
            face={
              <>
                <Eye cx={200} cy={168} />
                <Eye cx={232} cy={168} />
              </>
            }
          />

          <Character
            name="capsule"
            entrance="rise"
            delay={160}
            blinkDelay={2600}
            body={
              <path
                d="M245 300V190a40 40 0 0 1 80 0v110Z"
                className="fill-periwinkle"
              />
            }
            face={
              <>
                <Eye cx={286} cy={196} sclera={false} />
                <Feature
                  happy={
                    // The beak reaches past the body, so it lightens on a dark panel.
                    <path
                      d="M298 214h44"
                      {...line}
                      className="fill-none stroke-face dark:stroke-sclera"
                    />
                  }
                  sad={
                    <path d="M298 216q5.5-6 11 0t11 0t11 0t11 0" {...line} />
                  }
                />
              </>
            }
          />

          <Character
            name="dome"
            entrance="rise"
            delay={230}
            blinkDelay={3700}
            body={
              <path d="M25 300a105 95 0 0 1 210 0Z" className="fill-sage" />
            }
            face={
              <>
                <Eye cx={108} cy={250} sclera={false} />
                <Eye cx={150} cy={250} sclera={false} />
                <Feature
                  happy={
                    <path
                      d="M118 264h22a11 11 0 0 1-22 0Z"
                      className="fill-face"
                    />
                  }
                  sad={<path d="M118 277q11-10 22 0" {...line} />}
                />
              </>
            }
          />
        </g>
      </svg>
    </div>
  );
}
