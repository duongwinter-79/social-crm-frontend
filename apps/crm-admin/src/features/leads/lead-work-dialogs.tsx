import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, Input, Select } from "@social-crm/ui";
import { useLeadPauseMutation, useLeadPriorityMutation, usePermissions, useQuickAddLeadMutation, type Lead } from "@social-crm/api";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { useWhen } from "./lead-archive";

export type LeadWorkAction = "pause" | "resume" | "priority";

/** Pausing, continuing and priority all ask for a reason, which the history keeps. */
export function LeadWorkDialog({ lead, action, onClose }: { lead: Lead; action: LeadWorkAction; onClose: () => void }) {
  const { copy } = useI18n();
  const pause = useLeadPauseMutation();
  const priority = useLeadPriorityMutation();
  const [reason, setReason] = useState(action === "priority" ? lead.priorityReason ?? "" : "");
  const texts = {
    pause: {
      title: copy({ en: "Pause this record", vi: "Tạm dừng hồ sơ" }),
      description: copy({
        en: "The step stays as it is. Until someone continues, the person cannot be nominated or moved, and nothing about their application can change.",
        vi: "Trạng thái hiện tại được giữ nguyên. Trong thời gian tạm dừng, hồ sơ không thể được tiến cử, chuyển bước hoặc thay đổi thông tin ứng tuyển."
      }),
      confirm: copy({ en: "Pause", vi: "Tạm dừng" })
    },
    resume: {
      title: copy({ en: "Continue this record", vi: "Tiếp tục xử lý hồ sơ" }),
      description: copy({ en: "Work continues from the step the person was at.", vi: "Hồ sơ được xử lý tiếp từ đúng bước trước khi tạm dừng." }),
      confirm: copy({ en: "Continue", vi: "Tiếp tục xử lý" })
    },
    priority: {
      title: copy({ en: "Priority handling", vi: "Ưu tiên xử lý riêng" }),
      description: copy({ en: "The record gets a mark in the list. The candidate score does not change.", vi: "Hồ sơ được đánh dấu trong danh sách. Điểm ứng viên không thay đổi." }),
      confirm: copy({ en: "Save", vi: "Lưu" })
    }
  }[action];
  const mutation = action === "priority" ? priority : pause;

  return (
    <ConfirmationDialog
      open
      title={texts.title}
      description={texts.description}
      confirmLabel={texts.confirm}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!reason.trim()}
      isPending={mutation.isPending}
      onCancel={onClose}
      onConfirm={() => {
        if (action === "priority") priority.mutate({ id: lead.id, reason: reason.trim() }, { onSuccess: onClose });
        else pause.mutate({ id: lead.id, action, reason: reason.trim() }, { onSuccess: onClose });
      }}
    >
      <div className="mt-4 text-left">
        <Input label={copy({ en: "Reason", vi: "Lý do" })} maxLength={action === "priority" ? 300 : 500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </ConfirmationDialog>
  );
}

export function LeadPausedNotice({ lead, onResume }: { lead: Lead; onResume: () => void }) {
  const { copy } = useI18n();
  const { canTransitionLeadStatus } = usePermissions();
  const when = useWhen();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 text-sm leading-6">
        <Badge tone="warning">{copy({ en: "Paused", vi: "Hồ sơ đang tạm dừng" })}</Badge>
        <div className="mt-1 break-words">{lead.pausedReason}</div>
        <div className="text-[13px] text-amber-800">{[lead.pausedBy, when(lead.pausedAt)].filter(Boolean).join(" · ")}</div>
      </div>
      {canTransitionLeadStatus ? (
        <Button variant="secondary" size="sm" onClick={onResume}>{copy({ en: "Continue", vi: "Tiếp tục xử lý" })}</Button>
      ) : null}
    </div>
  );
}

export const LEAD_SOURCES = [
  { value: "facebook", en: "Facebook", vi: "Facebook" },
  { value: "zalo", en: "Zalo", vi: "Zalo" },
  { value: "tiktok", en: "TikTok", vi: "TikTok" },
  { value: "website", en: "Website", vi: "Website" },
  { value: "gioi_thieu", en: "Referral", vi: "Người quen giới thiệu" },
  { value: "direct", en: "Direct (office or phone)", vi: "Trực tiếp (đến văn phòng hoặc gọi điện)" }
];

/** A name and a phone are enough. A phone the CRM already has opens that person instead. */
export function QuickAddLeadDialog({ onClose }: { onClose: () => void }) {
  const { copy } = useI18n();
  const navigate = useNavigate();
  const add = useQuickAddLeadMutation();
  const [form, setForm] = useState({ fullName: "", phone: "", leadSource: "" });
  const found = add.data?.existed ? add.data : null;
  const open = (id: string) => navigate(`/leads/${id}`);
  const set = (patch: Partial<typeof form>) => {
    add.reset();
    setForm((current) => ({ ...current, ...patch }));
  };

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Add a candidate", vi: "Thêm ứng viên" })}
      description={copy({ en: "You can fill in the rest on the form later.", vi: "Các thông tin còn lại có thể bổ sung sau trong Form." })}
      confirmLabel={found ? copy({ en: "Open the existing record", vi: "Mở hồ sơ đã có" }) : copy({ en: "Add candidate", vi: "Thêm ứng viên" })}
      pendingLabel={copy({ en: "Adding…", vi: "Đang thêm…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!form.fullName.trim() || !form.phone.trim() || !form.leadSource}
      isPending={add.isPending}
      onCancel={onClose}
      onConfirm={() =>
        found ? open(found.id) : add.mutate(form, { onSuccess: (result) => { if (!result.existed) open(result.id); } })
      }
    >
      <div className="mt-4 space-y-3 text-left">
        <Input label={copy({ en: "Full name", vi: "Họ và tên" })} maxLength={110} value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} />
        <Input
          label={copy({ en: "Phone", vi: "Số điện thoại" })}
          type="tel"
          maxLength={32}
          hint={copy({ en: "A number from abroad starts with + and the country code.", vi: "Số nước ngoài cần bắt đầu bằng dấu + và mã quốc gia." })}
          value={form.phone}
          onChange={(e) => set({ phone: e.target.value })}
        />
        <Select label={copy({ en: "Heard of us through", vi: "Nguồn ứng viên" })} value={form.leadSource} onChange={(e) => set({ leadSource: e.target.value })}>
          <option value="">{copy({ en: "Choose a source", vi: "Chọn nguồn" })}</option>
          {LEAD_SOURCES.map((source) => <option key={source.value} value={source.value}>{copy(source)}</option>)}
        </Select>
        {found ? (
          <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {found.archived
              ? copy({ en: "This phone belongs to an archived record. Nothing was added.", vi: "Số điện thoại này thuộc về một hồ sơ đã lưu trữ. Hệ thống không tạo hồ sơ mới." })
              : copy({ en: "This phone already belongs to a record. Nothing was added.", vi: "Số điện thoại này đã có hồ sơ. Hệ thống không tạo hồ sơ mới." })}
          </p>
        ) : null}
      </div>
    </ConfirmationDialog>
  );
}
