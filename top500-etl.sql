-- Create a dedicated database with exact comparisons for source labels.
CREATE DATABASE IF NOT EXISTS top500_exam
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

-- Make top500_exam the database for this import session.
USE top500_exam;

-- Use the same UTF-8 encoding for SQL literals as for the TSV data.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_bin;

-- Reject invalid writes and use standard MySQL backslash escapes for TSV delimiters.
SET SESSION sql_mode = 'STRICT_ALL_TABLES,ONLY_FULL_GROUP_BY,NO_ENGINE_SUBSTITUTION';

-- Create one edition per source list ID, with the release date as an alternate key.
CREATE TABLE IF NOT EXISTS list_edition (
    list_id INT UNSIGNED NOT NULL,
    `year` SMALLINT UNSIGNED NOT NULL,
    `month` TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (list_id),
    UNIQUE (`year`, `month`),
    CHECK (`month` BETWEEN 1 AND 12)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin;

-- Create one stable identity for each source system ID.
CREATE TABLE IF NOT EXISTS supercomputer (
    system_id INT UNSIGNED NOT NULL PRIMARY KEY
) ENGINE = InnoDB;

-- Create one stable identity for each source site ID.
CREATE TABLE IF NOT EXISTS site (
    site_id INT UNSIGNED NOT NULL PRIMARY KEY
) ENGINE = InnoDB;

-- Store each canonical country label and its source geography once.
CREATE TABLE IF NOT EXISTS country (
    country_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    country_name VARCHAR(128) NOT NULL UNIQUE,
    region VARCHAR(128) NOT NULL,
    continent VARCHAR(64) NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin;

-- Link each exact country label from the TSV to its canonical country.
CREATE TABLE IF NOT EXISTS country_alias (
    source_country_name VARCHAR(128) NOT NULL PRIMARY KEY,
    country_id INT UNSIGNED NOT NULL,
    FOREIGN KEY (country_id) REFERENCES country (country_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin;

-- Store the site name, country label, and segment reported in each edition.
CREATE TABLE IF NOT EXISTS site_edition (
    list_id INT UNSIGNED NOT NULL,
    site_id INT UNSIGNED NOT NULL,
    site_name VARCHAR(255) NOT NULL,
    source_country_name VARCHAR(128) NOT NULL,
    segment VARCHAR(64) NOT NULL,
    PRIMARY KEY (list_id, site_id),
    FOREIGN KEY (list_id) REFERENCES list_edition (list_id),
    FOREIGN KEY (site_id) REFERENCES site (site_id),
    FOREIGN KEY (source_country_name) REFERENCES country_alias (source_country_name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin;

-- Store each rank and system once per edition, at a site in that same edition.
CREATE TABLE IF NOT EXISTS ranked_entry (
    list_id INT UNSIGNED NOT NULL,
    `rank` SMALLINT UNSIGNED NOT NULL,
    system_id INT UNSIGNED NOT NULL,
    site_id INT UNSIGNED NOT NULL,
    manufacturer VARCHAR(255) NOT NULL,
    computer VARCHAR(255) NOT NULL,
    rmax_tflops DECIMAL(18, 1) NOT NULL,
    rpeak_tflops DECIMAL(18, 1) NOT NULL,
    year_appear SMALLINT UNSIGNED NOT NULL,
    total_cores INT UNSIGNED NOT NULL,
    PRIMARY KEY (list_id, `rank`),
    UNIQUE (list_id, system_id),
    FOREIGN KEY (system_id) REFERENCES supercomputer (system_id),
    FOREIGN KEY (list_id, site_id) REFERENCES site_edition (list_id, site_id),
    CHECK (`rank` > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin;

-- Create session-local staging in the TSV's column order, with all values as text.
CREATE TEMPORARY TABLE top500_raw (
    list_id TEXT NOT NULL,
    `year` TEXT NOT NULL,
    `month` TEXT NOT NULL,
    `rank` TEXT NOT NULL,
    system_id TEXT NOT NULL,
    manufacturer TEXT NOT NULL,
    computer TEXT NOT NULL,
    rmax_tflops TEXT NOT NULL,
    rpeak_tflops TEXT NOT NULL,
    source_country_name TEXT NOT NULL,
    year_appear TEXT NOT NULL,
    total_cores TEXT NOT NULL,
    segment TEXT NOT NULL,
    site_id TEXT NOT NULL,
    site_name TEXT NOT NULL,
    region TEXT NOT NULL,
    continent TEXT NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin;

-- Read the UTF-8 TSV from the server, skip its header, and keep quotes and escapes literal.
LOAD DATA INFILE '/var/lib/mysql-files/data.tsv'
INTO TABLE top500_raw
CHARACTER SET utf8mb4
FIELDS TERMINATED BY '\t' ENCLOSED BY '' ESCAPED BY ''
LINES TERMINATED BY '\n'
IGNORE 1 LINES;

-- Capture import diagnostics before running any other statement.
GET DIAGNOSTICS @top500_import_conditions = NUMBER;

-- Remove the ETL procedure if a previous run stopped before cleaning it up.
DROP PROCEDURE IF EXISTS seed_top500_exam;

-- Let the mysql client read the entire procedure as one statement.
DELIMITER $$

-- Define the validation, transformation, load, and reconciliation steps.
CREATE PROCEDURE seed_top500_exam(IN import_conditions INT)
BEGIN
    -- Roll back target writes and report the original issue if the ETL fails.
    DECLARE EXIT HANDLER FOR SQLEXCEPTION, SQLWARNING
    BEGIN
        -- Undo all writes performed in the current transaction.
        ROLLBACK;
        -- Return the diagnostic as an error so the client stops even after a warning.
        RESIGNAL SQLSTATE '45000';
    END;

    -- Require a clean import with exactly one staged row per ranked entry.
    IF import_conditions <> 0 OR (SELECT COUNT(*) FROM top500_raw) <> 9000 THEN
        -- Stop if the file was read with warnings or has an unexpected row count.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected 9000 TSV rows and no import warnings';
    END IF;

    -- Check numeric formats and text sizes before converting or copying fields.
    IF EXISTS (
        SELECT 1 FROM top500_raw
        WHERE list_id NOT REGEXP '^[1-9][0-9]{0,8}$'
           OR `year` NOT REGEXP '^[1-9][0-9]{3}$'
           OR `month` NOT REGEXP '^(0?[1-9]|1[0-2])$'
           OR `rank` NOT REGEXP '^[1-9][0-9]{0,2}$'
           OR system_id NOT REGEXP '^[1-9][0-9]{0,8}$'
           OR site_id NOT REGEXP '^[1-9][0-9]{0,8}$'
           OR year_appear NOT REGEXP '^[1-9][0-9]{3}$'
           OR total_cores NOT REGEXP '^[0-9]{1,9}$'
           OR rmax_tflops NOT REGEXP '^[0-9]{1,17}([.][0-9])?$'
           OR rpeak_tflops NOT REGEXP '^[0-9]{1,17}([.][0-9])?$'
           OR CHAR_LENGTH(TRIM(manufacturer)) = 0 OR CHAR_LENGTH(manufacturer) > 255
           OR CHAR_LENGTH(TRIM(computer)) = 0 OR CHAR_LENGTH(computer) > 255
           OR CHAR_LENGTH(TRIM(site_name)) = 0 OR CHAR_LENGTH(site_name) > 255
           OR CHAR_LENGTH(TRIM(source_country_name)) = 0 OR CHAR_LENGTH(source_country_name) > 128
           OR CHAR_LENGTH(TRIM(region)) = 0 OR CHAR_LENGTH(region) > 128
           OR CHAR_LENGTH(TRIM(continent)) = 0 OR CHAR_LENGTH(continent) > 64
           OR CHAR_LENGTH(TRIM(segment)) = 0 OR CHAR_LENGTH(segment) > 64
    ) THEN
        -- Stop before a conversion could round, truncate, or invent a value.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'TSV contains an invalid numeric or text value';
    END IF;

    -- Convert numeric text and apply the two country aliases while retaining source labels.
    CREATE TEMPORARY TABLE top500_typed ENGINE = InnoDB
        DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_bin AS
    SELECT CAST(list_id AS UNSIGNED) AS list_id,
           CAST(`year` AS UNSIGNED) AS `year`,
           CAST(`month` AS UNSIGNED) AS `month`,
           CAST(`rank` AS UNSIGNED) AS `rank`,
           CAST(system_id AS UNSIGNED) AS system_id,
           manufacturer,
           computer,
           CAST(rmax_tflops AS DECIMAL(18, 1)) AS rmax_tflops,
           CAST(rpeak_tflops AS DECIMAL(18, 1)) AS rpeak_tflops,
           source_country_name,
           CASE source_country_name
               WHEN 'Korea, South' THEN 'South Korea'
               WHEN 'Czechia' THEN 'Czech Republic'
               ELSE source_country_name
           END AS country_name,
           CAST(year_appear AS UNSIGNED) AS year_appear,
           CAST(total_cores AS UNSIGNED) AS total_cores,
           segment,
           CAST(site_id AS UNSIGNED) AS site_id,
           site_name,
           region,
           continent
    FROM top500_raw;

    -- Verify that each list ID has one edition date.
    IF EXISTS (
        SELECT 1 FROM top500_typed GROUP BY list_id
        HAVING COUNT(DISTINCT `year`, `month`) <> 1
    ) THEN
        -- Report a list ID associated with more than one date.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A list ID has conflicting edition dates';
    END IF;

    -- Verify that each edition date has one list ID.
    IF EXISTS (
        SELECT 1 FROM top500_typed GROUP BY `year`, `month`
        HAVING COUNT(DISTINCT list_id) <> 1
    ) THEN
        -- Report a date associated with more than one list ID.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'An edition date has conflicting list IDs';
    END IF;

    -- Require each edition to contain ranks 1 to 500 and 500 different systems.
    IF EXISTS (
        SELECT 1 FROM top500_typed GROUP BY list_id
        HAVING COUNT(*) <> 500 OR COUNT(DISTINCT `rank`) <> 500
            OR MIN(`rank`) <> 1 OR MAX(`rank`) <> 500
            OR COUNT(DISTINCT system_id) <> 500
    ) THEN
        -- Report an invalid ranking or a duplicate system within an edition.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Each edition must contain ranks 1 to 500 and 500 distinct systems';
    END IF;

    -- Check the reported site attributes are consistent for each site and edition.
    IF EXISTS (
        SELECT 1 FROM top500_typed GROUP BY list_id, site_id
        HAVING COUNT(DISTINCT site_name, source_country_name, segment) <> 1
    ) THEN
        -- Prevent conflicting records for the same site-edition key.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Conflicting site name, country label, or segment for a site edition';
    END IF;

    -- Require all source labels mapped to a country to agree on its geography.
    IF EXISTS (
        SELECT 1 FROM top500_typed GROUP BY country_name
        HAVING COUNT(DISTINCT region, continent) <> 1
    ) THEN
        -- Prevent an alias mapping from changing the source region or continent.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Conflicting region or continent for a canonical country';
    END IF;

    -- Begin an atomic load of the seven normalized InnoDB tables.
    START TRANSACTION;

    -- Load one edition per list ID and date.
    INSERT INTO list_edition (list_id, `year`, `month`)
    SELECT DISTINCT list_id, `year`, `month` FROM top500_typed;

    -- Load one identity per system ID.
    INSERT INTO supercomputer (system_id)
    SELECT DISTINCT system_id FROM top500_typed;

    -- Load one identity per site ID.
    INSERT INTO site (site_id)
    SELECT DISTINCT site_id FROM top500_typed;

    -- Load each canonical country with its validated region and continent.
    INSERT INTO country (country_name, region, continent)
    SELECT DISTINCT country_name, region, continent FROM top500_typed;

    -- Resolve each original TSV country label to its country ID.
    INSERT INTO country_alias (source_country_name, country_id)
    SELECT DISTINCT staged.source_country_name, c.country_id
    FROM top500_typed AS staged
    JOIN country AS c ON c.country_name = staged.country_name;

    -- Load the attributes reported for each site in each list edition.
    INSERT INTO site_edition (list_id, site_id, site_name, source_country_name, segment)
    SELECT DISTINCT list_id, site_id, site_name, source_country_name, segment
    FROM top500_typed;

    -- Load every ranked entry with its reported measurements and system details.
    INSERT INTO ranked_entry (
        list_id, `rank`, system_id, site_id, manufacturer, computer,
        rmax_tflops, rpeak_tflops, year_appear, total_cores
    )
    SELECT list_id, `rank`, system_id, site_id, manufacturer, computer,
           rmax_tflops, rpeak_tflops, year_appear, total_cores
    FROM top500_typed;

    -- Check the expected row counts for this snapshot after applying both alias mappings.
    IF (SELECT COUNT(*) FROM list_edition) <> 18
       OR (SELECT COUNT(*) FROM supercomputer) <> 1516
       OR (SELECT COUNT(*) FROM site) <> 522
       OR (SELECT COUNT(*) FROM country) <> 49
       OR (SELECT COUNT(*) FROM country_alias) <> 51
       OR (SELECT COUNT(*) FROM site_edition) <> 4162
       OR (SELECT COUNT(*) FROM ranked_entry) <> 9000 THEN
        -- Roll back a load with a missing or extra record in any target table.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Normalized table counts differ from the expected TSV counts';
    END IF;

    -- Reconstruct the 17 source values and compare every staged row by list ID and rank.
    IF EXISTS (
        SELECT 1
        FROM top500_typed AS staged
        LEFT JOIN ranked_entry AS r ON r.list_id = staged.list_id AND r.`rank` = staged.`rank`
        LEFT JOIN supercomputer AS sys ON sys.system_id = r.system_id
        LEFT JOIN site_edition AS se ON se.list_id = r.list_id AND se.site_id = r.site_id
        LEFT JOIN list_edition AS le ON le.list_id = se.list_id
        LEFT JOIN site AS s ON s.site_id = se.site_id
        LEFT JOIN country_alias AS ca ON ca.source_country_name = se.source_country_name
        LEFT JOIN country AS c ON c.country_id = ca.country_id
        WHERE r.list_id IS NULL
           OR NOT (le.`year` <=> staged.`year`)
           OR NOT (le.`month` <=> staged.`month`)
           OR NOT (sys.system_id <=> staged.system_id)
           OR NOT (r.manufacturer <=> staged.manufacturer)
           OR NOT (r.computer <=> staged.computer)
           OR NOT (r.rmax_tflops <=> staged.rmax_tflops)
           OR NOT (r.rpeak_tflops <=> staged.rpeak_tflops)
           OR NOT (ca.source_country_name <=> staged.source_country_name)
           OR NOT (r.year_appear <=> staged.year_appear)
           OR NOT (r.total_cores <=> staged.total_cores)
           OR NOT (se.segment <=> staged.segment)
           OR NOT (s.site_id <=> staged.site_id)
           OR NOT (se.site_name <=> staged.site_name)
           OR NOT (c.region <=> staged.region)
           OR NOT (c.continent <=> staged.continent)
    ) THEN
        -- Roll back if a typed source row cannot be reproduced by joining the target tables.
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Normalized rows do not reproduce the staged TSV';
    END IF;

    -- Save the dataset only after the counts and round-trip checks pass.
    COMMIT;
END$$

-- Restore the usual mysql client statement delimiter.
DELIMITER ;

-- Run the checked import using the captured bulk-load diagnostic count.
CALL seed_top500_exam(@top500_import_conditions);

-- Remove the one-time import routine after a successful run.
DROP PROCEDURE seed_top500_exam;

-- Report the number of verified rows loaded into each normalized table.
SELECT 'list_edition' AS table_name, COUNT(*) AS row_count FROM list_edition
UNION ALL SELECT 'supercomputer', COUNT(*) FROM supercomputer
UNION ALL SELECT 'site', COUNT(*) FROM site
UNION ALL SELECT 'country', COUNT(*) FROM country
UNION ALL SELECT 'country_alias', COUNT(*) FROM country_alias
UNION ALL SELECT 'site_edition', COUNT(*) FROM site_edition
UNION ALL SELECT 'ranked_entry', COUNT(*) FROM ranked_entry;
