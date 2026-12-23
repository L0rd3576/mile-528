-- One page of answers with what was shown, newest first. `before` is the id of the last one already read, or '~'.
SELECT a.id, a.created_at, a.activity, a.stage_no, a.stages, a.answer, a.correct, a.self_rated, a.confidence, s.body AS shown
FROM mcat_attempts a JOIN mcat_shown s ON s.id = a.shown_id
WHERE a.id < :before AND a.deleted_at IS NULL
ORDER BY a.id DESC
LIMIT :size
