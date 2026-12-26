import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ThreadSummary } from "@social-crm/api/common";
import { connectApi } from "@social-crm/api/connect";
import { useI18n } from "@/i18n";
import { avatarTone, initials, threadTitle } from "./format";
import { useSeen } from "./use-seen";

/**
 * The contact's photo over their initials. The initials stay while it loads,
 * when there is none, and when it cannot be shown.
 */
export function Avatar({ thread }: { thread: ThreadSummary }) {
  const { copy } = useI18n();
  const ref = useRef<HTMLSpanElement>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const version = thread.avatar ?? null;
  const seen = useSeen(ref, version !== null);

  // The list and the open conversation share one copy. A new photo has a new version.
  const photo = useQuery({
    queryKey: ["connect-avatar", thread.id, version],
    queryFn: async () => URL.createObjectURL(await connectApi.getAvatar(thread.id, version!)),
    enabled: seen && version !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    meta: { quiet: true }
  });

  return (
    <span ref={ref} className={`connect-avatar ${avatarTone(thread.id)}`} aria-hidden="true">
      {initials(threadTitle(thread, copy))}
      {version && photo.data && photo.data !== broken ? (
        <img src={photo.data} alt="" onError={() => setBroken(photo.data)} />
      ) : null}
    </span>
  );
}
