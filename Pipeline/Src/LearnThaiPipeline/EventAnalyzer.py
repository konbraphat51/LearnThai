"""Analyzes exported event CSVs: accuracy by experiment arm with a mixed-effects logistic regression (design 8-3)."""

from pathlib import Path
from typing import Any


def analyze_experiment(csv_path: Path, experiment_id: str, use_assessment: bool) -> str:
    """Fits correct ~ arm with random intercepts for items (and learners when there are several).

    Args:
        csv_path: CSV exported from the client.
        experiment_id: Experiment whose `cond:<id>` column defines the arms.
        use_assessment: Analyze assessment answers (True) or training answers (False).
    """
    import pandas as pd
    from statsmodels.genmod.bayes_mixed_glm import BinomialBayesMixedGLM

    frame: Any = pd.read_csv(csv_path)
    column = f"cond:{experiment_id}"
    if column not in frame.columns:
        return f"No events carry condition {experiment_id}."
    data = frame[(frame["kind"] == "answer") & (frame["isAssessment"] == int(use_assessment)) & frame[column].notna() & frame["correct"].notna()].copy()
    if data.empty:
        return "No matching answer events."
    data = data.rename(columns={column: "arm"})
    data["correct"] = data["correct"].astype(int)
    lines = ["Accuracy by arm:", data.groupby("arm")["correct"].agg(["mean", "count"]).to_string(), ""]
    if data["arm"].nunique() < 2:
        lines.append("Only one arm observed; model not fitted.")
        return "\n".join(lines)
    random_effects = {"item": "0 + C(itemId)"}
    if data["learnerId"].nunique() > 1:
        random_effects["learner"] = "0 + C(learnerId)"
    model = BinomialBayesMixedGLM.from_formula("correct ~ C(arm)", random_effects, data)
    result = model.fit_vb()
    lines.append(str(result.summary()))
    return "\n".join(lines)
