"""Tokenisation and keyword lexicons shared by feature engineering and the explainer."""
import re

STOPWORDS = set("""
a an and are as at be by for from has have in into is it its of on or that the their them they this to
was were will with you your we our us i my me can could would should may might also just more most very
using use used uses which who what when where how than then so such each other any all some via about over
under across within without between both only own same new make makes making get gets help helps allow allows
app application platform tool system service solution based idea users user people way ways like one two
""".split())

TOKEN_RE = re.compile(r"[a-z][a-z0-9\-]+")


def tokens(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def stem(token: str) -> str:
    """Crude stem so 'diseases' matches 'disease' and 'tracking' matches 'tracker'."""
    return token[:6] if len(token) > 6 else token.rstrip("s")


def content_tokens(text: str) -> list[str]:
    return [t for t in tokens(text) if len(t) > 3 and t not in STOPWORDS]


def has_any(text: str, phrases) -> bool:
    low = f" {text.lower()} "
    return any(p in low for p in phrases)


def phrase_hits(text: str, phrases) -> int:
    low = f" {text.lower()} "
    return sum(1 for p in phrases if p in low)


# Signals detected in free text. Each maps to phrases (lower-case, padded where
# a whole-word match matters).
SIGNALS = {
    "mobile": [" app ", "mobile", "smartphone", " phone", "android", " ios", "iphone"],
    "computer_vision": ["image", "photo", "camera", "video", "vision", "visual", "scan", "picture", "ocr", "detect objects"],
    "nlp": ["text", "language", "chat", "document", "summar", "translate", "transcri", "nlp", "writing", "essay", "resume", "contract"],
    "llm": [" llm", "gpt", "large language model", "generative ai", "chatbot", "ai assistant", "ai tutor", "copilot", "genai", "rag "],
    "ml": [" ai ", "ai-", "machine learning", " ml ", "model", "predict", "neural", "deep learning", "classif", "recommend", "forecast"],
    "iot": ["sensor", " iot", " devices", " device ", "hardware", "wearable", "arduino", "raspberry", "esp32",
            "smart meter", "tracker", "insole"],
    "robotics": ["robot", "drone", "autonomous", "uav", "self-driving", "actuator"],
    "blockchain": ["blockchain", "crypto", "web3", "nft", "smart contract", "token", "ledger", "defi"],
    "marketplace": ["marketplace", "connect buyers", "connects", "two-sided", "match ", "matching", "peer-to-peer", "p2p", "sellers", "freelanc"],
    "payments": ["payment", "wallet", "checkout", "invoice", "billing", " upi", "transaction", "split bills",
                 "money transfer"],
    "forecasting": ["forecast", "predict", "demand", "trend", "anticipat"],
    "recommendation": ["recommend", "personalis", "personaliz", "suggest", "curate", "tailored"],
    "voice": ["voice", "speech", "audio", "podcast", "call", "spoken"],
    "ar_vr": [" ar ", "augmented reality", " vr ", "virtual reality", "metaverse", "3d ", "mixed reality"],
    "geo": [" maps ", " map ", "location", "gps", "route", "nearby", "geospatial", "satellite"],
    "realtime": ["real-time", "realtime", "live ", "instant", "streaming"],
    "social": ["community", "social", "share", "friends", "network", "forum", "peer"],
    "gamification": ["gamif", "game", "points", "badge", "leaderboard", "streak", "reward"],
    "analytics": ["dashboard", "analytics", "insight", "report", "metrics", "track"],
    "search": ["search", "retriev", "find similar", "semantic", "discover"],
}

COMPLEXITY_TERMS = [
    "hardware", "robot", "drone", "satellite", "autonomous", "wearable", "sensor", "implant", "battery",
    "quantum", "blockchain", "genom", "protein", "crispr", "real-time", "realtime", "self-driving", "lidar",
    "train a model", "train our own", "foundation model", "custom chip", "manufactur", "clinical trial",
    "brain-computer", "eeg", "spectroscop", "nuclear", "fusion", "carbon capture", "materials", "biotech",
]

REGULATED_TERMS = [
    "medical", "clinical", "diagnos", "patient", "hospital", "health record", "prescri", "drug", "therapy",
    "loan", "credit", "lending", "insurance", "bank", "investment advice", "trading", "securities",
    "children", "kids", "minors", "biometric", "facial recognition", "legal advice", "surveillance",
    "fda", "hipaa", "gdpr", "aadhaar", "kyc", "mental health", "vehicle", "aviation", "drone",
]

PROBLEM_TERMS = [
    " for ", " who ", "struggle", "problem", "pain", "without", "because", "save", "reduce", "waste",
    "costly", "expensive", "time-consuming", "manual", "hard to", "difficult", "lack", "inefficient",
    "hours", "%", "affordable", "access", "missed", "delay",
]

MONETIZATION_TERMS = [
    "subscription", "pricing", "per month", "fee", "commission", "b2b", "saas", "marketplace", "ads",
    "advertis", "licens", "freemium", "premium", "pay ", "revenue", "enterprise", "per seat", "sell",
    "charge", "monetiz", "monetis", "partnership", "institution",
]

DATA_TERMS = [
    "dataset", "open data", "public data", "api", "existing data", "records", "logs", "transactions",
    "historical", "kaggle", "open source", "government data", "sensor data", "labelled", "labeled",
]

# Words that indicate an AI/ML component; used for the "AI dependency" feature.
AI_TERMS = [" ai ", "ai-", " ai", "machine learning", " ml ", "neural", "deep learning", " llm", "gpt",
            "model", "computer vision", "nlp", "predict", "classif", "generative"]


def detect_signals(text: str) -> set[str]:
    low = f" {text.lower()} "
    return {name for name, phrases in SIGNALS.items() if any(p in low for p in phrases)}
