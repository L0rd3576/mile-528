-- The newest answer of all, to go on with an item that was left in the middle.
SELECT topic, item, run, stage_no, stages, id
FROM mcat_attempts
WHERE deleted_at IS NULL
ORDER BY id DESC
LIMIT 1
