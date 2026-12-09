
"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  OrbitControls,
  RoundedBox,
} from "@react-three/drei";

function GoldCylinder({
  position,
  radiusTop,
  radiusBottom,
  height,
}: {
  position: [number, number, number];
  radiusTop: number;
  radiusBottom: number;
  height: number;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <cylinderGeometry
        args={[radiusTop, radiusBottom, height, 48]}
      />
      <meshStandardMaterial
        color="#C9A45C"
        metalness={0.85}
        roughness={0.23}
      />
    </mesh>
  );
}

function SalonChairModel() {
  return (
    <group>
      {/* HYDRAULIC BASE */}

      <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.72, 0.72, 0.16, 96]} />
        <meshStandardMaterial
          color="#B58B49"
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

      <mesh position={[0, 0.23, 0]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.08, 64]} />
        <meshStandardMaterial
          color="#E0C27C"
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

      {/* HYDRAULIC COLUMN */}

      <GoldCylinder
        position={[0, 0.77, 0]}
        radiusTop={0.16}
        radiusBottom={0.2}
        height={1.0}
      />

      <GoldCylinder
        position={[0, 1.25, 0]}
        radiusTop={0.25}
        radiusBottom={0.25}
        height={0.13}
      />

      {/* LOWER SEAT SUPPORT */}

      <RoundedBox
        args={[1.12, 0.17, 0.92]}
        radius={0.09}
        smoothness={5}
        position={[0, 1.48, 0]}
        castShadow
      >
        <meshStandardMaterial
          color="#A77D3D"
          metalness={0.75}
          roughness={0.28}
        />
      </RoundedBox>

      {/* MAIN SEAT CUSHION */}

      <RoundedBox
        args={[1.65, 0.32, 1.35]}
        radius={0.16}
        smoothness={8}
        position={[0, 1.72, 0.08]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#171717"
          roughness={0.38}
          metalness={0.05}
        />
      </RoundedBox>

      {/* SEAT GOLD EDGE */}

      <RoundedBox
        args={[1.68, 0.07, 1.38]}
        radius={0.1}
        smoothness={5}
        position={[0, 1.57, 0.08]}
        castShadow
      >
        <meshStandardMaterial
          color="#C9A45C"
          metalness={0.85}
          roughness={0.25}
        />
      </RoundedBox>

      {/* BACKREST GOLD FRAME */}

      <RoundedBox
        args={[1.2, 1.65, 0.17]}
        radius={0.1}
        smoothness={6}
        position={[0, 2.48, -0.52]}
        rotation={[-0.13, 0, 0]}
        castShadow
      >
        <meshStandardMaterial
          color="#C9A45C"
          metalness={0.82}
          roughness={0.24}
        />
      </RoundedBox>

      {/* BACKREST LEATHER CUSHION */}

      <RoundedBox
        args={[1.08, 1.52, 0.22]}
        radius={0.14}
        smoothness={8}
        position={[0, 2.49, -0.39]}
        rotation={[-0.13, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#171717"
          roughness={0.4}
        />
      </RoundedBox>

      {/* HEADREST */}

      <RoundedBox
        args={[0.65, 0.34, 0.23]}
        radius={0.12}
        smoothness={8}
        position={[0, 3.36, -0.32]}
        castShadow
      >
        <meshStandardMaterial
          color="#202020"
          roughness={0.36}
        />
      </RoundedBox>

      {/* ARMRESTS */}

      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.91, 0, 0.05]}>
          <GoldCylinder
            position={[0, 1.91, 0.02]}
            radiusTop={0.055}
            radiusBottom={0.055}
            height={0.55}
          />

          <GoldCylinder
            position={[0, 1.66, 0.02]}
            radiusTop={0.055}
            radiusBottom={0.055}
            height={0.48}
          />

          <RoundedBox
            args={[0.28, 0.16, 1.12]}
            radius={0.075}
            smoothness={6}
            position={[0, 2.2, 0.05]}
            castShadow
          >
            <meshStandardMaterial
              color="#C9A45C"
              metalness={0.88}
              roughness={0.22}
            />
          </RoundedBox>

          <RoundedBox
            args={[0.22, 0.09, 0.95]}
            radius={0.045}
            smoothness={5}
            position={[0, 2.29, 0.05]}
            castShadow
          >
            <meshStandardMaterial
              color="#171717"
              roughness={0.4}
            />
          </RoundedBox>
        </group>
      ))}

      {/* FOOTREST SUPPORT */}

      <GoldCylinder
        position={[0, 1.0, 0.58]}
        radiusTop={0.045}
        radiusBottom={0.045}
        height={0.75}
      />

      <RoundedBox
        args={[1.0, 0.1, 0.24]}
        radius={0.045}
        smoothness={5}
        position={[0, 0.65, 0.82]}
        castShadow
      >
        <meshStandardMaterial
          color="#C9A45C"
          metalness={0.85}
          roughness={0.22}
        />
      </RoundedBox>

      {/* FOOTREST BLACK PAD */}

      <RoundedBox
        args={[0.82, 0.07, 0.2]}
        radius={0.035}
        smoothness={5}
        position={[0, 0.72, 0.82]}
        castShadow
      >
        <meshStandardMaterial
          color="#171717"
          roughness={0.4}
        />
      </RoundedBox>

      {/* GOLD DECORATIVE DETAILS */}

      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.48, 1.73, 0.77]}
          castShadow
        >
          <sphereGeometry args={[0.035, 24, 24]} />
          <meshStandardMaterial
            color="#E4C77F"
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

function SalonScene() {
  return (
    <>
      <color attach="background" args={["#11100E"]} />

      <ambientLight intensity={1.1} />

      <directionalLight
        position={[4, 7, 5]}
        intensity={2.2}
        castShadow
      />

      <spotLight
        position={[-4, 5, -3]}
        intensity={2}
        color="#E6C47C"
      />

      <pointLight
        position={[0, 3, 4]}
        intensity={0.8}
        color="#FFF0D0"
      />

      <Suspense fallback={null}>
        <Environment preset="studio" />

        <SalonChairModel />

        <ContactShadows
          position={[0, 0.01, 0]}
          opacity={0.55}
          scale={7}
          blur={2.5}
          far={4}
        />
      </Suspense>

      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom
        minDistance={3}
        maxDistance={8}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2.02}
        target={[0, 1.7, 0]}
      />
    </>
  );
}

export default function VirtualSalonChair3D() {
  return (
    <div className="relative h-[540px] w-full overflow-hidden rounded-3xl border border-[#C9A45C]/30 bg-[#11100E] sm:h-[650px]">
      <Canvas
        shadows
        camera={{
          position: [4.5, 3.4, 5.5],
          fov: 38,
        }}
        dpr={[1, 1.5]}
      >
        <SalonScene />
      </Canvas>

      <div className="pointer-events-none absolute left-5 top-5">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#D8B979]">
          KBC Luxury Collection
        </p>
        <h2 className="mt-2 font-serif text-xl text-white sm:text-2xl">
          Signature Salon Chair
        </h2>
      </div>

      <div className="pointer-events-none absolute bottom-5 left-0 right-0 text-center">
        <span className="rounded-full border border-[#C9A45C]/40 bg-black/60 px-5 py-2 text-xs text-[#E8C987] backdrop-blur-md">
          DRAG TO ROTATE · SCROLL TO ZOOM
        </span>
      </div>
    </div>
  );
}
