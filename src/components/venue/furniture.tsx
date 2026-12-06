"use client";

import { chairSpots } from "@/lib/venue/layout";
import { LIGHT_COLORS } from "@/lib/venue/catalog";
import type { LampItem, TableItem, VenueItem } from "@/lib/venue/types";

/*
 * Furniture built from simple solids, in metres, standing on y = 0 and
 * centred on the item's x and z. Looks are kept plain on purpose: colour and
 * proportion carry them, so the plan stays fast with many items.
 */

const DARK_METAL = "#2e2925";

function Box({
  size,
  position,
  color,
  roughness = 0.75,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
  roughness?: number;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

function Cylinder({
  top,
  bottom = top,
  height,
  y,
  color,
  emissive,
}: {
  top: number;
  bottom?: number;
  height: number;
  y: number;
  color: string;
  emissive?: string;
}) {
  return (
    <mesh position={[0, y, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[top, bottom, height, 32]} />
      <meshStandardMaterial
        color={color}
        roughness={0.7}
        emissive={emissive ?? "#000000"}
        emissiveIntensity={emissive ? 1.2 : 0}
      />
    </mesh>
  );
}

/** A chair centred on its seat; the back is on the +z side. */
export function Chair({ color }: { color: string }) {
  return (
    <group>
      <Box size={[0.06, 0.44, 0.06]} position={[0, 0.22, 0]} color={color} />
      <Box size={[0.44, 0.06, 0.44]} position={[0, 0.47, 0]} color={color} />
      <Box size={[0.44, 0.42, 0.06]} position={[0, 0.71, 0.19]} color={color} />
    </group>
  );
}

function Table({ item }: { item: TableItem }) {
  const { w, d, color } = item;
  return (
    <group>
      {item.shape === "round" ? (
        <>
          <Cylinder top={0.25} height={0.02} y={0.01} color={DARK_METAL} />
          <Cylinder top={0.04} height={0.7} y={0.37} color={color} />
          <Cylinder top={w / 2} height={0.04} y={0.74} color={color} />
        </>
      ) : (
        <>
          {[
            [-w / 2 + 0.08, -d / 2 + 0.08],
            [w / 2 - 0.08, -d / 2 + 0.08],
            [-w / 2 + 0.08, d / 2 - 0.08],
            [w / 2 - 0.08, d / 2 - 0.08],
          ].map(([x, z], i) => (
            <Box
              key={i}
              size={[0.06, 0.72, 0.06]}
              position={[x, 0.36, z]}
              color={color}
            />
          ))}
          <Box
            size={[w, 0.04, d]}
            position={[0, 0.74, 0]}
            color={color}
            roughness={0.55}
          />
        </>
      )}
      {chairSpots(item).map((spot, i) => (
        <group
          key={i}
          position={[spot.x, 0, spot.y]}
          rotation={[0, (-spot.turn * Math.PI) / 180, 0]}
        >
          <Chair color={item.chairColor} />
        </group>
      ))}
    </group>
  );
}

function Lamp({ item, ceiling }: { item: LampItem; ceiling: number }) {
  const light = LIGHT_COLORS[item.light];
  if (item.lamp === "pendant") {
    const top = Math.max(ceiling, 2.6);
    return (
      <group>
        <Cylinder
          top={0.008}
          height={top - 2.05}
          y={(top + 2.05) / 2}
          color={DARK_METAL}
        />
        <Cylinder
          top={0.07}
          bottom={item.w / 2}
          height={0.24}
          y={1.95}
          color={item.color}
        />
        <mesh position={[0, 1.84, 0]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshStandardMaterial
            color={light}
            emissive={light}
            emissiveIntensity={2}
          />
        </mesh>
        <pointLight
          position={[0, 1.7, 0]}
          color={light}
          intensity={2.2}
          distance={4}
          decay={1.6}
        />
      </group>
    );
  }
  return (
    <group>
      <Cylinder top={0.16} height={0.03} y={0.015} color={DARK_METAL} />
      <Cylinder top={0.015} height={1.4} y={0.73} color={DARK_METAL} />
      <Cylinder
        top={item.w / 2 - 0.06}
        bottom={item.w / 2}
        height={0.3}
        y={1.55}
        color={item.color}
        emissive={light}
      />
      <pointLight
        position={[0, 1.45, 0]}
        color={light}
        intensity={1.6}
        distance={3.5}
        decay={1.6}
      />
    </group>
  );
}

/** One item at the origin, not yet moved to its place or turned. */
export function Furniture({
  item,
  ceiling,
}: {
  item: VenueItem;
  ceiling: number;
}) {
  switch (item.kind) {
    case "table":
      return <Table item={item} />;
    case "chair":
      return <Chair color={item.color} />;
    case "sofa":
      return (
        <group>
          <Box
            size={[item.w, 0.42, item.d]}
            position={[0, 0.21, 0]}
            color={item.color}
            roughness={0.95}
          />
          <Box
            size={[item.w, 0.38, 0.2]}
            position={[0, 0.61, item.d / 2 - 0.1]}
            color={item.color}
            roughness={0.95}
          />
          <Box
            size={[0.18, 0.2, item.d - 0.2]}
            position={[-item.w / 2 + 0.09, 0.52, -0.1]}
            color={item.color}
            roughness={0.95}
          />
          <Box
            size={[0.18, 0.2, item.d - 0.2]}
            position={[item.w / 2 - 0.09, 0.52, -0.1]}
            color={item.color}
            roughness={0.95}
          />
        </group>
      );
    case "bar":
      return (
        <group>
          <Box
            size={[item.w, 1.04, item.d]}
            position={[0, 0.52, 0]}
            color={item.color}
          />
          <Box
            size={[item.w + 0.1, 0.05, item.d + 0.1]}
            position={[0, 1.065, 0]}
            color={DARK_METAL}
            roughness={0.35}
          />
        </group>
      );
    case "partition":
      return (
        <Box
          size={[item.w, 1.4, item.d]}
          position={[0, 0.7, 0]}
          color={item.color}
        />
      );
    case "plant":
      return (
        <group>
          <Cylinder
            top={0.2}
            bottom={0.15}
            height={0.42}
            y={0.21}
            color="#b5714f"
          />
          {[
            [0.5, 0.75],
            [0.4, 0.98],
            [0.26, 1.16],
          ].map(([r, y], i) => (
            <mesh
              key={i}
              position={[0, y, 0]}
              scale={[(item.w / 0.6) * r, r * 0.9, (item.d / 0.6) * r]}
              castShadow
            >
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial
                color={item.color}
                roughness={0.9}
                flatShading
              />
            </mesh>
          ))}
        </group>
      );
    case "lamp":
      return <Lamp item={item} ceiling={ceiling} />;
  }
}
