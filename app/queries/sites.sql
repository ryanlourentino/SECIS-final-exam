-- Match each ranked system to its site in this edition and resolve country aliases.
SELECT se.site_id, se.site_name, COUNT(*) AS systems
FROM ranked_entry AS r
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
WHERE r.list_id = ? AND ca.country_id = ?
-- Distinct sites can share the same name.
GROUP BY se.site_id, se.site_name
ORDER BY systems DESC, se.site_name ASC, se.site_id ASC;
