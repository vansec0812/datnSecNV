CREATE TABLE preservation_station (
  code text PRIMARY KEY,
  simulated boolean NOT NULL
);
INSERT INTO preservation_station(code, simulated) VALUES ('lab-01', true), ('archive-01', false);

CREATE TABLE preservation_reading (
  station text NOT NULL REFERENCES preservation_station,
  sample_id uuid NOT NULL,
  measured_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  humidity double precision NOT NULL CHECK(humidity BETWEEN 0 AND 100),
  temperature double precision NOT NULL CHECK(temperature BETWEEN -40 AND 125),
  PRIMARY KEY(station,sample_id),
  UNIQUE(station,measured_at)
);

CREATE TABLE preservation_alert (
  id uuid PRIMARY KEY,
  station text NOT NULL REFERENCES preservation_station,
  kind text NOT NULL CHECK(kind in ('OFFLINE','HUMID')),
  opened_at timestamptz NOT NULL,
  acknowledged_at timestamptz,
  acknowledged_by text REFERENCES account,
  closed_at timestamptz,
  CHECK((acknowledged_at IS NULL) = (acknowledged_by IS NULL))
);
CREATE UNIQUE INDEX preservation_active ON preservation_alert(station) WHERE closed_at IS NULL;
CREATE INDEX preservation_history ON preservation_alert(station,opened_at DESC);
