import { describe, expect, it } from "vitest";
import type { ThreadSummary } from "@social-crm/api";
import { phoneOwner, threadLabel, threadSubtitle, threadTitle } from "./format";

const vi = (text: { en: string; vi: string }) => text.vi;
const thread = (over: object) => ({ id: "abcd-1", channel: "zalo", lead_id: null, lead: null, ...over }) as ThreadSummary;

describe("a conversation nobody is linked to", () => {
  it("shows the name on the platform and says that it is not linked", () => {
    expect(threadTitle(thread({ displayName: "Lan" }), vi)).toBe("Lan");
    expect(threadTitle(thread({}), vi)).toBe("Người dùng Zalo");
    expect(threadSubtitle(thread({}), vi)).toBe("Zalo OA · Chưa liên kết hồ sơ");
  });

  it("shows the person once linked", () => {
    const linked = thread({ displayName: "lan_98", lead_id: "l", lead: { id: "l", fullName: "Nguyễn Lan", phone: "0912345678" } });
    expect(threadTitle(linked, vi)).toBe("Nguyễn Lan");
    expect(threadSubtitle(linked, vi)).toBe("Zalo OA · 0912345678");
  });
});

it("tells two conversations on one channel apart, and leaves a single one short", () => {
  const all = [{ id: "1111-a", channel: "zalo", displayName: "Lan" }, { id: "2222-b", channel: "zalo" }, { id: "3333-c", channel: "facebook" }];
  expect(all.map((one) => threadLabel(one, all))).toEqual(["Zalo OA · Lan", "Zalo OA · 2222", "Facebook"]);
});

it("finds who has the phone only when that is the problem", () => {
  const refused = (message: unknown) => ({ response: { data: { message } } });
  const lead = { id: "l", name: "An", archived: false };
  expect(phoneOwner(refused({ code: "phone_in_use", lead }))).toEqual(lead);
  expect(phoneOwner(refused({ message: "x" }))).toBeNull();
  expect(phoneOwner(new Error("offline"))).toBeNull();
});
