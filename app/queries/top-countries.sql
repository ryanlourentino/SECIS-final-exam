-- Combine country aliases before ranking the five largest system counts.
SELECT c.country_id, c.country_name AS label, COUNT(*) AS systems
FROM ranked_entry AS r
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
JOIN country AS c ON c.country_id = ca.country_id
WHERE r.list_id = ?
GROUP BY c.country_id, c.country_name
ORDER BY systems DESC, c.country_name
LIMIT 5;
