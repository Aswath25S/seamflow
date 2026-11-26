from tic import config


def test_paths_point_into_repo() -> None:
    assert (config.REPO_ROOT / "SPEC.md").exists()
    assert config.SEED_DIR.name == "seed"


def test_user_agent_identifies_scraper() -> None:
    builder = config.Builder(name="x", email="", linkedin="", site="https://aswath.app")
    assert builder.user_agent.startswith("TICMarketMapBot/1.0 (+contact: ")
