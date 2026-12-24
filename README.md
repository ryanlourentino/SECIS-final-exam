# SECIS-final-exam

Software Engineering in Construction Management - Final Exam

## 1. Project Overview

This project uses the TOP500 supercomputer dataset provided in `data.tsv`. The database stores historical supercomputer rankings, performance measurements, installation sites, and geographical information.

| Dataset information | Total |
|---|---:|
| Source columns | 17 |
| Ranking entries | 9,000 |
| List editions | 18 |
| Supercomputers | 1,516 |
| Installation sites | 522 |
| Countries after normalization | 49 |
| Continents | 6 |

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
