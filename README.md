# OSRS Road to Mastery

A progress app for Old School RuneScape. The Play Log starts empty. Add quests, goals, training, custom tasks, and items to obtain when you want them on the list. Narrow screens keep the mobile layout. Wider laptop screens use a side menu and a wider workspace.

This is an unofficial fan app. It is not affiliated with Jagex. Progress stays in the browser unless you export a backup.

## Use the public page

Open [https://admastvia.github.io/road-to-mastery/](https://admastvia.github.io/road-to-mastery/). Sync a character on Account. On a public page, levels come from Wise Old Man, which updates from the OSRS hiscores. Wiki quests, diaries, and money methods update when a new version of the app is published.

## Run it locally

```bash
python3 server.py
```

Then open [http://127.0.0.1:8765](http://127.0.0.1:8765).

Local sync reads the official hiscores. Wise Old Man is used only if that lookup fails, and the app asks Wise Old Man to update first. **Refresh app data** on Account rebuilds the saved wiki files and keeps Play Log order.

## Tabs

- **Play Log** — a personal list that starts empty, with move-to-reorder, an obtain-item search across Grand Exchange, untradeable, and non-Grand Exchange tradeable items, and a Goals recommendation when the list is empty. Money making methods added from GP/hr show the same hourly rate, capital, and requirement details as the GP/hr tab.
- **Goals** — quests, diaries, Combat Achievements, unlocks, minigames, bosses, clues, chores, and collections, with completion marks, hiscores counts, requirement checks, and Add or Add all for tasks that belong on the Play Log
- **Skills** — current level, total XP, progress to the next level and to 99, sortable, plus the recommended training method linked to the wiki, a search for that skill’s wiki leveling methods, and gear. The 200m checkbox beside F2P switches those calculations from the 13,034,431 XP needed for 99 to 200 million XP. Levels still stop at 99.
- **Money** — OSRS Wiki Money making guide methods repriced from live Grand Exchange data, with Ironman, F2P, and requirement filters, labeled hourly profit, capital, intensity, buy/sell quantities, and a search that can add a method to the Play Log. Items with no Grand Exchange price use that method's wiki guide unit price. Banked GP goal shows how much GP is left and how long each method would take to reach that amount.
- **Account** — sync, banked GP shared with the GP/hr tab, progress export and import, compact skill overview, sortable hiscores activities, and Feedback

Version 1.1 adds the laptop layout. The app chooses mobile or desktop from the screen width, so a later pass can adjust defaults from how the app is actually used.

Version 1.1.1 updates Play Log requirement pills as soon as earlier quests are marked complete, and restyles the GP/hr range menu. Choosing “Choose a range” restores the previous method list.

Version 1.1.2 marks money methods when a Grand Exchange buy limit or output volume makes the hourly rate hard to sustain, and scales the displayed GP/hr to that sustainable rate.

## Backup progress

Progress is saved in this browser. On Account, use **Export progress** to download a backup and **Import progress** to restore it on another device or browser.

## Feedback

Use **Feedback** on Account. The app opens a GitHub issue with the current tab, sync status, and wiki data date. Review the draft before sending it. Character name and Play Log contents are left out unless you type them in.

Issues go to [https://github.com/Admastvia/road-to-mastery/issues](https://github.com/Admastvia/road-to-mastery/issues).

## Refresh wiki data

When running locally, use **Refresh app data** on the Account tab, or rebuild the saved wiki files directly:

```bash
python3 scripts/build_data.py
python3 scripts/build_goals.py
```

## Publish the public page

The public page is the static files in this repo, served from GitHub Pages on the main branch at the repository root. It does not need the Python server. Keep `python3 server.py` for local use, official hiscores sync, and wiki data refresh.

## Credits

- Quest, goal, skill, money, and price data from the [Old School RuneScape Wiki](https://oldschool.runescape.wiki/)
- Public-page character sync from [Wise Old Man](https://wiseoldman.net/)
- Hiscores from Jagex
- Fonts from [RuneStar/fonts](https://github.com/RuneStar/fonts), CC0-1.0
