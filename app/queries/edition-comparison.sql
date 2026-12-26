-- Use the later description and country where available, otherwise the earlier ones.
SELECT p.*, r.computer, c.country_name
FROM classified p
JOIN ranked_entry r ON r.system_id = p.system_id
 AND r.list_id = CASE WHEN p.new_rank IS NULL THEN ? ELSE ? END
JOIN site_edition se ON se.site_id = r.site_id AND se.list_id = r.list_id
JOIN country_alias ca ON ca.source_country_name = se.source_country_name
JOIN country c ON c.country_id = ca.country_id
WHERE ? = 'all' OR p.category = ?
ORDER BY FIELD(p.category, 'improved', 'declined', 'unchanged', 'entered', 'exited'),
         ABS(p.movement) DESC, COALESCE(p.new_rank, p.old_rank), p.system_id
LIMIT ? OFFSET ?;
