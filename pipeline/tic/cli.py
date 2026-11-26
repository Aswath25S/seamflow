"""`tic` command line. See SPEC.md section 6.1."""

from __future__ import annotations

import typer

app = typer.Typer(help="TIC Market Map pipeline", no_args_is_help=True)
fetch = typer.Typer(help="Fetch sources politely into data/raw/ (cached).")
app.add_typer(fetch, name="fetch")


def _todo(milestone: str) -> None:
    typer.echo(f"Not built yet: arrives in milestone {milestone} (see SPEC.md section 15).")
    raise typer.Exit(code=1)


@fetch.command("nando")
def fetch_nando(refresh: bool = typer.Option(False, help="Ignore the cache.")) -> None:
    """All legislations in SPEC.md section 3."""
    _todo("M1")


@fetch.command("accreditation")
def fetch_accreditation(country: str = typer.Option("gb", help="gb | de | fr")) -> None:
    """UKAS first; DAkkS/COFRAC optional."""
    _todo("M3")


@fetch.command("uk")
def fetch_uk() -> None:
    """Optional UK approved-body lens."""
    _todo("M3")


@app.command()
def build() -> None:
    """Transforms + models."""
    _todo("M2/M4")


@app.command()
def export() -> None:
    """JSON + CSV into web/public/data."""
    _todo("M4")


@app.command()
def check() -> None:
    """Print counts and run the data checks."""
    _todo("M1")


@app.command("all")
def run_all() -> None:
    """Everything above, resumable."""
    _todo("M4")


if __name__ == "__main__":
    app()
