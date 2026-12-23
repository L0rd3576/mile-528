-- The last answer to every item of a topic.
SELECT item, run, stage_no, stages, id
FROM (
  SELECT item, run, stage_no, stages, id, row_number() OVER (PARTITION BY item ORDER BY id DESC) AS place
  FROM mcat_attempts
  WHERE topic = :topic AND deleted_at IS NULL
)
WHERE place = 1
