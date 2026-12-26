-- Calculate statistics over appearances before selecting the most recent site and rank.
WITH appearances AS (
  SELECT r.system_id, r.list_id, r.site_id, r.computer, r.manufacturer, r.`rank`,
         le.year, le.month, MIN(r.`rank`) OVER () AS best_rank,
         COUNT(*) OVER () AS appearances,
         FIRST_VALUE(le.year) OVER w AS first_year, FIRST_VALUE(le.month) OVER w AS first_month
  FROM ranked_entry AS r
  JOIN list_edition AS le ON le.list_id = r.list_id
  WHERE r.system_id = ?
  WINDOW w AS (ORDER BY le.year, le.month)
)
SELECT a.*, se.site_name, c.country_name
FROM appearances AS a
JOIN site_edition AS se ON se.list_id = a.list_id AND se.site_id = a.site_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
JOIN country AS c ON c.country_id = ca.country_id
ORDER BY a.year DESC, a.month DESC
LIMIT 1;
