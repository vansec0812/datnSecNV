import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Buffer } from "./buffer.mjs";

const file = () => join(mkdtempSync(join(tmpdir(), "tram-")), "queue.json");
const sample = (id, at = Date.now()) => ({ sampleId: id, measuredAt: new Date(at).toISOString() });

test("giữ thứ tự và còn nguyên sau khi khởi động lại", () => {
  const path = file();
  const first = new Buffer(path);
  first.add(sample("a"));
  first.add(sample("b"));
  const again = new Buffer(path);
  assert.equal(again.next().sampleId, "a");
  again.done("b");
  assert.equal(again.next().sampleId, "a");
  again.done("a");
  assert.equal(new Buffer(path).next().sampleId, "b");
});
test("bỏ mẫu cũ nhất khi đầy và mẫu quá hạn", () => {
  const queue = new Buffer(file(), 2);
  for (const id of ["a", "b", "c"]) queue.add(sample(id));
  assert.equal(queue.next().sampleId, "b");
  const old = new Buffer(file());
  old.add(sample("x", Date.now() - 25 * 3600 * 1000));
  old.add(sample("y"));
  assert.equal(old.next().sampleId, "y");
});
