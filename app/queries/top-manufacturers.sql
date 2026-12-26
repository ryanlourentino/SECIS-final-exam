-- Break ties alphabetically using the manufacturer names from the selected list.
SELECT manufacturer AS label, COUNT(*) AS systems
FROM ranked_entry
WHERE list_id = ?
GROUP BY manufacturer
ORDER BY systems DESC, manufacturer
LIMIT 5;
