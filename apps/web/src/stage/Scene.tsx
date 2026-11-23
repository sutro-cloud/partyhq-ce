import { Suspense, lazy, type ComponentProps } from 'react';

const SceneCanvas = lazy(() => import('./SceneCanvas.tsx'));

/** The game animation. Pixi is its own chunk, so phones only download it when a game actually plays. */
export function Scene(props: ComponentProps<typeof SceneCanvas>) {
  return (
    <Suspense fallback={null}>
      <SceneCanvas {...props} />
    </Suspense>
  );
}
