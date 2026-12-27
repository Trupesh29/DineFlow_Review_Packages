import { GuestShellLayout } from '../../../layouts/GuestShellLayout.tsx';

export function PublicRootPage() {
  return (
    <GuestShellLayout
      heading="Every table. Every order. One flow."
      routeNote="Public root route (/) hosted in the Guest build. Full landing page is deferred to P2."
    />
  );
}
