CREATE TABLE account (
  username varchar(60) PRIMARY KEY, display_name text NOT NULL,
  role varchar(20) NOT NULL CHECK (role IN ('REPORTER','OFFICER','FAMILY')),
  password_hash text NOT NULL
);
CREATE TABLE case_file (
  id uuid PRIMARY KEY, code varchar(24) NOT NULL UNIQUE,
  owner varchar(60) NOT NULL REFERENCES account, title varchar(140) NOT NULL,
  location text NOT NULL, source_note text NOT NULL, story text NOT NULL,
  status varchar(32) NOT NULL, version bigint NOT NULL DEFAULT 0,
  request_key uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner,request_key)
);
CREATE TABLE case_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, case_id uuid NOT NULL REFERENCES case_file,
  status text NOT NULL, message text NOT NULL, actor text NOT NULL REFERENCES account,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE tracking_grant (
  case_id uuid REFERENCES case_file, username varchar(60) REFERENCES account,
  state text NOT NULL CHECK (state IN ('REQUESTED','GRANTED','REVOKED','DENIED')),
  reason text NOT NULL, PRIMARY KEY(case_id,username)
);
CREATE TABLE grant_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, case_id uuid NOT NULL REFERENCES case_file,
  username varchar(60) NOT NULL REFERENCES account, state text NOT NULL, actor text NOT NULL REFERENCES account,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE attachment (
  id uuid PRIMARY KEY, case_id uuid NOT NULL REFERENCES case_file,
  original_name text NOT NULL, content_type text NOT NULL, size_bytes bigint NOT NULL,
  uploaded_by text NOT NULL REFERENCES account, shared boolean NOT NULL DEFAULT false
);
CREATE INDEX ix_case_event ON case_event(case_id,id);
CREATE INDEX ix_grant_user ON tracking_grant(username,state);
CREATE INDEX ix_case_owner ON case_file(owner,created_at);
