-- Use the canonical country names for the selected continent.
SELECT country_name
FROM country
WHERE continent = ?
ORDER BY country_name ASC;
