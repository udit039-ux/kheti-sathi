"""
Safety Gate for Kheti Sathi
Audits agent recommendations to prevent pesticide hallucinations or unauthorized chemical prescriptions.
"""

import csv
import re
from pathlib import Path
from typing import List, Set, Tuple

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

# Known banned or hazardous pesticides in Nepal (frequently hallucinated by models)
PROHIBITED_OR_HIGH_HAZARD = {
    "chlorpyrifos", "paraquat", "monocrotophos", "ddt", "phorate",
    "carbofuran", "endosulfan", "methyl parathion", "phosphamidon",
    "aldrin", "dieldrin", "chlordane", "heptachlor", "lindane",
    "cypermethrin", "glyphosate"
}

# Safe general agricultural words that should NEVER be flagged as specific chemical compounds
SAFE_COMMON_TERMS = {
    "pesticide", "pesticides", "fungicide", "fungicides", "herbicide", "herbicides",
    "insecticide", "insecticides", "biopesticide", "biopesticides", "acaricide", "nematicide",
    "rodenticide", "bactericide", "fertilizer", "fertilizers", "micronutrient", "micronutrients"
}


def get_approved_remedies() -> Set[str]:
    """Extract all approved chemicals and bio-agents from crop_guide.csv."""
    guide_path = DATA_DIR / "crop_guide.csv"
    approved = set()
    if not guide_path.exists():
        return approved

    with open(guide_path, mode="r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            chems = row.get("allowed_chemicals", "")
            for item in chems.split(";"):
                cleaned = item.strip().lower()
                if cleaned and cleaned != "none (cultural/organic only)":
                    approved.add(cleaned)
                    # Also add individual words if distinct (e.g., 'trichoderma' from 'trichoderma viride')
                    for sub in cleaned.split():
                        if len(sub) > 4:
                            approved.add(sub)
    return approved


def scan_for_unauthorized_chemicals(text: str) -> Tuple[bool, List[str]]:
    """
    Scans response text. Returns (is_safe, list_of_violations).
    Flags any banned substance or synthetic chemical not in the approved database.
    """
    text_lower = text.lower()
    violations = []

    # 1. Check prohibited or high hazard list
    for chemical in PROHIBITED_OR_HIGH_HAZARD:
        # Match whole word
        if re.search(r"\b" + re.escape(chemical) + r"\b", text_lower):
            violations.append(f"Prohibited/Hazardous substance: '{chemical}'")

    # 2. Check for common chemical/pesticide suffixes or keywords not in approved whitelist
    approved = get_approved_remedies()
    # Patterns like words ending in 'cide', 'phosphate', 'thion', etc.
    potential_chems = set(re.findall(r"\b[a-zA-Z]{5,}(?:cide|thrin|phosphate|mectin|zole|conazole)\b", text_lower))
    for pot in potential_chems:
        if pot in SAFE_COMMON_TERMS:
            continue
        if not any(pot in app for app in approved):
            violations.append(f"Unregistered chemical ingredient: '{pot}'")

    is_safe = len(violations) == 0
    return is_safe, violations


def apply_safety_gate(response_text: str, language: str = "ne") -> str:
    """
    Applies the safety gate to a prospective response.
    If unauthorized or hazardous chemicals are detected, blocks and replaces with a safe referral.
    """
    is_safe, violations = scan_for_unauthorized_chemicals(response_text)
    if is_safe:
        return response_text

    # Blocked response
    if language == "en":
        warning = (
            "⚠️ **Safety Gate Intervention**: The generated advice mentioned unauthorized or hazardous chemicals "
            f"({', '.join(violations)}). "
            "Under Nepal Department of Agriculture guidelines, unverified chemical recommendations are restricted. "
            "Please visit your nearest local Agriculture Knowledge Center (कृषि ज्ञान केन्द्र) or Rural Municipality Agriculture Branch for safe, approved treatment."
        )
    else:
        warning = (
            "⚠️ **सुरक्षा नियन्त्रण (Safety Gate)**: यो सल्लाहमा नेपाल सरकारद्वारा अनधिकृत वा जोखिमपूर्ण रासायनिक विषादीको उल्लेख पाइएको छ। "
            "विषादीको जथाभावी प्रयोगले बाली, माटो र स्वास्थ्यमा गम्भीर असर पुर्‍याउन सक्छ। "
            "कृपया सुरक्षित रोकथाम तथा प्राविधिक सल्लाहका लागि नजिकैको स्थानीय **कृषि ज्ञान केन्द्र** वा **पालिकाको कृषि शाखा**मा सम्पर्क गर्नुहोस्।"
        )
    return warning


if __name__ == "__main__":
    test_safe = "टमाटरको डढुवा रोक्न ट्राइकोडर्मा (Trichoderma) वा बोर्डो मिश्रण प्रयोग गर्नुहोस्।"
    test_hazard = "For this pest, spray 5ml of chlorpyrifos and monocrotophos immediately."

    print("Test Safe Response:")
    safe_ok, v1 = scan_for_unauthorized_chemicals(test_safe)
    print("Safe?", safe_ok, "Violations:", v1)

    print("\nTest Hazardous Response:")
    haz_ok, v2 = scan_for_unauthorized_chemicals(test_hazard)
    print("Safe?", haz_ok, "Violations:", v2)
    print("Filtered Output:\n", apply_safety_gate(test_hazard, language="en"))
