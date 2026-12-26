-- Count each category before applying the display filter.
SELECT category, COUNT(*) AS systems
FROM classified
GROUP BY category;
