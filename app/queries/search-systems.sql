-- Search every appearance but display the latest description only once per system.
WITH appearances AS (
  SELECT r.system_id, r.computer, r.manufacturer, se.site_name, le.year, le.month,
         ROW_NUMBER() OVER (PARTITION BY r.system_id ORDER BY le.year DESC, le.month DESC) AS recency,
         MAX(LOCATE(LOWER(?), LOWER(CONCAT_WS(' ', r.system_id, r.computer, r.manufacturer, se.site_name))) > 0)
           OVER (PARTITION BY r.system_id) AS matched
  FROM ranked_entry AS r
  JOIN list_edition AS le ON le.list_id = r.list_id
  JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
)
SELECT system_id, computer, manufacturer, site_name
FROM appearances
WHERE recency = 1 AND matched = 1
ORDER BY (CAST(system_id AS CHAR) = ?) DESC, year DESC, month DESC, system_id
LIMIT 10;
