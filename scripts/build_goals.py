#!/usr/bin/env python3
"""Build data/goals.json from OSRS Wiki diary pages and curated goal lists."""

from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "goals.json"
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
}

DIARIES = [
    ("Ardougne Diary", "ardougne", "Ardougne_cloak_1.png"),
    ("Desert Diary", "desert", "Desert_amulet_1.png"),
    ("Falador Diary", "falador", "Falador_shield_1.png"),
    ("Fremennik Diary", "fremennik", "Fremennik_sea_boots_1.png"),
    ("Kandarin Diary", "kandarin", "Kandarin_headgear_1.png"),
    ("Karamja Diary", "karamja", "Karamja_gloves_1.png"),
    ("Kourend & Kebos Diary", "kourend-and-kebos", "Rada's_blessing_1.png"),
    ("Lumbridge & Draynor Diary", "lumbridge-and-draynor", "Explorer's_ring_1.png"),
    ("Morytania Diary", "morytania", "Morytania_legs_1.png"),
    ("Varrock Diary", "varrock", "Varrock_armour_1.png"),
    ("Western Provinces Diary", "western-provinces", "Western_banner_1.png"),
    ("Wilderness Diary", "wilderness", "Wilderness_sword_1.png"),
]

TIERS = ("Easy", "Medium", "Hard", "Elite")


def wiki_raw(page: str) -> str:
    url = "https://oldschool.runescape.wiki/w/" + urllib.parse.quote(page.replace(" ", "_")) + "?action=raw"
    request = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(request, timeout=40) as response:
        return response.read().decode("utf-8")


def diary_tier_block(raw: str, tier: str) -> str:
    marker = f"|-|\n{tier}="
    start = raw.find(marker)
    if start < 0:
        marker = f"|-\n{tier}="
        start = raw.find(marker)
    if start < 0:
        return ""
    start += len(marker)
    ends = [raw.find(f"|-|\n{other}=", start) for other in TIERS if other != tier]
    ends += [raw.find("\n==", start)]
    ends = [index for index in ends if index >= 0]
    return raw[start : min(ends) if ends else None]


def parse_diary_tier(block: str) -> dict:
    skills = []
    stats = re.search(r"\{\{DiarySkillStats(.*?)\n\}\}", block, re.S)
    if stats:
        for name, level in re.findall(r"\|([A-Za-z]+)\s*=\s*(\d+)", stats.group(1)):
            skill = SKILL_IDS.get(name)
            if skill and int(level) > 1:
                skills.append({"skill": skill, "level": int(level)})
    quests = re.findall(r"data-rowid=\"([^\"]+)\"", block)
    aliases = {
        "Recipe for Disaster/King Awowogei": "Recipe for Disaster/Freeing King Awowogei",
    }
    quests = [aliases.get(name, name) for name in quests if name and not name.startswith("Skippy") and "partial" not in name.lower()]
    return {"skills": skills, "quests": quests}


def diary_goals() -> list[dict]:
    items = []
    for page, slug, icon in DIARIES:
        raw = wiki_raw(page)
        area = page.replace(" Diary", "")
        for tier in TIERS:
            parsed = parse_diary_tier(diary_tier_block(raw, tier))
            items.append(
                {
                    "id": f"{slug}-diary-{tier.lower()}",
                    "title": f"{area} Diary {tier}",
                    "why": f"{tier} {area} Achievement Diary.",
                    "wiki": f"{page}#{tier}",
                    "icon": icon,
                    "members": True,
                    "skills": parsed["skills"],
                    "quests": parsed["quests"],
                    "playLog": True,
                    "mark": "complete",
                }
            )
    return items


def goal(**kwargs) -> dict:
    kwargs.setdefault("members", True)
    kwargs.setdefault("skills", [])
    kwargs.setdefault("quests", [])
    kwargs.setdefault("playLog", False)
    kwargs.setdefault("mark", "complete")
    return kwargs


def build() -> dict:
    diaries = diary_goals()
    combat = [
        goal(id="ca-easy", title="Combat Achievements Easy", why="41 Easy Combat Achievement points.", wiki="Combat Achievements/Strategies#Easy Tier", icon="Combat_achievements.png", playLog=True),
        goal(id="ca-medium", title="Combat Achievements Medium", why="169 Combat Achievement points for the Medium rewards.", wiki="Combat Achievements/Strategies#Medium Tier", icon="Combat_achievements.png", playLog=True),
        goal(id="ca-hard", title="Combat Achievements Hard", why="436 Combat Achievement points for the Hard rewards.", wiki="Combat Achievements/Strategies#Hard Tier", icon="Combat_achievements.png", playLog=True),
        goal(id="ca-elite", title="Combat Achievements Elite", why="1100 Combat Achievement points for the Elite rewards.", wiki="Combat Achievements/Strategies#Elite Tier", icon="Combat_achievements.png", playLog=True),
        goal(id="ca-master", title="Combat Achievements Master", why="1965 Combat Achievement points for the Master rewards.", wiki="Combat Achievements/Strategies#Master Tier", icon="Combat_achievements.png", playLog=True),
        goal(id="ca-grandmaster", title="Combat Achievements Grandmaster", why="Complete every Combat Achievement task.", wiki="Combat Achievements/Strategies#Grandmaster Tier", icon="Combat_achievements.png", playLog=True),
    ]
    unlocks = [
        goal(id="unlock-ardougne-teleport", title="Ardougne Teleport", why="Unlocked by Plague City.", wiki="Plague City", icon="Ardougne_Teleport.png", quests=["Plague City"], playLog=True),
        goal(id="unlock-balloons", title="Balloon transport", why="Unlocked by Enlightened Journey.", wiki="Enlightened Journey", icon="Basket.png", quests=["Enlightened Journey"], playLog=True),
        goal(id="unlock-fairy-rings", title="Fairy rings", why="Start Fairytale II and get permission to use the fairy rings.", wiki="Fairy ring", icon="Fairy_ring.png", quests=["Fairytale I - Growing Pains", "Lost City"], skills=[{"skill": "farming", "level": 17}], playLog=True),
        goal(id="unlock-spirit-trees", title="Spirit trees", why="Unlocked by Tree Gnome Village.", wiki="Spirit tree", icon="Spirit_tree.png", quests=["Tree Gnome Village"], playLog=True),
        goal(id="unlock-gliders", title="Gnome gliders", why="Unlocked by The Grand Tree.", wiki="Gnome glider", icon="Gnome_glider.png", quests=["The Grand Tree"], playLog=True),
        goal(id="unlock-ectophial", title="Ectophial", why="Unlocked by Ghosts Ahoy.", wiki="Ectophial", icon="Ectophial.png", quests=["Ghosts Ahoy"], playLog=True),
        goal(id="unlock-quetzal", title="Quetzal transport", why="Unlocked by Twilight's Promise.", wiki="Quetzal", icon="Quetzal.png", quests=["Twilight's Promise"], playLog=True),
        goal(id="unlock-ancient", title="Ancient Magicks", why="Unlocked by Desert Treasure I.", wiki="Ancient Magicks", icon="Ancient_magicks_tablet.png", quests=["Desert Treasure I"], skills=[{"skill": "magic", "level": 50}], playLog=True),
        goal(id="unlock-lunar", title="Lunar spellbook", why="Unlocked by Lunar Diplomacy.", wiki="Lunar spellbook", icon="Lunar_spellbook.png", quests=["Lunar Diplomacy"], playLog=True),
        goal(id="unlock-arceuus", title="Arceuus spellbook", why="Speak to Tyss. A Kingdom Divided unlocks the full spellbook.", wiki="Arceuus spellbook", icon="Arceuus_spellbook.png", playLog=True),
        goal(id="unlock-poh", title="Player-owned house", why="Buy a house, or finish Daddy's Home.", wiki="Player-owned house", icon="Teleport_to_House.png", members=True, playLog=True),
        goal(id="unlock-portal-chamber", title="Portal chamber", why="A player-owned house room for teleport portals.", wiki="Portal chamber", icon="Portal_chamber_icon.png", skills=[{"skill": "construction", "level": 50}], playLog=True),
        goal(id="unlock-portal-nexus", title="Portal nexus", why="A player-owned house nexus for many teleports.", wiki="Portal nexus", icon="Portal_nexus.png", skills=[{"skill": "construction", "level": 72}], playLog=True),
        goal(id="unlock-glory", title="Amulet of glory", why="Dragonstone amulet with Edgeville, Karamja, Draynor, and Al Kharid teleports.", wiki="Amulet of glory", icon="Amulet_of_glory.png", skills=[{"skill": "crafting", "level": 80}, {"skill": "magic", "level": 68}], playLog=True),
        goal(id="unlock-skills-necklace", title="Skills necklace", why="Teleports to the Fishing, Mining, Crafting, Cooks', Woodcutting, and Farming Guilds.", wiki="Skills necklace", icon="Skills_necklace.png", skills=[{"skill": "crafting", "level": 72}, {"skill": "magic", "level": 68}], playLog=True),
        goal(id="unlock-combat-bracelet", title="Combat bracelet", why="Teleports to the Warriors', Champions', and Ranging Guilds, and Edgeville Monastery.", wiki="Combat bracelet", icon="Combat_bracelet.png", skills=[{"skill": "crafting", "level": 74}, {"skill": "magic", "level": 68}], playLog=True),
        goal(id="unlock-dueling", title="Ring of dueling", why="Teleports to Emir's Arena, Castle Wars, Ferox Enclave, and Fortis Colosseum.", wiki="Ring of dueling", icon="Ring_of_dueling(8).png", skills=[{"skill": "crafting", "level": 55}, {"skill": "magic", "level": 27}], playLog=True),
        goal(id="unlock-games", title="Games necklace", why="Teleports to several minigames, including Burthorpe and Wintertodt.", wiki="Games necklace", icon="Games_necklace(8).png", skills=[{"skill": "crafting", "level": 50}, {"skill": "magic", "level": 7}], playLog=True),
    ]
    minigames = [
        goal(id="mini-ba", title="Barbarian Assault", why="Team combat minigame. One full game is needed for the Kandarin Hard Diary.", wiki="Barbarian Assault", icon="Attacker_icon.png", hiscore=None, playLog=True),
        goal(id="mini-pest", title="Pest Control", why="Repeatable combat minigame for Void Knight equipment.", wiki="Pest Control", icon="Pest_Control.png", hiscore=None),
        goal(id="mini-gotr", title="Guardians of the Rift", why="Repeatable Runecrafting minigame.", wiki="Guardians of the Rift", icon="Guardians_of_the_Rift.png", hiscore="Rifts closed", skills=[{"skill": "runecraft", "level": 27}]),
        goal(id="mini-wintertodt", title="Wintertodt", why="Repeatable Firemaking boss.", wiki="Wintertodt", icon="Wintertodt_icon.png", hiscore="Wintertodt", skills=[{"skill": "firemaking", "level": 50}]),
        goal(id="mini-tempoross", title="Tempoross", why="Repeatable Fishing boss.", wiki="Tempoross", icon="Tempoross.png", hiscore="Tempoross", skills=[{"skill": "fishing", "level": 35}]),
        goal(id="mini-mahogany", title="Mahogany Homes", why="Repeatable Construction contracts.", wiki="Mahogany Homes", icon="Mahogany_Homes_logo.png", skills=[{"skill": "construction", "level": 1}]),
        goal(id="mini-nmz", title="Nightmare Zone", why="Repeatable combat dreams against quest bosses.", wiki="Nightmare Zone", icon="Nightmare_Zone.png", quests=["Lost City", "Tree Gnome Village", "Fight Arena", "The Grand Tree", "Witch's House"]),
        goal(id="mini-mage-arena", title="Mage Arena", why="Defeat Kolodion to unlock the god spells.", wiki="Mage Arena", icon="The_Mage_Arena.png", skills=[{"skill": "magic", "level": 60}], playLog=True),
        goal(id="mini-fight-cave", title="TzHaar Fight Cave", why="Solo waves ending with TzTok-Jad and the Fire cape.", wiki="TzHaar Fight Cave", icon="Fire_cape.png", hiscore="TzTok-Jad", playLog=True),
        goal(id="mini-inferno", title="Inferno", why="Solo waves ending with TzKal-Zuk and the Infernal cape.", wiki="Inferno", icon="Infernal_cape.png", hiscore="TzKal-Zuk", playLog=True),
        goal(id="mini-soul-wars", title="Soul Wars", why="Repeatable team minigame.", wiki="Soul Wars", icon="Soul_Wars_artwork.png", hiscore="Soul Wars Zeal"),
        goal(id="mini-lms", title="Last Man Standing", why="Free-to-play survival minigame.", wiki="Last Man Standing", icon="Last_Man_Standing.png", hiscore="LMS - Rank", members=False),
        goal(id="mini-colosseum", title="Fortis Colosseum", why="Wave combat ending with Sol Heredit.", wiki="Fortis Colosseum", icon="Dizana's_quiver.png", hiscore="Colosseum Glory", quests=["Children of the Sun"], playLog=True),
        goal(id="mini-gauntlet", title="The Gauntlet", why="Preparation dungeon ending with the Crystalline Hunllef.", wiki="The Gauntlet", icon="Gauntlet_cape.png", hiscore="The Gauntlet", quests=["Song of the Elves"], playLog=True),
        goal(id="mini-tithe", title="Tithe Farm", why="Repeatable Farming minigame.", wiki="Tithe Farm", icon="Tithe_Farm.png", skills=[{"skill": "farming", "level": 34}]),
        goal(id="mini-hallowed", title="Hallowed Sepulchre", why="Repeatable Agility minigame.", wiki="Hallowed Sepulchre", icon="Hallowed_Sepulchre_icon.png", skills=[{"skill": "agility", "level": 52}], quests=["Sins of the Father"]),
        goal(id="mini-mixology", title="Mastering Mixology", why="Repeatable Herblore minigame.", wiki="Mastering Mixology", icon="Mastering_Mixology_logo.png", skills=[{"skill": "herblore", "level": 60}]),
        goal(id="mini-giants-foundry", title="Giants' Foundry", why="Repeatable Smithing minigame.", wiki="Giants' Foundry", icon="Giants'_Foundry.png", skills=[{"skill": "smithing", "level": 15}], quests=["Sleeping Giants"]),
        goal(id="mini-zalcano", title="Zalcano", why="Repeatable skilling boss in Prifddinas.", wiki="Zalcano", icon="Zalcano.png", hiscore="Zalcano", quests=["Song of the Elves"]),
        goal(id="mini-tears", title="Tears of Guthix", why="Weekly minigame for the lowest skill.", wiki="Tears of Guthix", icon="Tears_of_Guthix.png", quests=["Tears of Guthix"]),
    ]
    bosses = []
    boss_rows = [
        ("Brutus", "Brutus", False, [], []),
        ("Obor", "Obor", False, [], []),
        ("Bryophyta", "Bryophyta", False, [], []),
        ("Scurrius", "Scurrius", True, [], []),
        ("Barrows Chests", "Barrows", True, [], ["Priest in Peril"]),
        ("Giant Mole", "Giant Mole", True, [], []),
        ("Deranged Archaeologist", "Deranged Archaeologist", True, [], ["Bone Voyage"]),
        ("Dagannoth Rex", "Dagannoth Rex", True, [], []),
        ("Dagannoth Prime", "Dagannoth Prime", True, [], []),
        ("Dagannoth Supreme", "Dagannoth Supreme", True, [], []),
        ("Sarachnis", "Sarachnis", True, [], []),
        ("King Black Dragon", "King Black Dragon", True, [], []),
        ("Kalphite Queen", "Kalphite Queen", True, [], []),
        ("Chaos Fanatic", "Chaos Fanatic", True, [], []),
        ("Crazy Archaeologist", "Crazy Archaeologist", True, [], []),
        ("Scorpia", "Scorpia", True, [], []),
        ("Chaos Elemental", "Chaos Elemental", True, [], []),
        ("Artio", "Artio", True, [], []),
        ("Callisto", "Callisto", True, [], []),
        ("Spindel", "Spindel", True, [], []),
        ("Venenatis", "Venenatis", True, [], []),
        ("Calvar'ion", "Calvar'ion", True, [], []),
        ("Vet'ion", "Vet'ion", True, [], []),
        ("Kree'Arra", "Kree'arra", True, [{"skill": "ranged", "level": 70}], []),
        ("Commander Zilyana", "Commander Zilyana", True, [{"skill": "agility", "level": 70}], []),
        ("General Graardor", "General Graardor", True, [{"skill": "strength", "level": 70}], []),
        ("K'ril Tsutsaroth", "K'ril Tsutsaroth", True, [{"skill": "hitpoints", "level": 70}], []),
        ("The Hueycoatl", "The Hueycoatl", True, [], ["Children of the Sun"]),
        ("Corporeal Beast", "Corporeal Beast", True, [], []),
        ("Nex", "Nex", True, [], ["The Frozen Door"]),
        ("Zulrah", "Zulrah", True, [], ["Regicide"]),
        ("Vorkath", "Vorkath", True, [], ["Dragon Slayer II"]),
        ("Phantom Muspah", "Phantom Muspah", True, [], ["Secrets of the North"]),
        ("Nightmare", "The Nightmare", True, [], ["Priest in Peril"]),
        ("Phosani's Nightmare", "Phosani's Nightmare", True, [], ["Priest in Peril"]),
        ("Duke Sucellus", "Duke Sucellus", True, [], ["Desert Treasure II - The Fallen Empire"]),
        ("The Leviathan", "The Leviathan", True, [], ["Desert Treasure II - The Fallen Empire"]),
        ("The Whisperer", "The Whisperer", True, [], ["Desert Treasure II - The Fallen Empire"]),
        ("Vardorvis", "Vardorvis", True, [], ["Desert Treasure II - The Fallen Empire"]),
        ("Amoxliatl", "Amoxliatl", True, [], ["The Heart of Darkness"]),
        ("The Royal Titans", "Royal Titans", True, [], []),
        ("Doom of Mokhaiotl", "Doom of Mokhaiotl", True, [], ["The Final Dawn"]),
        ("Mad Angel", "Mad Angel", True, [], ["Fallen From Grace"]),
        ("Maggot King", "Maggot King", True, [], ["The Blood Moon Rises"]),
        ("Yama", "Yama", True, [], ["A Kingdom Divided"]),
        ("Mimic", "The Mimic", True, [], []),
        ("Hespori", "Hespori", True, [{"skill": "farming", "level": 65}], []),
        ("Skotizo", "Skotizo", True, [], []),
        ("Shellbane Gryphon", "Shellbane gryphon", True, [{"skill": "slayer", "level": 51}], ["Troubled Tortugans"]),
        ("Grotesque Guardians", "Grotesque Guardians", True, [{"skill": "slayer", "level": 75}], ["Priest in Peril"]),
        ("Abyssal Sire", "Abyssal Sire", True, [{"skill": "slayer", "level": 85}], []),
        ("Kraken", "Kraken", True, [{"skill": "slayer", "level": 87}], []),
        ("Cerberus", "Cerberus", True, [{"skill": "slayer", "level": 91}], []),
        ("Araxxor", "Araxxor", True, [{"skill": "slayer", "level": 92}], ["Priest in Peril"]),
        ("Thermonuclear Smoke Devil", "Thermonuclear smoke devil", True, [{"skill": "slayer", "level": 93}], []),
        ("Alchemical Hydra", "Alchemical Hydra", True, [{"skill": "slayer", "level": 95}], []),
        ("The Gauntlet", "Crystalline Hunllef", True, [], ["Song of the Elves"]),
        ("The Corrupted Gauntlet", "Corrupted Hunllef", True, [], ["Song of the Elves"]),
        ("TzTok-Jad", "TzTok-Jad", True, [], []),
        ("TzKal-Zuk", "TzKal-Zuk", True, [], []),
        ("Sol Heredit", "Sol Heredit", True, [], ["Children of the Sun"]),
        ("Chambers of Xeric", "Chambers of Xeric", True, [], []),
        ("Chambers of Xeric: Challenge Mode", "Chambers of Xeric Challenge Mode", True, [], []),
        ("Theatre of Blood", "Theatre of Blood", True, [], []),
        ("Theatre of Blood: Hard Mode", "Theatre of Blood Hard Mode", True, [], []),
        ("Tombs of Amascut", "Tombs of Amascut", True, [], ["Beneath Cursed Sands"]),
        ("Tombs of Amascut: Expert Mode", "Tombs of Amascut Expert Mode", True, [], ["Beneath Cursed Sands"]),
        ("The Fractured Archive", "The Fractured Archive", True, [], []),
        ("Lunar Chests", "Lunar Chest", True, [], ["Perilous Moons"]),
        ("Tempoross", "Tempoross", True, [{"skill": "fishing", "level": 35}], []),
        ("Wintertodt", "Wintertodt", True, [{"skill": "firemaking", "level": 50}], []),
        ("Zalcano", "Zalcano", True, [], ["Song of the Elves"]),
    ]
    boss_icons = {
        "Brutus": "Brutus (Christmas).png",
        "Obor": "Obor.png",
        "Bryophyta": "Bryophyta.png",
        "Scurrius": "Scurrius.png",
        "Barrows": "Ahrim the Blighted.png",
        "Giant Mole": "Giant Mole (Christmas).png",
        "Deranged Archaeologist": "Deranged archaeologist.png",
        "Dagannoth Rex": "Dagannoth Rex.png",
        "Dagannoth Prime": "Dagannoth Prime.png",
        "Dagannoth Supreme": "Dagannoth Supreme.png",
        "Sarachnis": "Sarachnis.png",
        "King Black Dragon": "King Black Dragon (Christmas).png",
        "Kalphite Queen": "Kalphite Queen.png",
        "Chaos Fanatic": "Chaos Fanatic.png",
        "Crazy Archaeologist": "Crazy archaeologist.png",
        "Scorpia": "Scorpia.png",
        "Chaos Elemental": "Chaos Elemental.png",
        "Artio": "Artio (Christmas).png",
        "Callisto": "Callisto (Christmas).png",
        "Spindel": "Spindel.png",
        "Venenatis": "Venenatis.png",
        "Calvar'ion": "Calvar'ion.png",
        "Vet'ion": "Vet'ion.png",
        "Kree'arra": "Kree'arra.png",
        "Commander Zilyana": "Commander Zilyana.png",
        "General Graardor": "General Graardor.png",
        "K'ril Tsutsaroth": "K'ril Tsutsaroth.png",
        "The Hueycoatl": "The Hueycoatl.png",
        "Corporeal Beast": "Corporeal Beast (Christmas).png",
        "Nex": "Nex.png",
        "Zulrah": "Zulrah (serpentine, Christmas).png",
        "Vorkath": "Vorkath (Christmas).png",
        "Phantom Muspah": "Phantom Muspah (ranged).png",
        "The Nightmare": "The Nightmare (Christmas).png",
        "Phosani's Nightmare": "The Nightmare (Christmas).png",
        "Duke Sucellus": "Duke Sucellus.png",
        "The Leviathan": "The Leviathan.png",
        "The Whisperer": "The Whisperer.png",
        "Vardorvis": "Vardorvis.png",
        "Amoxliatl": "Amoxliatl.png",
        "Royal Titans": "Branda the Fire Queen.png",
        "Doom of Mokhaiotl": "Doom of Mokhaiotl (Christmas).png",
        "Mad Angel": "Mad Angel.webp",
        "Maggot King": "Maggot King.png",
        "Yama": "Yama (Christmas).png",
        "The Mimic": "The Mimic.png",
        "Hespori": "Hespori.png",
        "Skotizo": "Skotizo.png",
        "Shellbane gryphon": "Shellbane gryphon (Christmas).png",
        "Grotesque Guardians": "Dusk.png",
        "Abyssal Sire": "Abyssal Sire (phase 1).png",
        "Kraken": "Kraken (Christmas).png",
        "Cerberus": "Cerberus (Christmas).png",
        "Araxxor": "Araxxor.png",
        "Thermonuclear smoke devil": "Thermonuclear smoke devil.png",
        "Alchemical Hydra": "Alchemical Hydra (serpentine).png",
        "Crystalline Hunllef": "Crystalline Hunllef.png",
        "Corrupted Hunllef": "Corrupted Hunllef.png",
        "TzTok-Jad": "TzTok-Jad (Christmas).png",
        "TzKal-Zuk": "TzKal-Zuk (Christmas).png",
        "Sol Heredit": "Sol Heredit.png",
        "Chambers of Xeric": "Great Olm.png",
        "Chambers of Xeric Challenge Mode": "Great Olm.png",
        "Theatre of Blood": "Verzik Vitur.png",
        "Theatre of Blood Hard Mode": "Verzik Vitur.png",
        "Tombs of Amascut": "Tumeken's Warden.png",
        "Tombs of Amascut Expert Mode": "Tumeken's Warden.png",
        "The Fractured Archive": "Archive Guardian.png",
        "Lunar Chest": "Eclipse Moon.png",
        "Tempoross": "Tempoross.png",
        "Wintertodt": "Howling Snow Storm.gif",
        "Zalcano": "Zalcano.png",
    }
    boss_strategy_wikis = {
        "Obor": "Obor#Strategy",
        "Bryophyta": "Bryophyta#Strategy",
        "Deranged Archaeologist": "Deranged archaeologist/Strategies",
        "Dagannoth Rex": "Dagannoth Kings/Strategies",
        "Dagannoth Prime": "Dagannoth Kings/Strategies",
        "Dagannoth Supreme": "Dagannoth Kings/Strategies",
        "Crazy Archaeologist": "Crazy archaeologist/Strategies",
        "Crystalline Hunllef": "The Gauntlet/Strategies",
        "Corrupted Hunllef": "The Gauntlet/Strategies",
        "TzTok-Jad": "TzHaar Fight Cave/Strategies",
        "TzKal-Zuk": "Inferno/Strategies",
        "Sol Heredit": "Fortis Colosseum/Strategies",
        "Chambers of Xeric Challenge Mode": "Chambers of Xeric/Challenge Mode/Strategies",
        "Theatre of Blood Hard Mode": "Theatre of Blood/Strategies",
        "Tombs of Amascut Expert Mode": "Tombs of Amascut/Strategies",
        "Lunar Chest": "Moons of Peril/Strategies",
    }
    for hiscore, title, members, skills, quests in boss_rows:
        bosses.append(
            goal(
                id=f"boss-{re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')}",
                title=title,
                why="First kill, tracked with hiscores kill count when the account has one.",
                wiki=boss_strategy_wikis.get(title, f"{title}/Strategies"),
                icon=boss_icons[title],
                members=members,
                skills=skills,
                quests=quests,
                hiscore=hiscore,
                playLog=True,
                mark="defeated",
            )
        )
    clues = [
        goal(id="clue-beginner", title="Beginner clue scroll", why="Complete a beginner Treasure Trail.", wiki="Treasure Trails/Full guide/Beginner", icon="Clue_scroll_(beginner).png", members=False, hiscore="Clue Scrolls (beginner)", playLog=True),
        goal(id="clue-easy", title="Easy clue scroll", why="Complete an easy Treasure Trail.", wiki="Treasure Trails/Full guide/Easy", icon="Clue_scroll_(easy).png", hiscore="Clue Scrolls (easy)", playLog=True),
        goal(id="clue-medium", title="Medium clue scroll", why="Complete a medium Treasure Trail.", wiki="Treasure Trails/Full guide/Medium", icon="Clue_scroll_(medium).png", hiscore="Clue Scrolls (medium)", playLog=True),
        goal(id="clue-hard", title="Hard clue scroll", why="Complete a hard Treasure Trail.", wiki="Treasure Trails/Full guide/Hard", icon="Clue_scroll_(hard).png", hiscore="Clue Scrolls (hard)", playLog=True),
        goal(id="clue-elite", title="Elite clue scroll", why="Complete an elite Treasure Trail.", wiki="Treasure Trails/Full guide/Elite", icon="Clue_scroll_(elite).png", hiscore="Clue Scrolls (elite)", playLog=True),
        goal(id="clue-master", title="Master clue scroll", why="Complete a master Treasure Trail.", wiki="Treasure Trails/Full guide/Master", icon="Clue_scroll_(master).png", hiscore="Clue Scrolls (master)", playLog=True),
    ]
    chores = [
        goal(id="chore-herbs", title="Herb runs", why="Repeatable Farming chore. Not a Play Log task.", wiki="Farming runs", icon="Grimy_ranarr_weed.png", skills=[{"skill": "farming", "level": 9}], mark="chore"),
        goal(id="chore-birdhouses", title="Birdhouses", why="Repeatable Hunter chore on Fossil Island. Not a Play Log task.", wiki="Bird house trapping", icon="Bird_house.png", skills=[{"skill": "crafting", "level": 5}, {"skill": "hunter", "level": 5}], quests=["Bone Voyage"], mark="chore"),
        goal(id="chore-contracts", title="Farming contracts", why="Repeatable Farming Guild chore. Not a Play Log task.", wiki="Farming contract", icon="Seed_pack.png", skills=[{"skill": "farming", "level": 45}], mark="chore"),
        goal(id="chore-kingdom", title="Managing Miscellania", why="Repeatable kingdom chore. Not a Play Log task.", wiki="Managing Miscellania", icon="Coins_10000.png", quests=["Throne of Miscellania"], mark="chore"),
    ]
    collections = [
        goal(id="collect-quest-cape", title="Quest point cape", why="Complete every quest.", wiki="Quest point cape", icon="Quest_point_cape.png", playLog=True, mark="collected"),
        goal(id="collect-diary-cape", title="Achievement diary cape", why="Complete every Achievement Diary.", wiki="Achievement diary cape", icon="Achievement_diary_cape.png", playLog=True, mark="collected"),
        goal(id="collect-music-cape", title="Music cape", why="Unlock every non-holiday music track.", wiki="Music cape", icon="Music_cape.png", playLog=True, mark="collected"),
        goal(id="collect-log", title="Collection log", why="Hiscores show how many collection log slots are filled.", wiki="Collection log", icon="Collection_log.png", members=False, hiscore="Collections Logged", mark="collected"),
    ]
    return {
        "categories": [
            {"id": "diaries", "title": "Diaries", "why": "Easy through Elite Achievement Diaries.", "icon": "Achievement_diary_cape.png", "items": diaries},
            {"id": "combat", "title": "Combat Achievements", "why": "Reward tiers from Easy to Grandmaster.", "icon": "Combat_achievements.png", "items": combat},
            {"id": "unlocks", "title": "Unlocks", "why": "Travel, spellbooks, house, and teleport jewellery.", "icon": "Fairy_ring.png", "items": unlocks},
            {"id": "minigames", "title": "Minigames", "why": "One-time unlocks and repeatable activities.", "icon": "Attacker_icon.png", "items": minigames},
            {"id": "bosses", "title": "Bosses", "why": "First kills, with hiscores kill counts when synced.", "icon": "Skull.png", "items": bosses},
            {"id": "clues", "title": "Clues", "why": "Treasure Trail tiers. Add a tier to the Play Log if you want it there.", "icon": "Clue_scroll.png", "items": clues},
            {"id": "chores", "title": "Chores", "why": "Repeatable chores stay here. They are not Play Log tasks.", "icon": "Seed_dibber.png", "items": chores},
            {"id": "collections", "title": "Collections", "why": "Capes and the collection log.", "icon": "Collection_log.png", "items": collections},
        ]
    }


def main() -> None:
    OUT.write_text(json.dumps(build(), indent=2) + "\n")
    built = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    (ROOT / "data" / "meta.json").write_text(json.dumps({"builtAt": built}, indent=2) + "\n")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
