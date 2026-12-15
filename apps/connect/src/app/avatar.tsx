import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ThreadSummary } from "@social-crm/api/common";
import { connectApi } from "@social-crm/api/connect";
import { avatarTone, initials, threadTitle } from "./format";

/**
 * The contact's photo over their initials. The initials stay while it loads,
 * when there is none, and when it cannot be shown.
 */
export function Avatar({ thread }: { thread: ThreadSummary }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [broken, setBroken] = useState<string | null>(null);
  const version = thread.avatar ?? null;

  // Only load photos that come into view; the list can be long.
  useEffect(() => {
    const el = ref.current;
    if (!el || !version || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [version, seen]);

  // The list and the open conversation share one copy. A new photo has a new version.
  const photo = useQuery({
    queryKey: ["connect-avatar", thread.id, version],
    queryFn: async () => URL.createObjectURL(await connectApi.getAvatar(thread.id, version!)),
    enabled: seen && version !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    refetchOnWindowFocus: false
  });

  return (
    <span ref={ref} className={`connect-avatar ${avatarTone(thread.id)}`} aria-hidden="true">
      {initials(threadTitle(thread))}
      {version && photo.data && photo.data !== broken ? (
        <img src={photo.data} alt="" onError={() => setBroken(photo.data)} />
      ) : null}
    </span>
  );
}
