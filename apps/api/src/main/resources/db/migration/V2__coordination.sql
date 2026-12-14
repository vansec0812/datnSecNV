ALTER TABLE account DROP CONSTRAINT account_role_check;
ALTER TABLE account ADD CONSTRAINT account_role_check CHECK(role IN ('REPORTER','OFFICER','FAMILY','VOLUNTEER','RESTORER'));
CREATE TABLE support_job (
 id uuid PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('PHOTO','VOLUNTEER')),
 case_id uuid REFERENCES case_file, owner_name text NOT NULL REFERENCES account,
 assignee text NOT NULL REFERENCES account, title text NOT NULL, instructions text NOT NULL,
 state text NOT NULL, version integer NOT NULL DEFAULT 0,
 approved_file uuid, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE support_file (
 id uuid PRIMARY KEY, job_id uuid NOT NULL REFERENCES support_job, original_name text NOT NULL,
 content_type text NOT NULL, size_bytes bigint NOT NULL, version integer NOT NULL,
 UNIQUE(job_id,version), UNIQUE(job_id,id)
);
ALTER TABLE support_job ADD FOREIGN KEY(id,approved_file) REFERENCES support_file(job_id,id);
CREATE TABLE support_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, job_id uuid NOT NULL REFERENCES support_job,
 actor text NOT NULL REFERENCES account, state text NOT NULL, note text NOT NULL,
 file_id uuid REFERENCES support_file, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_assigned ON support_job(assignee,created_at);
CREATE TABLE dna_referral (
 id uuid PRIMARY KEY, case_id uuid NOT NULL REFERENCES case_file, recipient text NOT NULL REFERENCES account,
 destination text NOT NULL, state text NOT NULL, version integer NOT NULL DEFAULT 0,
 remains_ref text, relative_ref text, conclusion_ref text, decision_ref text, entered_by text REFERENCES account,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE dna_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, referral_id uuid NOT NULL REFERENCES dna_referral,
 action text NOT NULL, state text NOT NULL, document_ref text NOT NULL, note text NOT NULL,
 actor text NOT NULL REFERENCES account, public_note text, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dna_by_case ON dna_referral(case_id);
CREATE UNIQUE INDEX dna_document_once ON dna_event(referral_id,action,document_ref) WHERE action IN ('CONCLUSION','DECISION','CORRECT');
CREATE TABLE ai_job (
 id uuid PRIMARY KEY, case_id uuid NOT NULL REFERENCES case_file, requested_by text NOT NULL REFERENCES account,
 kind text NOT NULL CHECK(kind IN ('OCR','RANK')), source_file uuid REFERENCES attachment, state text NOT NULL,
 result_json text, review_note text, reviewed_by text REFERENCES account,
 attempts integer NOT NULL DEFAULT 0, started_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ai_excerpt (
 case_id uuid PRIMARY KEY REFERENCES case_file, excerpt text NOT NULL,
 updated_by text NOT NULL REFERENCES account
);
ALTER TABLE ai_job ADD COLUMN input_text text;
