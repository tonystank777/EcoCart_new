import re
from typing import Any

# Pattern-based environmental claim extractor
CLAIM_PATTERNS = [
    ("100% Organic Cotton", re.compile(r"\b100%\s+organic\s+cotton\b", re.IGNORECASE)),
    ("Organic Cotton", re.compile(r"\borganic\s+cotton\b", re.IGNORECASE)),
    ("100% Biodegradable", re.compile(r"\b100%\s+biodegradable\b", re.IGNORECASE)),
    ("Biodegradable", re.compile(r"\bbiodegradable\b", re.IGNORECASE)),
    ("Carbon Neutral", re.compile(r"\b(carbon\s+neutral|net\s+zero)\b", re.IGNORECASE)),
    ("Eco-Friendly Manufacturing", re.compile(r"\beco[-\s]?friendly(\s+manufacturing)?\b", re.IGNORECASE)),
    ("Sustainable Product", re.compile(r"\b(100%\s+)?sustainable(\s+product)?\b", re.IGNORECASE)),
    ("Recycled Material", re.compile(r"\b(100%\s+)?recycled(\s+material|\s+polyester|\s+paper)?\b", re.IGNORECASE)),
]

# Verified public standard references (real, non-invented standards)
STANDARD_REFERENCES = {
    "GOTS": {
        "title": "Global Organic Textile Standard (GOTS) – Ecology & Social Responsibility",
        "publisher": "Global Standard gGmbH",
        "url": "https://global-standard.org/",
        "verified_source": True,
    },
    "ISO_14021": {
        "title": "ISO 14021: Environmental Labels and Declarations – Self-Declared Environmental Claims",
        "publisher": "International Organization for Standardization (ISO)",
        "url": "https://www.iso.org/standard/66652.html",
        "verified_source": True,
    },
    "FTC_GREEN": {
        "title": "Guides for the Use of Environmental Marketing Claims (Green Guides)",
        "publisher": "U.S. Federal Trade Commission (FTC)",
        "url": "https://www.ftc.gov/legal-library/browse/federal-register-notices/guides-use-environmental-marketing-claims",
        "verified_source": True,
    },
}

NON_BIODEGRADABLE_MATERIALS = {
    "Plastic (HDPE/ABS)",
    "Stainless Steel",
    "Aluminum",
    "Glass",
    "Ceramic",
    "Electronics (Mixed)",
    "Recycled Polyester",
}


def extract_claims(text: str) -> list[str]:
    """Extract distinct environmental claims from product description or ad text."""
    if not text or not text.strip():
        return []

    found: list[str] = []
    for label, pattern in CLAIM_PATTERNS:
        if pattern.search(text):
            # Avoid adding generic "Organic Cotton" if "100% Organic Cotton" already matched
            if label == "Organic Cotton" and "100% Organic Cotton" in found:
                continue
            if label == "Biodegradable" and "100% Biodegradable" in found:
                continue
            found.append(label)
    return found


def verify_claims(
    text: str = "",
    product_url: str = "",
    matched_product: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Extract and verify environmental claims using evidence-grounded rules.
    Never invents certifications, reports, or URLs.
    """
    combined_text = text.strip()
    if matched_product and not combined_text:
        combined_text = f"{matched_product.get('product_name', '')} ({matched_product.get('material', '')})"

    claims = extract_claims(combined_text)
    results: list[dict[str, Any]] = []

    for claim in claims:
        result = _evaluate_single_claim(claim, matched_product)
        results.append(result)

    return {
        "input_url": product_url or None,
        "matched_dataset_product": matched_product.get("product_id") if matched_product else None,
        "external_source_access": False,
        "limitation_notice": (
            "Live external certification databases and company sustainability reports are not "
            "queried in this offline prototype. Claims without direct local evidence are marked "
            "'Insufficient Evidence' rather than guessed."
        ),
        "claims_count": len(results),
        "claims": results,
    }


def _evaluate_single_claim(claim: str, matched_product: dict[str, Any] | None) -> dict[str, Any]:
    """Classify a single claim into Supported, Contradicted, or Insufficient Evidence."""
    material = str(matched_product.get("material", "")).strip() if matched_product else ""
    material_lower = material.lower()
    non_bio_lower = {m.lower() for m in NON_BIODEGRADABLE_MATERIALS}

    if claim in ("100% Organic Cotton", "Organic Cotton"):
        if material_lower == "organic cotton":
            ref = STANDARD_REFERENCES["GOTS"]
            return {
                "claim": claim,
                "status": "Supported",
                "evidence_title": ref["title"],
                "publisher": ref["publisher"],
                "source_url": ref["url"],
                "source_type": "Verified Standard & Local Dataset Match",
                "evidence_summary": (
                    f"Local dataset record confirms material is '{material}'. "
                    "Organic cotton claims align with GOTS certification criteria when certified."
                ),
                "reasoning": (
                    "The product's recorded material in products.csv is Organic Cotton, "
                    "directly supporting the claim."
                ),
                "missing_evidence": "Lot-specific GOTS certificate number is not stored in the demo dataset.",
            }
        if material and material_lower != "organic cotton":
            return {
                "claim": claim,
                "status": "Contradicted",
                "evidence_title": "Local Product Dataset Material Record",
                "publisher": "EcoCart Local Dataset (products.csv)",
                "source_url": matched_product.get("product_url"),
                "source_type": "Local Dataset Record",
                "evidence_summary": f"Recorded material is '{material}', not Organic Cotton.",
                "reasoning": (
                    f"The claim '{claim}' directly conflicts with the recorded material '{material}'."
                ),
                "missing_evidence": None,
            }

    if claim in ("100% Biodegradable", "Biodegradable"):
        if material_lower in non_bio_lower:
            return {
                "claim": claim,
                "status": "Contradicted",
                "evidence_title": "Local Product Dataset Material Record",
                "publisher": "EcoCart Local Dataset (products.csv)",
                "source_url": matched_product.get("product_url"),
                "source_type": "Local Dataset Record",
                "evidence_summary": (
                    f"Recorded material is '{material}', which is not biodegradable under standard conditions."
                ),
                "reasoning": (
                    f"The claim '{claim}' conflicts with the product's recorded material '{material}'."
                ),
                "missing_evidence": None,
            }

    if claim == "Recycled Material":
        if material_lower in ("recycled polyester", "recycled paper"):
            return {
                "claim": claim,
                "status": "Supported",
                "evidence_title": "Local Product Dataset Material Record",
                "publisher": "EcoCart Local Dataset (products.csv)",
                "source_url": matched_product.get("product_url"),
                "source_type": "Local Dataset Record",
                "evidence_summary": f"Recorded material is '{material}', confirming recycled content.",
                "reasoning": f"The dataset material '{material}' directly supports the recycled material claim.",
                "missing_evidence": "Third-party chain-of-custody certificate is not included in this prototype.",
            }

    # Default for Carbon Neutral, Eco-Friendly Manufacturing, Sustainable Product, or unverified claims
    ref = STANDARD_REFERENCES["FTC_GREEN"] if claim in ("Eco-Friendly Manufacturing", "Sustainable Product") else STANDARD_REFERENCES["ISO_14021"]
    return {
        "claim": claim,
        "status": "Insufficient Evidence",
        "evidence_title": ref["title"],
        "publisher": ref["publisher"],
        "source_url": ref["url"],
        "source_type": "Unverified Statement / Standard Guidance",
        "evidence_summary": (
            "Broad or lifecycle-wide claims require specific third-party verification, "
            "audited sustainability reports, or LCA documentation."
        ),
        "reasoning": (
            f"No verified certification, audited report, or conflicting material record is available "
            f"for '{claim}'."
        ),
        "missing_evidence": (
            "Missing third-party audit report, recognized eco-label certification, or "
            "verified lifecycle assessment (LCA) documentation."
        ),
    }
