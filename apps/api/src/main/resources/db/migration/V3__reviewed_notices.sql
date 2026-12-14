ALTER TABLE dna_event ADD COLUMN issuer text;
ALTER TABLE dna_event ADD COLUMN issued_on date;
ALTER TABLE dna_referral ADD COLUMN match_ref text;
ALTER TABLE dna_referral ADD COLUMN verification_ref text;
ALTER TABLE dna_referral ADD COLUMN notice_text text;
CREATE INDEX dna_timeline ON dna_event(referral_id,id);
CREATE INDEX support_timeline ON support_event(job_id,id);
