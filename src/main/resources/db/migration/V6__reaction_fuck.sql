-- Allow the FUCK reaction: replace the CHECK constraint on posts_likes.type.
DO $$
DECLARE c record;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
             WHERE conrelid = 'posts_likes'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%type%'
    LOOP
        EXECUTE format('ALTER TABLE posts_likes DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

ALTER TABLE posts_likes
    ADD CONSTRAINT posts_likes_type_check CHECK (type IN ('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY', 'FUCK'));
