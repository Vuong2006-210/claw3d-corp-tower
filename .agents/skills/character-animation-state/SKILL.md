---
name: character-animation-state
description: Procedural & skeletal animation state machine for 3D office agents (typing, walking, talking, presenting, pointing_screen, drinking_coffee, thinking).
---
# Character Animation State Machine
- Valid states: `typing`, `walking`, `talking`, `presenting`, `pointing_screen`, `drinking_coffee`, `thinking`.
- Smoothly blend limb angles (arms, legs, torso lean, head nod) using `THREE.MathUtils.lerp` inside `useFrame`.
- Sitting vs Standing: `typing` lowers pelvis height to chair seat height; `walking`, `talking`, `presenting`, `pointing_screen`, `drinking_coffee`, `thinking` use standing height.
- Add subtle micro-motions (breathing, typing finger/arm oscillation, coffee sip cycle, head look-around) so idle agents look alive.
