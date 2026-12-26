import { useId, useRef } from "react";
import { useI18n } from "@/i18n";
import { MAX_FILE_MB } from "./attachment";

/** For the customer, so in Vietnamese. Staff can change it before they send it. */
const CUSTOMER_NOTE = `Anh/chị vui lòng gửi ảnh hoặc file dưới ${MAX_FILE_MB} MB giúp em nhé. Nếu file lớn hơn, anh/chị có thể gửi link Google Drive ạ.`;

/**
 * What we can keep and show. Customers never see these limits, so staff can
 * also put a ready-made note in the reply box.
 */
export function FileHelp(props: { channelLabel: string; onInsert?: (text: string) => void }) {
  const { copy } = useI18n();
  const title = copy({ en: "About photos and files", vi: "Về ảnh và tệp" });
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" className="connect-file-help" popoverTarget={id}>
        {copy({ en: `Photos and files: up to ${MAX_FILE_MB} MB`, vi: `Ảnh và tệp: tối đa ${MAX_FILE_MB} MB` })}
      </button>
      <div ref={panel} id={id} popover="auto" className="connect-file-help-panel" role="dialog" aria-label={title}>
        <h3>{title}</h3>
        <ul>
          <li>
            {copy({
              en: `Every photo, voice message, video and file up to ${MAX_FILE_MB} MB is kept here. For a larger one, open the chat on ${props.channelLabel} or ask the customer for a smaller file.`,
              vi: `Hệ thống lưu ảnh, tin nhắn thoại, video và tệp tối đa ${MAX_FILE_MB} MB. Nếu lớn hơn, bạn mở cuộc trò chuyện trên ${props.channelLabel} hoặc nhờ khách gửi file nhỏ hơn.`
            })}
          </li>
          <li>
            {copy({
              en: "Some iPhone photos (HEIC) and voice messages (AMR) can't open in a browser. Click Save and open them on your computer. A customer can also send a screenshot of the photo instead.",
              vi: "Một số ảnh iPhone (HEIC) và tin nhắn thoại (AMR) không mở được trên trình duyệt. Bạn bấm “Lưu về máy” rồi mở trên máy tính. Khách cũng có thể chụp màn hình ảnh đó và gửi lại."
            })}
          </li>
        </ul>
        {props.onInsert ? (
          <>
            <p>{copy({ en: "Customers can't see this limit. You can tell them:", vi: "Khách không thấy giới hạn này. Bạn có thể nhắn cho khách:" })}</p>
            <blockquote lang="vi">{CUSTOMER_NOTE}</blockquote>
            <button
              type="button"
              className="connect-file-help-insert"
              onClick={() => {
                panel.current?.hidePopover();
                props.onInsert!(CUSTOMER_NOTE);
              }}
            >
              {copy({ en: "Put this in my reply", vi: "Đưa vào ô trả lời" })}
            </button>
            <small>{copy({ en: "Nothing is sent until you press Send.", vi: "Tin nhắn chỉ được gửi khi bạn bấm Gửi." })}</small>
          </>
        ) : null}
      </div>
    </>
  );
}
