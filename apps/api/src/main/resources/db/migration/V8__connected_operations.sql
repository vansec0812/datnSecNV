-- Nối hồ sơ, kiểm kê, giám định và thiết bị thành một luồng truy xuất được.

-- 1. Tài khoản quản trị kỹ thuật, không có quyền đọc hồ sơ.
ALTER TABLE account DROP CONSTRAINT account_role_check;
ALTER TABLE account ADD CONSTRAINT account_role_check
  CHECK (role IN ('REPORTER','OFFICER','FAMILY','VOLUNTEER','RESTORER','ADMIN'));
ALTER TABLE account ADD COLUMN active boolean NOT NULL DEFAULT true;

-- 2. Người phụ trách, ghi chú nội bộ và đề nghị xem lại.
ALTER TABLE case_file ADD COLUMN assigned_to varchar(60) REFERENCES account;
CREATE TABLE case_note (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES case_file,
  body text NOT NULL,
  actor varchar(60) NOT NULL REFERENCES account,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX case_note_by_case ON case_note(case_id,id);
CREATE TABLE case_request (
  id uuid PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES case_file,
  username varchar(60) NOT NULL REFERENCES account,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  reply text,
  replied_by varchar(60) REFERENCES account,
  replied_at timestamptz,
  CHECK ((reply IS NULL) = (replied_by IS NULL) AND (reply IS NULL) = (replied_at IS NULL))
);
-- Mỗi người chỉ có một đề nghị đang chờ trên một hồ sơ.
CREATE UNIQUE INDEX case_request_open ON case_request(case_id,username) WHERE replied_at IS NULL;
ALTER TABLE attachment ADD COLUMN sha256 char(64);
ALTER TABLE attachment ADD COLUMN created_at timestamptz;
ALTER TABLE attachment ALTER COLUMN created_at SET DEFAULT now();

ALTER TABLE grant_history ADD COLUMN note text;

-- 3. Hộp việc. Tiêu đề chỉ chứa mã, không chép nội dung hồ sơ.
CREATE TABLE notification (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username varchar(60) NOT NULL REFERENCES account,
  title varchar(200) NOT NULL,
  link varchar(200) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX notification_inbox ON notification(username,id DESC);

CREATE TABLE access_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor varchar(60) NOT NULL REFERENCES account,
  action varchar(40) NOT NULL,
  object_type varchar(20) NOT NULL,
  object_id text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX access_log_object ON access_log(object_type,object_id,id DESC);

-- 4. Danh mục nghĩa trang mô phỏng. Kiểm kê không còn cố định ở sáu ô của khu A.
CREATE TABLE cemetery (
  code varchar(20) PRIMARY KEY,
  name varchar(140) NOT NULL,
  province varchar(80) NOT NULL
);
CREATE TABLE cemetery_area (
  code varchar(20) PRIMARY KEY,
  cemetery varchar(20) NOT NULL REFERENCES cemetery,
  name varchar(80) NOT NULL
);
CREATE TABLE cemetery_position (
  area varchar(20) NOT NULL REFERENCES cemetery_area,
  code varchar(12) NOT NULL,
  PRIMARY KEY (area,code)
);
INSERT INTO cemetery VALUES ('NT-MP-01','Nghĩa trang mô phỏng Đồi Sim','Địa bàn mô phỏng');
INSERT INTO cemetery_area VALUES ('A','NT-MP-01','Khu A'),('B','NT-MP-01','Khu B');
INSERT INTO cemetery_position SELECT 'A','A0'||n FROM generate_series(1,6) n;
INSERT INTO cemetery_position SELECT 'B','B0'||n FROM generate_series(1,4) n;

ALTER TABLE inventory_run ADD COLUMN area varchar(20) NOT NULL DEFAULT 'A' REFERENCES cemetery_area;
ALTER TABLE inventory_event DROP CONSTRAINT inventory_event_position_check;
ALTER TABLE inventory_event ADD CONSTRAINT inventory_event_position_check
  CHECK (position ~ '^[A-Z][0-9]{2}$');

-- Ảnh bia đã duyệt trở thành đầu mối tham khảo của hồ sơ, không phải kết luận danh tính.
CREATE TABLE case_evidence (
  id uuid PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES case_file,
  run_id uuid NOT NULL,
  event_id uuid NOT NULL,
  note text NOT NULL,
  linked_by varchar(60) NOT NULL REFERENCES account,
  linked_at timestamptz NOT NULL DEFAULT now(),
  removed_by varchar(60) REFERENCES account,
  removed_at timestamptz,
  remove_reason text,
  FOREIGN KEY (run_id,event_id) REFERENCES inventory_event(run_id,id),
  CHECK ((removed_at IS NULL) = (removed_by IS NULL) AND (removed_at IS NULL) = (remove_reason IS NULL))
);
CREATE UNIQUE INDEX case_evidence_once ON case_evidence(case_id,run_id,event_id) WHERE removed_at IS NULL;

-- 5. Trạm đo gắn với nơi lưu giữ hoặc hộp vận chuyển, mỗi trạm có ngưỡng riêng.
ALTER TABLE preservation_station
  ADD COLUMN name varchar(140) NOT NULL DEFAULT 'Trạm đo',
  ADD COLUMN kind varchar(20) NOT NULL DEFAULT 'STORAGE' CHECK (kind IN ('STORAGE','TRANSPORT')),
  ADD COLUMN humidity_max double precision NOT NULL DEFAULT 65,
  ADD COLUMN temperature_min double precision NOT NULL DEFAULT 10,
  ADD COLUMN temperature_max double precision NOT NULL DEFAULT 30,
  ADD COLUMN link_state varchar(10) CHECK (link_state IN ('ONLINE','OFFLINE')),
  ADD COLUMN link_changed_at timestamptz,
  ADD CHECK (temperature_min < temperature_max);
UPDATE preservation_station SET name='Kho tư liệu thử nghiệm' WHERE code='lab-01';
UPDATE preservation_station SET name='Kho tư liệu gắn thiết bị thật' WHERE code='archive-01';
INSERT INTO preservation_station(code,simulated,name,kind,humidity_max,temperature_min,temperature_max)
VALUES ('box-01',true,'Hộp vận chuyển mô phỏng số 1','TRANSPORT',70,2,25);

ALTER TABLE preservation_reading
  ADD COLUMN battery integer CHECK (battery BETWEEN 0 AND 100),
  ADD COLUMN lid_open boolean,
  ADD COLUMN water boolean;

ALTER TABLE preservation_alert DROP CONSTRAINT preservation_alert_kind_check;
ALTER TABLE preservation_alert ADD CONSTRAINT preservation_alert_kind_check
  CHECK (kind IN ('OFFLINE','HUMID','TEMPERATURE','LID_OPEN','WATER','BATTERY'));
DROP INDEX preservation_active;
CREATE UNIQUE INDEX preservation_active ON preservation_alert(station,kind) WHERE closed_at IS NULL;

-- 6. Kiện bàn giao của một lượt chuyển. Chỉ giữ mã và niêm phong, không chứa dữ liệu di truyền.
CREATE TABLE shipment (
  id uuid PRIMARY KEY,
  code varchar(24) NOT NULL UNIQUE,
  referral_id uuid NOT NULL REFERENCES dna_referral,
  station text NOT NULL REFERENCES preservation_station,
  seal_code varchar(60) NOT NULL,
  item_count integer NOT NULL CHECK (item_count BETWEEN 1 AND 200),
  state varchar(20) NOT NULL CHECK (state IN ('PREPARED','IN_TRANSIT','RECEIVED','QUARANTINED','CANCELLED')),
  version integer NOT NULL DEFAULT 0,
  sender varchar(60) NOT NULL REFERENCES account,
  receiver varchar(60) REFERENCES account,
  created_at timestamptz NOT NULL DEFAULT now(),
  departed_at timestamptz,
  received_at timestamptz,
  CHECK (receiver IS NULL OR receiver <> sender)
);
-- Một hộp đo chỉ theo một kiện, một lượt chuyển chỉ có một kiện đang mở.
CREATE UNIQUE INDEX shipment_station_open ON shipment(station) WHERE state IN ('PREPARED','IN_TRANSIT');
CREATE UNIQUE INDEX shipment_referral_open ON shipment(referral_id) WHERE state IN ('PREPARED','IN_TRANSIT');
CREATE TABLE shipment_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shipment_id uuid NOT NULL REFERENCES shipment,
  action varchar(20) NOT NULL,
  note text NOT NULL,
  actor varchar(60) NOT NULL REFERENCES account,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shipment_timeline ON shipment_event(shipment_id,id);

-- 7. Lịch sử chỉ được ghi thêm. Sửa sai bằng bản ghi mới, kèm người thực hiện và lý do.
CREATE FUNCTION forbid_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Lịch sử % chỉ được ghi thêm', TG_TABLE_NAME;
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_event','grant_history','dna_event','support_event','case_note',
                           'shipment_event','access_log','preservation_reading']
  LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION forbid_history_change()',
                   t || '_append_only', t);
  END LOOP;
END $$;
