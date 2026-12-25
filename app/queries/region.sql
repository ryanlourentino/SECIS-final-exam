-- Match both site and edition so each ranked system contributes exactly once.
SELECT le.list_id, le.year, le.month, c.region,
       SUM(r.rmax_tflops) AS total_rmax,
       COUNT(*) AS systems
FROM ranked_entry AS r
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
JOIN list_edition AS le ON le.list_id = se.list_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
JOIN country AS c ON c.country_id = ca.country_id
WHERE (? IS NULL OR le.list_id = ?)
GROUP BY le.list_id, le.year, le.month, c.region
ORDER BY le.year DESC, le.month DESC, total_rmax DESC, c.region ASC;
