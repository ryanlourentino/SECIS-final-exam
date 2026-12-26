-- Match each computer to the site and canonical country for its edition.
SELECT r.`rank`, r.system_id, r.computer, se.site_name, r.manufacturer, c.country_name, r.rmax_tflops
FROM ranked_entry AS r
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
JOIN country AS c ON c.country_id = ca.country_id
-- Include both endpoints of the requested range.
WHERE r.list_id = ? AND r.`rank` BETWEEN ? AND ?
ORDER BY r.`rank` ASC;
