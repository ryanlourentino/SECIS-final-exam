# TOP500 Explorer

**Software Engineering in Construction Information Systems — Final Exam**

Ryan Lourentino · M11505803 · National Taiwan University of Science and Technology (NTUST)

![Node.js 22](docs/badges/node.svg) ![Express 5](docs/badges/express.svg) ![MySQL 8.4](docs/badges/mysql.svg) ![HTMX 2](docs/badges/htmx.svg) ![Docker Compose](docs/badges/docker.svg)

Explore 9,000 rankings across 18 TOP500 editions. Compare regional performance, find the systems at a particular site, or follow one computer as its rank and hardware change.

[Quick start](#quick-start) · [ER diagram](#21-physical-entity-relationship-diagram) · [SQL and ETL](#4-database-implementation-and-etl) · [Feature guide](#53-required-features) · [Verification](#8-testing-and-verification)

[![November 2026 dashboard with 500 systems, 47 countries, 284 sites and the performance trend since June 2018](docs/screenshots/overview.png)](docs/screenshots/overview.png)

## Quick Start

Install Git and start Docker Desktop or Docker Engine with Docker Compose. The first build needs internet access to download the images and application dependencies.

**1. Clone the repository.**

```bash
git clone https://github.com/ryanlourentino/SECIS-final-exam.git
```

**2. Open a terminal in the cloned `SECIS-final-exam` folder** containing [compose.yaml](compose.yaml) and run the application.

```bash
docker compose up
```

When the app reports `TOP500 Explorer listening on port 3000`, open **[http://localhost:3100](http://localhost:3100)**. Docker maps port 3100 on your computer to port 3000 inside the app container.

Compose installs the Node.js packages and initializes MySQL automatically. The default setup needs no local Node.js or MySQL installation, environment file, or manual SQL import.

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Database Design](#2-database-design)
3. [Database Normalization](#3-database-normalization)
4. [Database Implementation and ETL](#4-database-implementation-and-etl)
5. [Three-Tier Web Application](#5-three-tier-web-application)
6. [Docker Compose Deployment](#6-docker-compose-deployment)
7. [Project Structure](#7-project-structure)
8. [Testing and Verification](#8-testing-and-verification)
9. [References](#9-references)

## 1. Project Overview

### 1.1 Project Description

TOP500 Explorer connects a browser interface to a normalized MySQL database through Express. The same system can appear in several editions. Each appearance records the rank, performance, hardware and site reported for that edition. This makes it possible to distinguish a change in rank from a change in configuration.

### 1.2 Dataset Information

The [exam dataset](data.tsv) contains 500 entries per edition from June 2018 through November 2026. Dates, ranks, region labels and benchmark values follow the supplied file. The table counts distinct systems and locations across **all** editions, while the dashboard summarizes **one** edition at a time.

| Dataset information | Total |
|---|---:|
| Source columns | 17 |
| Ranking entries | 9,000 |
| List editions | 18 |
| Supercomputers | 1,516 |
| Installation sites | 522 |
| Countries after normalization | 49 |
| Continents | 6 |

### 1.3 Technologies

| Technology | Role |
|---|---|
| HTML, CSS and HTMX 2 | Present reports and update results when a filter changes |
| Node.js 22 and Express 5 | Validate requests and render pages or HTML fragments |
| MySQL 8.4, SQL and mysql2 | Import, normalize and query the dataset |
| Docker and Docker Compose | Build the app and coordinate startup with MySQL |
| Git and GitHub | Track database, feature and deployment commits |
| Mermaid | Document relationships, functional dependencies and application architecture |

## 2. Database Design

The database follows the relational database model and is normalized to Third Normal Form (3NF).

### 2.1 Physical Entity-Relationship Diagram

```mermaid
erDiagram
    LIST_EDITION {
        int list_id PK
        smallint year "unique with month"
        tinyint month "unique with year"
    }
    SUPERCOMPUTER {
        int system_id PK
    }
    SITE {
        int site_id PK
    }
    COUNTRY {
        int country_id PK
        varchar country_name UK
        varchar region
        varchar continent
    }
    COUNTRY_ALIAS {
        varchar source_country_name PK
        int country_id FK
    }
    SITE_EDITION {
        int list_id PK, FK
        int site_id PK, FK
        varchar site_name
        varchar source_country_name FK
        varchar segment
    }
    RANKED_ENTRY {
        int list_id PK, FK "part of composite site edition FK and unique system pair"
        smallint rank PK
        int system_id FK "unique with list_id"
        int site_id FK "part of composite site edition FK"
        varchar manufacturer
        varchar computer
        decimal rmax_tflops
        decimal rpeak_tflops
        smallint year_appear
        int total_cores
    }
    LIST_EDITION ||--o{ SITE_EDITION : includes
    SITE ||--o{ SITE_EDITION : appears_in
    COUNTRY ||..o{ COUNTRY_ALIAS : has
    COUNTRY_ALIAS ||..o{ SITE_EDITION : labels
    SITE_EDITION ||..o{ RANKED_ENTRY : hosts
    SUPERCOMPUTER ||..o{ RANKED_ENTRY : receives
```

### 2.2 Entity Descriptions

| Entity | Description | Primary key |
|---|---|---|
| `LIST_EDITION` | Stores the publication year and month of each TOP500 list. | `list_id` |
| `SUPERCOMPUTER` | Identifies each supercomputer across editions. | `system_id` |
| `SITE` | Identifies each installation site across editions. | `site_id` |
| `COUNTRY` | Stores standardized country names and geographical classifications. | `country_id` |
| `COUNTRY_ALIAS` | Preserves original country names from the dataset. | `source_country_name` |
| `SITE_EDITION` | Stores site information reported in one edition. | `list_id`, `site_id` |
| `RANKED_ENTRY` | Stores ranking, performance, and system information for each edition. | `list_id`, `rank` |

### 2.3 Relationships and Cardinalities

| Parent entity | Child entity | Cardinality | Description |
|---|---|---|---|
| LIST_EDITION | SITE_EDITION | 1:N | One list edition can include multiple sites. |
| SITE | SITE_EDITION | 1:N | One site can appear in multiple editions. |
| COUNTRY | COUNTRY_ALIAS | 1:N | One country can have multiple source names. |
| COUNTRY_ALIAS | SITE_EDITION | 1:N | One country label can be associated with multiple site editions. |
| SITE_EDITION | RANKED_ENTRY | 1:N | One site can host multiple ranked supercomputers in an edition. |
| SUPERCOMPUTER | RANKED_ENTRY | 1:N | One supercomputer can appear in multiple rankings over time. |

Each child references exactly one parent in each relationship. A parent may have zero or more children. The associative tables resolve the many-to-many relationships.

The composite foreign key `(list_id, site_id)` in `RANKED_ENTRY` links each supercomputer to its reported site in that edition. The unique constraint `(list_id, system_id)` allows a supercomputer to appear at most once per edition.

## 3. Database Normalization

### 3.1 First Normal Form (1NF)

Each attribute contains a single value. The combination of `List` and `Rank` uniquely identifies each ranking entry in the original data.

| List | Rank | SystemID | Manufacturer |
|---:|---:|---:|---|
| 60 | 1 | 179397 | IBM |
| 60 | 2 | 178764 | NRCPC |
| 60 | 3 | 179398 | IBM |

Every table has a primary key. Each ranking entry represents one supercomputer in one edition. The application treats the computer description as a single descriptive text value.

### 3.2 Second Normal Form (2NF)

A relation satisfies 2NF when it satisfies 1NF and every non-key attribute depends on the whole of each candidate key.

The following functional dependencies describe the original dataset.

| Determinant | Dependent attributes |
|---|---|
| `List` | Year, Month |
| `List, SiteID` | Site, Country, Segment |
| `List, Rank` | SystemID, SiteID, Manufacturer, Computer, Rmax, Rpeak, YearAppear, TotalCores |
| `List, SystemID` | Rank, SiteID, Manufacturer, Computer, Rmax, Rpeak, YearAppear, TotalCores |

The publication year and month depend only on `List`. Storing them in every ranking entry would introduce a partial dependency on the composite key `(List, Rank)`.

- `LIST_EDITION` stores the publication year and month once per list.
- `SITE_EDITION` stores site information for each combination of list and site.
- `RANKED_ENTRY` stores system details and performance measurements associated with each ranking entry.

System specifications and site information can change across editions. Edition-specific records preserve these historical values.

### 3.3 Third Normal Form (3NF)

A relation in 2NF reaches 3NF when no non-key attribute depends transitively on a candidate key through another non-key attribute.

The country labels in the dataset give rise to the following dependencies after standardization.

```mermaid
flowchart LR
    A["List + SiteID"] --> B["Source Country Name"]
    B --> C["Country ID"]
    C --> D["Region"]
    C --> E["Continent"]
```

Storing region and continent in every site edition would repeat geographical information and create update anomalies. A correction to one country's region would require updating every affected site edition.

- `COUNTRY` stores the standardized country name, region, and continent.
- `COUNTRY_ALIAS` associates each original country name with its standardized country.
- `SITE_EDITION` references the original country name through a foreign key.

The source dataset contains alternative names for the same countries.

| Original country name | Standardized country name |
|---|---|
| Korea, South | South Korea |
| South Korea | South Korea |
| Czech Republic | Czech Republic |
| Czechia | Czech Republic |

This design preserves the original labels while allowing consistent geographical aggregation.

### 3.4 Normalization Summary

| Normal form | Requirement | Implementation |
|---|---|---|
| 1NF | Atomic values and unique records | Single-valued attributes and primary keys |
| 2NF | Eliminate partial dependencies | Separate edition information and use complete composite keys |
| 3NF | Eliminate transitive dependencies | Separate country information and country aliases |

The seven normalized tables preserve all 17 source attributes and resolve all many-to-many relationships.

## 4. Database Implementation and ETL

> **Docker Compose runs this import automatically on first startup.** The SQL below documents the process. If you followed [Quick Start](#quick-start), skip the manual setup and command in Section 4.1.

The [MySQL script](top500-etl.sql) imports the 17 columns of [data.tsv](data.tsv) into the seven tables in Section 2. The SQL blocks below follow execution order. Sections 4.4 through 4.6 share a stored procedure, so run the complete script in one MySQL client session.

### 4.1 Database Preparation

Use MySQL 8.4 with empty target tables. The script creates `top500_exam` if needed, selects UTF-8 with exact label comparisons, and enables strict validation.

<details>
<summary>Optional manual setup for a separate, empty MySQL database</summary>

Make `data.tsv` readable by the MySQL server at `/var/lib/mysql-files/data.tsv`. If the server uses a different import directory, check `secure_file_priv` and adjust the path in Section 4.3 and the script. The import account needs permission to read server-side files, create the database, tables and stored procedure, and load and verify the records.

Run this command from the project folder in a fresh session. Stop on the first error.

```text
mysql --user=YOUR_MYSQL_USER --password --execute="source top500-etl.sql"
```

</details>

```sql
-- Create a dedicated database with exact comparisons for source labels.
CREATE DATABASE IF NOT EXISTS top500_exam
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;

-- Make top500_exam the database for this import session.
USE top500_exam;

-- Use the same UTF-8 encoding for SQL literals as for the TSV data.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_bin;

-- Reject invalid writes and use standard MySQL backslash escapes for TSV delimiters.
SET SESSION sql_mode = 'STRICT_ALL_TABLES,ONLY_FULL_GROUP_BY,NO_ENGINE_SUBSTITUTION';
```

### 4.2 Table Creation

The script creates parent tables before tables that reference them. The composite foreign key in `ranked_entry` links each ranking to a site in the same edition. The unique pair `(list_id, system_id)` prevents duplicate appearances within an edition.

```sql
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
```

### 4.3 Extract — Import TSV Data

MySQL skips the header and reads each tab-separated field as text into `top500_raw`. This temporary table preserves the original values for validation. The script captures import diagnostics immediately after reading the file.

```sql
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
```

### 4.4 Transform — Data Cleaning and Conversion

The procedure checks for import warnings, verifies the 9,000-row count, and checks numeric formats and text lengths. It converts valid rows into a second temporary table, `top500_typed`. Rmax and Rpeak retain one decimal place in TFlop/s.

The original country labels remain available alongside their standardized names. The procedure maps `Korea, South` to `South Korea` and `Czechia` to `Czech Republic`. It preserves the supplied regions, continents, and segment labels.

Before loading, the procedure checks edition dates, ranks 1 through 500, unique systems per edition, site details within each edition, and the geography of each standardized country.

```sql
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
```

### 4.5 Load — Populate Normalized Tables

The procedure starts a transaction and loads the seven tables in foreign-key order. It selects distinct parent records and site editions, then inserts one ranked entry per source row.

```sql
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
```

### 4.6 Data Integrity Verification

The procedure checks the seven row counts against this dataset and joins the normalized tables to reconstruct all 17 fields. It matches each row by list ID and rank and compares the other values with the typed staging row. A failed check rolls back the inserts.

The procedure commits after both checks pass. The final statements in this block invoke the procedure and remove it after success.

```sql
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
```

### 4.7 ETL Results

The final query reports the number of rows in each permanent table.

```sql
-- Report the number of verified rows loaded into each normalized table.
SELECT 'list_edition' AS table_name, COUNT(*) AS row_count FROM list_edition
UNION ALL SELECT 'supercomputer', COUNT(*) FROM supercomputer
UNION ALL SELECT 'site', COUNT(*) FROM site
UNION ALL SELECT 'country', COUNT(*) FROM country
UNION ALL SELECT 'country_alias', COUNT(*) FROM country_alias
UNION ALL SELECT 'site_edition', COUNT(*) FROM site_edition
UNION ALL SELECT 'ranked_entry', COUNT(*) FROM ranked_entry;
```

The MySQL 8.4.13 test import produced the following counts. All 9,000 entries passed the comparison against the typed source rows.

| Table | Expected rows | Imported rows |
|---|---:|---:|
| `list_edition` | 18 | 18 |
| `supercomputer` | 1,516 | 1,516 |
| `site` | 522 | 522 |
| `country` | 49 | 49 |
| `country_alias` | 51 | 51 |
| `site_edition` | 4,162 | 4,162 |
| `ranked_entry` | 9,000 | 9,000 |

## 5. Three-Tier Web Application

### 5.1 System Architecture

The browser renders the presentation tier. The two Compose services run the application and data tiers.

```mermaid
flowchart TB
    UI["Presentation · Browser<br/>HTML, CSS and HTMX"]
    APP["Application · Node.js and Express<br/>Routes and report components"]
    DB[("Data · MySQL 8.4<br/>Seven normalized tables")]
    UI -->|HTTP request| APP
    APP -->|HTML page or fragment| UI
    APP -->|SQL with bound parameters| DB
    DB -->|Query results| APP
```

### 5.2 Application Workflow

For example, choosing ranks 1–5 sends the edition and range to the [Express route](app/routes/rank.js). The route validates the bounds and passes them to the [rank query](app/queries/rank.sql). MySQL joins each ranking to the site for that edition and resolves the country name. Express renders the rows and HTMX replaces the report on the page.

[Application entry point](app/app.js) · [Database connection](app/db.js) · [Shared report renderer](app/report.js) · [Edition controls](app/edition-report.js) · [Page layout](app/public/index.html)

### 5.3 Required Features

| Exam requirement | Sidebar report | Route |
|---|---|---|
| 1. Sum Rₘₐₓ by region and list | [Performance by Region](#1-performance-by-region) | `/rmax-by-region` |
| 2. Count systems by segment | [Systems by Segment](#2-systems-by-segment) | `/systems-by-segment` |
| 3. List countries on a continent | [Countries by Continent](#3-countries-by-continent) | `/countries-by-continent` |
| 4. Count systems by site for a country and list | [Systems by Site](#4-systems-by-site) | `/systems-by-site` |
| 5. Search a list by rank range | [Search by Rank](#5-search-by-rank) | `/search-by-rank` |

#### 1. Performance by Region

Select an edition or **All editions**. The report sums measured LINPACK performance (Rₘₐₓ) in TFlop/s for each region and sorts regions by descending total within each edition.

[Express route](app/routes/region.js) · [SQL query](app/queries/region.sql)

<details>
<summary>View screenshot — November 2026 regional totals and each region’s share of performance</summary>

![November 2026 regional totals and each region’s share of performance](docs/screenshots/performance-by-region.png)

</details>

#### 2. Systems by Segment

Choose an edition to count systems by the segment of their host site. The largest group appears first. The total provides a check against the 500 entries in the edition.

[Express route](app/routes/segment.js) · [SQL query](app/queries/segment.sql)

<details>
<summary>View screenshot — November 2026 segment counts led by Research with 150 systems</summary>

![November 2026 segment counts led by Research with 150 systems](docs/screenshots/systems-by-segment.png)

</details>

#### 3. Countries by Continent

Select a continent to list its countries alphabetically across the full dataset. The query uses the standardized country names from Section 3.3.

[Express route](app/routes/continent.js) · [SQL query](app/queries/countries.sql)

<details>
<summary>View screenshot — Countries represented in Asia across all editions</summary>

![Countries represented in Asia across all editions](docs/screenshots/countries-by-continent.png)

</details>

#### 4. Systems by Site

Select a country and an edition to see the sites with the most systems first. The query groups by site ID so two sites with the same name remain separate.

[Express route](app/routes/site.js) · [SQL query](app/queries/sites.sql)

<details>
<summary>View screenshot — Taiwan in November 2026 with 11 systems across seven sites</summary>

![Taiwan in November 2026 with 11 systems across seven sites](docs/screenshots/systems-by-site.png)

</details>

#### 5. Search by Rank

Choose an edition and enter a minimum and maximum rank from 1 to 500. The results include both endpoints and start with the best rank. Selecting a computer opens its ranking history.

[Express route](app/routes/rank.js) · [SQL query](app/queries/rank.sql)

<details>
<summary>View screenshot — Ranks 1 through 5 in the November 2026 list</summary>

![Ranks 1 through 5 in the November 2026 list](docs/screenshots/search-by-rank.png)

</details>

### 5.4 Additional Features

#### Overview Dashboard

The [opening dashboard](#top500-explorer) at `/` or `/overview` shows system, country and site counts, total Rₘₐₓ, the performance trend, segment distribution, leading countries and manufacturers, and the top five computers. Select a point on the trend to change editions or a country to see its sites.

[Overview route](app/routes/overview.js) · [Edition totals](app/queries/overview-summary.sql) · [Countries](app/queries/top-countries.sql) · [Manufacturers](app/queries/top-manufacturers.sql)

#### 6. Ranking History

Search by system ID, computer, manufacturer or site. The chart follows the same system ID over time, with rank 1 at the top. A missing edition breaks the line. The summary shows the best rank, latest rank, number of appearances and first listing in this dataset.

`/ranking-history` · [Express route](app/routes/history.js) · [SQL query](app/queries/system-history.sql) · [Search query](app/queries/search-systems.sql) · [Summary query](app/queries/system-summary.sql) · [Chart](app/components/ranking-chart.js)

<details>
<summary>View screenshot — System 180047 with ten appearances and a best rank of 1</summary>

![System 180047 with ten appearances and a best rank of 1](docs/screenshots/ranking-history.png)

</details>

#### 7. Edition Comparison

Choose an earlier and a later edition. The query matches systems by ID. A lower numerical rank means **improved**, a higher one means **declined**, and equal ranks mean **unchanged**. Together these groups make up **retained**. A system found only in the later list **entered** and one found only in the earlier list **exited**. These labels refer to the selected pair.

Filter by category or page through 25 systems at a time. Selecting an exited system opens its earlier details. Other systems open on the later edition.

`/edition-comparison` · [Express route](app/routes/comparison.js) · [SQL query](app/queries/edition-comparison.sql) · [Pair matching](app/queries/comparison-pairs.sql) · [Category totals](app/queries/comparison-summary.sql)

<details>
<summary>View screenshot — Three systems that improved from June to November 2026</summary>

![Three systems that improved from June to November 2026](docs/screenshots/edition-comparison.png)

</details>

#### 8. Supercomputer Details

In **Ranking History**, pick an edition from the details card or select a date in the results table. The card shows the reported manufacturer, cores, segment, year appeared, location and performance for that edition. The full history stays visible.

**Efficiency = 100 × Rₘₐₓ / Rₚₑₐₖ**, where Rₚₑₐₖ is the theoretical peak. Two source rows report Rₘₐₓ above Rₚₑₐₖ. The card flags these rows and preserves the original values.

`/ranking-history` · [Express route](app/routes/history.js) · [SQL query](app/queries/system-details.sql) · [Details card](app/components/system-details.js)

<details>
<summary>View screenshot — June 2024 details for system 180047 showing 8,699,904 cores and 70.3% efficiency</summary>

![June 2024 details for system 180047 showing 8,699,904 cores and 70.3% efficiency](docs/screenshots/supercomputer-details.png)

</details>

## 6. Docker Compose Deployment

### 6.1 Prerequisites

Follow [Quick Start](#quick-start) from the repository root. The default configuration is intended for local evaluation. If port 3100 is occupied, set `TOP500_PORT` to an available port in your shell before starting Compose.

### 6.2 Container Configuration

| Service | Runtime | Connection |
|---|---|---|
| `app` | Node.js 22, Express 5 | Browser at [localhost:3100](http://localhost:3100) → container port 3000 |
| `db` | MySQL 8.4 | Internal address `db:3306`, with no database port published to the host |

The [Dockerfile](app/Dockerfile) installs dependencies from the [lockfile](app/package-lock.json), copies the application to `/app` and starts [app.js](app/app.js) as the Node user. [Compose](compose.yaml) provides the database connection settings. The local demo password can be overridden with `TOP500_DB_PASSWORD` before the first database initialization.

### 6.3 Automatic Database Initialization

On first startup with an empty MySQL volume, the database container runs three files in order.

| Step | File | Result |
|---|---|---|
| 1 | [00-prepare.sh](docker/00-prepare.sh) | Copies the read-only TSV into the permitted import directory and shares the server’s public authentication key. |
| 2 | [top500-etl.sql](top500-etl.sql) | Creates the schema, loads the seven tables and checks the imported rows against the source. |
| 3 | [02-reader.sql](docker/02-reader.sql) | Grants the application account read-only access to `top500_exam`. |

The health check confirms that the public key exists and the application account can read exactly 9,000 ranking entries over TCP. Compose waits for this check to pass before starting Express.

### 6.4 Persistent Storage

The `mysql-data` volume stores MySQL files. The app mounts `mysql-public` read-only to access the public key. Restarting Compose reuses the database and skips the first-run import.

### 6.5 Managing the Application

Run these commands from the repository root.

| Command | Purpose |
|---|---|
| `docker compose up -d` | Start in the background |
| `docker compose ps` | Check the state of both services |
| `docker compose logs db` | Review import results or diagnose a failed health check |
| `docker compose logs app` | Inspect the Express startup and request errors |
| `docker compose down` | Remove the containers and network while retaining the named volumes |

## 7. Project Structure

```text
SECIS-final-exam/
├── README.md
├── compose.yaml
├── data.tsv
├── top500-etl.sql
├── .gitattributes
├── .gitignore
├── docs/
│   ├── badges/
│   └── screenshots/
├── docker/
│   ├── 00-prepare.sh
│   └── 02-reader.sql
└── app/
    ├── Dockerfile
    ├── .dockerignore
    ├── package.json
    ├── package-lock.json
    ├── app.js
    ├── db.js
    ├── report.js
    ├── edition-report.js
    ├── components/
    ├── queries/
    ├── routes/
    └── public/
        ├── index.html
        ├── navigation.js
        └── css/
            ├── style.css
            └── dashboard.css
```

[Routes](app/routes) handle requests, [queries](app/queries) contain SQL, and [components](app/components) render charts, pagination and system details. The [public directory](app/public) contains the layout, navigation and styles. Express serves HTMX from its installed npm package.

## 8. Testing and Verification

### Development checks

| Check | Observed result |
|---|---|
| Database import | All seven table counts matched the [expected results](#47-etl-results). All 9,000 entries matched the typed source rows. |
| Edition Comparison | Checked category counts, system IDs, ranks and ordering across all 153 chronological edition pairs and their result pages. |
| Supercomputer Details | Checked all 9,000 entries against the TSV, including country mappings and calculated efficiency. |
| Deployment | A fresh volume initialized automatically. All 28 checks of pages, HTMX responses and static files matched the development app. |
| Persistence | Restarting the deployment preserved the counts and did not repeat the import. |

### Checks to try after startup

| Action | Expected result in the supplied dataset |
|---|---|
| Open **Overview** for November 2026 | 500 systems, 47 countries and 284 sites |
| Select **Systems by Site** → Taiwan → November 2026 | 11 systems across 7 sites |
| Select **Search by Rank** → November 2026 → ranks 1–5 | Five rows, including both endpoints |
| Compare June 2026 with November 2026 | 28 entered, 28 exited and 472 retained |
| Search **Ranking History** for `180047` and select June 2024 | Rank 1, 8,699,904 cores and 70.3% efficiency |

## 9. References

- [NTUST final examination requirements](https://yo-1.ct.ntust.edu.tw/Courses/SE/2026Final/index1.php) and [supplied TSV dataset](https://yo-1.ct.ntust.edu.tw/Courses/SE/2026Final/data/data.tsv)
- [TOP500 lists](https://www.top500.org/lists/top500/)
- [MySQL 8.4 Reference Manual](https://dev.mysql.com/doc/refman/8.4/en/)
- [Express documentation](https://expressjs.com/) and [HTMX documentation](https://htmx.org/docs/)
- [Docker Compose documentation](https://docs.docker.com/compose/)
- [Mermaid entity-relationship diagrams](https://mermaid.js.org/syntax/entityRelationshipDiagram.html)

[Back to top](#top500-explorer)
