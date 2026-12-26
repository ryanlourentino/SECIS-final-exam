-- Read the configuration and hosting site reported for the same system and edition.
SELECT r.system_id, r.list_id, r.computer, r.manufacturer, r.total_cores, r.year_appear,
       r.rmax_tflops, r.rpeak_tflops, r.`rank`,
       ROUND(100 * r.rmax_tflops / NULLIF(r.rpeak_tflops, 0), 1) AS efficiency,
       se.site_name, se.segment, c.country_name, c.region, c.continent
FROM ranked_entry AS r
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
JOIN country AS c ON c.country_id = ca.country_id
WHERE r.system_id = ? AND r.list_id = ?;
