# Seed files

Hand-maintained inputs to the pipeline. Everything the site shows comes from these files plus
the official registers they point to.

| File | What it holds | Who fills it |
|---|---|---|
| `industry_map.yaml` | Legislation → industry, depth, legal status, NEXT STEP notes | Builder (done) |
| `product_type_map.yaml` | NANDO scope codes → plain-English product types (≤ 12 per industry) | Builder, from the codes `tic check` lists as unmapped |
| `parent_groups.csv` | `name_pattern,parent_group,checker_type` (exact → fuzzy ≥ 90 → own group) | Builder reviews every multi-entity group |
| `size_overrides.csv` | `parent_group,size_band,basis_url,note` for the top ~30 groups | Builder, from company pages / annual reports. No LinkedIn |
| `nando_manual.csv` | NANDO notifications entered by hand (fallback, SPEC rule 4) | Builder, from the public NANDO pages |
| `accreditation_counts.yaml` | COUNT ONLY industries: counts per scheme (UKAS) | Builder, by hand (DECISIONS D-02) |
| `assumptions.yaml` | Every estimate's inputs | Builder |
| ~~`first_call_questions.yaml`~~ | Removed (DECISIONS D-52, feedback F-058) | — |
| `findings.yaml` | Hero cards. If empty, the pipeline writes cards from the data | Builder (optional) |
| `open_questions.yaml` | Open questions shown on the site | Builder |
| `seamflow_context.yaml` | Seamflow posts used for framing | Builder |

## `nando_manual.csv` columns

One row per body × legislation × scope item. **Organisation data only**: never names, emails or
phone numbers of people (SPEC rule 5). The loader rejects anything that looks like an email or a
phone number.

| Column | Example | Notes |
|---|---|---|
| `body_ref` | `NB 0123` | Stable id: the NB number if there is one |
| `body_name` | `Example Certification GmbH` | As shown in NANDO |
| `nb_number` | `0123` | 4 digits, or blank |
| `country` | `DE` | ISO-2 |
| `legislation_code` | `2017/745` | Must match a `code` in `industry_map.yaml` |
| `scope_code` | `MDA 0101` | Code as shown in the body's scope; blank if the scope has no codes |
| `scope_text` | `Active implantable devices…` | The scope line as shown |
| `source_url` | `https://webgate.ec.europa.eu/...` | The public page the row was read from |
| `accessed` | `2026-11-26` | Date read |
