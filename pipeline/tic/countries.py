"""ISO-2 -> English short name for the countries NANDO and UK registers use."""

NAMES = {
    "AT": "Austria", "BE": "Belgium", "BG": "Bulgaria", "HR": "Croatia", "CY": "Cyprus", "CZ": "Czechia",
    "DK": "Denmark", "EE": "Estonia", "FI": "Finland", "FR": "France", "DE": "Germany", "GR": "Greece",
    "HU": "Hungary", "IE": "Ireland", "IT": "Italy", "LV": "Latvia", "LT": "Lithuania", "LU": "Luxembourg",
    "MT": "Malta", "NL": "Netherlands", "PL": "Poland", "PT": "Portugal", "RO": "Romania", "SK": "Slovakia",
    "SI": "Slovenia", "ES": "Spain", "SE": "Sweden", "IS": "Iceland", "LI": "Liechtenstein", "NO": "Norway",
    "CH": "Switzerland", "TR": "Türkiye", "GB": "United Kingdom", "US": "United States", "CA": "Canada",
    "AU": "Australia", "NZ": "New Zealand", "JP": "Japan", "IL": "Israel", "RS": "Serbia",
    "MK": "North Macedonia", "BA": "Bosnia and Herzegovina", "ME": "Montenegro", "AL": "Albania",
    "UA": "Ukraine", "MD": "Moldova", "XI": "Northern Ireland",
}


def country_name(code: str) -> str:
    return NAMES.get(code.upper(), code.upper())
