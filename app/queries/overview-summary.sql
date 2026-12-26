-- Aggregate each edition once for the summary, previous-edition changes and trend.
SELECT le.list_id, le.year, le.month, COUNT(*) AS systems,
       COUNT(DISTINCT ca.country_id) AS countries,
       COUNT(DISTINCT r.site_id) AS sites, SUM(r.rmax_tflops) AS performance
FROM list_edition AS le
JOIN ranked_entry AS r ON r.list_id = le.list_id
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
GROUP BY le.list_id, le.year, le.month
ORDER BY le.year, le.month;
