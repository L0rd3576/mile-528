-- Every problem report with what was shown, newest first.
SELECT r.id, r.created_at, r.kind, r.topic, r.target, r.reason, r.note, s.body AS shown
FROM mcat_reports r JOIN mcat_shown s ON s.id = r.shown_id
WHERE r.deleted_at IS NULL
ORDER BY r.id DESC
