#!/usr/bin/env python3
"""Download OSRS Wiki data and write the app's JSON datasets."""

from __future__ import annotations

import html
import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
UA = {"User-Agent": "OSRS-Road-to-Mastery/1.0 (https://github.com/Admastvia/road-to-mastery)"}
WIKI = "https://oldschool.runescape.wiki/api.php"

SKILL_IDS = {
    "Attack": "attack",
    "Hitpoints": "hitpoints",
    "Mining": "mining",
    "Strength": "strength",
    "Agility": "agility",
    "Smithing": "smithing",
    "Defence": "defence",
    "Herblore": "herblore",
    "Fishing": "fishing",
    "Ranged": "ranged",
    "Thieving": "thieving",
    "Cooking": "cooking",
    "Prayer": "prayer",
    "Crafting": "crafting",
    "Firemaking": "firemaking",
    "Magic": "magic",
    "Fletching": "fletching",
    "Woodcutting": "woodcutting",
    "Runecraft": "runecraft",
    "Slayer": "slayer",
    "Farming": "farming",
    "Construction": "construction",
    "Hunter": "hunter",
    "Sailing": "sailing",
    "Combat": "combat",
    "Combat level": "combat",
    "Quest points": "questpoints",
    "Quest": "questpoints",
}

F2P_QUESTS = {
    "Learning the Ropes",
    "Cook's Assistant",
    "Demon Slayer",
    "The Restless Ghost",
    "Romeo & Juliet",
    "Sheep Shearer",
    "Shield of Arrav",
    "Ernest the Chicken",
    "Vampyre Slayer",
    "Imp Catcher",
    "Prince Ali Rescue",
    "Doric's Quest",
    "Black Knights' Fortress",
    "Witch's Potion",
    "The Knight's Sword",
    "Goblin Diplomacy",
    "Pirate's Treasure",
    "Dragon Slayer I",
    "Rune Mysteries",
    "Misthalin Mystery",
    "The Corsair Curse",
    "X Marks the Spot",
    "Below Ice Mountain",
    "The Ides of Milk",
    "Mudfoot's Big Adventure",
}


def get_json(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as response:
        return json.loads(response.read().decode("utf-8"))


def wiki_parse(page: str) -> str:
    url = WIKI + "?" + urllib.parse.urlencode(
        {"action": "parse", "page": page, "prop": "wikitext", "format": "json"}
    )
    return get_json(url)["parse"]["wikitext"]["*"]


def wiki_html(page: str) -> str:
    url = WIKI + "?" + urllib.parse.urlencode(
        {"action": "parse", "page": page, "prop": "text", "format": "json"}
    )
    return get_json(url)["parse"]["text"]["*"]


def bucket_all(name: str) -> list[dict]:
    rows = []
    offset = 0
    while True:
        query = f"bucket('{name}').select('page_name','json').limit(500).offset({offset}).run()"
        url = WIKI + "?" + urllib.parse.urlencode(
            {"action": "bucket", "query": query, "format": "json"}
        )
        payload = get_json(url)
        if payload.get("error"):
            raise RuntimeError(payload["error"])
        batch = payload.get("bucket") or []
        rows.extend(batch)
        if len(batch) < 500:
            break
        offset += 500
    return rows


def slug(name: str) -> str:
    text = html.unescape(name).strip().lower()
    text = text.replace("&", " and ")
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")


def clean_wiki(text: str) -> str:
    text = html.unescape(text or "")
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\{\{[^}]+\}\}", "", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"'{2,}", "", text)
    return re.sub(r"\s+", " ", text).strip()


def parse_level(raw: str) -> int:
    match = re.search(r"\d+", str(raw or ""))
    return int(match.group()) if match else 1


def strip_markup(blob: str) -> str:
    text = html.unescape(blob or "")
    text = re.sub(r"\[\[File:[^\]]+\]\]", " ", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)
    return re.sub(r"\s+", " ", text).strip()


def parse_skill_reqs(blob: str) -> list[dict]:
    reqs = []
    seen = set()

    def add(skill_name: str, level_raw: str):
        skill_id = SKILL_IDS.get(html.unescape(skill_name))
        if not skill_id or skill_id == "questpoints":
            return
        level = parse_level(level_raw)
        if skill_id in seen:
            return
        seen.add(skill_id)
        reqs.append({"skill": skill_id, "level": level})

    for skill, level in re.findall(r'data-skill="([^"]+)"[^>]*data-level="([^"]+)"', blob or ""):
        add(skill, level)

    plain = strip_markup(blob)
    skill_alt = "|".join(re.escape(name) for name in SKILL_IDS if name not in {"Quest points", "Quest"})
    for level, skill in re.findall(rf"(\d+)\+?\s+(?:\[)?({skill_alt})", plain):
        add(skill, level)
    return reqs


def parse_qp_req(blob: str) -> int:
    match = re.search(
        r'data-skill="Quest points"[^>]*data-level="([^"]+)"', blob or ""
    )
    if match:
        return parse_level(match.group(1))
    match = re.search(r"(\d+)\s*\[\[Quest points\]\]", blob or "")
    return int(match.group(1)) if match else 0


def parse_quest_links(blob: str) -> list[str]:
    names = []
    for name in re.findall(r"\[\[([^\]|#]+)(?:\|[^\]]+)?\]\]", blob or ""):
        title = html.unescape(name).strip()
        if title.lower().startswith("file:"):
            continue
        if title.lower() in {"quest points", "quests"} or title in SKILL_IDS:
            continue
        names.append(title)
    out = []
    seen = set()
    for name in names:
        key = name.lower()
        if key not in seen:
            seen.add(key)
            out.append(name)
    return out


def parse_quest_prereqs(requirements: str, known_quests: set[str] | None = None) -> list[str]:
    raw = requirements or ""
    names: list[str] = []

    for match in re.finditer(
        r"Complet(?:ion of the following quests?|ion of|ed)\s*:?(.*?)(?=(?:\n\s*\* (?!\*)|\Z))",
        raw,
        re.S | re.I,
    ):
        names.extend(parse_quest_links(match.group(1)))

    plain = strip_markup(raw)
    for match in re.finditer(
        r"Complet(?:ion of the following quests?|ion of|ed)\s*:?\s*([^.]+)",
        plain,
        re.I,
    ):
        chunk = match.group(1)
        if known_quests:
            for quest_name in sorted(known_quests, key=len, reverse=True):
                if re.search(rf"\b{re.escape(quest_name)}\b", chunk):
                    names.append(quest_name)

    out = []
    seen = set()
    known_lower = {name.lower(): name for name in known_quests} if known_quests else {}
    for name in names:
        key = name.lower()
        resolved = known_lower.get(key, name)
        if known_quests and resolved not in known_quests and key not in known_lower:
            continue
        if key not in seen:
            seen.add(key)
            out.append(resolved if known_quests else name)
    return out


def load_tradeable_names() -> set[str]:
    url = "https://prices.runescape.wiki/api/v1/osrs/mapping"
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as response:
        rows = json.loads(response.read().decode("utf-8"))
    return {row["name"] for row in rows if row.get("name")}


def parse_quest_items(blob: str, tradeable: set[str] | None = None) -> list[str]:
    items = []
    seen = set()
    known = {name.lower(): name for name in tradeable} if tradeable else {}
    for line in (blob or "").splitlines():
        if re.search(r"obtainable during|can be obtained during|obtained during the quest", line, re.I):
            continue
        for name in parse_quest_links(line):
            resolved = known.get(name.lower(), name)
            if tradeable and resolved.lower() not in known and name.lower() not in known:
                continue
            key = resolved.lower()
            if key not in seen:
                seen.add(key)
                items.append(resolved)
    return items


def parse_route(wikitext: str, members: bool) -> list[dict]:
    steps = []
    pending_train = []
    for raw_line in wikitext.splitlines():
        line = raw_line.strip()
        train = re.match(r"\{\{Optimal quest/train\|([^|}]+)\|(\d+)([^}]*)\}\}", line, re.I)
        if train:
            skill = train.group(1).strip().lower()
            pending_train.append(
                {
                    "id": f"train-{skill}-{train.group(2)}-{len(steps)+len(pending_train)}",
                    "type": "train",
                    "skill": skill,
                    "level": int(train.group(2)),
                    "title": f"Train {skill.title()} to {train.group(2)}",
                    "why": clean_wiki(train.group(3)) or "Needed for the next quest in the optimal route.",
                    "members": members,
                }
            )
            continue
        action = re.match(r"\{\{Optimal quest/action\|([^|}]+)(.*)\}\}", line, re.I)
        if action:
            title = clean_wiki(action.group(1))
            steps.append(
                {
                    "id": f"action-{slug(title)}",
                    "type": "activity",
                    "title": title,
                    "why": "Listed on the optimal quest guide.",
                    "qp": 0,
                    "members": members,
                    "wiki": "",
                }
            )
            continue
        row = re.match(r'\|- data-rowid="([^"]+)"', line)
        if row:
            row_id = html.unescape(row.group(1))
            steps.extend(pending_train)
            pending_train = []
            steps.append({"_row": row_id, "_buf": []})
            continue
        if steps and "_buf" in steps[-1]:
            steps[-1]["_buf"].append(raw_line)
        combat = re.search(r"Train .*Combat.* to (\d+)", line, re.I)
        if combat:
            steps.extend(pending_train)
            pending_train = []
            steps.append(
                {
                    "id": f"train-combat-{combat.group(1)}",
                    "type": "train",
                    "skill": "combat",
                    "level": int(combat.group(1)),
                    "title": f"Train Combat to {combat.group(1)}",
                    "why": "Recommended before the next late-game quests.",
                    "members": members,
                }
            )

    parsed = []
    for step in steps:
        if "_row" not in step:
            parsed.append(step)
            continue
        row_id = step["_row"]
        buf = "\n".join(step["_buf"])
        qp_match = re.search(r"\{\{Optimal quest/qp\|(\d+)", buf, re.I)
        qp = int(qp_match.group(1)) if qp_match else 0
        title = row_id
        link = re.search(r"\[\[([^\]|#]+)(?:\|[^\]]+)?\]\]", buf)
        if link:
            title = html.unescape(link.group(1)).strip()
        kind = "quest"
        first_lines = "\n".join(buf.splitlines()[:4]).lower()
        if "diary" in row_id.lower():
            kind = "diary"
            title = clean_wiki(row_id.replace("#", " "))
        elif "(miniquest)" in first_lines or row_id in {
            "Learning the Ropes",
            "Natural history quiz",
            "Alfred Grimhand's Barcrawl",
            "Enter the Abyss",
            "Skippy and the Mogres",
            "Lair of Tarn Razorlor",
            "Curse of the Empty Lord",
            "The General's Shadow",
            "His Faithful Servants",
            "In Search of Knowledge",
            "Hopespear's Will",
            "Knight Waves Training Grounds",
            "Into the Tombs",
        }:
            kind = "miniquest"
        elif row_id.startswith("Unlock:") or "unlock:" in first_lines:
            kind = "activity"
            title = clean_wiki(re.sub(r"^Unlock:\s*", "", row_id if row_id.startswith("Unlock:") else title))
        wiki_title = title if kind in {"quest", "miniquest"} else row_id.split("#")[0]
        cells = route_cells(buf)
        location = clean_wiki(cells[-1]) if cells else ""
        guide_note = clean_wiki(cells[4]) if len(cells) >= 6 else ""
        parsed.append(
            {
                "id": slug(row_id),
                "type": kind,
                "title": clean_wiki(title) if kind != "quest" else title,
                "rowId": row_id,
                "qp": qp,
                "why": guide_note,
                "location": location,
                "members": members and title not in F2P_QUESTS,
                "wiki": wiki_title,
            }
        )
    parsed.extend(pending_train)
    return parsed


def route_cells(buf: str) -> list[str]:
    cells = []
    current = []
    for line in (buf or "").splitlines():
        if line.startswith("|") and not line.startswith("|-") and not line.startswith("|}"):
            if current:
                cells.append("\n".join(current))
            current = [line[1:]]
        elif current:
            current.append(line)
    if current:
        cells.append("\n".join(current))
    return cells


def parse_qp_tables() -> dict[str, int]:
    qp = {}
    for page in ("Quests/Free-to-play", "Quests/Members"):
        html_text = wiki_html(page)
        for row_id, body in re.findall(
            r'data-rowid="([^"]+)"[^>]*>(.*?)</tr>', html_text, re.S
        ):
            name = html.unescape(row_id)
            cells = re.findall(r"<td[^>]*>(.*?)</td>", body, re.S)
            texts = [clean_wiki(cell) for cell in cells]
            # Tables are: #, name, difficulty, length, quest points, ...
            if len(texts) >= 5 and re.fullmatch(r"\d+", texts[4] or ""):
                qp[name] = int(texts[4])
            elif len(texts) >= 4 and re.fullmatch(r"\d+", texts[3] or ""):
                qp[name] = int(texts[3])
    return qp


def load_quests() -> dict[str, dict]:
    qp_table = parse_qp_tables()
    rows = []
    known = set()
    for row in bucket_all("quest"):
        payload = row["json"]
        if isinstance(payload, str):
            payload = json.loads(payload)
        name = payload.get("name") or row["page_name"]
        rows.append((name, payload))
        known.add(name)
        known.add(row["page_name"])

    tradeable = load_tradeable_names()
    quests = {}
    for name, payload in rows:
        requirements = payload.get("requirements") or ""
        quests[name] = {
            "id": slug(name),
            "name": name,
            "members": name not in F2P_QUESTS,
            "qp": qp_table.get(name, 0 if name not in F2P_QUESTS else 1),
            "difficulty": payload.get("difficulty") or "",
            "length": payload.get("length") or "",
            "skills": parse_skill_reqs(requirements),
            "quests": parse_quest_prereqs(requirements, known),
            "items": parse_quest_items(payload.get("items") or "", tradeable),
            "questPoints": parse_qp_req(requirements),
            "description": clean_wiki(payload.get("desc") or ""),
            "start": clean_wiki(payload.get("start") or ""),
            "location": "",
            "wiki": name,
        }
        if name in qp_table:
            quests[name]["qp"] = qp_table[name]
        if name == "Learning the Ropes":
            quests[name]["qp"] = 1
            quests[name]["members"] = False
    return quests


def attach_route_locations(quests: dict, members_route: list[dict], f2p_route: list[dict]) -> None:
    locations = {}
    for step in [*f2p_route, *members_route]:
        if step.get("type") not in {"quest", "miniquest"}:
            continue
        location = (step.get("location") or "").strip()
        if not location:
            continue
        locations[step.get("title")] = location
        locations[step.get("wiki")] = location
    for name, quest in quests.items():
        quest["location"] = locations.get(name) or locations.get(quest.get("wiki")) or quest.get("start") or ""


def parse_mmg_skills(blob: str) -> list[dict]:
    reqs = []
    seen = set()
    chunks = re.split(r"<br\s*/?>|\n|\*", blob or "")
    for chunk in chunks:
        lower = chunk.lower()
        if "optional" in lower:
            continue
        for skill, level in re.findall(r'data-skill="([^"]+)"[^>]*data-level="([^"]+)"', chunk):
            skill_id = SKILL_IDS.get(html.unescape(skill))
            if not skill_id or skill_id == "questpoints":
                continue
            # Keep the hard requirement; ignore a later recommended level in the same bullet.
            key = skill_id
            if key in seen:
                continue
            seen.add(key)
            reqs.append({"skill": skill_id, "level": parse_level(level)})
    return reqs


def parse_mmg_quests(blob: str) -> list[str]:
    text = blob or ""
    if not text or text.strip().lower() in {"none", "n/a"}:
        return []
    if re.search(r"recommended", text, re.I) and not re.search(r"complet", text, re.I):
        return []
    return parse_quest_links(text)


def load_money() -> list[dict]:
    methods = []
    for row in bucket_all("money_making_guide"):
        payload = row["json"]
        if isinstance(payload, str):
            payload = json.loads(payload)
        page = row["page_name"]
        title = page.split("/", 1)[-1]
        inputs = payload.get("inputs") or []
        outputs = payload.get("outputs") or []
        prices = payload.get("prices") or {}
        methods.append(
            {
                "id": slug(page),
                "title": title,
                "page": page,
                "wiki": "https://oldschool.runescape.wiki/w/"
                + urllib.parse.quote(page.replace(" ", "_")),
                "members": bool(payload.get("members")),
                "category": payload.get("category") or "",
                "skillCategory": payload.get("skillcategory") or "",
                "intensity": payload.get("intensity") or "",
                "activity": clean_wiki(payload.get("activity") or title),
                "skills": parse_mmg_skills(payload.get("skill") or ""),
                "quests": parse_mmg_quests(payload.get("quest") or ""),
                "questText": clean_wiki(payload.get("quest") or ""),
                "inputs": [
                    {
                        "name": item.get("name"),
                        "qty": float(item.get("qty") or 0),
                        "perHour": bool(item.get("isph")),
                        "value": float(item.get("value") or 0),
                    }
                    for item in inputs
                    if item.get("name")
                ],
                "outputs": [
                    {
                        "name": item.get("name"),
                        "qty": float(item.get("qty") or 0),
                        "perHour": bool(item.get("isph")),
                        "value": float(item.get("value") or 0),
                    }
                    for item in outputs
                    if item.get("name")
                ],
                "kph": float(prices.get("default_kph") or 0),
                "kphText": prices.get("kph_text") or "Actions per hour",
                "perKill": bool(payload.get("isperkill")),
                "wikiProfit": float(prices.get("default_value") or 0),
            }
        )
    return methods


TRAINING = {
    "attack": {
        "f2p": [
            {"min": 1, "method": "Chickens or cows in Lumbridge", "xp": 8000, "intensity": "Low", "items": ["Bronze sword"]},
            {"min": 20, "method": "Hill giants in Edgeville Dungeon", "xp": 18000, "intensity": "Medium", "items": ["Iron scimitar", "Cooked trout"]},
            {"min": 40, "method": "Moss giants or giant spiders", "xp": 25000, "intensity": "Medium", "items": ["Mithril scimitar", "Lobster"]},
            {"min": 60, "method": "Flesh crawlers in the Stronghold of Security", "xp": 35000, "intensity": "Medium", "items": ["Rune scimitar", "Lobster"]},
        ],
        "members": [
            {"min": 1, "method": "Waterfall Quest, then sand crabs", "xp": 20000, "intensity": "Low", "items": ["Iron scimitar"]},
            {"min": 40, "method": "Ammonite crabs on Fossil Island", "xp": 45000, "intensity": "Low", "items": ["Rune scimitar"]},
            {"min": 70, "method": "Nightmare Zone or slayer", "xp": 80000, "intensity": "Medium", "items": ["Abyssal whip", "Prayer potion(4)"]},
        ],
    },
    "strength": {
        "f2p": [
            {"min": 1, "method": "Cows, then hill giants", "xp": 10000, "intensity": "Low", "items": ["Bronze sword"]},
            {"min": 40, "method": "Moss giants", "xp": 25000, "intensity": "Medium", "items": ["Mithril scimitar", "Lobster"]},
            {"min": 60, "method": "Flesh crawlers", "xp": 35000, "intensity": "Medium", "items": ["Rune scimitar"]},
        ],
        "members": [
            {"min": 1, "method": "Waterfall Quest into sand crabs", "xp": 20000, "intensity": "Low", "items": ["Iron scimitar"]},
            {"min": 50, "method": "Ammonite crabs", "xp": 45000, "intensity": "Low", "items": ["Rune scimitar"]},
            {"min": 70, "method": "Nightmare Zone", "xp": 90000, "intensity": "Medium", "items": ["Abyssal whip"]},
        ],
    },
    "defence": {
        "f2p": [
            {"min": 1, "method": "Defensive melee on hill giants", "xp": 15000, "intensity": "Medium", "items": ["Iron scimitar", "Iron platebody"]},
            {"min": 40, "method": "Obor or moss giants", "xp": 22000, "intensity": "Medium", "items": ["Mithril platebody"]},
            {"min": 60, "method": "Flesh crawlers on defensive", "xp": 30000, "intensity": "Medium", "items": ["Rune platebody"]},
        ],
        "members": [
            {"min": 1, "method": "Holy Grail and waterfall, then crabs", "xp": 20000, "intensity": "Low", "items": ["Iron platebody"]},
            {"min": 50, "method": "Ammonite crabs defensive", "xp": 40000, "intensity": "Low", "items": ["Rune platebody"]},
            {"min": 70, "method": "Nightmare Zone defensive", "xp": 80000, "intensity": "Medium", "items": ["Abyssal whip"]},
        ],
    },
    "hitpoints": {
        "f2p": [
            {"min": 10, "method": "Any combat training", "xp": 15000, "intensity": "Low", "items": ["Lobster"]},
            {"min": 50, "method": "Flesh crawlers or hill giants", "xp": 30000, "intensity": "Medium", "items": ["Lobster"]},
        ],
        "members": [
            {"min": 10, "method": "Sand crabs or slayer", "xp": 35000, "intensity": "Low", "items": ["Monkfish"]},
            {"min": 70, "method": "Nightmare Zone or bossing", "xp": 80000, "intensity": "Medium", "items": ["Shark"]},
        ],
    },
    "ranged": {
        "f2p": [
            {"min": 1, "method": "Chickens with a shortbow", "xp": 7000, "intensity": "Low", "items": ["Shortbow", "Bronze arrow"]},
            {"min": 20, "method": "Hill giants safespot", "xp": 18000, "intensity": "Low", "items": ["Oak shortbow", "Iron arrow"]},
            {"min": 40, "method": "Moss giants or oglasses safespot", "xp": 25000, "intensity": "Low", "items": ["Maple shortbow", "Mithril arrow"]},
            {"min": 50, "method": "Ogresses in Corsair Cove", "xp": 35000, "intensity": "Medium", "items": ["Maple shortbow", "Adamant arrow"]},
        ],
        "members": [
            {"min": 1, "method": "Sand crabs with bone crossbow", "xp": 20000, "intensity": "Low", "items": ["Dorgeshuun crossbow", "Bone bolts"]},
            {"min": 50, "method": "Ammonite crabs with rune knives", "xp": 50000, "intensity": "Low", "items": ["Rune knife"]},
            {"min": 75, "method": "Chinning in MM2 caves or toxic blowpipe slayer", "xp": 150000, "intensity": "High", "items": ["Red chinchompa"]},
        ],
    },
    "prayer": {
        "f2p": [
            {"min": 1, "method": "Bury big bones from hill giants", "xp": 8000, "intensity": "Low", "items": ["Big bones"]},
            {"min": 30, "method": "Bank at Edgeville and bury big bones", "xp": 15000, "intensity": "Low", "items": ["Big bones"]},
        ],
        "members": [
            {"min": 1, "method": "Quest lamps, then dragon bones at a gilded altar", "xp": 40000, "intensity": "Medium", "items": ["Dragon bones"]},
            {"min": 43, "method": "Dragon bones at a gilded altar", "xp": 250000, "intensity": "High", "items": ["Dragon bones", "Burning amulet"]},
            {"min": 70, "method": "Superior dragon bones or ensouled heads", "xp": 350000, "intensity": "High", "items": ["Superior dragon bones"]},
        ],
    },
    "magic": {
        "f2p": [
            {"min": 1, "method": "Strike spells on chickens", "xp": 8000, "intensity": "Low", "items": ["Mind rune", "Air rune"]},
            {"min": 13, "method": "Fire strike hill giants", "xp": 18000, "intensity": "Medium", "items": ["Mind rune", "Fire rune"]},
            {"min": 35, "method": "Telekinetic grab or fire bolt", "xp": 25000, "intensity": "Low", "items": ["Chaos rune"]},
            {"min": 55, "method": "High Level Alchemy", "xp": 65000, "intensity": "Low", "items": ["Nature rune", "Fire rune"]},
        ],
        "members": [
            {"min": 1, "method": "Quest rewards, then splash or combat spells", "xp": 15000, "intensity": "Low", "items": ["Mind rune"]},
            {"min": 55, "method": "High Level Alchemy", "xp": 78000, "intensity": "Low", "items": ["Nature rune", "Fire rune"]},
            {"min": 77, "method": "Burst or barrage dust devils", "xp": 120000, "intensity": "High", "items": ["Death rune", "Blood rune"]},
        ],
    },
    "runecraft": {
        "f2p": [
            {"min": 1, "method": "Air runes after Rune Mysteries", "xp": 5000, "intensity": "Medium", "items": ["Air talisman", "Rune essence"]},
            {"min": 14, "method": "Fire runes", "xp": 8000, "intensity": "Medium", "items": ["Fire talisman", "Rune essence"]},
        ],
        "members": [
            {"min": 1, "method": "Quest lamps, then Guardians of the Rift", "xp": 15000, "intensity": "Medium", "items": ["Air talisman"]},
            {"min": 27, "method": "Guardians of the Rift", "xp": 40000, "intensity": "High", "items": ["Air talisman", "Catalytic talisman"]},
            {"min": 77, "method": "Blood runes at Arceuus", "xp": 38000, "intensity": "Low", "items": ["Dark essence block"]},
        ],
    },
    "construction": {
        "f2p": [
            {"min": 1, "method": "Members only skill — switch to a members world", "xp": 0, "intensity": "Low", "items": []},
        ],
        "members": [
            {"min": 1, "method": "Daddy's Home, then oak chairs or crude chairs", "xp": 15000, "intensity": "Medium", "items": ["Hammer", "Saw", "Oak plank"]},
            {"min": 33, "method": "Oak larders", "xp": 480000, "intensity": "High", "items": ["Oak plank", "Hammer", "Saw"]},
            {"min": 52, "method": "Mahogany tables", "xp": 900000, "intensity": "High", "items": ["Mahogany plank", "Steel bar"]},
            {"min": 74, "method": "Oak dungeon doors or mahogany benches", "xp": 1000000, "intensity": "High", "items": ["Mahogany plank"]},
        ],
    },
    "agility": {
        "f2p": [
            {"min": 1, "method": "Gnome Stronghold Agility Course", "xp": 8000, "intensity": "Medium", "items": []},
            {"min": 20, "method": "Continue gnome course or Draynor rooftop if members", "xp": 9000, "intensity": "Medium", "items": []},
        ],
        "members": [
            {"min": 1, "method": "Gnome Stronghold, then Draynor rooftop", "xp": 10000, "intensity": "Medium", "items": []},
            {"min": 30, "method": "Varrock rooftop", "xp": 14000, "intensity": "Medium", "items": []},
            {"min": 40, "method": "Canifis rooftop with graceful", "xp": 22000, "intensity": "Medium", "items": []},
            {"min": 60, "method": "Seers' Village rooftop with Kandarin hard diary", "xp": 55000, "intensity": "Medium", "items": []},
            {"min": 70, "method": "Pollnivneach or Rellekka rooftops", "xp": 60000, "intensity": "Medium", "items": []},
            {"min": 90, "method": "Ardougne rooftop", "xp": 62000, "intensity": "High", "items": []},
        ],
    },
    "herblore": {
        "f2p": [
            {"min": 1, "method": "Members only skill — switch to a members world", "xp": 0, "intensity": "Low", "items": []},
        ],
        "members": [
            {"min": 3, "method": "Druidic Ritual, then attack potions", "xp": 20000, "intensity": "Medium", "items": ["Guam potion (unf)", "Eye of newt"]},
            {"min": 38, "method": "Prayer potions", "xp": 80000, "intensity": "Medium", "items": ["Ranarr potion (unf)", "Snape grass"]},
            {"min": 52, "method": "Super energy or prayer potions", "xp": 100000, "intensity": "Medium", "items": ["Avantoe potion (unf)"]},
            {"min": 69, "method": "Super restores or ranging potions", "xp": 150000, "intensity": "High", "items": ["Snapdragon potion (unf)"]},
        ],
    },
    "thieving": {
        "f2p": [
            {"min": 1, "method": "Men and women in Lumbridge or Varrock", "xp": 8000, "intensity": "Medium", "items": []},
            {"min": 25, "method": "Fruit stalls in Hosidius if members, otherwise warriors", "xp": 15000, "intensity": "Medium", "items": []},
            {"min": 40, "method": "Master farmers if members, otherwise knights of Ardougne later", "xp": 20000, "intensity": "Medium", "items": ["Jug of wine"]},
        ],
        "members": [
            {"min": 1, "method": "Men, then fruit stalls in Hosidius", "xp": 15000, "intensity": "Medium", "items": []},
            {"min": 25, "method": "Fruit stalls", "xp": 40000, "intensity": "Medium", "items": []},
            {"min": 55, "method": "Blackjacking or knights of Ardougne with Ardougne cloak", "xp": 90000, "intensity": "High", "items": ["Oak blackjack"]},
            {"min": 75, "method": "Pyramid plunder or elves", "xp": 180000, "intensity": "High", "items": ["Sceptre of the gods"]},
        ],
    },
    "crafting": {
        "f2p": [
            {"min": 1, "method": "Leather gloves, then gold jewellery", "xp": 8000, "intensity": "Medium", "items": ["Needle", "Thread", "Leather"]},
            {"min": 20, "method": "Gold rings or amulets at Al Kharid furnace", "xp": 20000, "intensity": "Medium", "items": ["Gold bar", "Ring mould"]},
            {"min": 46, "method": "Unpowered orbs or gold bracelets", "xp": 35000, "intensity": "Medium", "items": ["Gold bar", "Bracelet mould"]},
        ],
        "members": [
            {"min": 1, "method": "Quest XP, then gem cutting", "xp": 20000, "intensity": "Medium", "items": ["Chisel", "Sapphire"]},
            {"min": 46, "method": "Unpowered battlestaves or lanterns", "xp": 80000, "intensity": "Medium", "items": ["Molten glass", "Glassblowing pipe"]},
            {"min": 77, "method": "Black d'hide bodies or air battlestaves", "xp": 250000, "intensity": "High", "items": ["Black dragon leather", "Needle", "Thread"]},
        ],
    },
    "fletching": {
        "f2p": [
            {"min": 1, "method": "Arrow shafts, then headless arrows", "xp": 6000, "intensity": "Low", "items": ["Knife", "Logs", "Feather"]},
            {"min": 20, "method": "Oak shortbows", "xp": 20000, "intensity": "Low", "items": ["Knife", "Oak logs", "Bow string"]},
            {"min": 50, "method": "Maple or yew longbows", "xp": 40000, "intensity": "Low", "items": ["Knife", "Maple logs", "Bow string"]},
        ],
        "members": [
            {"min": 1, "method": "Arrow shafts into maple shortbows", "xp": 25000, "intensity": "Low", "items": ["Knife", "Maple logs"]},
            {"min": 55, "method": "Broad arrows or maple longbows", "xp": 70000, "intensity": "Low", "items": ["Broad arrowheads", "Feather"]},
            {"min": 80, "method": "Magic longbows or dragon darts", "xp": 200000, "intensity": "Medium", "items": ["Magic logs", "Bow string"]},
        ],
    },
    "slayer": {
        "f2p": [
            {"min": 1, "method": "Members only skill — switch to a members world", "xp": 0, "intensity": "Low", "items": []},
        ],
        "members": [
            {"min": 1, "method": "Turael / Spria for points and starter tasks", "xp": 8000, "intensity": "Medium", "items": ["Lobster"]},
            {"min": 40, "method": "Vannaka or Chaeldar tasks", "xp": 20000, "intensity": "Medium", "items": ["Monkfish", "Prayer potion(4)"]},
            {"min": 70, "method": "Konar or Nieve, bursting where possible", "xp": 35000, "intensity": "High", "items": ["Shark", "Prayer potion(4)"]},
            {"min": 85, "method": "Duradel", "xp": 45000, "intensity": "High", "items": ["Shark"]},
        ],
    },
    "hunter": {
        "f2p": [
            {"min": 1, "method": "Members only skill — switch to a members world", "xp": 0, "intensity": "Low", "items": []},
        ],
        "members": [
            {"min": 1, "method": "Natural history quiz, then crimson swifts", "xp": 8000, "intensity": "Medium", "items": ["Bird snare"]},
            {"min": 9, "method": "Birdhouses between other tasks", "xp": 5000, "intensity": "Low", "items": ["Bird house", "Clockwork"]},
            {"min": 43, "method": "Falconry or swamp lizards", "xp": 50000, "intensity": "Medium", "items": []},
            {"min": 63, "method": "Red or black chinchompas", "xp": 90000, "intensity": "High", "items": ["Box trap"]},
            {"min": 80, "method": "Herbiboar or black chins", "xp": 140000, "intensity": "High", "items": ["Magic butterfly net"]},
        ],
    },
    "mining": {
        "f2p": [
            {"min": 1, "method": "Copper and tin south-west of Lumbridge", "xp": 8000, "intensity": "Low", "items": ["Bronze pickaxe"]},
            {"min": 15, "method": "Iron ore at Al Kharid or Varrock east", "xp": 25000, "intensity": "Medium", "items": ["Iron pickaxe"]},
            {"min": 40, "method": "Iron ore or coal", "xp": 20000, "intensity": "Medium", "items": ["Mithril pickaxe"]},
        ],
        "members": [
            {"min": 1, "method": "Quest XP, then iron or Motherlode", "xp": 15000, "intensity": "Low", "items": ["Iron pickaxe"]},
            {"min": 30, "method": "Motherlode Mine", "xp": 35000, "intensity": "Low", "items": ["Adamant pickaxe"]},
            {"min": 61, "method": "Volcanic Mine or Motherlode with dragon pickaxe", "xp": 60000, "intensity": "High", "items": ["Dragon pickaxe"]},
            {"min": 70, "method": "Blast mine or amethyst later", "xp": 55000, "intensity": "Medium", "items": ["Dragon pickaxe"]},
        ],
    },
    "smithing": {
        "f2p": [
            {"min": 1, "method": "The Knight's Sword, then bronze/iron bars", "xp": 15000, "intensity": "Medium", "items": ["Hammer", "Iron bar"]},
            {"min": 30, "method": "Steel platebodies or anvils at Varrock", "xp": 35000, "intensity": "Medium", "items": ["Hammer", "Steel bar"]},
            {"min": 50, "method": "Mithril or adamant dart tips / platebodies", "xp": 50000, "intensity": "Medium", "items": ["Hammer", "Mithril bar"]},
        ],
        "members": [
            {"min": 1, "method": "Knight's Sword and Sleeping Giants", "xp": 20000, "intensity": "Medium", "items": ["Hammer"]},
            {"min": 40, "method": "Giants' Foundry", "xp": 80000, "intensity": "High", "items": ["Iron bar", "Steel bar"]},
            {"min": 70, "method": "Blast Furnace gold or adamant/rune platebodies", "xp": 300000, "intensity": "High", "items": ["Gold ore", "Goldsmith gauntlets"]},
        ],
    },
    "fishing": {
        "f2p": [
            {"min": 1, "method": "Shrimp and anchovies in Lumbridge swamp", "xp": 5000, "intensity": "Low", "items": ["Small fishing net"]},
            {"min": 20, "method": "Fly fish trout in Lumbridge", "xp": 20000, "intensity": "Low", "items": ["Fly fishing rod", "Feather"]},
            {"min": 40, "method": "Lobsters in Karamja", "xp": 25000, "intensity": "Low", "items": ["Lobster pot"]},
        ],
        "members": [
            {"min": 1, "method": "Quest XP, then fly fishing", "xp": 20000, "intensity": "Low", "items": ["Fly fishing rod", "Feather"]},
            {"min": 58, "method": "Barbarian fishing", "xp": 55000, "intensity": "Medium", "items": ["Barbarian rod", "Feather"]},
            {"min": 62, "method": "Monkfish or sacred eels later", "xp": 40000, "intensity": "Low", "items": ["Small fishing net"]},
            {"min": 82, "method": "Minnows or anglerfish", "xp": 50000, "intensity": "Medium", "items": ["Small fishing net"]},
        ],
    },
    "cooking": {
        "f2p": [
            {"min": 1, "method": "Cook shrimp, then trout at Lumbridge range", "xp": 15000, "intensity": "Low", "items": ["Raw trout"]},
            {"min": 30, "method": "Cook lobsters in Al Kharid or Rogues' Den later", "xp": 40000, "intensity": "Low", "items": ["Raw lobster"]},
            {"min": 50, "method": "Swordfish or wines of Zamorak", "xp": 150000, "intensity": "Medium", "items": ["Jug of water", "Grapes"]},
        ],
        "members": [
            {"min": 1, "method": "Quest XP, then wines", "xp": 30000, "intensity": "Medium", "items": ["Jug of water", "Grapes"]},
            {"min": 35, "method": "Wines of Zamorak", "xp": 400000, "intensity": "Medium", "items": ["Jug of water", "Grapes"]},
            {"min": 80, "method": "Karambwans in Hosidius", "xp": 250000, "intensity": "Medium", "items": ["Raw karambwan"]},
        ],
    },
    "firemaking": {
        "f2p": [
            {"min": 1, "method": "Burn logs west of Lumbridge", "xp": 15000, "intensity": "Low", "items": ["Tinderbox", "Logs"]},
            {"min": 15, "method": "Burn oak logs", "xp": 30000, "intensity": "Low", "items": ["Tinderbox", "Oak logs"]},
            {"min": 30, "method": "Burn willow logs at Grand Exchange", "xp": 50000, "intensity": "Low", "items": ["Tinderbox", "Willow logs"]},
            {"min": 45, "method": "Maple or yew logs", "xp": 70000, "intensity": "Low", "items": ["Tinderbox", "Maple logs"]},
        ],
        "members": [
            {"min": 1, "method": "Quest lamps, then oak/willow", "xp": 30000, "intensity": "Low", "items": ["Tinderbox", "Oak logs"]},
            {"min": 35, "method": "Wintertodt", "xp": 150000, "intensity": "High", "items": ["Tinderbox", "Hammer", "Knife"]},
            {"min": 50, "method": "Wintertodt or maple logs", "xp": 200000, "intensity": "High", "items": ["Tinderbox"]},
        ],
    },
    "woodcutting": {
        "f2p": [
            {"min": 1, "method": "Regular trees around Lumbridge", "xp": 8000, "intensity": "Low", "items": ["Bronze axe"]},
            {"min": 15, "method": "Oak trees", "xp": 18000, "intensity": "Low", "items": ["Iron axe"]},
            {"min": 30, "method": "Willow trees in Draynor", "xp": 30000, "intensity": "Low", "items": ["Mithril axe"]},
            {"min": 60, "method": "Yew trees", "xp": 35000, "intensity": "Low", "items": ["Rune axe"]},
        ],
        "members": [
            {"min": 1, "method": "Quest XP, then oaks and willows", "xp": 20000, "intensity": "Low", "items": ["Iron axe"]},
            {"min": 35, "method": "Teak trees or sulliusceps later", "xp": 60000, "intensity": "Medium", "items": ["Adamant axe"]},
            {"min": 60, "method": "Sulliusceps on Fossil Island", "xp": 80000, "intensity": "High", "items": ["Dragon axe"]},
            {"min": 75, "method": "Redwoods in the Woodcutting Guild", "xp": 70000, "intensity": "Low", "items": ["Dragon axe"]},
        ],
    },
    "farming": {
        "f2p": [
            {"min": 1, "method": "Members only skill — switch to a members world", "xp": 0, "intensity": "Low", "items": []},
        ],
        "members": [
            {"min": 1, "method": "Quest XP, then potato and hop runs", "xp": 5000, "intensity": "Low", "items": ["Rake", "Seed dibber", "Spade"]},
            {"min": 15, "method": "Oak and willow tree runs", "xp": 15000, "intensity": "Low", "items": ["Oak sapling", "Willow sapling"]},
            {"min": 32, "method": "Ranarr herb runs and fruit trees", "xp": 20000, "intensity": "Low", "items": ["Ranarr seed", "Rake"]},
            {"min": 75, "method": "Snapdragon / torstol and palm trees", "xp": 30000, "intensity": "Low", "items": ["Snapdragon seed"]},
        ],
    },
    "sailing": {
        "f2p": [
            {"min": 1, "method": "Members only skill — switch to a members world", "xp": 0, "intensity": "Low", "items": []},
        ],
        "members": [
            {"min": 1, "method": "Pandemonium, then courier tasks", "xp": 15000, "intensity": "Medium", "items": []},
            {"min": 20, "method": "Barracuda trials or shipwreck salvaging", "xp": 35000, "intensity": "Medium", "items": []},
            {"min": 50, "method": "Higher-level courier and salvage routes", "xp": 60000, "intensity": "Medium", "items": []},
        ],
    },
}


METAL_LEVELS = {
    "bronze": {"attack": 1, "defence": 1, "ranged": 1, "mining": 1, "woodcutting": 1},
    "iron": {"attack": 1, "defence": 1, "ranged": 1, "mining": 1, "woodcutting": 1},
    "steel": {"attack": 5, "defence": 5, "ranged": 5, "mining": 6, "woodcutting": 6},
    "black": {"attack": 10, "defence": 10, "ranged": 10, "mining": 11, "woodcutting": 11},
    "mithril": {"attack": 20, "defence": 20, "ranged": 20, "mining": 21, "woodcutting": 21},
    "adamant": {"attack": 30, "defence": 30, "ranged": 30, "mining": 31, "woodcutting": 31},
    "rune": {"attack": 40, "defence": 40, "ranged": 40, "mining": 41, "woodcutting": 41},
    "dragon": {"attack": 60, "defence": 60, "ranged": 60, "mining": 61, "woodcutting": 61},
}

WEAPON_WORDS = (
    "scimitar", "sword", "dagger", "mace", "warhammer", "battleaxe", "2h", "hasta",
    "spear", "halberd", "claws", "whip", "scythe", "rapier", "longsword",
)
ARMOUR_WORDS = (
    "platebody", "platelegs", "plateskirt", "chainbody", "med helm", "full helm",
    "kiteshield", "sq shield", "boots", "gloves", "defender",
)


def infer_item_req(name: str) -> dict | None:
    lower = name.lower()
    members = any(token in lower for token in ("dragon", "barrows", "abyssal", "armadyl", "bandos", "ancestral", "crystal"))
    for metal, levels in METAL_LEVELS.items():
        if not (lower.startswith(metal + " ") or f" {metal} " in f" {lower} "):
            continue
        if "pickaxe" in lower:
            return {
                "members": metal == "dragon" or members,
                "skills": [{"skill": "mining", "level": levels["mining"]}],
                "quests": [],
                "why": f"{levels['mining']} Mining is required to use a {name.lower()}.",
            }
        if re.search(r"\baxe\b", lower) and "pickaxe" not in lower:
            return {
                "members": metal == "dragon" or members,
                "skills": [{"skill": "woodcutting", "level": levels["woodcutting"]}],
                "quests": [],
                "why": f"{levels['woodcutting']} Woodcutting is required to use a {name.lower()}.",
            }
        if any(word in lower for word in ARMOUR_WORDS):
            return {
                "members": metal == "dragon" or members,
                "skills": [{"skill": "defence", "level": levels["defence"]}],
                "quests": [],
                "why": f"{levels['defence']} Defence is required to wear {name}.",
            }
        if any(word in lower for word in WEAPON_WORDS) or lower.endswith(" bow") or "shortbow" in lower or "longbow" in lower:
            skill = "ranged" if "bow" in lower else "attack"
            return {
                "members": metal == "dragon" or members,
                "skills": [{"skill": skill, "level": levels[skill]}],
                "quests": [],
                "why": f"{levels[skill]} {skill.title()} is required to use {name}.",
            }
    return None


def build_item_reqs() -> dict:
    reqs = {}
    for name, inferred in ((item, infer_item_req(item)) for item in [
        # Common obtain targets; live search still uses inference in the builder for these names.
    ]):
        if inferred:
            reqs[name] = inferred
    reqs.update(ITEM_REQS)
    # Expand metal gear coverage so search hits get usable requirements.
    metals = list(METAL_LEVELS)
    suffixes = [
        "pickaxe", "axe", "scimitar", "sword", "longsword", "dagger", "mace", "battleaxe",
        "2h sword", "platebody", "platelegs", "plateskirt", "chainbody", "full helm",
        "med helm", "kiteshield", "sq shield", "boots", "full helm",
    ]
    for metal in metals:
        for suffix in suffixes:
            name = f"{metal.title()} {suffix}"
            inferred = infer_item_req(name)
            if inferred and name not in reqs:
                reqs[name] = inferred
    return reqs


ITEM_REQS = {
    "Dragon pickaxe": {"members": True, "skills": [{"skill": "mining", "level": 61}], "quests": [], "why": "You need 61 Mining to use it, and it is a members drop or volcanic mine reward."},
    "Rune pickaxe": {"members": False, "skills": [{"skill": "mining", "level": 41}], "quests": [], "why": "41 Mining is required to use a rune pickaxe."},
    "Adamant pickaxe": {"members": False, "skills": [{"skill": "mining", "level": 31}], "quests": [], "why": "31 Mining is required to use an adamant pickaxe."},
    "Mithril pickaxe": {"members": False, "skills": [{"skill": "mining", "level": 21}], "quests": [], "why": "21 Mining is required to use a mithril pickaxe."},
    "Dragon axe": {"members": True, "skills": [{"skill": "woodcutting", "level": 61}], "quests": [], "why": "61 Woodcutting is required to use a dragon axe."},
    "Rune axe": {"members": False, "skills": [{"skill": "woodcutting", "level": 41}], "quests": [], "why": "41 Woodcutting is required to use a rune axe."},
    "Abyssal whip": {"members": True, "skills": [{"skill": "attack", "level": 70}, {"skill": "slayer", "level": 85}], "quests": [], "why": "70 Attack to wield and 85 Slayer to kill abyssal demons."},
    "Dragon scimitar": {"members": True, "skills": [{"skill": "attack", "level": 60}], "quests": ["Monkey Madness I"], "why": "Monkey Madness I unlocks the dragon scimitar, and 60 Attack is needed to wield it."},
    "Rune scimitar": {"members": False, "skills": [{"skill": "attack", "level": 40}], "quests": [], "why": "40 Attack is required to wield a rune scimitar."},
    "Barrows gloves": {"members": True, "skills": [], "quests": ["Recipe for Disaster/Defeating the Culinaromancer"], "why": "Complete Recipe for Disaster to buy Barrows gloves."},
    "Cape of Legends": {"members": True, "skills": [], "quests": ["Legends' Quest"], "why": "Legends' Quest is required to enter the Legends' Guild and buy a Cape of Legends."},
    "Fighter torso": {"members": True, "skills": [], "quests": [], "why": "Barbarian Assault is available on members worlds."},
    "Fire cape": {"members": True, "skills": [], "quests": [], "why": "The Fight Caves are members content."},
    "Ava's assembler": {"members": True, "skills": [{"skill": "ranged", "level": 70}], "quests": ["Animal Magnetism", "Dragon Slayer II"], "why": "Animal Magnetism, Dragon Slayer II, and 70 Ranged unlock Ava's assembler."},
    "Graceful hood": {"members": True, "skills": [], "quests": [], "why": "Graceful is bought with marks of grace on members rooftops."},
    "Nature rune": {"members": False, "skills": [], "quests": [], "why": "Nature runes can be bought or crafted after the right Runecraft level."},
    "Iron bar": {"members": False, "skills": [{"skill": "smithing", "level": 15}], "quests": [], "why": "15 Smithing is needed to smelt iron bars."},
    "Coins": {"members": False, "skills": [], "quests": [], "why": "Coins are available from the start."},
    "Lobster": {"members": False, "skills": [{"skill": "fishing", "level": 40}, {"skill": "cooking", "level": 40}], "quests": [], "why": "40 Fishing and 40 Cooking are the clean F2P lobster path."},
    "Shark": {"members": True, "skills": [{"skill": "fishing", "level": 76}, {"skill": "cooking", "level": 80}], "quests": [], "why": "76 Fishing and 80 Cooking to catch and cook sharks."},
    "Prayer potion(4)": {"members": True, "skills": [{"skill": "herblore", "level": 38}], "quests": ["Druidic Ritual"], "why": "Prayer potions need Druidic Ritual and 38 Herblore, or can be bought as a member."},
    "Dragon bones": {"members": True, "skills": [], "quests": [], "why": "Dragon bones come from members dragons."},
    "Oak plank": {"members": True, "skills": [], "quests": [], "why": "Planks are processed at the sawmill on members worlds, or bought."},
    "Gold bar": {"members": False, "skills": [{"skill": "smithing", "level": 40}], "quests": [], "why": "40 Smithing is needed to smelt gold bars."},
    "Law rune": {"members": True, "skills": [{"skill": "runecraft", "level": 54}], "quests": ["Troll Stronghold"], "why": "Troll Stronghold unlocks law runes, or buy them as a member."},
    "Stamina potion(4)": {"members": True, "skills": [{"skill": "herblore", "level": 77}], "quests": [], "why": "Stamina potions are a members item; 77 Herblore to make them."},
}


def main():
    DATA.mkdir(exist_ok=True)
    print("Fetching routes…")
    members_route = parse_route(wiki_parse("Optimal quest guide"), True)
    f2p_route = parse_route(wiki_parse("Optimal quest guide/Free-to-play"), False)
    print(" members steps", len(members_route), "f2p steps", len(f2p_route))

    print("Fetching quests…")
    quests = load_quests()
    attach_route_locations(quests, members_route, f2p_route)
    print(" quests", len(quests))

    print("Fetching money methods…")
    money = load_money()
    print(" methods", len(money))

    (DATA / "quests.json").write_text(json.dumps(quests, indent=2, ensure_ascii=False))
    (DATA / "routes.json").write_text(
        json.dumps({"members": members_route, "f2p": f2p_route}, indent=2, ensure_ascii=False)
    )
    (DATA / "money.json").write_text(json.dumps(money, indent=2, ensure_ascii=False))
    (DATA / "training.json").write_text(json.dumps(TRAINING, indent=2, ensure_ascii=False))
    (DATA / "item-reqs.json").write_text(json.dumps(build_item_reqs(), indent=2, ensure_ascii=False))
    write_meta()
    print("Wrote data files.")


def write_meta():
    built = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    (DATA / "meta.json").write_text(json.dumps({"builtAt": built}, indent=2) + "\n")


if __name__ == "__main__":
    main()
