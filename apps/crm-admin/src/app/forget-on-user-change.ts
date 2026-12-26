import type { QueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@social-crm/api";

/**
 * Drops everything loaded for one person when they sign out or another person
 * signs in, so the next one on this tab never sees data their role may not.
 * Start it before the first render: the data must be gone before the screens
 * react to the change.
 */
export function forgetOnUserChange(queryClient: QueryClient) {
  return useSessionStore.subscribe((state, previous) => {
    if (state.user?.userId !== previous.user?.userId) queryClient.clear();
  });
}
