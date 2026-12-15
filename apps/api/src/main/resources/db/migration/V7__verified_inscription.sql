ALTER TABLE inventory_event
    ADD COLUMN inscription varchar(1200),
    ADD CONSTRAINT verified_inscription_check CHECK (
        inscription IS NULL OR (detection = 'HOG_MLP_V1' AND decision IS NOT DISTINCT FROM 'APPROVED')
    );
