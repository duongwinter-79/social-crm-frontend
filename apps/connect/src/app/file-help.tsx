import { useId, useRef } from "react";
import { MAX_FILE_MB } from "./attachment";

/** For the customer, so in Vietnamese. Staff can change it before they send it. */
const CUSTOMER_NOTE = `Anh/chị vui lòng gửi ảnh hoặc file dưới ${MAX_FILE_MB} MB giúp em nhé. Nếu file lớn hơn, anh/chị có thể gửi link Google Drive ạ.`;

/**
 * What Connect can keep and show. Customers never see Connect, so staff can also
 * put a ready-made note in the reply box.
 */
export function FileHelp(props: { channelLabel: string; onInsert?: (text: string) => void }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" className="connect-file-help" popoverTarget={id}>
        Photos and files: up to {MAX_FILE_MB} MB
      </button>
      <div ref={panel} id={id} popover="auto" className="connect-file-help-panel" role="dialog" aria-label="About photos and files">
        <h3>About photos and files</h3>
        <ul>
          <li>
            Connect keeps every photo, voice message, video and file up to <strong>{MAX_FILE_MB} MB</strong>. For a larger one, open
            the chat on {props.channelLabel} or ask the customer for a smaller file.
          </li>
          <li>
            Some <strong>iPhone photos</strong> (HEIC) and <strong>voice messages</strong> (AMR) can't open in a browser. Click{" "}
            <strong>Save</strong> and open them on your computer. A customer can also send a screenshot of the photo instead.
          </li>
        </ul>
        {props.onInsert ? (
          <>
            <p>Customers can't see this limit. You can tell them:</p>
            <blockquote lang="vi">{CUSTOMER_NOTE}</blockquote>
            <button
              type="button"
              className="connect-file-help-insert"
              onClick={() => {
                panel.current?.hidePopover();
                props.onInsert!(CUSTOMER_NOTE);
              }}
            >
              Put this in my reply
            </button>
            <small>Nothing is sent until you press Send.</small>
          </>
        ) : null}
      </div>
    </>
  );
}
