"""Kategori layanan, pencocokan teks bebas, aturan frasa darurat, dan filter topik kesehatan (Indonesia dan Inggris).

Semua ini memetakan kata ke *kategori pencarian*. Bukan diagnosis.
"""

from __future__ import annotations

import re

SERVICES: dict[str, dict] = {
    "emergency": {
        "label": "Gawat darurat (IGD)",
        "terms": ["emergency", "ugd", "igd", "gawat darurat", "ambulance"],
    },
    "general_consultation": {
        "label": "Dokter umum",
        "terms": ["general consultation", "consultation", "general practitioner", "gp", "doctor", "check up",
                  "checkup", "fever", "cough", "flu", "dokter umum", "konsultasi", "periksa", "demam", "batuk", "pilek", "pusing",
                  "sakit kepala", "diare", "mual", "sakit perut", "berobat", "rawat jalan"],
    },
    "cardiology": {
        "label": "Jantung",
        "terms": ["cardiology", "cardiologist", "heart", "blood pressure", "ecg", "jantung", "tensi", "tekanan darah", "hipertensi"],
    },
    "pediatrics": {
        "label": "Dokter anak",
        "terms": ["pediatrics", "pediatric", "pediatrician", "paediatric", "child", "children", "baby", "kids",
                  "anak", "bayi"],
    },
    "laboratory": {
        "label": "Laboratorium",
        "terms": ["laboratory", "lab", "blood test", "urine test", "test results", "cek darah", "tes darah",
                  "laboratorium"],
    },
    "pharmacy": {
        "label": "Apotek / farmasi",
        "terms": ["pharmacy", "pharmacist", "medicine", "medication", "prescription", "apotek", "obat"],
    },
    "radiology": {
        "label": "Radiologi (rontgen, USG)",
        "terms": ["radiology", "x ray", "xray", "ultrasound", "ct scan", "mri", "rontgen", "usg"],
    },
    "maternity": {
        "label": "Kandungan dan bersalin",
        "terms": ["maternity", "pregnancy", "pregnant", "obstetric", "obgyn", "prenatal", "hamil", "kandungan",
                  "bidan", "melahirkan", "bersalin", "caesar", "sesar"],
    },
    "dental": {
        "label": "Dokter gigi",
        "terms": ["dental", "dentist", "tooth", "teeth", "gigi", "sakit gigi"],
    },
    "mental_health": {
        "label": "Kesehatan jiwa",
        "terms": ["mental health", "psychologist", "psychiatrist", "counselling", "counseling", "psikolog",
                  "psikiater"],
    },
    "vaccination": {
        "label": "Vaksinasi",
        "terms": ["vaccination", "vaccine", "immunisation", "immunization", "vaksin", "imunisasi"],
    },
}

# Deliberately broad: a false alarm costs a banner, a miss can cost much more.
# The frontend keeps a copy in src/lib/emergency.ts; change both together.
EMERGENCY_PATTERNS = [
    r"chest (pain|pressure|tightness)",
    r"(can'?t|cannot|can not|unable to|difficulty|trouble|struggling to) breath",
    r"short(ness)? of breath",
    r"not breathing|stopped breathing|choking",
    r"unconscious|unresponsive|passed out|fainted|won'?t wake",
    r"(severe|heavy|uncontrolled|a lot of) bleeding|bleeding (heavily|a lot|won'?t stop)",
    r"(coughing|vomiting|throwing) (up )?blood",
    r"stroke|face (is )?drooping|slurred speech",
    r"seizure|convulsi",
    r"heart attack|cardiac arrest",
    r"suicid|kill (myself|himself|herself|themselves)|end my life|self[- ]harm",
    r"overdose|poison(ed|ing)",
    r"anaphyla|severe allergic|throat (is )?(swelling|closing)",
    r"(severe|bad|major) (burn|head injury)|car (crash|accident)|serious accident",
    r"nyeri dada|sakit dada",
    r"sesak (napas|nafas)|(tidak|susah|sulit) (bisa )?(bernapas|bernafas)",
    r"tidak sadar|pingsan",
    r"pendarahan (hebat|banyak)",
    r"kejang|serangan jantung|tersedak|keracunan|bunuh diri|kecelakaan",
]
_EMERGENCY_RE = re.compile("|".join(f"(?:{p})" for p in EMERGENCY_PATTERNS), re.IGNORECASE)


def is_emergency_text(text: str) -> bool:
    return bool(_EMERGENCY_RE.search(text.replace("’", "'")))


def normalize(text: str) -> str:
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text.lower()).split())


def match_service(text: str) -> str | None:
    """Match whole words. A specific service beats general consultation; then the longest term wins."""
    haystack = f" {normalize(text)} "
    best: tuple[bool, int, str] | None = None
    for service_id, entry in SERVICES.items():
        for term in [*entry["terms"], entry["label"], service_id]:
            needle = normalize(term)
            candidate = (service_id != "general_consultation", len(needle), service_id)
            if f" {needle} " in haystack and (best is None or candidate[:2] > best[:2]):
                best = candidate
    return best[2] if best else None


_PHRASES = {
    "emergency": "gawat darurat (IGD)",
    "general_consultation": "dokter umum",
    "laboratory": "laboratorium",
    "pharmacy": "apotek",
    "maternity": "kandungan dan bersalin",
    "mental_health": "kesehatan jiwa",
}


def service_phrase(service_id: str) -> str:
    """Layanan sebagai potongan kalimat."""
    return _PHRASES.get(service_id) or service_label(service_id).lower()


def service_label(service_id: str) -> str:
    entry = SERVICES.get(service_id)
    return entry["label"] if entry else service_id.replace("_", " ").capitalize()


# Kata kunci kesehatan untuk filter topik saat model AI tidak terhubung (cocok di awal kata, jadi
# "sakit" juga mencocokkan "sakitnya"). Model Gemini menilai topik sendiri; ini hanya cadangan.
HEALTH_TERMS = [
    "sakit", "nyeri", "perih", "linu", "pegal", "demam", "panas", "batuk", "pilek", "flu", "pusing", "mual", "muntah",
    "diare", "mencret", "sembelit", "luka", "darah", "jantung", "paru", "ginjal", "hati", "lambung", "maag", "usus",
    "diabetes", "kencing manis", "gula darah", "kolesterol", "hipertensi", "tensi", "stroke", "kanker", "tumor",
    "obat", "dokter", "perawat", "rumah sakit", "klinik", "puskesmas", "apotek", "vaksin", "imunisasi", "hamil",
    "bayi", "balita", "anak", "gigi", "mata", "telinga", "hidung", "tenggorokan", "kulit", "gatal", "alergi", "ruam",
    "tulang", "patah", "sendi", "otot", "covid", "tbc", "dbd", "demam berdarah", "malaria", "hepatitis", "asma",
    "gizi", "nutrisi", "diet", "berat badan", "kolesterol", "tidur", "insomnia", "stres", "depresi", "cemas",
    "psikolog", "psikiater", "sehat", "kesehatan", "penyakit", "gejala", "infeksi", "virus", "bakteri", "operasi",
    "rontgen", "usg", "lab", "periksa", "rawat", "ugd", "igd", "ambulans", "ambulance", "bidan", "haid", "menstruasi",
    "pain", "ache", "fever", "cough", "cold", "headache", "dizzy", "nausea", "vomit", "diarrhea", "wound", "blood",
    "heart", "lung", "kidney", "liver", "stomach", "diabetes", "cholesterol", "blood pressure", "cancer", "medicine",
    "medication", "doctor", "nurse", "hospital", "clinic", "pharmacy", "vaccine", "pregnan", "baby", "child", "dental",
    "tooth", "eye", "ear", "skin", "rash", "allerg", "bone", "fracture", "symptom", "disease", "infect", "virus",
    "health", "sick", "ill", "surgery", "therapy", "depress", "anxi", "sleep", "nutrition", "emergency",
]


def is_health_text(text: str) -> bool:
    haystack = f" {normalize(text)}"
    return any(f" {normalize(term)}" in haystack for term in HEALTH_TERMS)
