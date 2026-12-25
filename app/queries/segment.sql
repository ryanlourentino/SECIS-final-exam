-- Count ranked systems using the site's segment in the selected edition.
SELECT se.segment, COUNT(*) AS systems
FROM ranked_entry AS r
JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
WHERE r.list_id = ?
GROUP BY se.segment
ORDER BY systems DESC, se.segment ASC;
