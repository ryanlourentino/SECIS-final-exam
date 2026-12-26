-- Pair by stable system ID. The second branch adds only systems new to the later list.
WITH earlier AS (
  SELECT system_id, `rank` AS old_rank FROM ranked_entry WHERE list_id = ?
), later AS (
  SELECT system_id, `rank` AS new_rank FROM ranked_entry WHERE list_id = ?
), pairs AS (
  SELECT e.system_id, e.old_rank, l.new_rank
  FROM earlier e LEFT JOIN later l ON l.system_id = e.system_id
  UNION ALL
  SELECT l.system_id, NULL, l.new_rank
  FROM later l LEFT JOIN earlier e ON e.system_id = l.system_id
  WHERE e.system_id IS NULL
), classified AS (
  SELECT system_id, old_rank, new_rank,
         CAST(old_rank AS SIGNED) - CAST(new_rank AS SIGNED) AS movement,
         CASE WHEN old_rank IS NULL THEN 'entered'
              WHEN new_rank IS NULL THEN 'exited'
              WHEN old_rank > new_rank THEN 'improved'
              WHEN old_rank < new_rank THEN 'declined'
              ELSE 'unchanged' END AS category
  FROM pairs
)
