import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageRecord } from "@social-crm/api/common";
import { connectApi } from "@social-crm/api/connect";
import { attachmentParts, dayKey, messageTime } from "./format";
import { useSeen } from "./use-seen";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/heic": "heic",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/amr": "amr",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "application/pdf": "pdf"
};

/** The customer's own file name, or one like "Photo 2026-12-16.jpg". */
function fileName(message: MessageRecord, blob: Blob) {
  const { label, detail } = attachmentParts(message);
  const name = detail.split(" · ")[0]!;
  if (/\.\w{1,8}$/.test(name)) return name;
  const extension = EXTENSIONS[blob.type];
  const day = dayKey(message.sentAt ?? message.createdAt) ? new Date(messageTime(message)).toLocaleDateString("sv-SE") : "";
  return `${[label, day].filter(Boolean).join(" ")}${extension ? `.${extension}` : ""}`;
}

function save(message: MessageRecord, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(message, blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The server does not keep larger files (`MAX_BYTES` in the API's message-media.service.ts). */
export const MAX_FILE_MB = 50;

type ProblemKind = "gone" | "too-large" | "failed";

/** The server answers 404 for a file that has expired and 413 for one it was too large to keep. */
function problemOf(error: unknown): ProblemKind {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return status === 404 ? "gone" : status === 413 ? "too-large" : "failed";
}

function mediaQuery(messageId: string) {
  return {
    queryKey: ["connect-media", messageId],
    queryFn: () => connectApi.getMedia(messageId),
    staleTime: Infinity,
    retry: (failures: number, error: unknown) => failures < 1 && problemOf(error) === "failed",
    refetchOnWindowFocus: false
  };
}

function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => {
      setUrl(null);
      URL.revokeObjectURL(next);
    };
  }, [blob]);
  return url;
}

/** A photo, sticker, voice message, video, file or location inside a message bubble. */
export function Attachment(props: { message: MessageRecord; channelLabel: string }) {
  const { message, channelLabel } = props;
  const { label, detail } = attachmentParts(message);
  if (!message.mediaUrl) {
    return (
      <p className="connect-attachment">
        {[label, detail].filter(Boolean).join(" · ")}
        {message.type === "location" ? null : <span> (open the chat on {channelLabel} to see it)</span>}
      </p>
    );
  }
  if (message.type === "image") return <Photo message={message} label={label} caption={detail} channelLabel={channelLabel} />;
  if (label === "Voice message" || label === "Video") {
    return <Player message={message} label={label} caption={detail} channelLabel={channelLabel} />;
  }
  return <FileRow message={message} label={label} detail={detail} channelLabel={channelLabel} />;
}

function Problem(props: { label: string; kind: ProblemKind; channelLabel: string; onRetry: () => void }) {
  if (props.kind === "too-large") {
    return (
      <p className="connect-attachment connect-media-note" role="status">
        <strong>{props.label}</strong> is larger than {MAX_FILE_MB} MB, so Connect can't keep it. Open it in the chat on{" "}
        {props.channelLabel}, or ask the customer for a smaller file.
      </p>
    );
  }
  return props.kind === "gone" ? (
    <p className="connect-attachment" role="status">
      {props.label} <span>is no longer available here. It may still be in the chat on {props.channelLabel}.</span>
    </p>
  ) : (
    <p className="connect-attachment" role="status">
      {props.label} <span>could not be loaded.</span>{" "}
      <button type="button" className="connect-media-action" onClick={props.onRetry}>
        Try again
      </button>
    </p>
  );
}

function Photo(props: { message: MessageRecord; label: string; caption: string; channelLabel: string }) {
  const { message, label } = props;
  const ref = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [unreadable, setUnreadable] = useState(false);
  const seen = useSeen(ref, true);
  const photo = useQuery({ ...mediaQuery(message.id), enabled: seen });
  const url = useObjectUrl(photo.data);

  return (
    <div ref={ref} className="connect-photo">
      {photo.isError ? (
        <Problem label={label} kind={problemOf(photo.error)} channelLabel={props.channelLabel} onRetry={() => void photo.refetch()} />
      ) : unreadable && photo.data ? (
        <p className="connect-attachment">
          {label}{" "}
          <span>
            {photo.data.type === "image/heic"
              ? "is in the iPhone format (HEIC), which this browser can't show. Save it to open it on your computer."
              : "can't be shown in this browser. Save it to open it on your computer."}
          </span>{" "}
          <button type="button" className="connect-media-action" onClick={() => save(message, photo.data)}>
            Save
          </button>
        </p>
      ) : url && photo.data ? (
        <>
          <button
            type="button"
            className={`connect-photo-open${label === "Sticker" ? " is-sticker" : ""}`}
            onClick={() => viewer.current?.showModal()}
            aria-label={`Open ${label.toLowerCase()}`}
          >
            <img src={url} alt={props.caption || label} onError={() => setUnreadable(true)} />
          </button>
          <dialog
            ref={viewer}
            className="connect-viewer"
            aria-label={label}
            onClick={(event) => {
              // Anywhere outside the photo and its buttons closes it.
              if (event.target === event.currentTarget) event.currentTarget.close();
            }}
          >
            <div className="connect-viewer-bar">
              <button type="button" onClick={() => save(message, photo.data)}>
                Save
              </button>
              <button type="button" onClick={() => viewer.current?.close()}>
                Close
              </button>
            </div>
            <img src={url} alt={props.caption || label} />
          </dialog>
        </>
      ) : (
        <span className="connect-skel connect-photo-loading" role="status" aria-label={`Loading ${label.toLowerCase()}`} />
      )}
      {props.caption ? <p>{props.caption}</p> : null}
    </div>
  );
}

/** Voice messages and videos load when someone presses play; they can be large. */
function Player(props: { message: MessageRecord; label: string; caption: string; channelLabel: string }) {
  const { message, label } = props;
  const [open, setOpen] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const media = useQuery({ ...mediaQuery(message.id), enabled: open });
  const url = useObjectUrl(media.data);
  const video = label === "Video";

  return (
    <div className="connect-player">
      {media.isError ? (
        <Problem label={label} kind={problemOf(media.error)} channelLabel={props.channelLabel} onRetry={() => void media.refetch()} />
      ) : unreadable && media.data ? (
        <p className="connect-attachment">
          {label} <span>is in a format this browser can't play. Save it to play it on your computer.</span>{" "}
          <button type="button" className="connect-media-action" onClick={() => save(message, media.data)}>
            Save
          </button>
        </p>
      ) : open && url ? (
        video ? (
          <video src={url} controls autoPlay playsInline onError={() => setUnreadable(true)} />
        ) : (
          <audio src={url} controls autoPlay onError={() => setUnreadable(true)} />
        )
      ) : (
        <button type="button" className="connect-file" onClick={() => setOpen(true)} disabled={open}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M6 4.3c0-.9 1-1.5 1.8-1l8.2 5.1c.7.5.7 1.5 0 2l-8.2 5.1c-.8.5-1.8 0-1.8-1V4.3Z" />
          </svg>
          <span>
            <strong>{label}</strong>
            <small>{open ? "Loading…" : "Play"}</small>
          </span>
        </button>
      )}
      {props.caption ? <p>{props.caption}</p> : null}
    </div>
  );
}

function FileRow(props: { message: MessageRecord; label: string; detail: string; channelLabel: string }) {
  const { message } = props;
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "loading" | ProblemKind>("idle");
  const name = props.detail || props.label;

  async function download() {
    setState("loading");
    try {
      save(message, await queryClient.fetchQuery(mediaQuery(message.id)));
      setState("idle");
    } catch (error) {
      setState(problemOf(error));
    }
  }

  if (state !== "idle" && state !== "loading") {
    return <Problem label={name} kind={state} channelLabel={props.channelLabel} onRetry={() => void download()} />;
  }
  return (
    <button type="button" className="connect-file" onClick={() => void download()} disabled={state === "loading"}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 2.75a.9.9 0 0 1 .9.9v6.18l2.06-2.07a.9.9 0 1 1 1.28 1.28l-3.6 3.6a.9.9 0 0 1-1.28 0l-3.6-3.6a.9.9 0 1 1 1.28-1.28L9.1 9.83V3.65a.9.9 0 0 1 .9-.9ZM4.5 15.20a.9.9 0 1 0 0 1.80h11a.9.9 0 1 0 0-1.80h-11Z" />
      </svg>
      <span>
        <strong>{name}</strong>
        <small>{state === "loading" ? "Getting the file…" : "Save"}</small>
      </span>
    </button>
  );
}
