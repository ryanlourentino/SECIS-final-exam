-- Include countries even when they have no systems in the selected edition.
SELECT country_id, country_name
FROM country
ORDER BY country_name;
