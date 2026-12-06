"use client";

import { CameraControls, Grid, Line } from "@react-three/drei";
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type CameraControlsImpl from "camera-controls";

import { FLOORS } from "@/lib/venue/catalog";
import { reach } from "@/lib/venue/layout";
import type {
  FloorMaterial,
  TableItem,
  VenueItem,
  Zone,
} from "@/lib/venue/types";
import { cn } from "@/lib/utils";

import { Furniture } from "./furniture";

export type CameraCommand =
  | {
      kind: "turnLeft" | "turnRight" | "zoomIn" | "zoomOut" | "fit";
      n: number;
    }
  /** Fly to a point on the floor, in room metres from the back-left corner. */
  | { kind: "focus"; x: number; y: number; n: number };

export type VenueSceneProps = {
  zone: Zone;
  view: "3d" | "top";
  grid: boolean;
  selectedId: number | null;
  command: CameraCommand | null;
  label: string;
  /** Space is held: a left drag pans the camera instead of moving items. */
  hand: boolean;
  onSelect: (id: number | null) => void;
  /** Double-click: fly to an item, or with null fit the whole room. */
  onFocus: (id: number | null) => void;
  onDragStart: () => void;
  onDrag: (id: number, x: number, y: number) => void;
  onDragEnd: () => void;
};

const DEG = Math.PI / 180;
/** Sideways view shift (px) treated as a jump rather than a step. */
const JUMP = 48;
const POLAR_3D = 52 * DEG;
const AZIMUTH_START = -28 * DEG;

/** Reads theme colours from CSS so the scene follows light and dark mode. */
function useThemeColors() {
  const read = () => {
    const style = getComputedStyle(document.documentElement);
    const get = (name: string) =>
      style.getPropertyValue(name).trim() || "#000000";
    return {
      ink: get("--foreground"),
      card: get("--card"),
    };
  };
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setColors(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);
  return colors;
}

/** A tiling texture for one square metre of floor. */
function useFloorTexture(
  material: FloorMaterial,
  width: number,
  length: number,
) {
  const texture = useMemo(() => {
    const { base, line, pattern } = FLOORS[material];
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = line;
    if (pattern === "planks") {
      // Five 20 cm boards per metre, with staggered joints.
      for (let row = 0; row < 5; row++) {
        const y = (row * size) / 5;
        ctx.fillRect(0, y, size, 2);
        const joint = ((row * 3) % 5) * (size / 5);
        ctx.fillRect(joint, y, 2, size / 5);
      }
    } else if (pattern === "checker") {
      const cell = size / 2;
      ctx.fillRect(cell, 0, cell, cell);
      ctx.fillRect(0, cell, cell, cell);
    } else {
      let seed = 7;
      for (let i = 0; i < 900; i++) {
        seed = (seed * 9301 + 49297) % 233280;
        const x = (seed / 233280) * size;
        seed = (seed * 9301 + 49297) % 233280;
        const y = (seed / 233280) * size;
        ctx.globalAlpha = 0.35 + (i % 5) * 0.12;
        ctx.fillRect(x, y, 2 + (i % 3), 2 + (i % 2));
      }
      ctx.globalAlpha = 1;
    }
    const result = new THREE.CanvasTexture(canvas);
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 4;
    result.repeat.set(width, length);
    return result;
  }, [material, width, length]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Walls drop to a low curb on the sides facing the camera, so the room stays visible. */
function Walls({ zone }: { zone: Zone }) {
  const { width: W, length: L, wallHeight: H, wallColor } = zone;
  const t = 0.12;
  const walls = useMemo(
    () => [
      {
        normal: new THREE.Vector3(0, 0, -1),
        size: [W + 2 * t, t] as const,
        at: [0, -L / 2 - t / 2] as const,
      },
      {
        normal: new THREE.Vector3(0, 0, 1),
        size: [W + 2 * t, t] as const,
        at: [0, L / 2 + t / 2] as const,
      },
      {
        normal: new THREE.Vector3(-1, 0, 0),
        size: [t, L] as const,
        at: [-W / 2 - t / 2, 0] as const,
      },
      {
        normal: new THREE.Vector3(1, 0, 0),
        size: [t, L] as const,
        at: [W / 2 + t / 2, 0] as const,
      },
    ],
    [W, L],
  );
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const toCamera = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }) => {
    toCamera.set(camera.position.x, 0, camera.position.z);
    const overhead =
      camera.position.y / Math.max(0.001, camera.position.length()) > 0.97;
    walls.forEach((wall, i) => {
      const mesh = refs.current[i];
      if (!mesh) return;
      const facing =
        !overhead && toCamera.dot(wall.normal) > 0.15 * toCamera.length();
      const height = facing ? Math.min(H, 0.12) : H;
      mesh.scale.y = height / H;
      mesh.position.y = height / 2;
    });
  });

  if (H <= 0) return null;
  return (
    <>
      {walls.map((wall, i) => (
        <mesh
          key={i}
          ref={(mesh) => {
            refs.current[i] = mesh;
          }}
          position={[wall.at[0], H / 2, wall.at[1]]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[wall.size[0], H, wall.size[1]]} />
          <meshStandardMaterial color={wallColor} roughness={0.9} />
        </mesh>
      ))}
    </>
  );
}

function outline(
  halfX: number,
  halfZ: number,
  round: boolean,
): [number, number, number][] {
  if (round) {
    return Array.from({ length: 65 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2;
      return [Math.cos(a) * halfX, 0.012, Math.sin(a) * halfZ];
    });
  }
  return [
    [-halfX, 0.012, -halfZ],
    [halfX, 0.012, -halfZ],
    [halfX, 0.012, halfZ],
    [-halfX, 0.012, halfZ],
    [-halfX, 0.012, -halfZ],
  ];
}

function ItemNode({
  item,
  zone,
  selected,
  colors,
  onSelect,
  onDragStart,
  onDrag,
  onDragEnd,
  hand,
  onDoubleClick,
}: {
  item: VenueItem;
  zone: Zone;
  selected: boolean;
  colors: ReturnType<typeof useThemeColors>;
  hand: boolean;
  onDoubleClick: () => void;
} & Pick<
  VenueSceneProps,
  "onSelect" | "onDragStart" | "onDrag" | "onDragEnd"
>) {
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const floor = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    [],
  );
  const hit = useMemo(() => new THREE.Vector3(), []);

  // A point under the pointer, in room metres from the back-left corner.
  const toRoom = (ray: THREE.Ray) => {
    if (!ray.intersectPlane(floor, hit)) return null;
    return { x: hit.x + zone.width / 2, y: hit.z + zone.length / 2 };
  };

  const handlers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      // With Space held the drag belongs to the camera.
      if (e.button !== 0 || hand) return;
      e.stopPropagation();
      onSelect(item.id);
      const p = toRoom(e.ray);
      if (!p) return;
      (e.target as unknown as Element).setPointerCapture(e.pointerId);
      grab.current = { dx: item.x - p.x, dy: item.y - p.y };
      onDragStart();
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!grab.current) return;
      e.stopPropagation();
      const p = toRoom(e.ray);
      if (p) onDrag(item.id, p.x + grab.current.dx, p.y + grab.current.dy);
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (!grab.current) return;
      e.stopPropagation();
      (e.target as unknown as Element).releasePointerCapture(e.pointerId);
      grab.current = null;
      onDragEnd();
    },
    onDoubleClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onDoubleClick();
    },
  };

  const isTable = item.kind === "table";
  const round = isTable && item.shape === "round";
  const halfX = item.w / 2 + reach(item);
  const halfZ = round ? halfX : item.d / 2 + reach(item);

  return (
    <group
      position={[item.x - zone.width / 2, 0, item.y - zone.length / 2]}
      rotation={[0, -item.rot * DEG, 0]}
      {...handlers}
    >
      <Furniture item={item} ceiling={zone.wallHeight} />

      {selected && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
            {round ? (
              <circleGeometry args={[halfX, 64]} />
            ) : (
              <planeGeometry args={[halfX * 2, halfZ * 2]} />
            )}
            <meshBasicMaterial
              color={colors.ink}
              transparent
              opacity={0.1}
              depthWrite={false}
            />
          </mesh>
          <Line
            points={outline(halfX, halfZ, round)}
            color={colors.ink}
            lineWidth={2.5}
            dashed
            dashSize={0.15}
            gapSize={0.1}
          />
        </>
      )}
    </group>
  );
}

/**
 * Keeps the table number chips, plain DOM over the canvas, above their
 * tables: each frame projects a point 1.3 m over every table to the screen.
 */
function LabelProjector({
  zone,
  container,
}: {
  zone: Zone;
  container: RefObject<HTMLDivElement | null>;
}) {
  const point = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const root = container.current;
    if (!root) return;
    for (const item of zone.items) {
      if (item.kind !== "table") continue;
      const el = root.querySelector<HTMLElement>(`[data-label="${item.id}"]`);
      if (!el) continue;
      point
        .set(item.x - zone.width / 2, 1.3, item.y - zone.length / 2)
        .project(camera);
      const hidden = point.z > 1;
      el.style.visibility = hidden ? "hidden" : "visible";
      const x = ((point.x + 1) / 2) * size.width;
      const y = ((1 - point.y) / 2) * size.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  });
  return null;
}

function CameraRig({
  hand,
  zone,
  view,
  command,
  enabled,
}: {
  zone: Zone;
  view: "3d" | "top";
  command: CameraCommand | null;
  enabled: boolean;
  hand: boolean;
}) {
  const controls = useRef<CameraControls>(null);
  const distance = Math.max(zone.width, zone.length) * 1.35 + 3;

  const fit = (smooth: boolean) => {
    const c = controls.current;
    if (!c) return;
    const polar = view === "top" ? 0.0001 : POLAR_3D;
    const azimuth = view === "top" ? 0 : AZIMUTH_START;
    const position = new THREE.Vector3().setFromSphericalCoords(
      distance,
      polar,
      azimuth,
    );
    void c.setLookAt(position.x, position.y, position.z, 0, 0, 0, smooth);
  };

  // Re-frame when the room or the view changes.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.minPolarAngle = 0;
    c.maxPolarAngle = view === "top" ? 0.0001 : 80 * DEG;
    fit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone.id, zone.width, zone.length, view]);

  useEffect(() => {
    const c = controls.current;
    if (!c || !command) return;
    if (command.kind === "turnLeft") void c.rotate(-45 * DEG, 0, true);
    if (command.kind === "turnRight") void c.rotate(45 * DEG, 0, true);
    if (command.kind === "zoomIn") void c.dolly(distance * 0.18, true);
    if (command.kind === "zoomOut") void c.dolly(-distance * 0.18, true);
    if (command.kind === "fit") fit(true);
    if (command.kind === "focus") {
      void c.moveTo(
        command.x - zone.width / 2,
        0,
        command.y - zone.length / 2,
        true,
      );
      void c.dollyTo(Math.max(4, distance * 0.45), true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  // When a side panel opens or closes the view changes width. Tell the
  // renderer in the same frame (the built-in measure lags a few frames), keep
  // the room where it was on screen, draw at once, then glide back to centre.
  const gl = useThree((s) => s.gl);
  const setSize = useThree((s) => s.setSize);
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const box = gl.domElement.parentElement;
    if (!box) return;
    let before = box.getBoundingClientRect();
    const observer = new ResizeObserver(() => {
      const now = box.getBoundingClientRect();
      if (now.width === before.width && now.left === before.left) return;
      setSize(now.width, now.height, now.top, now.left);
      const c = controls.current;
      const shift = now.left + now.width / 2 - (before.left + before.width / 2);
      before = now;
      if (!c || !(c.camera instanceof THREE.PerspectiveCamera)) return;
      // A sudden jump (a panel removed at once) is held still and eased
      // back; the small steps of an animated drawer need no help.
      if (Math.abs(shift) >= JUMP && now.height > 0) {
        const metresPerPixel =
          (2 * c.distance * Math.tan((c.camera.fov * DEG) / 2)) / now.height;
        void c.setFocalOffset(shift * metresPerPixel, 0, 0, false);
        void c.setFocalOffset(0, 0, 0, true);
      }
      advance(performance.now());
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [gl, setSize, advance]);

  // Middle drag always pans; left drag pans while Space is held.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const { ACTION } = c.constructor as typeof CameraControlsImpl;
    c.mouseButtons.left = hand ? ACTION.TRUCK : ACTION.ROTATE;
    c.mouseButtons.middle = ACTION.TRUCK;
  }, [hand]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      enabled={enabled}
      minDistance={2}
      maxDistance={distance * 2.5}
      smoothTime={0.35}
    />
  );
}

export function VenueScene(props: VenueSceneProps) {
  const { zone, view, grid, selectedId, command, label, hand } = props;
  // Set when a double-click landed on an item, so the room does not also
  // treat it as a double-click on empty floor.
  const itemDouble = useRef(false);
  const colors = useThemeColors();
  const floorTexture = useFloorTexture(zone.floor, zone.width, zone.length);
  const [dragging, setDragging] = useState(false);
  const labels = useRef<HTMLDivElement>(null);
  const tables = zone.items.filter(
    (item): item is TableItem => item.kind === "table",
  );

  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "absolute inset-0",
        hand && "cursor-grab active:cursor-grabbing",
      )}
      onDoubleClick={() => {
        if (!itemDouble.current) props.onFocus(null);
        itemDouble.current = false;
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        camera={{ fov: 38, near: 0.1, far: 200, position: [0, 12, 14] }}
        onPointerMissed={() => props.onSelect(null)}
      >
        <hemisphereLight args={["#fff7ee", "#8a7f76", 0.9]} />
        <directionalLight
          position={[-zone.width * 0.6, 10, -zone.length * 0.3]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-zone.width}
          shadow-camera-right={zone.width}
          shadow-camera-top={zone.length}
          shadow-camera-bottom={-zone.length}
          shadow-bias={-0.0005}
        />

        {/* The floor slab and its surface. */}
        <mesh position={[0, -0.15, 0]} receiveShadow>
          <boxGeometry args={[zone.width + 0.24, 0.3, zone.length + 0.24]} />
          <meshStandardMaterial color="#8c827b" roughness={1} />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.001, 0]}
          receiveShadow
        >
          <planeGeometry args={[zone.width, zone.length]} />
          <meshStandardMaterial map={floorTexture} roughness={0.85} />
        </mesh>
        {grid && (
          <Grid
            args={[zone.width, zone.length]}
            position={[0, 0.003, 0]}
            cellSize={1}
            cellThickness={0.8}
            cellColor="#000000"
            sectionSize={0}
            fadeDistance={200}
          />
        )}

        <Walls zone={zone} />

        {zone.items.map((item) => (
          <ItemNode
            key={item.id}
            item={item}
            zone={zone}
            selected={item.id === selectedId}
            colors={colors}
            onSelect={props.onSelect}
            onDragStart={() => {
              setDragging(true);
              props.onDragStart();
            }}
            onDrag={props.onDrag}
            onDragEnd={() => {
              setDragging(false);
              props.onDragEnd();
            }}
            hand={hand}
            onDoubleClick={() => {
              itemDouble.current = true;
              props.onFocus(item.id);
            }}
          />
        ))}

        <CameraRig
          zone={zone}
          view={view}
          command={command}
          enabled={!dragging}
          hand={hand}
        />
        <LabelProjector zone={zone} container={labels} />
      </Canvas>
      <div
        ref={labels}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {tables.map((table) => (
          <span
            key={table.id}
            data-label={table.id}
            style={{ visibility: "hidden" }}
            className={cn(
              "absolute top-0 left-0 rounded-full bg-card px-2 py-0.5 font-mono text-xs font-medium whitespace-nowrap text-foreground shadow-[0_1px_3px_rgba(0,0,0,.25)] will-change-transform",
              table.id === selectedId &&
                "outline-2 outline-offset-2 outline-foreground",
            )}
          >
            {table.label}
          </span>
        ))}
      </div>
    </div>
  );
}
