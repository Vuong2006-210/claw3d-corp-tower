---
name: react-three-fiber
description: Best practices for React Three Fiber (R3F) & Three.js 3D office rendering, lighting, instancing, camera follow/tour modes, and 60fps performance.
---
# React Three Fiber & Three.js Best Practices
- Use `useFrame` with delta clamping (`Math.min(delta, 0.05)`) for smooth movement and animations regardless of tab focus.
- Avoid React state updates inside `useFrame`; mutate Three.js `Object3D` refs (`position`, `rotation`, `scale`) directly.
- Share geometries and materials across repeated office furniture (desks, chairs, monitors) to minimize draw calls.
- Support smooth camera transitions for Orbit, `/follow @Role`, and `/tour` modes using `lerp` on `camera.position` and `OrbitControls.target`.
- Enable soft shadows (`shadows="soft"`) with a single primary directional light + ambient/hemisphere fill to preserve high FPS.
