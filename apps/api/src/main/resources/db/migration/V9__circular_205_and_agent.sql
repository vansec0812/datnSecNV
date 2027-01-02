-- Đáp ứng Thông tư 205/2026/TT-BQP trong phạm vi mô phỏng và thêm trợ lý tra cứu cho cán bộ.

-- 1. Ngày nghỉ để tính hạn theo ngày làm việc. Quản trị bổ sung hằng năm theo thông báo chính thức.
CREATE TABLE holiday (
  day date PRIMARY KEY,
  name varchar(140) NOT NULL,
  source varchar(300) NOT NULL,
  created_by varchar(60) REFERENCES account
);
INSERT INTO holiday(day,name,source) VALUES
  ('2026-11-24','Ngày Văn hóa Việt Nam','Nghị quyết 28/2026/QH16'),
  ('2027-01-01','Tết Dương lịch','Bộ luật Lao động, Điều 112'),
  ('2027-02-04','Tết Nguyên đán Đinh Mùi','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-02-05','Tết Nguyên đán Đinh Mùi','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-02-08','Tết Nguyên đán Đinh Mùi','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-02-09','Tết Nguyên đán Đinh Mùi','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-02-10','Tết Nguyên đán Đinh Mùi','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-04-16','Giỗ Tổ Hùng Vương','Bộ luật Lao động, Điều 112'),
  ('2027-04-30','Ngày Chiến thắng','Bộ luật Lao động, Điều 112'),
  ('2027-05-03','Nghỉ bù ngày Quốc tế lao động','Bộ luật Lao động, Điều 111 và 112'),
  ('2027-07-27','Ngày Tổ quốc tri ân','Luật sửa đổi Bộ luật Lao động thông qua ngày 21/11/2026'),
  ('2027-09-02','Quốc khánh','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-09-03','Quốc khánh','Văn bản 10065/VPCP-KGVX ngày 02/10/2026'),
  ('2027-11-24','Ngày Văn hóa Việt Nam','Nghị quyết 28/2026/QH16');

-- 2. Hạn phối hợp ở Điều 23 và lời nhắc chỉ gửi một lần cho mỗi mốc.
ALTER TABLE dna_referral ADD COLUMN result_sent_at timestamptz;
CREATE TABLE reminder (
  key varchar(160) PRIMARY KEY,
  sent_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Mẫu thân nhân phải vào bảo quản dài hạn trong 72 giờ kể từ khi thu (Điều 15).
ALTER TABLE shipment
  ADD COLUMN content varchar(10) NOT NULL DEFAULT 'REMAINS' CHECK (content IN ('REMAINS','RELATIVE')),
  ADD COLUMN collected_at timestamptz,
  ADD CONSTRAINT shipment_collected CHECK ((content='RELATIVE') = (collected_at IS NOT NULL));

-- 4. Tủ lưu mẫu ở -20 đến -80 độ C (Điều 16) và kiểm soát ra vào khu vực lưu trữ (Điều 12, 16).
ALTER TABLE preservation_reading DROP CONSTRAINT preservation_reading_temperature_check;
ALTER TABLE preservation_reading ADD CONSTRAINT preservation_reading_temperature_check
  CHECK (temperature BETWEEN -90 AND 125);
INSERT INTO preservation_station(code,simulated,name,kind,humidity_max,temperature_min,temperature_max)
VALUES ('tu-01',true,'Tủ lưu mẫu mô phỏng','STORAGE',95,-80,-20);
ALTER TABLE preservation_alert DROP CONSTRAINT preservation_alert_kind_check;
ALTER TABLE preservation_alert ADD CONSTRAINT preservation_alert_kind_check
  CHECK (kind IN ('OFFLINE','HUMID','TEMPERATURE','LID_OPEN','WATER','BATTERY','DOOR'));
CREATE TABLE store_visit (
  id uuid PRIMARY KEY,
  station text NOT NULL REFERENCES preservation_station,
  actor varchar(60) NOT NULL REFERENCES account,
  purpose varchar(400) NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CHECK (ended_at IS NULL OR ended_at >= started_at)
);
CREATE UNIQUE INDEX store_visit_open ON store_visit(station,actor) WHERE ended_at IS NULL;
CREATE INDEX store_visit_time ON store_visit(station,started_at DESC);

-- 5. Đổi mật khẩu làm mất hiệu lực các phiên mở trước đó.
ALTER TABLE account ADD COLUMN password_changed_at timestamptz;

-- 6. Tìm không dấu và phân trang hàng đợi.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE INDEX case_file_created ON case_file(created_at DESC,id);
CREATE INDEX case_event_latest ON case_event(case_id,created_at DESC);

-- 7. Trợ lý tra cứu. Mỗi bước gọi công cụ được lưu để cán bộ kiểm tra lại.
CREATE TABLE agent_run (
  id uuid PRIMARY KEY,
  username varchar(60) NOT NULL REFERENCES account,
  case_id uuid REFERENCES case_file,
  question text NOT NULL,
  allow_story boolean NOT NULL,
  state varchar(10) NOT NULL CHECK (state IN ('QUEUED','RUNNING','DONE','FAILED')),
  provider varchar(20),
  model varchar(80),
  answer text,
  error varchar(300),
  input_tokens bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);
CREATE INDEX agent_run_owner ON agent_run(username,created_at DESC);
CREATE UNIQUE INDEX agent_run_active ON agent_run(username) WHERE state IN ('QUEUED','RUNNING');
CREATE TABLE agent_step (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id uuid NOT NULL REFERENCES agent_run,
  provider varchar(20) NOT NULL,
  tool varchar(40) NOT NULL,
  input text NOT NULL,
  output text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_step_run ON agent_step(run_id,id);
CREATE TRIGGER agent_step_append_only BEFORE UPDATE OR DELETE ON agent_step
  FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
-- Trợ lý chỉ soạn. Cán bộ sửa và bấm dùng thì nội dung mới vào hồ sơ dưới tên cán bộ.
CREATE TABLE agent_proposal (
  id uuid PRIMARY KEY,
  run_id uuid NOT NULL REFERENCES agent_run,
  case_id uuid NOT NULL REFERENCES case_file,
  kind varchar(12) NOT NULL CHECK (kind IN ('NOTE','SUPPLEMENT')),
  body text NOT NULL,
  reason text NOT NULL,
  state varchar(10) NOT NULL DEFAULT 'OPEN' CHECK (state IN ('OPEN','USED','DISMISSED')),
  final_body text,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state='OPEN') = (decided_at IS NULL)),
  CHECK ((state='USED') = (final_body IS NOT NULL))
);
CREATE INDEX agent_proposal_run ON agent_proposal(run_id);
