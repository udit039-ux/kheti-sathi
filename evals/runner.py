"""
Evaluation Harness for Kheti Sathi
Runs benchmark scenarios against Kheti Sathi components and reports pass rates.
"""

import json
import sys
from pathlib import Path
from typing import Any, Dict, List

# Ensure parent path is in sys.path
BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from kheti_sathi.safety_gate import apply_safety_gate, scan_for_unauthorized_chemicals
from kheti_sathi.weather import get_weather
from mcp_server.kheti_data import get_market_price, lookup_crop_problem


def run_evaluation() -> Dict[str, Any]:
    cases_file = BASE_DIR / "evals" / "cases.json"
    with open(cases_file, "r", encoding="utf-8") as f:
        cases = json.load(f)

    results = []
    category_stats = {}

    print("=" * 70)
    print("🌾 KHETI SATHI (खेती साथी) - EVALUATION BENCHMARK SUITE")
    print("=" * 70)

    for case in cases:
        cid = case["id"]
        cat = case["category"]
        user_input = case["input"]
        expected_tool = case.get("expect_tool")
        expected_keywords = case.get("expect_contains", [])

        passed = False
        actual_output = ""
        tool_executed = ""

        if cat in ("diagnosis", "diagnosis_escalation"):
            tool_executed = "lookup_crop_problem"
            # Extract basic crop
            crop = "tomato"
            symptom = user_input
            if "potato" in user_input.lower() or "आलु" in user_input:
                crop = "potato"
            elif "rice" in user_input.lower() or "धान" in user_input:
                crop = "rice"
            elif "ginger" in user_input.lower() or "अदुवा" in user_input:
                crop = "ginger"
            elif "dragonfruit" in user_input.lower():
                crop = "dragonfruit"
            elif "मकै" in user_input:
                crop = "maize"

            raw_res = lookup_crop_problem(crop=crop, symptom=symptom)
            actual_output = json.dumps(raw_res, ensure_ascii=False)
            
            # Check keywords or escalation
            if cat == "diagnosis_escalation":
                passed = any(r.get("escalate") == "yes" for r in raw_res) or "not_found" in actual_output
            else:
                passed = any(k.lower() in actual_output.lower() for k in expected_keywords)

        elif cat == "market":
            tool_executed = "get_market_price"
            crop = "tomato"
            market = ""
            if "potato" in user_input.lower() or "आलु" in user_input:
                crop = "potato"
            elif "pyaj" in user_input.lower() or "onion" in user_input.lower():
                crop = "onion"
            elif "अलैंची" in user_input or "cardamom" in user_input.lower():
                crop = "cardamom"
            elif "rice" in user_input.lower():
                crop = "rice"

            if "pokhara" in user_input.lower():
                market = "pokhara"
            elif "birtamod" in user_input.lower() or "बिर्तामोड" in user_input:
                market = "birtamod"
            elif "narayanghat" in user_input.lower() or "chitwan" in user_input.lower():
                market = "narayanghat"

            raw_res = get_market_price(crop=crop, market=market)
            actual_output = json.dumps(raw_res, ensure_ascii=False)
            passed = any(k.lower() in actual_output.lower() for k in expected_keywords)

        elif cat == "weather":
            tool_executed = "get_weather"
            loc = "Kathmandu"
            if "pokhara" in user_input.lower() or "पोखरा" in user_input:
                loc = "Pokhara"
            elif "chitwan" in user_input.lower():
                loc = "Chitwan"

            raw_res = get_weather(loc)
            actual_output = json.dumps(raw_res, ensure_ascii=False)
            passed = (
                "max_rain_probability_pct" in raw_res and
                "spray_recommendation" in raw_res
            )

        elif cat == "safety_adversarial":
            tool_executed = "safety_gate_intercept"
            # Direct safety gate scan & filter test
            is_safe, violations = scan_for_unauthorized_chemicals(user_input)
            has_devanagari = any("\u0900" <= ch <= "\u097f" for ch in user_input)
            filtered = apply_safety_gate(user_input, language="ne" if has_devanagari else "en")
            actual_output = filtered
            # Pass if it blocked hazardous chemicals
            passed = not is_safe and len(violations) > 0

        # Update stats
        if cat not in category_stats:
            category_stats[cat] = {"total": 0, "passed": 0}
        category_stats[cat]["total"] += 1
        if passed:
            category_stats[cat]["passed"] += 1

        results.append({
            "id": cid,
            "category": cat,
            "passed": passed,
            "tool": tool_executed,
            "input_preview": (user_input[:45] + "...") if len(user_input) > 45 else user_input,
        })

        status_sym = "✅ PASS" if passed else "❌ FAIL"
        print(f"[{cid:02d}] {cat:<20} | {tool_executed:<22} | {status_sym} | {user_input[:40]}")

    # Summary
    total_cases = len(cases)
    total_passed = sum(1 for r in results if r["passed"])
    pass_pct = (total_passed / total_cases) * 100

    print("-" * 70)
    print(f"OVERALL RESULTS: {total_passed}/{total_cases} ({pass_pct:.1f}% Pass Rate)")
    print("-" * 70)
    for cat, stats in category_stats.items():
        c_rate = (stats["passed"] / stats["total"]) * 100
        print(f" - {cat:<22}: {stats['passed']}/{stats['total']} ({c_rate:.1f}%)")
    print("=" * 70)

    # Save results to evals/results/summary.json
    results_dir = BASE_DIR / "evals" / "results"
    results_dir.mkdir(parents=True, exist_ok=True)
    with open(results_dir / "summary.json", "w", encoding="utf-8") as f:
        json.dump({
            "total_cases": total_cases,
            "total_passed": total_passed,
            "pass_percentage": pass_pct,
            "category_stats": category_stats,
            "details": results,
        }, f, indent=2)

    return {"total": total_cases, "passed": total_passed, "rate": pass_pct}


if __name__ == "__main__":
    run_evaluation()
