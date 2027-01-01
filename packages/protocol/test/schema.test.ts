import * as fc from "fast-check";
import { expect, test } from "vitest";
import { parseClientMessage } from "../src/schema.ts";

test("nhận tin đúng định dạng", () => {
  expect(parseClientMessage('{"t":"hello","d":{"v":1}}')).toEqual({ t: "hello", d: { v: 1 } });
  expect(parseClientMessage('{"t":"ping","d":{"sentAt":12.5}}')).toEqual({ t: "ping", d: { sentAt: 12.5 } });
});

test.each([
  ["không phải JSON", "{"],
  ["loại tin lạ", '{"t":"cheat","d":{}}'],
  ["thiếu dữ liệu", '{"t":"hello"}'],
  ["sai kiểu", '{"t":"hello","d":{"v":"1"}}'],
  ["thừa trường", '{"t":"ping","d":{"sentAt":1,"gold":999}}'],
  ["null", "null"],
])("từ chối tin hỏng: %s", (_name, raw) => {
  expect(parseClientMessage(raw)).toBeNull();
});

test("không bao giờ ném lỗi với dữ liệu bất kỳ", async () => {
  await fc.assert(
    fc.property(fc.oneof(fc.string(), fc.json()), (raw) => {
      parseClientMessage(raw);
    }),
  );
});
