ALTER TABLE inventory_event
    ADD COLUMN detection text NOT NULL DEFAULT 'QR',
    ADD COLUMN detector_score double precision,
    ADD CONSTRAINT inventory_detection_check CHECK (
        (detection = 'QR' AND detector_score IS NULL)
        OR (detection = 'HOG_MLP_V1' AND detector_score IS NOT NULL AND detector_score BETWEEN 0 AND 1)
    );
