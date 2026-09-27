"""Assemble ml/data/corpus.json from the per-source seed files."""
import json
from collections import Counter
from pathlib import Path

from corpus_papers import PAPERS
from corpus_patents import PATENTS
from corpus_repos import REPOS
from corpus_startups import STARTUPS

OUT = Path(__file__).resolve().parents[1] / "data" / "corpus.json"
PREFIX = {"patent": "pat", "paper": "pap", "startup": "stu", "repo": "rep"}


def records():
    groups = [
        ("patent", [(*p, None) for p in PATENTS]),
        ("paper", PAPERS),
        ("startup", STARTUPS),
        ("repo", REPOS),
    ]
    for source, rows in groups:
        for i, (title, year, org, domain, summary, tags, url) in enumerate(rows, 1):
            yield {
                "id": f"{PREFIX[source]}-{i:03d}",
                "title": title,
                "source": source,
                "year": year,
                "org": org,
                "domain": domain,
                "summary": summary,
                "tags": tags,
                "url": url,
            }


def main():
    corpus = list(records())
    titles = [r["title"] for r in corpus]
    assert len(titles) == len(set(titles)), "duplicate titles"
    OUT.write_text(json.dumps(corpus, indent=1, ensure_ascii=False))
    print(f"{len(corpus)} records -> {OUT}")
    print("by source:", dict(Counter(r["source"] for r in corpus)))
    print("by domain:", dict(sorted(Counter(r["domain"] for r in corpus).items(), key=lambda kv: kv[1])))


if __name__ == "__main__":
    main()
