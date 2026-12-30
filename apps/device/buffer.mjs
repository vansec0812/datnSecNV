// Hàng đợi trên đĩa của trạm. Mất mạng hoặc khởi động lại vẫn giữ số đo theo đúng thứ tự.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

export const MAX_AGE_MS = 23 * 3600 * 1000;

export class Buffer {
  constructor(path, limit = 2000) {
    this.path = path;
    this.limit = limit;
    try {
      this.items = JSON.parse(readFileSync(path, "utf8"));
      if (!Array.isArray(this.items)) this.items = [];
    } catch {
      this.items = [];
    }
  }
  save() {
    writeFileSync(this.path + ".tmp", JSON.stringify(this.items));
    renameSync(this.path + ".tmp", this.path);
  }
  add(item) {
    this.items.push(item);
    // Đầy thì bỏ mẫu cũ nhất, máy chủ sẽ thấy khoảng trống thay vì số đo bịa.
    if (this.items.length > this.limit) this.items.splice(0, this.items.length - this.limit);
    this.save();
  }
  /** Mẫu quá hạn bị máy chủ từ chối, bỏ trước để không chặn hàng đợi. */
  next(now = Date.now()) {
    const before = this.items.length;
    while (this.items.length && now - Date.parse(this.items[0].measuredAt) > MAX_AGE_MS)
      this.items.shift();
    if (before !== this.items.length) this.save();
    return this.items[0];
  }
  done(sampleId) {
    if (this.items[0]?.sampleId === sampleId) {
      this.items.shift();
      this.save();
    }
  }
}
