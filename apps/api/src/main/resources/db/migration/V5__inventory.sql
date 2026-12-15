CREATE TABLE inventory_run (
    id uuid PRIMARY KEY,
    owner text NOT NULL REFERENCES account,
    assignee text NOT NULL REFERENCES account,
    created_at timestamptz NOT NULL DEFAULT now(),
    heartbeat timestamptz,
    closed_at timestamptz
);

CREATE TABLE inventory_event (
    run_id uuid REFERENCES inventory_run,
    id uuid NOT NULL,
    position text NOT NULL CHECK (position ~ '^A0[1-6]$'),
    actor text NOT NULL REFERENCES account,
    source text NOT NULL CHECK (source IN ('DEMO','EXTRA','CAMERA','FILE')),
    sharpness integer NOT NULL CHECK (sharpness BETWEEN 0 AND 1000000),
    outcome text NOT NULL CHECK (outcome IN ('BLUR','CLEAR','DUPLICATE')),
    received_at timestamptz NOT NULL DEFAULT now(),
    decision text CHECK (decision IN ('APPROVED','RETAKE')),
    reviewed_by text REFERENCES account,
    reviewed_at timestamptz,
    PRIMARY KEY (run_id,id),
    UNIQUE (run_id,id,position)
);

CREATE TABLE inventory_slot (
    run_id uuid NOT NULL,
    position text NOT NULL,
    event_id uuid NOT NULL,
    jpeg text NOT NULL CHECK (length(jpeg) <= 60000),
    state text NOT NULL CHECK (state IN ('BLUR','PENDING','REVIEW','RETAKE','APPROVED')),
    ocr text,
    model text,
    PRIMARY KEY (run_id,position),
    FOREIGN KEY (run_id,event_id,position) REFERENCES inventory_event(run_id,id,position)
);
CREATE INDEX inventory_pending ON inventory_slot (run_id) WHERE state='PENDING';
