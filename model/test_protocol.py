"""The published evaluation must not choose anything on the holdout.

Run from model/:  python -m pytest test_protocol.py -q
"""
from __future__ import annotations

import ast
import csv
from pathlib import Path

from build import select_calibrator

HERE = Path(__file__).resolve().parent


def test_train_and_holdout_share_no_rows():
    def rows(name: str) -> set[tuple[str, ...]]:
        with (HERE / "data" / name).open(newline="") as f:
            reader = csv.reader(f)
            next(reader)
            return {tuple(r) for r in reader}

    train = rows("churn-bigml-80.csv")
    holdout = rows("churn-bigml-20.csv")
    assert train.isdisjoint(holdout)
    assert len(train) == 2666
    assert len(holdout) == 667


def test_calibrator_choice_follows_only_the_labels_it_is_given():
    # Flat Platt (always 0.5) versus an isotonic map that trusts the score.
    platt = {"method": "platt", "A": 0.0, "B": 0.0}
    iso = {"method": "isotonic", "x": [0.2, 0.8], "y": [0.0, 1.0]}
    margins = [0.0, 0.0, 2.0, 2.0]
    separable = [0, 0, 1, 1]
    reversed_labels = [1, 1, 0, 0]
    chosen, comp = select_calibrator(platt, iso, margins, separable)
    chosen_rev, _ = select_calibrator(platt, iso, margins, reversed_labels)
    assert comp["isotonic"]["brier"] < comp["platt"]["brier"]
    assert chosen["method"] == "isotonic"
    assert chosen_rev["method"] == "platt"


def test_build_selects_on_training_labels_and_only_scores_the_holdout():
    tree = ast.parse((HERE / "build.py").read_text())
    build_fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "build")
    selects: list[ast.Call] = []
    scores: list[ast.Call] = []
    for node in ast.walk(build_fn):
        if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Name):
            continue
        if node.func.id == "select_calibrator":
            selects.append(node)
        elif node.func.id == "score_calibrators":
            scores.append(node)
    assert len(selects) == 1
    assert isinstance(selects[0].args[-1], ast.Name)
    assert selects[0].args[-1].id == "ytr"
    assert scores, "the holdout must be scored after the choice is frozen"
    for call in scores:
        assert isinstance(call.args[-1], ast.Name)
        assert call.args[-1].id == "yte"
    cuts = [
        node
        for node in ast.walk(build_fn)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id == "select_operating_threshold"
    ]
    assert len(cuts) == 1
    names = [n.id for n in ast.walk(cuts[0].args[0]) if isinstance(n, ast.Name)]
    assert "ytr" in names
    assert "yte" not in names
