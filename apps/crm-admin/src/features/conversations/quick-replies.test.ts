import { describe, expect, it } from "vitest";
import type { QuickReply } from "@social-crm/api/connect";
import { addToDraft, findReplies } from "./quick-replies";

const reply = (id: string, title: string, body: string, archived = false): QuickReply => ({
  id,
  title,
  body,
  archived,
  version: 1,
  updatedAt: "2026-12-25T00:00:00Z"
});
const replies = [
  reply("a", "Hẹn gọi lại", "Dạ em sẽ gọi lại sau ạ."),
  reply("b", "Đơn điện tử", "Đơn này ở Đài Bắc."),
  reply("c", "Hẹn cũ", "Không dùng nữa", true)
];
const ids = (search: string, archived = false) => findReplies(replies, search, archived).map((row) => row.id);

describe("findReplies", () => {
  it("shows the ones in use, or the archived ones, never both", () => {
    expect(ids("")).toEqual(["a", "b"]);
    expect(ids("", true)).toEqual(["c"]);
  });

  it("finds by name or text, with or without Vietnamese marks", () => {
    expect(ids("hen goi")).toEqual(["a"]);
    expect(ids("HẸN")).toEqual(["a"]);
    expect(ids("dai bac don")).toEqual(["b"]);
    expect(ids("khong co")).toEqual([]);
  });
});

describe("addToDraft", () => {
  it("adds below what is already typed", () => {
    expect(addToDraft("", "Dạ", 10)).toBe("Dạ");
    expect(addToDraft("  \n", "Dạ", 10)).toBe("Dạ");
    expect(addToDraft("Chào anh \n", "Dạ", 20)).toBe("Chào anh\nDạ");
  });

  it("refuses instead of cutting the text short", () => {
    expect(addToDraft("1234", "56789", 10)).toBe("1234\n56789");
    expect(addToDraft("1234", "567890", 10)).toBeNull();
  });
});
