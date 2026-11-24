import { Suspense, lazy, type ComponentProps } from 'react';

const SceneCanvas = lazy(() => import('./SceneCanvas.tsx'));

/** The game animation, drawn by the TV (and the host's game editor preview). Pixi is its own chunk, so phones never download it. */
export function Scene(props: ComponentProps<typeof SceneCanvas>) {
  return (
    <Suspense fallback={null}>
      <SceneCanvas {...props} />
    </Suspense>
  );
}
