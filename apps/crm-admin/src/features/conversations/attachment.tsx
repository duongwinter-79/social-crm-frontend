import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageRecord } from "@social-crm/api/common";
import { connectApi } from "@social-crm/api/connect";
import { useI18n } from "@/i18n";
import { attachmentParts, dayKey, messageTime, type Copy } from "./format";
import { quiet } from "./queries";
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
function fileName(message: MessageRecord, blob: Blob, copy: Copy) {
  const { label, detail } = attachmentParts(message, copy);
  const name = detail.split(" · ")[0]!;
  if (/\.\w{1,8}$/.test(name)) return name;
  const extension = EXTENSIONS[blob.type];
  const day = dayKey(message.sentAt ?? message.createdAt) ? new Date(messageTime(message)).toLocaleDateString("sv-SE") : "";
  return `${[label, day].filter(Boolean).join(" ")}${extension ? `.${extension}` : ""}`;
}

function save(message: MessageRecord, blob: Blob, copy: Copy) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(message, blob, copy);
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
    ...quiet,
    queryKey: ["connect-media", messageId],
    queryFn: () => connectApi.getMedia(messageId),
    staleTime: Infinity,
    retry: (failures: number, error: unknown) => failures < 1 && problemOf(error) === "failed"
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
  const { copy } = useI18n();
  const { kind, label, detail } = attachmentParts(message, copy);
  if (!message.mediaUrl) {
    return (
      <p className="connect-attachment">
        {[label, detail].filter(Boolean).join(" · ")}
        {message.type === "location" ? null : <span> {copy({ en: `(open the chat on ${channelLabel} to see it)`, vi: `(mở cuộc trò chuyện trên ${channelLabel} để xem)` })}</span>}
      </p>
    );
  }
  if (message.type === "image") return <Photo message={message} sticker={kind === "sticker"} label={label} caption={detail} channelLabel={channelLabel} />;
  if (kind === "audio" || kind === "video") {
    return <Player message={message} video={kind === "video"} label={label} caption={detail} channelLabel={channelLabel} />;
  }
  return <FileRow message={message} label={label} detail={detail} channelLabel={channelLabel} />;
}

function Problem(props: { label: string; kind: ProblemKind; channelLabel: string; onRetry: () => void }) {
  const { copy } = useI18n();
  if (props.kind === "too-large") {
    return (
      <p className="connect-attachment connect-media-note" role="status">
        <strong>{props.label}</strong>{" "}
        {copy({
          en: `is larger than ${MAX_FILE_MB} MB, so it can't be kept here. Open it in the chat on ${props.channelLabel}, or ask the customer for a smaller file.`,
          vi: `lớn hơn ${MAX_FILE_MB} MB nên hệ thống không lưu được. Bạn mở cuộc trò chuyện trên ${props.channelLabel} để xem, hoặc nhờ khách gửi file nhỏ hơn.`
        })}
      </p>
    );
  }
  return props.kind === "gone" ? (
    <p className="connect-attachment" role="status">
      {props.label}{" "}
      <span>
        {copy({
          en: `is no longer available here. It may still be in the chat on ${props.channelLabel}.`,
          vi: `không còn xem được ở đây. Có thể vẫn còn trong cuộc trò chuyện trên ${props.channelLabel}.`
        })}
      </span>
    </p>
  ) : (
    <p className="connect-attachment" role="status">
      {props.label} <span>{copy({ en: "could not be loaded.", vi: "chưa tải được." })}</span>{" "}
      <button type="button" className="connect-media-action" onClick={props.onRetry}>
        {copy({ en: "Try again", vi: "Thử lại" })}
      </button>
    </p>
  );
}

function Photo(props: { message: MessageRecord; sticker: boolean; label: string; caption: string; channelLabel: string }) {
  const { message, label } = props;
  const { copy } = useI18n();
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
              ? copy({
                  en: "is in the iPhone format (HEIC), which this browser can't show. Save it to open it on your computer.",
                  vi: "có định dạng của iPhone (HEIC) nên trình duyệt này không hiển thị được. Bạn lưu về máy để mở."
                })
              : copy({
                  en: "can't be shown in this browser. Save it to open it on your computer.",
                  vi: "không hiển thị được trên trình duyệt này. Bạn lưu về máy để mở."
                })}
          </span>{" "}
          <button type="button" className="connect-media-action" onClick={() => save(message, photo.data, copy)}>
            {copy({ en: "Save", vi: "Lưu về máy" })}
          </button>
        </p>
      ) : url && photo.data ? (
        <>
          <button
            type="button"
            className={`connect-photo-open${props.sticker ? " is-sticker" : ""}`}
            onClick={() => viewer.current?.showModal()}
            aria-label={copy({ en: `Open ${label.toLowerCase()}`, vi: `Mở ${label.toLowerCase()}` })}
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
              <button type="button" onClick={() => save(message, photo.data, copy)}>
                {copy({ en: "Save", vi: "Lưu về máy" })}
              </button>
              <button type="button" onClick={() => viewer.current?.close()}>
                {copy({ en: "Close", vi: "Đóng" })}
              </button>
            </div>
            <img src={url} alt={props.caption || label} />
          </dialog>
        </>
      ) : (
        <span className="connect-skel connect-photo-loading" role="status" aria-label={copy({ en: `Loading ${label.toLowerCase()}`, vi: `Đang tải ${label.toLowerCase()}` })} />
      )}
      {props.caption ? <p>{props.caption}</p> : null}
    </div>
  );
}

/** Voice messages and videos load when someone presses play; they can be large. */
function Player(props: { message: MessageRecord; video: boolean; label: string; caption: string; channelLabel: string }) {
  const { message, label, video } = props;
  const { copy } = useI18n();
  const [open, setOpen] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const media = useQuery({ ...mediaQuery(message.id), enabled: open });
  const url = useObjectUrl(media.data);

  return (
    <div className="connect-player">
      {media.isError ? (
        <Problem label={label} kind={problemOf(media.error)} channelLabel={props.channelLabel} onRetry={() => void media.refetch()} />
      ) : unreadable && media.data ? (
        <p className="connect-attachment">
          {label}{" "}
          <span>
            {copy({
              en: "is in a format this browser can't play. Save it to play it on your computer.",
              vi: "có định dạng mà trình duyệt này không phát được. Bạn lưu về máy để nghe hoặc xem."
            })}
          </span>{" "}
          <button type="button" className="connect-media-action" onClick={() => save(message, media.data, copy)}>
            {copy({ en: "Save", vi: "Lưu về máy" })}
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
            <small>{open ? copy({ en: "Loading…", vi: "Đang tải…" }) : copy({ en: "Play", vi: "Phát" })}</small>
          </span>
        </button>
      )}
      {props.caption ? <p>{props.caption}</p> : null}
    </div>
  );
}

function FileRow(props: { message: MessageRecord; label: string; detail: string; channelLabel: string }) {
  const { message } = props;
  const { copy } = useI18n();
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "loading" | ProblemKind>("idle");
  const name = props.detail || props.label;

  async function download() {
    setState("loading");
    try {
      save(message, await queryClient.fetchQuery(mediaQuery(message.id)), copy);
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
        <small>{state === "loading" ? copy({ en: "Getting the file…", vi: "Đang tải tệp…" }) : copy({ en: "Save", vi: "Lưu về máy" })}</small>
      </span>
    </button>
  );
}
