const STORAGE_KEY = "osrs-road-to-mastery-v2";
const LEGACY_STORAGE_KEY = "osrs-road-to-max-v2";
const FEEDBACK_REPO = "Admastvia/road-to-mastery";
const APP_VERSION = "1.1.2";
const DESKTOP_LAYOUT = window.matchMedia("(min-width: 960px)");
const MAX_LEVEL = 99;
const MAX_XP = 200_000_000;
const XP_99 = 13_034_431;
const WIKI_IMG = "https://oldschool.runescape.wiki/w/Special:FilePath/";

const SKILLS = [
  { id: "attack", name: "Attack" },
  { id: "hitpoints", name: "Hitpoints", startLevel: 10, startXp: 1154 },
  { id: "mining", name: "Mining" },
  { id: "strength", name: "Strength" },
  { id: "agility", name: "Agility" },
  { id: "smithing", name: "Smithing" },
  { id: "defence", name: "Defence" },
  { id: "herblore", name: "Herblore" },
  { id: "fishing", name: "Fishing" },
  { id: "ranged", name: "Ranged" },
  { id: "thieving", name: "Thieving" },
  { id: "cooking", name: "Cooking" },
  { id: "prayer", name: "Prayer" },
  { id: "crafting", name: "Crafting" },
  { id: "firemaking", name: "Firemaking" },
  { id: "magic", name: "Magic" },
  { id: "fletching", name: "Fletching" },
  { id: "woodcutting", name: "Woodcutting" },
  { id: "runecraft", name: "Runecraft" },
  { id: "slayer", name: "Slayer" },
  { id: "farming", name: "Farming" },
  { id: "construction", name: "Construction" },
  { id: "hunter", name: "Hunter" },
  { id: "sailing", name: "Sailing" },
];

const F2P_SKILL_IDS = new Set([
  "attack",
  "hitpoints",
  "mining",
  "strength",
  "smithing",
  "defence",
  "fishing",
  "ranged",
  "cooking",
  "prayer",
  "crafting",
  "firemaking",
  "magic",
  "woodcutting",
]);

const XP_TABLE = buildXpTable();

const state = {
  tab: "play",
  player: "",
  skills: defaultSkills(),
  completed: {},
  playLog: [],
  hideCompleted: true,
  hideCompletedQuests: true,
  hideCompletedGoals: {},
  hideCompletedGoalsDefault: true,
  f2pOnly: false,
  goal200m: false,
  questFilter: "all",
  skillSort: "xp",
  skillDir: "desc",
  onlyUsableMoney: true,
  moneyF2pOnly: false,
  ironmanMode: false,
  bankedGp: 0,
  moneyGpHrAsk: false,
  moneyGpHrRange: "",
  moneyOnlyUsableBeforeRange: null,
  moneyBankedGoalOpen: false,
  bankedGpGoal: 0,
  moneySearchOpen: false,
  moneyCategories: null,
  moneyIntensities: null,
  moneyKph: {},
  activities: [],
  activitySort: "name",
  activityDir: "asc",
  expandedSkill: null,
  expandedGoal: null,
  lastCleared: "",
  syncedAt: "",
};

const data = {
  quests: {},
  routes: { members: [], f2p: [] },
  money: [],
  training: {},
  goals: { categories: [] },
  itemReqs: {},
  mapping: [],
  prices: {},
  volumes: {},
  untradeableItems: [],
  nonTradeableItems: [],
  untradeableLookup: {},
  nonTradeableLookup: {},
  itemIcons: {},
  meta: {},
};
let localApiReady = null;

const clearingPlay = new Map();

const ui = {
  banner: document.getElementById("banner"),
  toast: document.getElementById("toast"),
  confirm: document.getElementById("confirm"),
  topMeta: document.getElementById("top-meta"),
  toTop: document.getElementById("to-top"),
  hideCompletedFloat: document.getElementById("hide-completed-float"),
  hideCompletedFloatWrap: document.getElementById("hide-completed-float-wrap"),
  skillTip: document.getElementById("skill-tip"),
  views: {
    play: document.getElementById("view-play"),
    quests: document.getElementById("view-quests"),
    skills: document.getElementById("view-skills"),
    money: document.getElementById("view-money"),
    account: document.getElementById("view-account"),
  },
};

let searchHits = [];
let playSearchOpen = false;
let confirmAction = null;
let moneyTipPinned = false;
let moneyTipAnchor = null;
let moneyTipHideTimer = 0;
const MONEY_INTENSITIES = ["Low", "Moderate", "High"];
const MONEY_PROFIT_TIP =
  'Displayed net profit may differ from the <span class="osrs-yellow">wiki guide</span>. Road to Mastery uses <span class="osrs-yellow">live GE prices</span> on inputs and outputs, and uses each wiki method\'s hourly quantities. Items with no Grand Exchange price use that method\'s <span class="osrs-yellow">money making guide unit price</span>. If <span class="osrs-orange">banked GP</span> is below a method\'s <span class="osrs-orange">upfront cost</span>, the hourly rate is <span class="osrs-orange">scaled down</span>. <span class="osrs-cyan">Low volume</span> means the GE usually trades fewer of an output than the method produces in an hour, so the hourly rate is scaled down. <span class="osrs-cyan">GE buy limit</span> means an input or output has a 4-hour Grand Exchange limit below what the method needs in an hour, so the hourly rate is scaled down.';
const MONEY_GP_HR_RANGES = [
  { id: "up-500k", label: "Up to 500k", max: 500_000 },
  { id: "up-1m", label: "Up to 1M", max: 1_000_000 },
  { id: "up-2m", label: "Up to 2M", max: 2_000_000 },
  { id: "up-5m", label: "Up to 5M", max: 5_000_000 },
  { id: "up-10m", label: "Up to 10M", max: 10_000_000 },
  { id: "over-10m", label: "Over 10M", min: 10_000_000 },
];
let loadingPrices = false;
let loadingItemCatalogs = false;
let moneySearchQuery = "";
let moneyCategoryOpen = false;
let moneyGpHrRangeOpen = false;
const skillGuides = {};
const skillMethodQueries = {};
const skillLevelGoals = {};
const questLookup = new Map();
let routeStepById = null;
let mappingByName = null;
let mappingCacheLength = 0;

const SKIP_GUIDE_SECTION =
  /^(equipment|weapon choice|other equipment|items in order|experience rates|general training|overview|tips$|efficiency|comparison|crew management|useful unlocks|available experience|file:)/i;

init();

function applyLayout() {
  document.documentElement.dataset.layout = DESKTOP_LAYOUT.matches ? "desktop" : "mobile";
}

async function init() {
  applyLayout();
  const firstVisit = !localStorage.getItem(STORAGE_KEY) && !localStorage.getItem(LEGACY_STORAGE_KEY);
  restore();
  if (firstVisit) state.tab = "account";
  bindChrome();
  setBanner("Loading quest, skill, and money data...");
  try {
    await loadData();
    await detectLocalApi();
    refreshDerived();
    syncSkillGoalTiles();
    syncRecommendedMethodTasks();
    persist();
    render();
    refreshSkillGoalWikis().catch(() => {});
    refreshRecommendedMethodWikis().catch(() => {});
    setBanner(
      state.player
        ? `Ready. Last sync ${state.syncedAt || "saved locally"}.`
        : "Sync a character on Account, then add quests and goals when you want them on the Play Log."
    );
    loadPrices().catch(() => {});
    loadItemCatalogs().catch(() => {});
  } catch (error) {
    setBanner(error.message || "Could not load app data.");
  }
}

function bindChrome() {
  applyLayout();
  DESKTOP_LAYOUT.addEventListener("change", applyLayout);
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      persist();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
  ui.toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  ui.hideCompletedFloat.addEventListener("change", (event) => setHideCompleted(event.target.checked));
  window.addEventListener("scroll", () => {
    syncToTop();
    hidePinnedMoneyTip();
  }, { passive: true });
  window.addEventListener("wheel", hidePinnedMoneyTip, { passive: true });
  document.addEventListener("pointerdown", hideSkillTipOnOutside);
  document.addEventListener("pointerdown", hidePlaySearchOnOutside);
  document.addEventListener("pointerdown", hideMoneyCategoryOnOutside);
  document.addEventListener("pointerdown", hideMoneyGpHrRangeOnOutside);
  document.getElementById("confirm-cancel").addEventListener("click", closeConfirm);
  document.getElementById("confirm-ok").addEventListener("click", () => {
    const action = confirmAction;
    closeConfirm();
    if (action) action();
  });
  ui.confirm.addEventListener("click", (event) => {
    if (event.target === ui.confirm) closeConfirm();
  });
  document.getElementById("feedback-cancel").addEventListener("click", closeFeedback);
  document.getElementById("feedback-form").addEventListener("submit", submitFeedback);
  document.getElementById("feedback").addEventListener("click", (event) => {
    if (event.target.id === "feedback") closeFeedback();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!ui.confirm.classList.contains("hidden")) closeConfirm();
    if (!document.getElementById("feedback").classList.contains("hidden")) closeFeedback();
  });
  document.addEventListener("pointermove", onMoneyTipPointerMove);
  ui.skillTip.addEventListener("pointerenter", cancelMoneyTipHide);
  ui.skillTip.addEventListener("pointerleave", () => {
    if (moneyTipPinned) scheduleMoneyTipHide();
  });
}

function appUrl(path) {
  return new URL(path, document.baseURI).toString();
}

async function detectLocalApi() {
  if (localApiReady !== null) return localApiReady;
  try {
    const response = await fetch(appUrl("api/hiscores"), { cache: "no-store" });
    const type = response.headers.get("content-type") || "";
    localApiReady = type.includes("application/json");
  } catch {
    localApiReady = false;
  }
  return localApiReady;
}

function dataDateLabel() {
  const raw = data.meta?.builtAt;
  if (!raw) return "Wiki data date unknown";
  const date = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(date.getTime())) return `Wiki data updated ${raw}`;
  return `Wiki data updated ${date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

async function loadData() {
  const [quests, routes, money, training, itemReqs, goals, meta] = await Promise.all([
    fetchJson("data/quests.json"),
    fetchJson("data/routes.json"),
    fetchJson("data/money.json"),
    fetchJson("data/training.json"),
    fetchJson("data/item-reqs.json"),
    fetchJson("data/goals.json"),
    fetchJson("data/meta.json").catch(() => ({})),
  ]);
  data.quests = quests;
  data.routes = routes;
  data.money = money;
  data.training = training;
  data.itemReqs = itemReqs;
  data.goals = goals;
  data.meta = meta && typeof meta === "object" ? meta : {};
}

async function loadPrices() {
  loadingPrices = true;
  if (state.tab === "money") render();
  const [mapping, latest, volumes] = await Promise.all([
    fetchJson("https://prices.runescape.wiki/api/v1/osrs/mapping"),
    fetchJson("https://prices.runescape.wiki/api/v1/osrs/latest"),
    fetchJson("https://prices.runescape.wiki/api/v2/osrs/volumes"),
  ]);
  data.mapping = mapping;
  data.prices = latest.data || {};
  data.volumes = volumes.data || {};
  loadingPrices = false;
  if (state.tab === "money" || state.tab === "play") render();
}

async function loadItemCatalogs() {
  loadingItemCatalogs = true;
  const [untradeable, nonTradeable, icons] = await Promise.allSettled([
    loadWikiCategoryPages("Category:Untradeable_items"),
    loadNonTradeableItems(),
    loadItemIcons(),
  ]);
  if (untradeable.status === "fulfilled") {
    data.untradeableItems = untradeable.value.filter(isObtainSearchItem);
    data.untradeableLookup = lookupFromNames(data.untradeableItems);
  }
  if (nonTradeable.status === "fulfilled") {
    data.nonTradeableItems = nonTradeable.value;
    data.nonTradeableLookup = lookupFromNames(data.nonTradeableItems);
  }
  if (icons.status === "fulfilled") data.itemIcons = icons.value;
  loadingItemCatalogs = false;
  if (state.tab === "play") render();
}

async function loadWikiCategoryPages(title) {
  const names = [];
  let cont = "";
  do {
    const params = {
      action: "query",
      list: "categorymembers",
      cmtitle: title,
      cmnamespace: "0",
      cmtype: "page",
      cmlimit: "500",
    };
    if (cont) params.cmcontinue = cont;
    const payload = await wikiApi(params);
    for (const row of payload.query?.categorymembers || []) names.push(row.title);
    cont = payload.continue?.cmcontinue || "";
  } while (cont);
  return names;
}

async function loadNonTradeableItems() {
  const payload = await wikiApi({
    action: "parse",
    page: "Grand_Exchange/Non-tradeable_items",
    prop: "wikitext",
    redirects: "1",
  });
  const text = payload.parse?.wikitext?.["*"] || "";
  const names = [];
  const seen = new Set();
  for (const match of text.matchAll(/\{\{plink[tp]\|([^}|]+)/gi)) {
    const name = match[1].replaceAll("_", " ").trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

function lookupFromNames(names) {
  const lookup = {};
  for (const name of names) lookup[String(name).toLowerCase()] = name;
  return lookup;
}

function isObtainSearchItem(name) {
  if (/\(interface item\)$/i.test(name)) return false;
  if (/^Clue scroll \([^)]+\) - /i.test(name)) return false;
  if (/ - do not add!$/i.test(name)) return false;
  return true;
}

async function loadItemIcons() {
  const icons = {};
  let offset = 0;
  while (true) {
    const payload = await wikiApi({
      action: "bucket",
      query: `bucket('infobox_item').select('page_name','item_name','image').limit(500).offset(${offset}).run()`,
    });
    const batch = payload.bucket || [];
    for (const row of batch) {
      const file = pickItemIconFile(row);
      if (!file) continue;
      if (row.page_name) icons[String(row.page_name).toLowerCase()] = file;
      if (row.item_name && !icons[String(row.item_name).toLowerCase()]) {
        icons[String(row.item_name).toLowerCase()] = file;
      }
    }
    if (batch.length < 500) break;
    offset += 500;
  }
  return icons;
}

function pickItemIconFile(row) {
  const files = []
    .concat(row.image || [])
    .map((file) => String(file).replace(/^File:/i, "").trim())
    .filter(Boolean);
  if (!files.length) return "";
  const base = String(row.item_name || row.page_name || "").toLowerCase();
  const named = files.find((file) => file.toLowerCase().startsWith(base) && !/\(broken\)/i.test(file))
    || files.find((file) => file.toLowerCase().startsWith(base));
  const intact = files.find((file) => !/\(broken\)/i.test(file));
  return named || intact || files[0];
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load " + url);
  return response.json();
}

function render() {
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tab === state.tab);
  });
  Object.entries(ui.views).forEach(([tab, node]) => {
    node.classList.toggle("hidden", tab !== state.tab);
  });
  ui.topMeta.textContent = state.player || "Not synced";
  syncBanner();

  if (state.tab === "play") renderPlay();
  if (state.tab === "quests") renderGoals();
  if (state.tab === "skills") renderSkills();
  if (state.tab === "money") renderMoney();
  if (state.tab === "account") renderAccount();
  else hideSkillTip();
  syncToTop();
}

function syncToTop() {
  const showTop = window.scrollY >= 320 && state.tab !== "account";
  ui.toTop.classList.toggle("hidden", !showTop);
  ui.hideCompletedFloatWrap.classList.toggle("hidden", !showTop || state.tab !== "play");
  syncHideCompletedControls();
}

function syncHideCompletedControls() {
  const top = document.getElementById("hide-completed");
  if (top) top.checked = state.hideCompleted;
  if (ui.hideCompletedFloat) ui.hideCompletedFloat.checked = state.hideCompleted;
}

function capturePlayAnchor() {
  const cards = [...document.querySelectorAll("#play-list .log-card")];
  const index = cards.findIndex((card) => card.getBoundingClientRect().bottom > 90);
  if (index < 0) return null;
  return {
    ids: cards.slice(index).map((card) => card.dataset.id),
    top: cards[index].getBoundingClientRect().top,
  };
}

function restorePlayAnchor(anchor) {
  if (!anchor) return;
  const cards = [...document.querySelectorAll("#play-list .log-card")];
  const card = anchor.ids.map((id) => cards.find((node) => node.dataset.id === id)).find(Boolean);
  if (!card) return;
  window.scrollBy(0, card.getBoundingClientRect().top - anchor.top);
}

function setHideCompleted(hide) {
  const anchor = state.tab === "play" ? capturePlayAnchor() : null;
  state.hideCompleted = hide;
  persist();
  if (state.tab === "play") {
    renderPlay();
    restorePlayAnchor(anchor);
  }
  syncHideCompletedControls();
  syncToTop();
}

function renderPlay() {
  const items = visiblePlayLog();
  const previousQuery = document.getElementById("item-search")?.value || "";
  const keepSearchOpen = playSearchOpen;
  ui.views.play.innerHTML = `
    <div class="stack">
      <div class="stats">
        <article class="stat"><span>Quest points</span><strong>${questPoints()}</strong><small>from completed quests</small></article>
        <article class="stat"><span>Open items</span><strong>${items.filter((item) => !isComplete(item)).length}</strong><small>${state.playLog.length} total on the log</small></article>
      </div>
      <div class="card stack">
        <label class="muted" for="item-search">Search for an item to obtain</label>
        <input id="item-search" type="search" placeholder="search item name" autocomplete="off" />
        <div class="search-results" id="search-results"></div>
        <button type="button" class="text-link" id="manual-add">Add a custom task</button>
      </div>
      <div class="toolbar">
        <label class="toggle"><input type="checkbox" id="hide-completed" ${state.hideCompleted ? "checked" : ""} /> Hide completed</label>
        ${f2pToggleHtml("play-f2p")}
        <button type="button" class="ghost" id="reset-log">Clear Play Log</button>
      </div>
      <div class="stack" id="play-list"></div>
    </div>
  `;

  const list = document.getElementById("play-list");
  if (!state.playLog.length) {
    list.innerHTML = `<div class="card empty">Nothing on the Play Log yet. Want a recommendation for what to do next? Start with <button type="button" class="text-link" data-open-goals="quests">Quests</button>, or browse the other <button type="button" class="text-link" data-open-goals="">Goals</button>.</div>`;
    list.querySelectorAll("[data-open-goals]").forEach((button) => {
      button.addEventListener("click", () => openGoalsCategory(button.dataset.openGoals));
    });
  } else if (!items.length) {
    list.innerHTML = `<div class="card empty">${state.f2pOnly ? "No free-to-play steps match this filter." : "Nothing left on the Play Log. Turn off Hide completed to review finished steps."}</div>`;
  } else {
    items.forEach((item) => list.appendChild(playCard(item)));
    bindPlayDrag(list);
    bindMoneyProfitTips(list);
    bindMoneyKphInputs(list);
  }

  document.getElementById("hide-completed").addEventListener("change", (event) => {
    setHideCompleted(event.target.checked);
  });
  bindF2pToggle("play-f2p");
  document.getElementById("reset-log").addEventListener("click", () => {
    openConfirm(() => {
      state.playLog = [];
      persist();
      render();
      flash("Play Log cleared.");
    });
  });
  document.getElementById("manual-add").addEventListener("click", addCustomTask);
  const search = document.getElementById("item-search");
  const reopenPlaySearch = () => {
    playSearchOpen = true;
    renderSearch(search.value);
  };
  search.addEventListener("input", reopenPlaySearch);
  search.addEventListener("focus", reopenPlaySearch);
  search.addEventListener("pointerdown", reopenPlaySearch);
  if (previousQuery) {
    search.value = previousQuery;
    playSearchOpen = keepSearchOpen;
    if (playSearchOpen) renderSearch(previousQuery);
  }
}

function playCard(item) {
  const card = document.createElement("article");
  const clearing = clearingPlay.get(item.id);
  const done = isComplete(item) && !clearing;
  const quest = item.type === "quest" || item.type === "miniquest" ? findQuest(item.title) : null;
  const routeStep = !quest && (item.type === "activity" || item.type === "diary" || item.type === "miniquest");
  const questDone = done && awardsQuestPoints(item, quest);
  const otherDone = done && !questDone;
  card.className = `log-card${done ? " is-complete" : ""}${questDone ? " is-complete-quest" : ""}${otherDone ? " is-complete-other" : ""}${clearing ? ` is-clearing is-clearing-${clearing.tone}${clearing.fading ? " is-fading" : ""}` : ""}`;
  card.dataset.id = item.id;
  if (done) {
    card.innerHTML = completedTileHtml(titleHtml(item), completedQpText(item, quest), true);
    card.querySelector(".check").addEventListener("change", (event) => setComplete(item, event.target.checked));
    return card;
  }
  if (item.type === "money") {
    const moneyCardNode = moneyPlayCard(card, item, clearing);
    if (moneyCardNode) return moneyCardNode;
  }
  const status = playItemStatus(item);
  card.innerHTML = `
    <div class="log-head">
      ${iconFor(item)}
      <div>
        <div class="log-title">${titleHtml(item)}</div>
        <div class="meta-row">
          <div class="why">${escapeHtml(quest ? `${quest.qp} QP · ${quest.members ? "Members" : "Free-to-play"}` : routeStep ? routeStepMeta(item) : item.type === "goal" ? goalStepMeta(item) : displayWhy(item))}</div>
          ${status ? statusPillsHtml(status, quest, item) : ""}
          ${item.type === "obtain" && item.itemName ? gePriceHtml(item.itemName) : ""}
        </div>
      </div>
      <input class="check" type="checkbox" ${clearing ? "checked" : ""} aria-label="Mark complete" />
    </div>
    ${
      status
        ? quest
          ? questSummaryHtml(quest)
          : item.type === "goal"
            ? isBossGoal(item) ? "" : routeSummaryHtml(item)
            : requirementSummaryHtml(item, status)
        : routeStep || item.type === "goal"
          ? isBossGoal(item) ? "" : routeSummaryHtml(item)
          : `<div class="progress-line">${escapeHtml(progressText(item))}</div>`
    }
    <div class="row">
      <button type="button" class="ghost drag-handle" data-drag="1" aria-label="Move to reorder">Move</button>
      ${isManualLogItem(item) ? `<button type="button" class="ghost" data-remove="1">Remove</button>` : ""}
    </div>
  `;
  card.querySelector(".check").addEventListener("change", (event) => setComplete(item, event.target.checked));
  if (clearing) {
    card.querySelectorAll("input, button").forEach((node) => {
      node.disabled = true;
    });
  }
  const remove = card.querySelector("[data-remove]");
  if (remove) remove.addEventListener("click", () => removeItem(item.id));
  bindQuestJump(card, quest, item);
  return card;
}

function completedQpText(item, quest) {
  const qp = quest ? quest.qp : item.qp;
  return qp ? `${qp} QP` : "";
}

function awardsQuestPoints(item, quest) {
  return Number(quest ? quest.qp : item.qp) > 0;
}

function completedTileHtml(title, qpText, checked) {
  return `
    <div class="complete-head">
      <div class="log-title complete-title">${title}${qpText ? `<span class="complete-qp">\u00a0\u00a0\u00a0${escapeHtml(qpText)}</span>` : ""}</div>
      <input class="check" type="checkbox" ${checked ? "checked" : ""} aria-label="Mark complete" />
    </div>
  `;
}

function isManualLogItem(item) {
  return Boolean(item.manual) || item.type === "custom" || item.type === "obtain" || item.type === "method" || item.type === "money" || item.type === "goal";
}

function playItemStatus(item) {
  if (item.type === "quest" || item.type === "miniquest") {
    const quest = findQuest(item.title);
    return quest ? questStatus(quest) : null;
  }
  if (item.type === "goal") return requirementStatus(goalRequirements(item));
  if (!isManualLogItem(item)) return null;
  return requirementStatus(requirementsForLogItem(item));
}

function requirementStatus(needed) {
  const missingSkills = (needed.skills || []).filter((req) => skillLevel(req.skill) < req.level);
  const missingQuests = (needed.quests || []).filter((name) => {
    const prereq = findQuest(name);
    return prereq ? !state.completed[prereq.id] : false;
  });
  if (!missingSkills.length && !missingQuests.length) {
    return { kind: "ready", label: "Ready", needsSkills: false, needsQuests: false };
  }
  return {
    kind: "need",
    label: missingSkills.length ? "Needs skills" : "Needs quests",
    needsSkills: missingSkills.length > 0,
    needsQuests: missingQuests.length > 0,
  };
}

function statusPillsHtml(status, quest, item) {
  if (status.kind === "ready" || status.kind === "done") {
    return `<span class="pill ${status.kind}">${escapeHtml(status.label)}</span>`;
  }
  const pills = [];
  if (status.needsSkills) pills.push(`<span class="pill need">Needs skills</span>`);
  if (status.needsQuests) {
    const jump = quest
      ? `data-jump-quest="${escapeHtml(quest.name)}"`
      : item
        ? `data-jump-item="${escapeHtml(item.id)}"`
        : "";
    pills.push(
      jump
        ? `<button type="button" class="pill need pill-jump" ${jump}>Needs quests</button>`
        : `<span class="pill need">Needs quests</span>`
    );
  }
  if (!pills.length) pills.push(`<span class="pill need">${escapeHtml(status.label)}</span>`);
  return pills.join("");
}

function requirementSummaryHtml() {
  return "";
}

function questSummaryHtml(quest) {
  const location = quest?.location ? `<div class="quest-location">${escapeHtml(quest.location)}</div>` : "";
  const descriptionText = questDescription(quest);
  const description = descriptionText
    ? `<div class="quest-desc" title="${escapeHtml(descriptionText)}">${escapeHtml(descriptionText)}</div>`
    : "";
  return location || description ? `<div class="quest-copy">${location}${description}</div>` : "";
}

function isBossGoal(item) {
  return item?.type === "goal" && (item.mark === "defeated" || String(item.id || "").startsWith("boss-"));
}

function goalStepMeta(item) {
  const kind = String(item.id || "").startsWith("clue-") ? "Clue" : isBossGoal(item) ? "Boss" : "Goal";
  const membership = item.members === true ? "Members" : item.members === false ? "F2P" : "";
  const kc = bossKillCountLabel(item);
  return [kind, membership, kc].filter(Boolean).join(" · ");
}

function findGoal(id) {
  for (const category of goalCategories()) {
    const match = (category.items || []).find((item) => item.id === id);
    if (match) return match;
  }
  return null;
}

function bossKillCountLabel(item) {
  if (item.mark !== "defeated" && !String(item.id || "").startsWith("boss-")) return "";
  const hiscore = item.hiscore || findGoal(item.id)?.hiscore;
  if (!hiscore) return "";
  const activity = findActivity(hiscore);
  if (!activity) return state.player ? "0 KC" : "";
  return `${formatNumber(activity.score > 0 ? activity.score : 0)} KC`;
}

function syncGoalLogItems() {
  for (const item of state.playLog) {
    if (item.type !== "goal") continue;
    const goal = findGoal(item.id);
    if (!goal) continue;
    item.members = Boolean(goal.members);
    item.hiscore = goal.hiscore || "";
    item.mark = goal.mark || item.mark;
    item.icon = goal.icon || item.icon;
    item.wiki = goal.wiki || item.wiki;
  }
}

function routeStepMeta(item) {
  const kind = item.type === "diary" ? "Diary" : item.type === "miniquest" ? "Miniquest" : "Activity";
  if (item.members === true) return `${kind} · Members`;
  if (item.members === false) return `${kind} · Free-to-play`;
  return kind;
}

function findRouteStep(item) {
  if (!item?.id) return null;
  if (!routeStepById && (data.routes?.members?.length || data.routes?.f2p?.length)) {
    routeStepById = new Map();
    for (const route of [data.routes.members, data.routes.f2p]) {
      for (const entry of route || []) {
        if (entry.id && !routeStepById.has(entry.id)) routeStepById.set(entry.id, entry);
        const mappedId = routeToItem(entry).id;
        if (mappedId && !routeStepById.has(mappedId)) routeStepById.set(mappedId, entry);
      }
    }
  }
  return routeStepById?.get(item.id) || null;
}

function routeSummaryHtml(item) {
  const locationText = item?.location || findRouteStep(item)?.location || "";
  const location = locationText ? `<div class="quest-location">${escapeHtml(locationText)}</div>` : "";
  const descriptionText = String(item?.why || "").trim();
  const description = descriptionText
    ? `<div class="quest-desc" title="${escapeHtml(descriptionText)}">${escapeHtml(descriptionText)}</div>`
    : "";
  return location || description ? `<div class="quest-copy">${location}${description}</div>` : "";
}

function bindQuestJump(root, quest, item) {
  root.querySelectorAll("[data-jump-quest]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      jumpToQuestBlocker(quest || findQuest(button.dataset.jumpQuest));
    });
  });
  root.querySelectorAll("[data-jump-item]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      jumpToQuestBlocker(null, item);
    });
  });
}

function jumpToQuestBlocker(quest, item) {
  if (!quest && !item) return;
  const needed = quest ? collectQuestRequirements(quest) : requirementsForLogItem(item);
  const missing = needed.quests.filter((name) => {
    const prereq = findQuest(name);
    return prereq ? !state.completed[prereq.id] : false;
  });
  const blocker = state.playLog.find((item) => {
    if (isComplete(item)) return false;
    if (item.type !== "quest" && item.type !== "miniquest") return false;
    return missing.includes(item.title) || missing.some((name) => findQuest(name)?.id === item.id);
  });
  if (!blocker) {
    flash("No unfinished prerequisite is on the Play Log.");
    return;
  }
  state.tab = "play";
  persist();
  render();
  window.requestAnimationFrame(() => {
    const card = document.querySelector(`.log-card[data-id="${CSS.escape(blocker.id)}"]`);
    if (!card || isComplete(blocker)) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.remove("is-target");
    void card.offsetWidth;
    card.classList.add("is-target");
    window.setTimeout(() => card.classList.remove("is-target"), 1500);
  });
}

function questDescription(quest) {
  const text = String(quest?.description || "").trim();
  if (!text || /^n\/a$/i.test(text)) return "";
  return text;
}

function bindPlayDrag(list) {
  let session = null;
  let scrollFrame = 0;

  const stopScroll = () => {
    if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  };

  const placePlaceholder = (active) => {
    const cards = [...list.querySelectorAll(".log-card")].filter((card) => card !== active.card);
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      if (active.lastY < rect.top + rect.height / 2) {
        if (active.placeholder.nextElementSibling !== card) list.insertBefore(active.placeholder, card);
        return;
      }
    }
    if (list.lastElementChild !== active.placeholder) list.appendChild(active.placeholder);
  };

  const moveCard = (active, clientX, clientY) => {
    active.lastY = clientY;
    active.card.style.left = `${clientX - active.grabX}px`;
    active.card.style.top = `${clientY - active.grabY}px`;
    placePlaceholder(active);
  };

  const tickScroll = () => {
    scrollFrame = 0;
    if (!session?.dragging) return;
    const edge = 72;
    const y = session.lastY;
    let delta = 0;
    if (y < edge) delta = -Math.max(8, Math.ceil((edge - y) / 3));
    else if (y > window.innerHeight - edge) delta = Math.max(8, Math.ceil((y - (window.innerHeight - edge)) / 3));
    if (!delta) return;
    window.scrollBy(0, delta);
    placePlaceholder(session);
    scrollFrame = window.requestAnimationFrame(tickScroll);
  };

  const liftCard = (active, event) => {
    const card = active.card;
    const rect = card.getBoundingClientRect();
    active.grabX = active.startX - rect.left;
    active.grabY = active.startY - rect.top;
    const placeholder = document.createElement("div");
    placeholder.className = "log-drag-placeholder";
    placeholder.style.height = `${rect.height}px`;
    card.before(placeholder);
    active.placeholder = placeholder;
    card.classList.add("is-dragging");
    card.style.position = "fixed";
    card.style.left = `${rect.left}px`;
    card.style.top = `${rect.top}px`;
    card.style.width = `${rect.width}px`;
    card.style.zIndex = "30";
    card.style.margin = "0";
    card.style.pointerEvents = "none";
    document.body.classList.add("is-reordering");
    active.dragging = true;
    moveCard(active, event.clientX, event.clientY);
  };

  const releaseCard = (active) => {
    const card = active.card;
    card.classList.remove("is-dragging");
    card.style.position = "";
    card.style.left = "";
    card.style.top = "";
    card.style.width = "";
    card.style.zIndex = "";
    card.style.margin = "";
    card.style.pointerEvents = "";
    document.body.classList.remove("is-reordering");
  };

  const finish = (commit) => {
    if (!session) return;
    const active = session;
    session = null;
    stopScroll();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    if (!active.dragging) return;
    releaseCard(active);
    if (commit) active.placeholder.replaceWith(active.card);
    else {
      if (active.next) list.insertBefore(active.card, active.next);
      else list.appendChild(active.card);
      active.placeholder.remove();
      return;
    }
    const ids = [...list.querySelectorAll(".log-card")].map((card) => card.dataset.id);
    commitVisiblePlayOrder(active.card.dataset.id, ids);
  };

  const onMove = (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    if (!session.dragging) {
      if (Math.hypot(event.clientX - session.startX, event.clientY - session.startY) < 3) return;
      liftCard(session, event);
      scrollFrame = window.requestAnimationFrame(tickScroll);
      return;
    }
    event.preventDefault();
    moveCard(session, event.clientX, event.clientY);
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(tickScroll);
  };

  const onUp = (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    finish(true);
  };

  const onCancel = (event) => {
    if (!session || event.pointerId !== session.pointerId) return;
    finish(false);
  };

  list.querySelectorAll(".drag-handle").forEach((handle) => {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button && event.button !== 0) return;
      const card = handle.closest(".log-card");
      if (!card || session) return;
      event.preventDefault();
      try {
        handle.setPointerCapture(event.pointerId);
      } catch (error) {}
      session = {
        card,
        next: card.nextSibling,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastY: event.clientY,
        dragging: false,
        placeholder: null,
        grabX: 0,
        grabY: 0,
      };
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });
  });
}

function openConfirm(onConfirm, message) {
  confirmAction = onConfirm;
  ui.confirm.querySelector("p").textContent = plainFontText(
    message || "Clear every task from the Play Log? Completed marks stay on Goals."
  );
  document.getElementById("confirm-ok").textContent = message ? "Replace" : "Clear";
  ui.confirm.classList.remove("hidden");
  document.getElementById("confirm-cancel").focus();
}

function closeConfirm() {
  confirmAction = null;
  ui.confirm.classList.add("hidden");
}

function hidePlaySearchOnOutside(event) {
  const search = document.getElementById("item-search");
  const box = document.getElementById("search-results");
  if (!search || !box || !box.childElementCount) return;
  if (search.contains(event.target) || box.contains(event.target)) return;
  playSearchOpen = false;
  box.innerHTML = "";
}

function renderSearch(query) {
  const box = document.getElementById("search-results");
  if (!box) return;
  const q = query.trim().toLowerCase();
  if (q.length < 2) {
    box.innerHTML = "";
    return;
  }
  const names = searchItemNames(q);
  searchHits = names;
  if (!names.length) {
    const loading = loadingPrices || loadingItemCatalogs;
    box.innerHTML = `<p class="empty">No matching items yet.${loading ? " Item lists may still be loading." : ""}</p>`;
    return;
  }
  box.innerHTML = names
    .map((name) => {
      const status = requirementStatus(requirementsForItem(name));
      return `
      <button type="button" class="ghost search-hit" data-item="${escapeHtml(name)}">
        <span class="row">${itemImg(name)} ${escapeHtml(name)}</span>
        <span class="search-hit-meta">
          ${statusPillsHtml(status)}
          ${gePriceHtml(name)}
        </span>
      </button>`;
    })
    .join("");
  box.querySelectorAll("[data-item]").forEach((button) => {
    button.addEventListener("click", () => addObtain(button.dataset.item));
  });
}

function renderGoals() {
  hideSkillTip();
  if (activitiesNeedFullRefresh()) refreshActivities();
  const categories = goalCategories().map((category) => ({
    ...category,
    items: goalItemsForCategory(category),
    visibleItems: goalItemsForCategory(category, { hideCompleted: true }),
  }));

  ui.views.quests.innerHTML = `
    <div class="stack">
      <div class="toolbar">
        <h2>Goals</h2>
        ${f2pToggleHtml("goals-f2p")}
      </div>
      <p class="muted">Open a category to mark progress. Hiscores rank, score, and kill count are shown when the account has them. Add a task, or a whole category, when you want it on the Play Log.</p>
      <div class="stack" id="goal-list"></div>
    </div>
  `;

  const list = document.getElementById("goal-list");
  if (!categories.some((category) => category.items.length)) {
    list.innerHTML = `<div class="card empty">No goals match this filter. Turn off F2P to see more.</div>`;
  }
  categories.forEach((category) => {
    if (!category.items.length && state.f2pOnly) return;
    const open = state.expandedGoal === category.id;
    const doneCount = category.items.filter((item) => goalIsComplete(item)).length;
    const shown = goalCategoryHidesCompleted(category.id) ? category.visibleItems : category.items;
    const card = document.createElement("article");
    card.className = "goal-card";
    card.dataset.goal = category.id;
    card.innerHTML = `
      <div class="goal-head" role="button" tabindex="0">
        ${imgTag(category.icon, category.title)}
        <div>
          <div class="goal-title">${escapeHtml(category.title)}</div>
          <div class="meta">${escapeHtml(category.why)}</div>
          <div class="meta">${escapeHtml(goalCategoryMeta(category))}</div>
        </div>
        <strong></strong>
      </div>
      ${open ? `<div class="goal-detail" id="goal-detail-${escapeHtml(category.id)}"></div>` : ""}
    `;
    card.querySelector("strong").textContent = `${doneCount}/${category.items.length}`;
    const head = card.querySelector(".goal-head");
    const toggle = () => {
      state.expandedGoal = open ? null : category.id;
      persist();
      renderGoals();
    };
    head.addEventListener("click", toggle);
    head.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      toggle();
    });
    if (open) {
      const detail = card.querySelector(".goal-detail");
      const hide = goalCategoryHidesCompleted(category.id);
      detail.innerHTML = `<div class="goal-detail-tools"><label class="toggle goal-hide-completed"><input type="checkbox" data-hide-goal="${escapeHtml(category.id)}" ${hide ? "checked" : ""} /> Hide completed</label><button type="button" class="text-link" data-add-all="${escapeHtml(category.id)}">Add all</button></div>`;
      if (!shown.length) {
        detail.insertAdjacentHTML("beforeend", `<div class="empty">Nothing left in this category.</div>`);
      } else {
        shown.forEach((item) => detail.appendChild(goalItemCard(item)));
      }
      detail.querySelector("[data-hide-goal]").addEventListener("change", (event) => {
        state.hideCompletedGoals = { ...state.hideCompletedGoals, [category.id]: event.target.checked };
        persist();
        renderGoals();
      });
      detail.querySelector("[data-add-all]").addEventListener("click", () => addCategoryToPlayLog(category));
    }
    list.appendChild(card);
  });

  bindF2pToggle("goals-f2p");
}

function goalCategories() {
  return [questGoalCategory(), ...(data.goals.categories || [])];
}

function questGoalCategory() {
  return {
    id: "quests",
    title: "Quests",
    why: "Free quests, members quests, and miniquests.",
    icon: "Quest_point_icon.png",
    items: questGoalItems(),
  };
}

function questGoalItems() {
  const order = new Map();
  let index = 0;
  for (const step of data.routes?.members || []) {
    const quest = findQuest(step.title) || findQuest(step.wiki);
    if (quest && !order.has(quest.id)) order.set(quest.id, index++);
  }
  return Object.values(data.quests)
    .slice()
    .sort((left, right) => {
      const leftOrder = order.has(left.id) ? order.get(left.id) : 10000;
      const rightOrder = order.has(right.id) ? order.get(right.id) : 10000;
      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      return String(left.name).localeCompare(String(right.name));
    })
    .map((quest) => ({
      id: quest.id,
      kind: "quest",
      title: quest.name,
      why: questDescription(quest) || quest.start || `${quest.qp || 0} quest points.`,
      wiki: quest.wiki || quest.name,
      icon: "Quest_point_icon.png",
      members: Boolean(quest.members),
      skills: quest.skills || [],
      quests: quest.quests || [],
      playLog: true,
      qp: quest.qp || 0,
      mark: "complete",
    }));
}

function openGoalsCategory(categoryId) {
  state.tab = "quests";
  state.expandedGoal = categoryId || null;
  persist();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function goalCategoryHidesCompleted(categoryId) {
  if (state.hideCompletedGoals && Object.prototype.hasOwnProperty.call(state.hideCompletedGoals, categoryId)) {
    return state.hideCompletedGoals[categoryId] !== false;
  }
  return state.hideCompletedGoalsDefault !== false;
}

function restoreHideCompletedGoals(saved) {
  const next = {};
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return next;
  for (const [id, value] of Object.entries(saved)) {
    if (id) next[id] = Boolean(value);
  }
  return next;
}

function goalItemsForCategory(category, { hideCompleted = false } = {}) {
  return (category.items || []).filter((item) => {
    if (state.f2pOnly && item.members) return false;
    if (hideCompleted && goalCategoryHidesCompleted(category.id) && goalIsComplete(item)) return false;
    return true;
  });
}

function goalIsComplete(item) {
  return Boolean(state.completed[item.id]);
}

function goalCategoryMeta(category) {
  if (category.id === "clues") {
    const total = findActivity("Clue Scrolls (all)");
    if (total && total.score > 0) return `${formatNumber(total.score)} clue scrolls completed`;
  }
  if (category.id === "bosses") {
    const killed = (category.items || []).filter((item) => {
      const activity = findActivity(item.hiscore);
      return activity && activity.score > 0;
    }).length;
    if (state.player) return `${killed} bosses with a hiscores kill count`;
  }
  if (category.id === "collections") {
    const logged = findActivity("Collections Logged");
    if (logged && logged.score > 0) return `${formatNumber(logged.score)} collection log slots`;
  }
  if (category.id === "quests") {
    const points = (category.items || []).reduce((sum, item) => sum + (goalIsComplete(item) ? item.qp || 0 : 0), 0);
    const total = (category.items || []).reduce((sum, item) => sum + (item.qp || 0), 0);
    return `${points}/${total} quest points`;
  }
  if (category.id === "minigames") {
    const scored = (category.items || []).filter((item) => {
      const activity = findActivity(item.hiscore);
      return activity && (activity.score > 0 || activity.rank > 0);
    }).length;
    if (scored) return `${scored} with a hiscores score`;
  }
  return `${(category.items || []).length} goals`;
}

function goalItemCard(item) {
  const done = goalIsComplete(item);
  const card = document.createElement("article");
  card.className = `goal-item${done ? " is-complete is-complete-other" : ""}`;
  card.dataset.id = item.id;
  const markLabel = goalMarkLabel(item);
  if (done) {
    const result = goalCompletedResult(item);
    card.innerHTML = `
      <div class="complete-head goal-complete-head">
        ${goalIcon(item)}
        <div class="log-title complete-title"><a href="${wikiUrl(item.wiki)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)}</a>${
          result ? `<span class="complete-qp"> · ${escapeHtml(result)}</span>` : ""
        }</div>
        <input class="check" type="checkbox" checked aria-label="${escapeHtml(markLabel)}" />
      </div>
    `;
    card.querySelector(".check").setAttribute("aria-label", markLabel);
    card.querySelector(".check").addEventListener("change", (event) => setComplete(goalLogStub(item), event.target.checked));
    return card;
  }
  const needed = goalRequirements(item);
  const status = requirementStatus(needed);
  const onLog = state.playLog.some((entry) => entry.id === item.id);
  card.innerHTML = `
    <div class="goal-item-head">
      ${goalIcon(item)}
      <div>
        <div class="goal-title"><a href="${wikiUrl(item.wiki)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)}</a></div>
        <div class="meta-row">
          <div class="meta">${item.kind === "quest" ? `${item.qp || 0} QP · ` : ""}${item.members ? "Members" : "Free-to-play"}</div>
          ${statusPillsHtml(status)}
          ${goalHiscorePill(item)}
        </div>
      </div>
      <input class="check" type="checkbox" aria-label="${escapeHtml(markLabel)}" />
    </div>
    <div class="quest-copy"><div class="quest-desc">${escapeHtml(item.why)}</div></div>
    ${goalHiscoreLine(item)}
    ${goalRequirementsHtml(item, needed)}
    <div class="goal-actions">
      ${
        item.playLog
          ? onLog
            ? `<span class="meta">On Play Log</span>`
            : `<button type="button" class="skill-add-log" data-add-goal="${escapeHtml(item.id)}">Add to Play Log</button>`
          : `<span class="meta">Stays on Goals</span>`
      }
    </div>
  `;
  card.querySelector(".check").addEventListener("change", (event) => setComplete(goalLogStub(item), event.target.checked));
  card.querySelectorAll("[data-add-skill]").forEach((button) => {
    button.addEventListener("click", () => {
      const skill = SKILLS.find((entry) => entry.id === button.dataset.addSkill);
      if (skill) addSkillTrainingToLevel(skill, Number(button.dataset.level));
    });
  });
  card.querySelectorAll("[data-add-quest]").forEach((button) => {
    button.addEventListener("click", () => addGoalQuest(button.dataset.addQuest));
  });
  const add = card.querySelector("[data-add-goal]");
  if (add) add.addEventListener("click", () => addGoalToPlayLog(item));
  return card;
}

function goalMarkLabel(item) {
  if (item.mark === "defeated") return "Mark defeated";
  if (item.mark === "collected") return "Mark collected";
  if (item.mark === "chore") return "Mark done";
  return "Mark complete";
}

function goalLogStub(item) {
  return { id: item.id, type: "goal", title: item.title };
}

function goalRequirements(item) {
  const skills = [...(item.skills || [])];
  const quests = [...(item.quests || [])];
  for (const questName of item.quests || []) {
    const quest = findQuest(questName);
    if (!quest) continue;
    const nested = collectQuestRequirements(quest);
    skills.push(...nested.skills);
    quests.push(quest.name, ...nested.quests);
  }
  return { skills: mergeSkills(skills), quests: unique(quests), items: [] };
}

function goalRequirementsHtml(item, needed) {
  const skillRows = (needed.skills || [])
    .filter((req) => req.level > 1)
    .map((req) => {
      const have = skillLevel(req.skill);
      const met = have >= req.level;
      return `<div class="goal-req">
        <span class="meta">${escapeHtml(skillName(req.skill))} ${have}/${req.level}</span>
        ${met ? "" : `<button type="button" class="skill-add-log" data-add-skill="${escapeHtml(req.skill)}" data-level="${req.level}">Add</button>`}
      </div>`;
    });
  const shownQuests = unique([...(item.quests || []), ...(needed.quests || []).filter((name) => {
    const quest = findQuest(name);
    return quest && !state.completed[quest.id];
  })]);
  const questRows = shownQuests.map((name) => {
    const quest = findQuest(name);
    const done = quest ? Boolean(state.completed[quest.id]) : false;
    return `<div class="goal-req">
      <span class="meta">${escapeHtml(quest ? quest.name : name)}${done ? " · complete" : ""}</span>
      ${done ? "" : `<button type="button" class="ghost" data-add-quest="${escapeHtml(quest ? quest.name : name)}">Add quest</button>`}
    </div>`;
  });
  if (!skillRows.length && !questRows.length) return "";
  return `<div class="goal-reqs">${skillRows.join("")}${questRows.join("")}</div>`;
}

function goalCompletedResult(item) {
  if (item.kind === "quest") return item.qp ? `${item.qp} QP` : "";
  if (!item.hiscore) return "";
  const activity = findActivity(item.hiscore);
  if (!activity) return "";
  if (item.mark === "defeated" || String(item.id || "").startsWith("boss-")) {
    return `${formatNumber(activity.score > 0 ? activity.score : 0)} KC`;
  }
  if (item.hiscore === "LMS - Rank") {
    return activity.rank > 0 ? `Rank ${formatNumber(activity.rank)}` : "";
  }
  if (item.id === "collect-log" && activity.score > 0) return `${formatNumber(activity.score)} slots`;
  if (String(item.id || "").startsWith("clue-") && activity.score > 0) return `${formatNumber(activity.score)} completed`;
  if (activity.score > 0) return formatNumber(activity.score);
  if (activity.rank > 0) return `Rank ${formatNumber(activity.rank)}`;
  return "";
}

function goalHiscorePill(item) {
  const activity = findActivity(item.hiscore);
  if (!activity) return "";
  if (item.mark === "defeated" && activity.score > 0) return `<span class="pill done">${formatNumber(activity.score)} KC</span>`;
  if (activity.score > 0) return `<span class="pill done">Score ${formatNumber(activity.score)}</span>`;
  return "";
}

function goalHiscoreLine(item) {
  const activity = findActivity(item.hiscore);
  if (!item.hiscore) return "";
  if (!activity) {
    return state.player ? `<div class="meta">Hiscores: not listed yet</div>` : `<div class="meta">Sync hiscores to show rank and score.</div>`;
  }
  const rank = activity.rank > 0 ? `Rank ${formatNumber(activity.rank)}` : "Unranked";
  if (item.mark === "defeated") {
    const kc = activity.score > 0 ? `${formatNumber(activity.score)} KC` : "0 KC";
    return `<div class="meta">Hiscores: ${kc} · ${rank}</div>`;
  }
  const score = activity.score > 0 ? formatNumber(activity.score) : "0";
  return `<div class="meta">Hiscores: ${rank} · Score ${score}</div>`;
}

function findActivity(name) {
  if (!name) return null;
  return (state.activities || []).find((activity) => activity.name === name) || null;
}

function activitiesNeedFullRefresh() {
  if (!state.player) return false;
  if (!state.activities.length) return true;
  return !state.activities.some((activity) => !(activity.score > 0 || activity.rank > 0));
}

function playLogItemForGoal(item) {
  if (item.kind === "quest") {
    const quest = findQuest(item.title);
    return {
      id: item.id,
      type: quest?.qp ? "quest" : "miniquest",
      title: item.title,
      qp: item.qp || quest?.qp || 0,
      why: item.why,
      wiki: item.wiki,
      members: Boolean(item.members),
      manual: true,
    };
  }
  const clue = String(item.id).startsWith("clue-");
  return {
    id: item.id,
    type: "goal",
    title: item.title,
    why: item.why,
    wiki: item.wiki,
    icon: clue ? item.icon || "Clue_scroll.png" : item.icon,
    members: Boolean(item.members),
    skills: item.skills || [],
    quests: item.quests || [],
    hiscore: item.hiscore || "",
    mark: item.mark || "complete",
    manual: true,
  };
}

function addGoalToPlayLog(item) {
  if (!item.playLog) {
    flash("This stays on Goals and is not a Play Log task.");
    return;
  }
  if (state.playLog.some((entry) => entry.id === item.id)) {
    flash(`${item.title} is already on the Play Log.`);
    return;
  }
  state.playLog.splice(firstOpenIndex(), 0, playLogItemForGoal(item));
  persist();
  render();
  flash(`Added ${item.title} to the Play Log.`);
}

function addCategoryToPlayLog(category) {
  const pending = goalItemsForCategory(category).filter(
    (item) => item.playLog && !goalIsComplete(item) && !state.playLog.some((entry) => entry.id === item.id)
  );
  if (!pending.length) {
    flash(`Nothing left to add from ${category.title}.`);
    return;
  }
  const insertAt = firstOpenIndex();
  state.playLog.splice(insertAt, 0, ...pending.map((item) => playLogItemForGoal(item)));
  persist();
  render();
  flash(`Added ${pending.length} ${category.title.toLowerCase()} to the Play Log.`);
}

function addGoalQuest(name) {
  const quest = findQuest(name);
  if (!quest) {
    flash("That quest is not in the quest list.");
    return;
  }
  if (state.completed[quest.id]) {
    flash(`${quest.name} is already complete.`);
    return;
  }
  const existing = state.playLog.find(
    (entry) => entry.id === quest.id || ((entry.type === "quest" || entry.type === "miniquest") && entry.title === quest.name)
  );
  if (existing) {
    flash(`${quest.name} is already on the Play Log.`);
    return;
  }
  state.playLog.splice(firstOpenIndex(), 0, {
    id: quest.id,
    type: quest.qp ? "quest" : "miniquest",
    title: quest.name,
    qp: quest.qp || 0,
    why: `Required quest for a goal.`,
    wiki: quest.wiki || quest.name,
    members: Boolean(quest.members),
  });
  persist();
  render();
  flash(`Added ${quest.name} to the Play Log.`);
}

function renderSkills() {
  hideSkillTip();
  const skills = sortedSkills();
  ui.views.skills.innerHTML = `
    <div class="stack">
      <div class="toolbar">
        <h2>Skills</h2>
      </div>
      <p class="muted">Each card uses the best current method for your level. Expand a skill to open that method on the wiki, search other wiki methods, and add gear.</p>
      <div class="toolbar skill-sort-toolbar">
        <label class="sort-label" for="skill-sort">Sort by
          <select id="skill-sort">
            <option value="level" ${state.skillSort === "level" ? "selected" : ""}>Level</option>
            <option value="xp" ${state.skillSort === "xp" ? "selected" : ""}>Total XP</option>
            <option value="time" ${state.skillSort === "time" ? "selected" : ""}>Time to next level</option>
            <option value="maxed" ${state.skillSort === "maxed" ? "selected" : ""}>% to ${skillGoalLabel()}</option>
          </select>
        </label>
        ${f2pToggleHtml("skills-f2p")}
        <label class="toggle"><input type="checkbox" id="skills-200m" ${state.goal200m ? "checked" : ""} /> 200m</label>
        <button type="button" class="ghost" id="skill-dir">${state.skillDir === "asc" ? "Ascending" : "Descending"}</button>
      </div>
      <div class="stack" id="skill-list"></div>
    </div>
  `;
  bindF2pToggle("skills-f2p");
  document.getElementById("skills-200m").addEventListener("change", (event) => {
    state.goal200m = event.target.checked;
    persist();
    renderSkills();
  });
  const list = document.getElementById("skill-list");
  if (!skills.length) {
    list.innerHTML = `<div class="card empty">No skills match this filter.</div>`;
  }
  skills.forEach((skill) => {
    const current = state.skills[skill.id];
    const method = currentMethod(skill.id);
    const open = state.expandedSkill === skill.id;
    const card = document.createElement("article");
    card.className = "skill-card";
    card.dataset.skill = skill.id;
    card.innerHTML = `
      <div class="skill-head" role="button" tabindex="0" style="display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;width:100%;cursor:pointer;">
        ${skillImg(skill.name)}
        <div>
          <div class="skill-title-row"><a class="skill-title-link" href="${escapeHtml(wikiUrl(skillTrainingPage(skill.id)))}" target="_blank" rel="noreferrer">${escapeHtml(skill.name)}</a><span class="meta skill-xp">${formatNumber(current.xp)} total XP</span></div>
          <div class="meta">${skillNextLevelMeta(current, method)}</div>
          <div class="meta skill-pct">${formatPct(pctToSkillGoal(current))}% to ${skillGoalLabel()}</div>
        </div>
        <strong>${current.level}</strong>
      </div>
      ${
        open
          ? `<div class="skill-detail">
              <div class="skill-method-row">
                <button type="button" class="skill-add-log" data-add-gear="${skill.id}" aria-label="Add ${escapeHtml(skill.name)} training to Play Log">Add</button>
                <a class="skill-method-link" data-method-link="${skill.id}" href="${escapeHtml(recommendedMethodUrl(skill.id, method.method))}" target="_blank" rel="noreferrer">${escapeHtml(method.method)}</a>
              </div>
              <div class="meta skill-method-meta">
                <span class="meta-chunk"><span>${formatXpRate(method.xp)} XP/hr</span><span class="meta-sep">&nbsp;|&nbsp;</span><span>${escapeHtml(method.intensity)} intensity</span>${(method.items || []).length ? `<span class="meta-sep">&nbsp;|&nbsp;</span>` : ""}</span>
                ${
                  (method.items || []).length
                    ? `<span class="meta-chunk"><span>Recommended gear</span>${method.items.map((name) => `<button type="button" class="item-chip" data-add-item="${escapeHtml(name)}" aria-label="Add ${escapeHtml(name)} to Play Log">${itemImg(name)}${escapeHtml(name)}</button>`).join("")}</span>`
                    : ""
                }
              </div>
              <input class="skill-method-search" type="search" placeholder="search for skill training method" autocomplete="off" aria-label="Search ${escapeHtml(skill.name)} wiki methods" value="${escapeHtml(skillMethodQueries[skill.id] || "")}" />
              <div class="search-results skill-method-results"></div>
              <div class="skill-level-goal">
                <label for="skill-goal-${skill.id}">What level do you want to skill to?</label>
                <input id="skill-goal-${skill.id}" class="skill-goal-input" type="number" min="${Math.min(current.level + 1, 99)}" max="99" inputmode="numeric" value="${escapeHtml(skillLevelGoals[skill.id] || "")}" />
                <button type="button" class="skill-add-log${skillGoalReady(skill.id, skillLevelGoals[skill.id]) ? "" : " hidden"}" data-add-goal="${skill.id}">Add to Play Log</button>
              </div>
            </div>`
          : ""
      }
    `;
    const head = card.querySelector(".skill-head");
    const toggleSkill = () => {
      state.expandedSkill = open ? null : skill.id;
      persist();
      renderSkills();
    };
    head.addEventListener("click", toggleSkill);
    head.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      toggleSkill();
    });
    card.querySelector(".skill-title-link").addEventListener("click", (event) => {
      event.stopPropagation();
    });
    const add = card.querySelector("[data-add-gear]");
    if (add) {
      add.addEventListener("click", (event) => {
        event.stopPropagation();
        addRecommendedMethodPath(skill);
      });
    }
    card.querySelectorAll("[data-add-item]").forEach((chip) => {
      chip.addEventListener("click", (event) => {
        event.stopPropagation();
        addObtain(chip.dataset.addItem, true, skillGearWhy(skill.name, method.method));
      });
    });
    if (open) {
      bindSkillMethodSearch(card, skill, method);
      bindSkillLevelGoal(card, skill);
      if (skill.id === "hitpoints") bindHitpointsMethodTip(card);
    }
    list.appendChild(card);
  });

  document.getElementById("skill-sort").addEventListener("change", (event) => {
    state.skillSort = event.target.value;
    persist();
    renderSkills();
  });
  document.getElementById("skill-dir").addEventListener("click", () => {
    state.skillDir = state.skillDir === "asc" ? "desc" : "asc";
    persist();
    renderSkills();
  });
}

function sortedSkills() {
  const skills = SKILLS.filter((skill) => !state.f2pOnly || isF2pSkill(skill.id));
  const value = (skill) => {
    const current = state.skills[skill.id];
    if (state.skillSort === "level") return current.level;
    if (state.skillSort === "time" || state.skillSort === "next") return minutesToNextLevel(current, currentMethod(skill.id));
    if (state.skillSort === "maxed") return pctToSkillGoal(current);
    return current.xp;
  };
  skills.sort((a, b) => {
    const left = value(a);
    const right = value(b);
    const delta = left === right ? 0 : left < right ? -1 : 1;
    return state.skillDir === "asc" ? delta : -delta;
  });
  return skills;
}

function xpToNext(skill) {
  if (skill.level >= MAX_LEVEL) return 0;
  const end = XP_TABLE[skill.level + 1] || XP_99;
  return Math.max(0, end - skill.xp);
}

function formatDurationMinutes(totalMinutes) {
  const minutesTotal = Math.max(0, Math.round(totalMinutes));
  if (minutesTotal < 60) return `${minutesTotal}min`;
  const hours = Math.floor(minutesTotal / 60);
  const minutes = minutesTotal % 60;
  const hourText = hours === 1 ? "1 hour" : `${hours} hours`;
  if (!minutes) return hourText;
  return hours === 1 ? `${hourText} ${minutes}m` : `${hourText} ${minutes}min`;
}

function minutesToNextLevel(skill, method) {
  const remaining = skillRemainingXp(skill);
  const rate = Number(method?.xp) || 0;
  if (remaining <= 0) return 0;
  if (rate <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(1, Math.round((remaining / rate) * 60));
}

function timeToNextLevel(skill, method) {
  const minutes = minutesToNextLevel(skill, method);
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  return formatDurationMinutes(minutes);
}

function skillNextLevelMeta(skill, method) {
  const time = timeToNextLevel(skill, method);
  if (state.goal200m && skill.level >= MAX_LEVEL) {
    return `${formatNumber(skillRemainingXp(skill))} XP to 200m${time ? ` <span class="skill-next-time">| ${time}</span>` : ""}`;
  }
  return `${formatNumber(xpToNext(skill))} XP to next level${time ? ` <span class="skill-next-time">| ${time}</span>` : ""}`;
}

function xpForNextLevel(skill) {
  if (skill.level >= MAX_LEVEL) return XP_TABLE[MAX_LEVEL] || XP_99;
  return XP_TABLE[skill.level + 1] || XP_99;
}

function skillTipText(skill, current) {
  if (state.goal200m && current.level >= MAX_LEVEL) {
    return [
      `${skill.name} XP: ${formatNumber(current.xp)}`,
      `200m: ${formatNumber(MAX_XP)}`,
      `Remaining: ${formatNumber(skillRemainingXp(current))}`,
    ].join("\n");
  }
  return [
    `${skill.name} XP: ${formatNumber(current.xp)}`,
    `Next level: ${formatNumber(xpForNextLevel(current))}`,
    `Remaining: ${formatNumber(xpToNext(current))}`,
  ].join("\n");
}

function skillGoalXp() {
  return state.goal200m ? MAX_XP : XP_99;
}

function skillGoalLabel() {
  return state.goal200m ? "200m" : "99";
}

function skillRemainingXp(skill) {
  if (state.goal200m && skill.level >= MAX_LEVEL) return Math.max(0, MAX_XP - skill.xp);
  return xpToNext(skill);
}

function pctToSkillGoal(skill) {
  return clamp((skill.xp / skillGoalXp()) * 100, 0, 100);
}

function pctTo99(skill) {
  return pctToSkillGoal(skill);
}

function formatPct(value) {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function renderMoney() {
  hideSkillTip();
  if (syncBankedGpGoalFloor()) persist();
  const methods = rankedMoney();
  const bankedAbbrev = osrsCoinAbbrev(state.bankedGp);
  ui.views.money.innerHTML = `
    <div class="stack">
      <div class="toolbar">
        <h2>GP/hr</h2>
        <div class="price-refresh">
          <button type="button" class="btn" id="refresh-prices">${loadingPrices ? "Refreshing..." : "Refresh prices"}</button>
          <p class="muted price-source"><a href="https://prices.runescape.wiki/osrs/" target="_blank" rel="noreferrer">Live GE prices pulled from OSRS Wiki</a></p>
        </div>
      </div>
      <div class="card stack banked-card">
        <div class="banked-title-row">
          <label for="banked-gp">How much GP do you have banked?</label>
          <button type="button" class="gphr-ask-link" id="gphr-ask">How much GP/hr do you want?</button>
        </div>
        <div class="banked-row">
          <input id="banked-gp" type="text" inputmode="text" autocomplete="off" value="${state.bankedGp ? formatGroupedGp(state.bankedGp) : ""}" placeholder="0" />
          <div class="banked-osrs" id="banked-osrs">
            ${itemImg("Coins")}
            <span class="banked-abbrev ${bankedAbbrev.tone}">${escapeHtml(bankedAbbrev.text)}</span>
          </div>
        </div>
        <p class="hint">Hourly rates scale down when a method needs more upfront capital than you have.</p>
        ${
          state.moneyGpHrAsk
            ? `<div class="gphr-ask">
          <label id="gphr-range-label" for="gphr-range">How much GP/hr do you want?</label>
          ${moneyGpHrRangeHtml()}
        </div>`
            : ""
        }
        <button type="button" class="gphr-ask-link banked-goal-toggle" id="banked-goal-toggle">Banked GP goal</button>
        ${
          state.moneyBankedGoalOpen
            ? `<div class="banked-goal">
          <label for="banked-gp-goal">Banked GP goal</label>
          <div class="banked-row">
            <input id="banked-gp-goal" type="text" inputmode="text" autocomplete="off" value="${state.bankedGpGoal ? formatGroupedGp(state.bankedGpGoal) : ""}" placeholder="${state.bankedGp ? formatGroupedGp(state.bankedGp) : "0"}" />
            ${bankedCoinSummaryHtml("banked-goal-osrs", state.bankedGpGoal)}
          </div>
          <div class="banked-goal-togo">
            <span>To go</span>
            ${bankedCoinSummaryHtml("banked-goal-togo", bankedGpToGo())}
          </div>
        </div>`
            : ""
        }
      </div>
      <div class="card stack money-search-card">
        <button type="button" class="gphr-ask-link money-search-toggle" id="money-search-toggle">Search money making methods</button>
        ${
          state.moneySearchOpen
            ? `<input id="money-search" type="search" placeholder="Search money making methods" aria-label="Search money making methods" autocomplete="off" value="${escapeHtml(moneySearchQuery)}" />
        <p class="muted source-note">Methods pulled from the OSRS Wiki Money making guide</p>
        <div class="search-results" id="money-search-results"></div>`
            : ""
        }
      </div>
      <label class="toggle"><input type="checkbox" id="ironman-mode" ${state.ironmanMode ? "checked" : ""} /> Ironman</label>
      <div class="money-filter-row">
        <label class="toggle"><input type="checkbox" id="only-usable" ${state.onlyUsableMoney ? "checked" : ""} /> only methods you meet the requirements for</label>
        ${f2pToggleHtml("money-f2p")}
      </div>
      <p class="muted" id="money-method-count">${moneyMethodCountText(methods)}</p>
      <p class="muted source-note"><a href="https://oldschool.runescape.wiki/w/Money_making_guide" target="_blank" rel="noreferrer">Suggested methods pulled from the OSRS Wiki Money making guide</a></p>
      <div class="money-list-toolbar">
        ${moneyCategoryFilterHtml()}
        <button type="button" class="money-kph-reset" id="money-kph-reset" ${moneyKphChanged() ? "" : "disabled"}>Reset</button>
      </div>
      <div class="stack" id="money-list"></div>
    </div>
  `;

  paintMoneyList(document.getElementById("money-list"), methods);

  document.getElementById("refresh-prices").addEventListener("click", () => loadPrices());
  document.getElementById("ironman-mode").addEventListener("change", (event) => {
    state.ironmanMode = event.target.checked;
    persist();
    renderMoney();
  });
  document.getElementById("only-usable").addEventListener("change", (event) => {
    state.onlyUsableMoney = event.target.checked;
    persist();
    renderMoney();
  });
  bindF2pToggle("money-f2p");
  document.getElementById("gphr-ask").addEventListener("click", () => {
    state.moneyGpHrAsk = !state.moneyGpHrAsk;
    moneyGpHrRangeOpen = false;
    if (!state.moneyGpHrAsk) clearMoneyGpHrRange();
    persist();
    renderMoney();
  });
  document.getElementById("banked-goal-toggle").addEventListener("click", () => {
    state.moneyBankedGoalOpen = !state.moneyBankedGoalOpen;
    if (state.moneyBankedGoalOpen) syncBankedGpGoalFloor();
    persist();
    renderMoney();
    if (state.moneyBankedGoalOpen) document.getElementById("banked-gp-goal")?.focus();
  });
  const bankedGoalInput = document.getElementById("banked-gp-goal");
  if (bankedGoalInput) {
    const commitBankedGpGoal = () => {
      const parsed = readBankedGp(bankedGoalInput.value);
      if (!parsed.ok) {
        bankedGoalInput.value = state.bankedGpGoal ? formatGroupedGp(state.bankedGpGoal) : "";
        paintCoinAbbrev("banked-goal-osrs", state.bankedGpGoal);
        paintCoinAbbrev("banked-goal-togo", bankedGpToGo());
        return;
      }
      const next = clampBankedGpGoal(parsed.amount);
      const raised = next > parsed.amount;
      state.bankedGpGoal = next;
      persist();
      renderMoney();
      if (raised) flash("Banked GP goal cannot be below banked GP.");
    };
    bankedGoalInput.addEventListener("input", () => {
      const parsed = readBankedGp(bankedGoalInput.value);
      if (!parsed.ok) return;
      paintCoinAbbrev("banked-goal-osrs", parsed.amount);
      paintCoinAbbrev("banked-goal-togo", Math.max(0, parsed.amount - (state.bankedGp || 0)));
    });
    bankedGoalInput.addEventListener("change", commitBankedGpGoal);
    bankedGoalInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      commitBankedGpGoal();
    });
  }
  document.getElementById("money-search-toggle").addEventListener("click", () => {
    state.moneySearchOpen = !state.moneySearchOpen;
    if (!state.moneySearchOpen) moneySearchQuery = "";
    persist();
    renderMoney();
    if (state.moneySearchOpen) document.getElementById("money-search")?.focus();
  });
  bindMoneyGpHrRange();
  bindBankedGpField("banked-gp", "banked-osrs", renderMoney);
  const search = document.getElementById("money-search");
  if (search) {
    search.addEventListener("input", () => {
      moneySearchQuery = search.value;
      renderMoneySearch(search.value);
    });
    if (moneySearchQuery) renderMoneySearch(moneySearchQuery);
  }
  bindMoneyCategoryFilter();
  bindMoneyKphReset();
}

function moneyKphChanged() {
  return Object.keys(state.moneyKph || {}).length > 0;
}

function syncMoneyKphReset() {
  const button = document.getElementById("money-kph-reset");
  if (button) button.disabled = !moneyKphChanged();
}

function bindMoneyKphReset() {
  const button = document.getElementById("money-kph-reset");
  if (!button) return;
  button.addEventListener("click", () => {
    if (!moneyKphChanged()) return;
    state.moneyKph = {};
    persist();
    renderMoney();
  });
}

function renderMoneySearch(query) {
  const box = document.getElementById("money-search-results");
  if (!box) return;
  const needle = String(query || "").trim().toLowerCase();
  if (needle.length < 2) {
    box.innerHTML = "";
    return;
  }
  const hits = data.money
    .filter((method) => state.ironmanMode || !isIronmanMethod(method))
    .filter((method) => !state.f2pOnly || !method.members)
    .filter((method) => {
      const title = moneyTitle(method).toLowerCase();
      const rawTitle = String(method.title || "").toLowerCase();
      const activity = String(method.activity || "").toLowerCase();
      return title.includes(needle) || rawTitle.includes(needle) || activity.includes(needle);
    })
    .slice(0, 8);
  if (!hits.length) {
    box.innerHTML = `<p class="empty">No matching money making methods.</p>`;
    return;
  }
  box.innerHTML = hits
    .map(
      (method) => `
      <button type="button" class="ghost search-hit" data-money-id="${escapeHtml(method.id)}">
        <span>${escapeHtml(moneyTitle(method))}</span>
        <span>Add</span>
      </button>`
    )
    .join("");
  box.querySelectorAll("[data-money-id]").forEach((button) => {
    button.addEventListener("click", () => addMoneyMethod(button.dataset.moneyId));
  });
}

function addMoneyMethod(methodId) {
  const method = data.money.find((entry) => entry.id === methodId);
  if (!method) return;
  const id = `money-${method.id}`;
  if (state.playLog.some((item) => item.id === id)) {
    flash(`${moneyTitle(method)} is already on the Play Log.`);
    return;
  }
  insertObtainOrCustom({
    id,
    type: "money",
    title: moneyTitle(method),
    moneyId: method.id,
    wiki: method.page || method.title,
    why: "Money making method added from the GP/hr tab.",
    skills: method.skills || [],
    quests: (method.quests || []).map((name) => findQuest(name)?.name || name),
  });
  refreshDerived();
  persist();
  render();
  flash(`Added ${moneyTitle(method)} to the Play Log.`);
}

function moneyCard(method) {
  const card = document.createElement("article");
  card.className = "money-card";
  card.dataset.moneyId = method.id;
  card.innerHTML = moneyCardHtml(method);
  return card;
}

function moneyCardHtml(method) {
  return `
    <div class="money-head">
      ${itemImg(method.outputs[0]?.name || method.inputs[0]?.name || "Coins")}
      <div>
        <div class="money-title"><a href="${method.wiki}" target="_blank" rel="noreferrer">${escapeHtml(moneyTitle(method))}</a></div>
        <div class="meta money-meta">${moneyMetaHtml(method)}</div>
      </div>
      ${moneyProfitHtml(method)}
    </div>
    ${moneyMethodDetailsHtml(method)}
  `;
}

function moneyPlayCard(card, item, clearing) {
  const source = data.money.find((entry) => entry.id === item.moneyId);
  if (!source) return null;
  const method = evaluateMethod(source);
  card.classList.add("money-log");
  card.dataset.moneyId = source.id;
  card.innerHTML = `
    <div class="money-head">
      ${iconFor(item)}
      <div>
        <div class="log-title">${titleHtml(item)}</div>
        <div class="meta money-meta">${moneyMetaHtml(method)}</div>
      </div>
      ${moneyProfitHtml(method)}
      <input class="check" type="checkbox" ${clearing ? "checked" : ""} aria-label="Mark complete" />
    </div>
    ${moneyMethodDetailsHtml(method)}
    <div class="row">
      <button type="button" class="ghost drag-handle" data-drag="1" aria-label="Move to reorder">Move</button>
      <button type="button" class="ghost" data-remove="1">Remove</button>
    </div>
  `;
  card.querySelector(".check").addEventListener("change", (event) => setComplete(item, event.target.checked));
  if (clearing) {
    card.querySelectorAll("input, button").forEach((node) => {
      node.disabled = true;
    });
  }
  card.querySelector("[data-remove]")?.addEventListener("click", () => removeItem(item.id));
  return card;
}

function moneyProfitHtml(method) {
  return `
    <div class="profit-block">
      <div class="profit-row">
        <div class="profit">${formatGp(method.adjusted)}</div>
        <button type="button" class="profit-help" aria-label="How profit is calculated">?</button>
      </div>
      <div class="meta">GP/hr</div>
    </div>
  `;
}

function moneyMethodDetailsHtml(method) {
  const banked = state.bankedGp > 0 ? state.bankedGp : 0;
  const scaled = banked > 0 && method.capital > banked;
  return `
    <div class="progress-line money-rate-line">${moneyRateLineHtml(method, banked, scaled)}</div>
    <div class="money-goal-time-slot">${moneyGoalTimeHtml(method)}</div>
    <div class="money-capital-slot">${moneyCapitalHtml(method)}</div>
    <div class="money-limit-slot">${moneyLimitHtml(method)}</div>
    ${
      method.wikiKph || method.kph
        ? `<label class="money-kph">
            <input class="money-kph-input" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(method.kphText || "Actions per hour")}" value="${escapeHtml(formatKphInput(method.kph))}" />
            <span>${escapeHtml(method.kphText || "actions per hour")}</span>
          </label>`
        : ""
    }
    <div class="pills">${statusPillsHtml(requirementStatus(moneyMethodRequirements(method)))}</div>
  `;
}

function moneyMetaHtml(method) {
  return `${escapeHtml(method.intensity || "Unknown")} intensity · ${method.members ? "Members" : "Free-to-play"}${moneyCategory(method) ? ` · ${escapeHtml(moneyCategory(method))}` : ""}${
    method.limitLimited ? ` · <span class="ge-limit">GE buy limit</span>` : ""
  }${
    method.volumeLimited ? ` · <span class="low-volume">Low volume</span>` : ""
  }`;
}

function moneyRateLineHtml(method, banked, scaled) {
  if (scaled) {
    return `<span class="capital-line">Est. profit with ${itemImg("Coins")} ${escapeHtml(osrsCoinAbbrev(banked).text)} GP banked. Full rate is <span class="full-rate">${escapeHtml(formatGp(method.profit))}</span> GP/hr</span>`;
  }
  if (method.limitLimited || method.volumeLimited) {
    return `Est. profit after Grand Exchange buy limits and output volume.`;
  }
  return `Est. profit at the full hourly rate.`;
}

function moneyCapitalHtml(method) {
  return method.capital
    ? `<div class="progress-line"><span class="capital-line">Upfront capital required: ${itemImg("Coins")} ${escapeHtml(formatGp(method.capital))} GP</span></div>`
    : "";
}

function moneyLimitHtml(method) {
  const lines = [];
  for (const note of method.limitNotes || []) {
    lines.push(
      `<div class="progress-line ge-limit-line">GE buy limit: ${escapeHtml(note.name)} can be traded ${escapeHtml(formatCount(note.limit))} every 4 hours, about ${escapeHtml(formatCount(note.limit / 4))} per hour. This rate needs ${escapeHtml(formatCount(note.hourly))} per hour.</div>`
    );
  }
  for (const note of method.volumeNotes || []) {
    lines.push(
      `<div class="progress-line ge-limit-line">Output volume: ${escapeHtml(note.name)} usually trades ${escapeHtml(formatCount(note.hourlyVolume))} per hour. This rate makes ${escapeHtml(formatCount(note.hourly))} per hour.</div>`
    );
  }
  return lines.join("");
}

function formatCount(value) {
  const amount = Number(value) || 0;
  if (Math.abs(amount - Math.round(amount)) < 0.05) return formatNumber(Math.round(amount));
  return amount.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function minBankedGpGoal() {
  return Math.max(0, Number(state.bankedGp) || 0);
}

function clampBankedGpGoal(amount) {
  const min = minBankedGpGoal();
  const value = Math.max(0, Number(amount) || 0);
  if (value <= 0 && min <= 0) return 0;
  return Math.max(value, min);
}

function syncBankedGpGoalFloor() {
  if (!state.moneyBankedGoalOpen && !(state.bankedGpGoal > 0)) return false;
  const next = clampBankedGpGoal(state.bankedGpGoal);
  if (next === state.bankedGpGoal) return false;
  state.bankedGpGoal = next;
  return true;
}

function bankedGpToGo() {
  if (!(state.bankedGpGoal > 0)) return 0;
  return Math.max(0, state.bankedGpGoal - (state.bankedGp || 0));
}

function bankedCoinSummaryHtml(id, amount) {
  const abbrev = osrsCoinAbbrev(amount);
  return `<div class="banked-osrs" id="${id}">${itemImg("Coins")}<span class="banked-abbrev ${abbrev.tone}">${escapeHtml(abbrev.text)}</span></div>`;
}

function moneyGoalTimeHtml(method) {
  if (!state.moneyBankedGoalOpen || !(state.bankedGpGoal > 0)) return "";
  const remaining = bankedGpToGo();
  if (remaining <= 0) return `<div class="progress-line money-goal-time">Goal GP reached.</div>`;
  const rate = Number(method.adjusted) || 0;
  if (rate <= 0) return `<div class="progress-line money-goal-time">Time until goal GP: no profit at this rate</div>`;
  return `<div class="progress-line money-goal-time">Time until goal GP: ${escapeHtml(formatDurationMinutes((remaining / rate) * 60))}</div>`;
}

function formatKphInput(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return Number.isInteger(amount) ? String(amount) : String(amount);
}

function parseKphInput(value) {
  const text = String(value || "").trim().replace(/,/g, "");
  if (!text) return null;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

function bindMoneyKphInputs(root = document) {
  root.querySelectorAll(".money-kph-input").forEach((input) => {
    input.addEventListener("input", () => {
      const card = input.closest(".money-card, .money-log");
      const methodId = card?.dataset.moneyId;
      if (!methodId) return;
      const parsed = parseKphInput(input.value);
      if (parsed == null) return;
      const source = data.money.find((method) => method.id === methodId);
      if (!source) return;
      if (parsed === Number(source.kph)) delete state.moneyKph[methodId];
      else state.moneyKph[methodId] = parsed;
      syncMoneyKphReset();
      refreshMoneyCard(card, evaluateMethod(source));
    });
    input.addEventListener("change", () => {
      const card = input.closest(".money-card, .money-log");
      const methodId = card?.dataset.moneyId;
      const source = data.money.find((method) => method.id === methodId);
      if (!source) return;
      const parsed = parseKphInput(input.value);
      if (parsed == null || parsed === Number(source.kph)) delete state.moneyKph[methodId];
      else state.moneyKph[methodId] = parsed;
      persist();
      if (card?.classList.contains("money-log")) {
        renderPlay();
        return;
      }
      const previousIndex = [...document.querySelectorAll(".money-card")].findIndex((entry) => entry.dataset.moneyId === methodId);
      renderMoney();
      revealMovedMoneyCard(methodId, previousIndex);
    });
  });
}

function revealMovedMoneyCard(methodId, previousIndex) {
  window.requestAnimationFrame(() => {
    const cards = [...document.querySelectorAll(".money-card")];
    const card = cards.find((entry) => entry.dataset.moneyId === methodId);
    if (!card) {
      flash("That method no longer matches the current GP/hr filters.");
      return;
    }
    const nextIndex = cards.indexOf(card);
    if (nextIndex === previousIndex) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.remove("is-target");
    void card.offsetWidth;
    card.classList.add("is-target");
    window.setTimeout(() => card.classList.remove("is-target"), 1500);
  });
}

function refreshMoneyCard(card, method) {
  const banked = state.bankedGp > 0 ? state.bankedGp : 0;
  const scaled = banked > 0 && method.capital > banked;
  const profit = card.querySelector(".profit");
  const meta = card.querySelector(".money-meta");
  const rate = card.querySelector(".money-rate-line");
  const goalTime = card.querySelector(".money-goal-time-slot");
  const capital = card.querySelector(".money-capital-slot");
  const limits = card.querySelector(".money-limit-slot");
  if (profit) profit.textContent = formatGp(method.adjusted);
  if (meta) meta.innerHTML = moneyMetaHtml(method);
  if (rate) rate.innerHTML = moneyRateLineHtml(method, banked, scaled);
  if (goalTime) goalTime.innerHTML = moneyGoalTimeHtml(method);
  if (capital) capital.innerHTML = moneyCapitalHtml(method);
  if (limits) limits.innerHTML = moneyLimitHtml(method);
}

function bindAccountSkillTips() {
  hideSkillTip();
  document.querySelectorAll(".account-skills .account-skill").forEach((tile) => {
    tile.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      showSkillTip(tile);
    });
    tile.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch") return;
      hideSkillTip();
    });
    tile.addEventListener("focus", () => showSkillTip(tile));
    tile.addEventListener("blur", hideSkillTip);
    tile.addEventListener("click", () => jumpToSkill(tile.dataset.skill));
    tile.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      jumpToSkill(tile.dataset.skill);
    });
  });
}

function jumpToSkill(skillId) {
  if (!SKILLS.some((skill) => skill.id === skillId)) return;
  hideSkillTip();
  state.tab = "skills";
  state.expandedSkill = skillId;
  persist();
  render();
  window.requestAnimationFrame(() => {
    const card = document.querySelector(`#view-skills .skill-card[data-skill="${CSS.escape(skillId)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.remove("is-target");
    void card.offsetWidth;
    card.classList.add("is-target");
    window.setTimeout(() => card.classList.remove("is-target"), 1500);
  });
}

function hideMoneyCategoryOnOutside(event) {
  if (!moneyCategoryOpen) return;
  if (event.target.closest(".money-category-filter")) return;
  moneyCategoryOpen = false;
  if (state.tab === "money") renderMoney();
}

function hideMoneyGpHrRangeOnOutside(event) {
  if (!moneyGpHrRangeOpen) return;
  if (event.target.closest(".gphr-range")) return;
  moneyGpHrRangeOpen = false;
  if (state.tab === "money") renderMoney();
}

function moneyGpHrRangeLabel() {
  return MONEY_GP_HR_RANGES.find((range) => range.id === state.moneyGpHrRange)?.label || "Choose a range";
}

function moneyGpHrRangeHtml() {
  const choices = [{ id: "", label: "Choose a range" }, ...MONEY_GP_HR_RANGES];
  return `
    <div class="gphr-range">
      <button type="button" class="gphr-range-toggle" id="gphr-range" aria-labelledby="gphr-range-label" aria-haspopup="listbox" aria-expanded="${moneyGpHrRangeOpen ? "true" : "false"}">
        <span>${escapeHtml(moneyGpHrRangeLabel())}</span>
      </button>
      ${
        moneyGpHrRangeOpen
          ? `<div class="gphr-range-menu" id="gphr-range-menu" role="listbox" aria-labelledby="gphr-range-label">
        ${choices
          .map((range) => {
            const selected = state.moneyGpHrRange === range.id;
            return `<button type="button" class="gphr-range-option${selected ? " is-selected" : ""}" role="option" data-range="${escapeHtml(range.id)}" aria-selected="${selected ? "true" : "false"}">${escapeHtml(range.label)}</button>`;
          })
          .join("")}
      </div>`
          : ""
      }
    </div>
  `;
}

function bindMoneyGpHrRange() {
  const toggle = document.getElementById("gphr-range");
  if (!toggle) return;
  toggle.addEventListener("click", () => {
    moneyGpHrRangeOpen = !moneyGpHrRangeOpen;
    moneyCategoryOpen = false;
    renderMoney();
    if (moneyGpHrRangeOpen) document.querySelector(".gphr-range-option.is-selected")?.focus();
  });
  toggle.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !moneyGpHrRangeOpen) return;
    event.preventDefault();
    moneyGpHrRangeOpen = false;
    renderMoney();
    document.getElementById("gphr-range")?.focus();
  });
  document.querySelectorAll(".gphr-range-option").forEach((button) => {
    button.addEventListener("click", () => setMoneyGpHrRange(button.dataset.range || ""));
    button.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      moneyGpHrRangeOpen = false;
      renderMoney();
      document.getElementById("gphr-range")?.focus();
    });
  });
}

function setMoneyGpHrRange(next) {
  const value = MONEY_GP_HR_RANGES.some((range) => range.id === next) ? next : "";
  if (value) {
    if (!state.moneyGpHrRange) state.moneyOnlyUsableBeforeRange = state.onlyUsableMoney;
    state.onlyUsableMoney = false;
  } else {
    clearMoneyGpHrRange();
  }
  state.moneyGpHrRange = value;
  moneyGpHrRangeOpen = false;
  persist();
  renderMoney();
}

function clearMoneyGpHrRange() {
  if (state.moneyGpHrRange && typeof state.moneyOnlyUsableBeforeRange === "boolean") {
    state.onlyUsableMoney = state.moneyOnlyUsableBeforeRange;
  }
  state.moneyGpHrRange = "";
  state.moneyOnlyUsableBeforeRange = null;
}

function hideSkillTipOnOutside(event) {
  if (
    event.target.closest(".profit-help") ||
    event.target.closest("#skill-tip") ||
    event.target.closest(".account-skills .account-skill")
  ) return;
  if (!moneyTipPinned && event.pointerType !== "touch") return;
  hideSkillTip();
}

function showSkillTip(tile) {
  const skill = SKILLS.find((item) => item.id === tile.dataset.skill);
  const current = skill && state.skills[skill.id];
  if (!skill || !current) return;
  ui.skillTip.textContent = skillTipText(skill, current);
  ui.skillTip.dataset.skill = skill.id;
  ui.skillTip.classList.remove("hidden");
  positionSkillTip(tile);
}

function positionSkillTip(tile) {
  const tileBox = tile.getBoundingClientRect();
  const tipBox = ui.skillTip.getBoundingClientRect();
  const margin = 8;
  let left = tileBox.left + tileBox.width / 2 - tipBox.width / 2;
  let top = tileBox.top - tipBox.height - 8;
  if (top < margin) top = tileBox.bottom + 8;
  left = clamp(left, margin, window.innerWidth - tipBox.width - margin);
  top = clamp(top, margin, window.innerHeight - tipBox.height - margin);
  ui.skillTip.style.left = `${Math.round(left)}px`;
  ui.skillTip.style.top = `${Math.round(top)}px`;
}

function hideSkillTip() {
  if (!ui.skillTip) return;
  cancelMoneyTipHide();
  moneyTipPinned = false;
  moneyTipAnchor = null;
  ui.skillTip.classList.add("hidden");
  ui.skillTip.classList.remove("is-wrap", "is-interactive");
  ui.skillTip.textContent = "";
  delete ui.skillTip.dataset.skill;
}

function hidePinnedMoneyTip() {
  if (moneyTipPinned) hideSkillTip();
}

function cancelMoneyTipHide() {
  if (!moneyTipHideTimer) return;
  window.clearTimeout(moneyTipHideTimer);
  moneyTipHideTimer = 0;
}

function scheduleMoneyTipHide() {
  cancelMoneyTipHide();
  moneyTipHideTimer = window.setTimeout(() => {
    moneyTipHideTimer = 0;
    if (moneyTipPinned) hideSkillTip();
  }, 180);
}

function moneyTipStayTarget(node) {
  if (!(node instanceof Element)) return false;
  if (ui.skillTip.contains(node)) return true;
  const block = moneyTipAnchor?.closest(".profit-block");
  if (!block) return false;
  if (block.contains(node)) return true;
  return Boolean(node.closest(".profit") && node.closest(".profit-block") === block);
}

function onMoneyTipPointerMove(event) {
  if (!moneyTipPinned || event.pointerType === "touch") return;
  if (moneyTipStayTarget(event.target)) {
    cancelMoneyTipHide();
    return;
  }
  scheduleMoneyTipHide();
}

function showMoneyProfitTip(button, pinned) {
  moneyTipAnchor = button;
  ui.skillTip.innerHTML = MONEY_PROFIT_TIP;
  ui.skillTip.classList.add("is-wrap");
  ui.skillTip.classList.toggle("is-interactive", pinned);
  ui.skillTip.classList.remove("hidden");
  positionSkillTip(button);
}

function bindMoneyTipButton(button, showTip) {
  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    if (moneyTipPinned) return;
    showTip(button, false);
  });
  button.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return;
    if (moneyTipPinned) {
      scheduleMoneyTipHide();
      return;
    }
    hideSkillTip();
  });
  button.addEventListener("focus", () => {
    if (!moneyTipPinned) showTip(button, false);
  });
  button.addEventListener("blur", () => {
    if (!moneyTipPinned) hideSkillTip();
  });
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (moneyTipPinned && moneyTipAnchor === button && !ui.skillTip.classList.contains("hidden")) {
      hideSkillTip();
      return;
    }
    moneyTipPinned = true;
    showTip(button, true);
  });
}

function bindMoneyProfitTips(root = document) {
  root.querySelectorAll(".profit-help").forEach((button) => bindMoneyTipButton(button, showMoneyProfitTip));
  root.querySelectorAll(".profit-block").forEach((block) => {
    block.addEventListener("pointerenter", () => {
      if (moneyTipPinned && moneyTipAnchor && block.contains(moneyTipAnchor)) cancelMoneyTipHide();
    });
    block.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch" || !moneyTipPinned) return;
      if (!moneyTipAnchor || !block.contains(moneyTipAnchor)) return;
      scheduleMoneyTipHide();
    });
  });
}

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function formatGroupedGp(value) {
  const digits = digitsOnly(value);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function readBankedGp(value) {
  const raw = String(value || "").trim();
  if (!raw) return { ok: true, amount: 0 };
  const cleaned = raw.replace(/,/g, "").replace(/\s+/g, "").toLowerCase();
  const match = cleaned.match(/^(\d+(?:\.\d+)?|\.\d+)([kmb])?$/);
  if (!match) return { ok: false, amount: 0 };
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return { ok: false, amount: 0 };
  const suffix = match[2];
  if (!suffix && match[1].includes(".")) return { ok: false, amount: 0 };
  const multiplier = suffix === "k" ? 1_000 : suffix === "m" ? 1_000_000 : suffix === "b" ? 1_000_000_000 : 1;
  const amount = Math.round(base * multiplier);
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, amount: 0 };
  return { ok: true, amount };
}

function osrsCoinAbbrev(value) {
  const amount = Math.max(0, Math.floor(Number(value) || 0));
  if (amount >= 10_000_000) return { text: `${Math.floor(amount / 1_000_000)}M`, tone: "is-green" };
  if (amount >= 100_000) return { text: `${Math.floor(amount / 1_000)}K`, tone: "is-white" };
  return { text: String(amount), tone: "is-yellow" };
}

function gePriceHtml(name) {
  const trade = itemTradeStatus(name);
  if (trade) return `<span class="ge-price is-trade-status">${escapeHtml(trade)}</span>`;
  const price = priceOf(name);
  const abbrev = osrsCoinAbbrev(price);
  const text = price > 0 ? abbrev.text : "—";
  const tone = price > 0 ? abbrev.tone : "is-yellow";
  return `<span class="ge-price">${itemImg("Coins")}<span class="banked-abbrev ${tone}">${escapeHtml(text)}</span></span>`;
}

function itemTradeStatus(name) {
  if (itemId(name)) return "";
  const key = String(name || "").toLowerCase();
  if (data.untradeableLookup[key]) return "Untradeable";
  if (data.nonTradeableLookup[key]) return "Non-tradeable";
  return "";
}

function paintCoinAbbrev(id, value) {
  const node = document.getElementById(id);
  if (!node) return;
  const abbrev = osrsCoinAbbrev(value);
  const label = node.querySelector(".banked-abbrev");
  if (!label) return;
  label.className = `banked-abbrev ${abbrev.tone}`;
  label.textContent = abbrev.text;
}

function paintBankedAbbrev(value) {
  paintCoinAbbrev("banked-osrs", value);
}

function bindBankedGpField(inputId, abbrevId, rerender) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const commit = () => {
    const parsed = readBankedGp(input.value);
    if (!parsed.ok) {
      input.value = state.bankedGp ? formatGroupedGp(state.bankedGp) : "";
      paintCoinAbbrev(abbrevId, state.bankedGp);
      return;
    }
    state.bankedGp = parsed.amount;
    syncBankedGpGoalFloor();
    persist();
    rerender();
  };
  input.addEventListener("input", () => {
    const parsed = readBankedGp(input.value);
    if (parsed.ok) paintCoinAbbrev(abbrevId, parsed.amount);
  });
  input.addEventListener("change", commit);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    commit();
  });
}

function renderAccount() {
  const totals = summarize();
  ui.views.account.innerHTML = `
    <div class="stack">
      <div class="toolbar">
        <h2>Account</h2>
        ${f2pToggleHtml("account-f2p")}
      </div>
      <form class="card stack" id="sync-form">
        <label for="player-name">Username</label>
        <input id="player-name" type="text" maxlength="12" value="${escapeHtml(state.player)}" placeholder="Character name" />
        <button class="btn" type="submit" id="sync-btn">Sync</button>
        <p class="muted source-note">${localApiReady ? "Data pulled from OSRS hiscores" : "Data pulled from Wise Old Man, which updates from the OSRS hiscores"}</p>
        ${
          localApiReady
            ? `<button type="button" class="text-link account-refresh" id="refresh-app">Refresh app data</button>
        <p class="muted source-note">Reloads wiki quests, diaries, and money methods. Play Log order stays.</p>`
            : `<p class="muted source-note">${escapeHtml(dataDateLabel())}. Wiki quests, diaries, and money methods update when a new version of the app is published.</p>`
        }
      </form>
      <div class="card stack banked-card account-banked">
        <label for="account-banked-gp">Banked GP</label>
        <div class="banked-row">
          <input id="account-banked-gp" type="text" inputmode="text" autocomplete="off" value="${state.bankedGp ? formatGroupedGp(state.bankedGp) : ""}" placeholder="0" />
          ${bankedCoinSummaryHtml("account-banked-osrs", state.bankedGp)}
        </div>
      </div>
      <div class="account-stats">
        <article class="skill-card account-skill account-stat"><div class="account-skill-top"><div class="account-skill-id">${imgTag("Skills_icon.png", "Total level")}<div class="meta">Total level</div></div><strong>${totals.totalLevel}</strong></div></article>
        <article class="skill-card account-skill account-stat"><div class="account-skill-top"><div class="account-skill-id">${imgTag("Quest_point_icon.png", "Quest points")}<div class="meta">Quest points</div></div><strong>${questPoints()}</strong></div></article>
        <article class="skill-card account-skill account-stat"><div class="account-skill-top"><div class="account-skill-id">${imgTag("Combat_icon.png", "Combat level")}<div class="meta">Combat level</div></div><strong>${totals.combat}</strong></div></article>
        <article class="skill-card account-skill account-stat account-stat-99s"><div class="account-skill-top"><div class="account-skill-id">${imgTag("Max_cape.png", "99s")}<div class="meta">99s</div></div><strong>${totals.maxed}<span class="stat-denom">/24</span></strong></div></article>
      </div>
      <div class="account-share">
        <article class="player-scroll">
          <div class="player-scroll-cap player-scroll-cap-top" aria-hidden="true"></div>
          <div class="player-scroll-roll" aria-hidden="true"></div>
          <div class="player-scroll-paper">
            <strong>${escapeHtml(state.player || "Not synced")}</strong>
          </div>
          <div class="player-scroll-roll" aria-hidden="true"></div>
          <div class="player-scroll-cap player-scroll-cap-bottom" aria-hidden="true"></div>
        </article>
        <div class="account-skills">
          ${SKILLS.map((skill) => {
            const current = state.skills[skill.id];
            return `<button type="button" class="skill-card account-skill" data-skill="${skill.id}" aria-label="${escapeHtml(skillTipText(skill, current).replaceAll("\n", ". "))}"><div class="account-skill-top"><div class="account-skill-id">${skillImg(skill.name)}<div class="meta">${escapeHtml(skill.name)}</div></div><strong>${current.level}</strong></div></button>`;
          }).join("")}
        </div>
      </div>
      <div class="card stack account-hiscores">
        <p class="hiscores-player">${escapeHtml(state.player || "Not synced")}</p>
        <div class="toolbar">
          <h3>Hiscores</h3>
          <div class="row">
            <label class="sort-label" for="activity-sort">Sort by
              <select id="activity-sort">
                <option value="name" ${state.activitySort === "name" ? "selected" : ""}>Alphabetical</option>
                <option value="rank" ${state.activitySort === "rank" ? "selected" : ""}>Rank</option>
                <option value="score" ${state.activitySort === "score" ? "selected" : ""}>Score</option>
              </select>
            </label>
            <button type="button" class="ghost" id="activity-dir">${state.activityDir === "asc" ? "Ascending" : "Descending"}</button>
          </div>
        </div>
        <p class="muted">Only activities this account has a hiscores score for are listed.</p>
        <div class="stack" id="activity-list"></div>
      </div>
      <div class="card stack account-backup">
        <h3>Progress backup</h3>
        <p class="muted">Progress is saved in this browser. Export a file before switching devices or clearing site data.</p>
        <div class="account-actions">
          <button type="button" class="ghost" id="export-progress">Export progress</button>
          <button type="button" class="ghost" id="import-progress">Import progress</button>
        </div>
        <input class="hidden" id="import-file" type="file" accept="application/json,.json" />
      </div>
      <div class="card stack account-about">
        <h3>About</h3>
        <p class="muted">${escapeHtml(dataDateLabel())}. Version ${APP_VERSION}.</p>
        <p class="muted">Unofficial fan app. Not affiliated with Jagex. Game data and prices come from the OSRS Wiki. Hiscores come from Jagex, with Wise Old Man used when a public page cannot reach the hiscores directly.</p>
        <button type="button" class="text-link account-refresh" id="open-feedback">Feedback</button>
      </div>
    </div>
  `;

  const list = document.getElementById("activity-list");
  const activities = sortedActivities();
  if (!state.player) {
    list.innerHTML = `<div class="empty">Sync a character to load hiscores activities.</div>`;
  } else if (!activities.length) {
    list.innerHTML = `<div class="empty">No hiscores activities yet for this account. Sync again if this looks empty.</div>`;
  } else {
    activities.forEach((activity) => {
      const row = document.createElement("article");
      row.className = "activity-row";
      row.innerHTML = `
        ${hiscoreIcon(activity.name)}
        <div>
          <div>${escapeHtml(activity.name)}</div>
          <div class="meta">Rank ${activity.rank > 0 ? formatNumber(activity.rank) : "Unranked"} · Score ${formatNumber(activity.score)}</div>
        </div>
      `;
      list.appendChild(row);
    });
  }

  bindAccountSkillTips();
  bindF2pToggle("account-f2p");
  bindBankedGpField("account-banked-gp", "account-banked-osrs", renderAccount);
  document.getElementById("sync-form").addEventListener("submit", onSync);
  document.getElementById("refresh-app")?.addEventListener("click", refreshAppData);
  document.getElementById("export-progress").addEventListener("click", exportProgress);
  document.getElementById("import-progress").addEventListener("click", () => document.getElementById("import-file").click());
  document.getElementById("import-file").addEventListener("change", importProgress);
  document.getElementById("open-feedback").addEventListener("click", openFeedback);
  document.getElementById("activity-sort").addEventListener("change", (event) => {
    state.activitySort = event.target.value;
    persist();
    renderAccount();
  });
  document.getElementById("activity-dir").addEventListener("click", () => {
    state.activityDir = state.activityDir === "asc" ? "desc" : "asc";
    persist();
    renderAccount();
  });

  if (state.player && !state.activities.length) refreshActivities();
}

function sortedActivities() {
  const activities = (state.activities || []).filter((activity) => activity.score > 0 || activity.rank > 0);
  const dir = state.activityDir === "asc" ? 1 : -1;
  activities.sort((a, b) => {
    if (state.activitySort === "rank") {
      const rankA = a.rank > 0 ? a.rank : Number.POSITIVE_INFINITY;
      const rankB = b.rank > 0 ? b.rank : Number.POSITIVE_INFINITY;
      return (rankA - rankB) * dir || a.name.localeCompare(b.name);
    }
    if (state.activitySort === "score") return (a.score - b.score) * dir || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name) * dir;
  });
  return activities;
}

async function refreshActivities() {
  if (!state.player || refreshActivities.busy) return;
  refreshActivities.busy = true;
  try {
    const payload = await fetchHiscores(state.player);
    state.activities = normalizeActivities(payload);
    persist();
    if (state.tab === "account") renderAccount();
    if (state.tab === "quests") renderGoals();
  } catch {
    // Keep the rest of the account view usable if activities cannot refresh.
  } finally {
    refreshActivities.busy = false;
  }
}

function normalizeActivities(payload) {
  const rows = Array.isArray(payload?.activities)
    ? payload.activities
    : Object.entries(payload?.latestSnapshot?.data?.bosses || payload?.latestSnapshot?.data?.activities || {}).map(([name, entry]) => ({
        name,
        rank: entry?.rank,
        score: entry?.kills ?? entry?.score,
      }));
  return rows
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      rank: Number(entry.rank) || -1,
      score: Number(entry.score) || -1,
    }))
    .filter((entry) => entry.name);
}

function hiscoreIcon(name) {
  const key = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  const src = `https://www.runescape.com/img/rsp777/game_icon_${key}.png`;
  const fallback = "https://www.runescape.com/img/rsp777/minigame_icon_hs_thumb.png";
  return `<img class="icon" src="${src}" alt="${escapeHtml(name)}" onerror="if(!this.dataset.fallback){this.dataset.fallback='1';this.src='${fallback}'}else{this.replaceWith(Object.assign(document.createElement('span'),{className:'placeholder',textContent:'·'}))}" />`;
}

async function onSync(event) {
  event.preventDefault();
  const player = document.getElementById("player-name").value.trim();
  if (!player) {
    setBanner("Enter a character name.");
    return;
  }
  const button = document.getElementById("sync-btn");
  button.disabled = true;
  setBanner("Syncing live hiscores...");
  try {
    const payload = await fetchHiscores(player);
    applyHiscores(payload, player);
    refreshDerived();
    persist();
    render();
    setBanner(`Synced ${state.player} from live hiscores.`);
  } catch (error) {
    setBanner(error.message || "Could not sync that character.");
  } finally {
    button.disabled = false;
  }
}

async function fetchHiscores(player) {
  if (await detectLocalApi()) {
    try {
      const local = await fetch(appUrl(`api/hiscores?player=${encodeURIComponent(player)}`));
      const type = local.headers.get("content-type") || "";
      if (type.includes("application/json")) {
        const body = await local.json();
        if (local.ok) return body;
        if (local.status === 404 || local.status === 400) throw new Error(body.error || "No hiscores found for that name.");
      }
    } catch (error) {
      if (error instanceof Error && /hiscores found|character name/i.test(error.message)) throw error;
    }
  }

  try {
    if (localApiReady) {
      await fetch(appUrl(`api/wom-update?player=${encodeURIComponent(player)}`), { method: "POST" });
    } else {
      await fetch(`https://api.wiseoldman.net/v2/players/${encodeURIComponent(player)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
    }
  } catch {
    // Continue to the cached Wise Old Man profile if an update is unavailable.
  }
  const fallback = await fetch(`https://api.wiseoldman.net/v2/players/${encodeURIComponent(player)}`);
  if (fallback.status === 404) throw new Error("No hiscores found for that name.");
  if (!fallback.ok) throw new Error("Hiscores lookup failed. Try again in a moment.");
  return fallback.json();
}

function applyHiscores(payload, fallbackName) {
  const next = defaultSkills();
  if (Array.isArray(payload.skills)) {
    for (const entry of payload.skills) {
      const id = String(entry.name || "").toLowerCase();
      if (!next[id]) continue;
      next[id] = normalizeSkill(id, entry.level, entry.xp);
    }
    state.player = payload.name || fallbackName;
  } else {
    const skills = payload?.latestSnapshot?.data?.skills || {};
    for (const skill of SKILLS) {
      const entry = skills[skill.id] || (skill.id === "runecraft" ? skills.runecrafting : null);
      if (!entry) continue;
      next[skill.id] = normalizeSkill(skill.id, entry.level, entry.experience);
    }
    state.player = payload.displayName || payload.username || fallbackName;
  }
  state.skills = next;
  state.activities = normalizeActivities(payload);
  state.syncedAt = new Date().toLocaleString();
}

function mergeRouteIntoPlayLog() {
  const fresh = [];
  const seen = new Set();
  for (const step of data.routes?.members || []) {
    const item = routeToItem(step);
    if (!item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    fresh.push(item);
  }
  const byId = new Map(fresh.map((item) => [item.id, item]));
  for (const item of state.playLog) {
    const next = byId.get(item.id);
    if (!next) continue;
    item.title = next.title;
    item.why = next.why || item.why;
    item.wiki = next.wiki || item.wiki;
    item.members = next.members;
    item.qp = next.qp;
    if (next.type) item.type = next.type;
    if (next.skill) item.skill = next.skill;
    if (next.level) item.level = next.level;
  }
}

function syncRouteLogItems() {
  mergeRouteIntoPlayLog();
}

function syncMoneyLogItems() {
  for (const item of state.playLog) {
    if (item.type !== "money" || !item.moneyId) continue;
    const method = data.money.find((entry) => entry.id === item.moneyId);
    if (!method) continue;
    item.title = moneyTitle(method);
    item.wiki = method.page || method.title;
    item.skills = method.skills || [];
    item.quests = (method.quests || []).map((name) => findQuest(name)?.name || name);
  }
}

async function refreshAppData() {
  const button = document.getElementById("refresh-app");
  if (!(await detectLocalApi())) {
    setBanner("Wiki data updates when a new version of the app is published.");
    return;
  }
  if (button) button.disabled = true;
  setBanner("Refreshing wiki data...");
  try {
    const response = await fetch(appUrl("api/refresh-data"), { method: "POST", cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Wiki refresh failed.");
    await loadData();
    questLookup.clear();
    syncRouteLogItems();
    syncMoneyLogItems();
    refreshDerived();
    syncSkillGoalTiles();
    syncRecommendedMethodTasks();
    persist();
    render();
    loadPrices().catch(() => {});
    loadItemCatalogs().catch(() => {});
    if (state.player) {
      try {
        const local = await fetch(appUrl(`api/hiscores?player=${encodeURIComponent(state.player)}`));
        const hiscores = await local.json();
        if (local.ok) {
          applyHiscores(hiscores, state.player);
          refreshDerived();
          persist();
          render();
        }
      } catch {
        // Keep the previous hiscores if the lookup is briefly unavailable.
      }
    }
    refreshSkillGoalWikis().catch(() => {});
    refreshRecommendedMethodWikis().catch(() => {});
    setBanner("App data refreshed from the wiki.");
    flash("App data refreshed.");
  } catch (error) {
    setBanner(error.message || "Wiki refresh failed.");
  } finally {
    const current = document.getElementById("refresh-app");
    if (current) current.disabled = false;
  }
}

function rebuildPlayLog(resetCustom) {
  const custom = resetCustom ? [] : state.playLog.filter((item) => isManualLogItem(item));
  const route = data.routes.members;
  const seen = new Set();
  state.playLog = [];
  for (const step of route) {
    const item = routeToItem(step);
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    state.playLog.push(item);
  }
  repairPlayLogOrder();
  for (const item of custom) {
    if (!state.playLog.some((entry) => entry.id === item.id)) insertObtainOrCustom(item);
  }
  repairPlayLogOrder();
}

function routeToItem(step) {
  const quest = findQuest(step.title) || findQuest(step.wiki);
  const trainId = step.type === "train" ? `train-${step.skill}-${step.level}` : "";
  return {
    id: trainId || quest?.id || step.id,
    type: step.type,
    title: displayTitle(step),
    skill: step.skill,
    level: step.level,
    qp: step.qp || quest?.qp || 0,
    why: step.why || defaultWhy(step, quest),
    wiki: step.wiki || quest?.wiki || "",
    members: step.members,
  };
}

function displayTitle(step) {
  if (step.type === "diary" || step.type === "activity") {
    return String(step.rowId || step.title)
      .replace(/^Unlock:\s*/i, "")
      .replace("#", " ");
  }
  return step.title;
}

function routeWhyById() {
  const route = data.routes?.members;
  const why = {};
  for (const step of route || []) {
    const item = routeToItem(step);
    why[item.id] = item.why;
  }
  return why;
}

function restoreRouteWhy() {
  const why = routeWhyById();
  for (const item of state.playLog) {
    if (why[item.id] && String(item.why || "").startsWith("Required before ")) item.why = why[item.id];
  }
}

function dropObtainRequirementTrains() {
  const routeIds = routeWhyById();
  state.playLog = state.playLog.filter((item) => {
    if (item.type !== "train") return true;
    const why = String(item.why || "");
    if (why.startsWith("Required before Obtain ")) return Boolean(routeIds[item.id]);
    const match = why.match(/^Required before (.+)\.$/);
    if (!match) return true;
    const target = match[1];
    if (state.playLog.some((entry) => (entry.type === "method" || entry.type === "money") && entry.title === target)) {
      return true;
    }
    const moneyTitleMatch = data.money.some((method) => moneyTitle(method) === target);
    if (moneyTitleMatch) return Boolean(routeIds[item.id]);
    if (!target.startsWith("Train ") || !target.includes(" with ")) return true;
    return Boolean(routeIds[item.id]);
  });
}

function moveAfter(index, targetIndex) {
  const [moved] = state.playLog.splice(index, 1);
  const insertAt = targetIndex > index ? targetIndex : targetIndex + 1;
  state.playLog.splice(insertAt, 0, moved);
}

function repairPlayLogOrder() {
  let guard = 0;
  let changed = true;
  while (changed && guard < 400) {
    changed = false;
    guard += 1;
    for (let index = 0; index < state.playLog.length; index += 1) {
      const item = state.playLog[index];
      if (isComplete(item)) continue;
      const needed = requirementsForLogItem(item);
      for (const questName of needed.quests) {
        const quest = findQuest(questName);
        if (!quest || state.completed[quest.id]) continue;
        const existing = state.playLog.findIndex((entry) => entry.id === quest.id);
        if (existing === -1) continue;
        if (existing > index) {
          moveAfter(index, existing);
          changed = true;
          break;
        }
      }
      if (changed) break;
      if (!accountKnown() && item.type !== "obtain" && item.type !== "method" && item.type !== "money") continue;
      for (const req of needed.skills) {
        if (skillLevel(req.skill) >= req.level) continue;
        const earlierTrain = state.playLog
          .slice(0, index)
          .some((entry) => entry.type === "train" && entry.skill === req.skill && entry.level >= req.level && !isComplete(entry));
        if (earlierTrain) continue;
        const laterTrain = state.playLog.findIndex(
          (entry, entryIndex) =>
            entryIndex > index && entry.type === "train" && entry.skill === req.skill && entry.level >= req.level
        );
        if (laterTrain !== -1) {
          moveAfter(index, laterTrain);
          changed = true;
          break;
        }
        const id = `train-${req.skill}-${req.level}`;
        const existingTrain = state.playLog.findIndex((entry) => entry.id === id);
        if (existingTrain === -1) continue;
        if (existingTrain > index) {
          moveAfter(index, existingTrain);
          changed = true;
          break;
        }
        const train = state.playLog[existingTrain];
        if (existingTrain < index - 1 && String(train.why || "") === `Required before ${item.title}.`) {
          const blocked = state.playLog.slice(existingTrain + 1, index).some((entry) => {
            if (isComplete(entry)) return false;
            return requirementsForLogItem(entry).skills.some(
              (skillReq) =>
                skillReq.skill === train.skill &&
                skillLevel(skillReq.skill) < skillReq.level &&
                train.level >= skillReq.level
            );
          });
          if (blocked) continue;
          const [moved] = state.playLog.splice(existingTrain, 1);
          state.playLog.splice(index - 1, 0, moved);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
}

function requirementsForLogItem(item) {
  if (item.type === "quest" || item.type === "miniquest") {
    const quest = findQuest(item.title);
    return quest ? collectQuestRequirements(quest) : { skills: [], quests: [], items: [] };
  }
  if (item.type === "obtain") {
    const req = requirementsForItem(item.itemName);
    const skills = [...(req.skills || [])];
    const quests = [...(req.quests || [])];
    for (const questName of req.quests || []) {
      const quest = findQuest(questName);
      if (!quest) continue;
      const nested = collectQuestRequirements(quest);
      skills.push(...nested.skills);
      quests.push(quest.name, ...nested.quests);
    }
    return { skills: mergeSkills(skills), quests: unique(quests), items: [item.itemName] };
  }
  if (item.type === "method" || item.type === "money") {
    const skills = [...(item.skills || [])];
    const quests = [...(item.quests || [])];
    for (const questName of item.quests || []) {
      const quest = findQuest(questName);
      if (!quest) continue;
      const nested = collectQuestRequirements(quest);
      skills.push(...nested.skills);
      quests.push(quest.name, ...nested.quests);
    }
    return { skills: mergeSkills(skills), quests: unique(quests), items: [] };
  }
  return { skills: [], quests: [], items: [] };
}

function collectQuestRequirements(quest, seen = new Set()) {
  if (!quest || seen.has(quest.id)) return { skills: [], quests: [], items: [] };
  seen.add(quest.id);
  const skills = [...(quest.skills || [])];
  const quests = [];
  const items = [...(quest.items || [])];
  for (const prereqName of quest.quests || []) {
    const prereq = findQuest(prereqName);
    if (!prereq) continue;
    quests.push(prereq.name);
    const nested = collectQuestRequirements(prereq, seen);
    skills.push(...nested.skills);
    quests.push(...nested.quests);
    items.push(...nested.items);
  }
  return { skills: mergeSkills(skills), quests: unique(quests), items: unique(items) };
}

function mergeSkills(skills) {
  const best = {};
  for (const req of skills) {
    if (!req?.skill) continue;
    best[req.skill] = Math.max(best[req.skill] || 0, req.level || 1);
  }
  return Object.entries(best).map(([skill, level]) => ({ skill, level }));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function accountKnown() {
  if (state.player) return true;
  if (Object.keys(state.completed).length) return true;
  return SKILLS.some((skill) => {
    const current = state.skills[skill.id];
    return current.xp !== (skill.startXp || 0) || current.level !== (skill.startLevel || 1);
  });
}

function refreshDerived({ reposition = true } = {}) {
  syncGoalLogItems();
  for (const item of state.playLog) {
    if (item.type === "train" && trainMet(item)) state.completed[item.id] = true;
    if (item.type === "obtain" && item.itemName) {
      const req = requirementsForItem(item.itemName);
      if (req.why) item.why = req.why;
    }
  }
  restoreRouteWhy();
  dropObtainRequirementTrains();
  repairPlayLogOrder();
  if (reposition) repositionObtains();
  repairPlayLogOrder();
}

function repositionObtains() {
  const obtains = state.playLog.filter((item) => item.type === "obtain" && !item.pinned);
  if (!obtains.length) return;
  state.playLog = state.playLog.filter((item) => !(item.type === "obtain" && !item.pinned));
  for (const item of obtains) insertObtainOrCustom(item);
}

function insertObtainOrCustom(item) {
  const index = earliestIndex(item);
  state.playLog.splice(index, 0, item);
}

function earliestIndex(item) {
  const needed = requirementsForLogItem(item);
  if (itemMeets({ skills: needed.skills, quests: needed.quests, members: requirementsForItem(item.itemName).members })) {
    return firstOpenIndex();
  }
  let index = firstOpenIndex();
  const unmetSkills = needed.skills.filter((skill) => skillLevel(skill.skill) < skill.level);
  const unmetQuests = needed.quests.filter((name) => {
    const quest = findQuest(name);
    return quest ? !state.completed[quest.id] : false;
  });
  state.playLog.forEach((entry, i) => {
    if ((entry.type === "quest" || entry.type === "miniquest") && unmetQuests.includes(entry.title)) {
      index = Math.max(index, i + 1);
    }
  });
  for (const skill of unmetSkills) {
    let lastMatch = -1;
    let lastAny = -1;
    state.playLog.forEach((entry, i) => {
      if (entry.type !== "train" || entry.skill !== skill.skill) return;
      if (String(entry.why || "").startsWith("Required before Obtain ")) return;
      lastAny = i;
      if (entry.level >= skill.level) lastMatch = i;
    });
    if (lastMatch >= 0) index = Math.max(index, lastMatch + 1);
    else if (lastAny >= 0) index = Math.max(index, lastAny + 1);
  }
  return Math.min(index, state.playLog.length);
}

function firstOpenIndex() {
  const index = state.playLog.findIndex((item) => !isComplete(item));
  return index < 0 ? state.playLog.length : index;
}

function skillGearWhy(skillName, methodName) {
  return `Added for ${skillName} XP doing ${methodName}.`;
}

function addObtain(name, announce = true, addedFor = "") {
  const id = `obtain-${slug(name)}`;
  const existing = state.playLog.find((item) => item.id === id);
  if (existing) {
    if (addedFor) {
      existing.addedFor = addedFor;
      persist();
    }
    flash(`${name} is already on the Play Log.`);
    return;
  }
  const req = requirementsForItem(name);
  insertObtainOrCustom({
    id,
    type: "obtain",
    title: `Obtain ${name}`,
    itemName: name,
    why: req.why || `Placed where you can realistically obtain ${name}.`,
    addedFor: addedFor || undefined,
    wiki: name,
  });
  refreshDerived();
  persist();
  if (announce) {
    render();
    flash(`Added Obtain ${name} to the Play Log.`);
  }
}

function addCustomTask(prefill, announce = true, why = "Custom task.") {
  const title = typeof prefill === "string" ? prefill : window.prompt("What do you need to do?");
  if (!title) return;
  const id = `custom-${Date.now()}`;
  state.playLog.splice(firstOpenIndex(), 0, {
    id,
    type: "custom",
    title,
    why: typeof why === "string" && why ? why : "Custom task.",
  });
  persist();
  if (announce) {
    render();
    flash("Custom task added.");
  }
}

function rememberPlayLogSlot(itemId) {
  const index = state.playLog.findIndex((entry) => entry.id === itemId);
  const item = state.playLog[index];
  if (!item) return;
  item.restoreIndex = index;
  item.restorePrev = index > 0 ? state.playLog[index - 1].id : "";
  item.restoreNext = index < state.playLog.length - 1 ? state.playLog[index + 1].id : "";
}

function restorePlayLogSlot(itemId) {
  const current = state.playLog.findIndex((entry) => entry.id === itemId);
  if (current < 0) return;
  const item = state.playLog[current];
  const [moved] = state.playLog.splice(current, 1);
  let index = -1;
  if (item.restorePrev) {
    const prev = state.playLog.findIndex((entry) => entry.id === item.restorePrev);
    if (prev >= 0) index = prev + 1;
  }
  if (index < 0 && item.restoreNext) {
    const next = state.playLog.findIndex((entry) => entry.id === item.restoreNext);
    if (next >= 0) index = next;
  }
  if (index < 0) index = Math.min(Math.max(Number(item.restoreIndex) || 0, 0), state.playLog.length);
  state.playLog.splice(index, 0, moved);
  delete item.restoreIndex;
  delete item.restorePrev;
  delete item.restoreNext;
}

function setComplete(item, done) {
  if (done) {
    rememberPlayLogSlot(item.id);
    state.completed[item.id] = true;
  } else {
    delete state.completed[item.id];
  }
  refreshDerived({ reposition: false });
  if (!done) {
    restorePlayLogSlot(item.id);
    repairPlayLogOrder();
  }
  persist();
  if (done && state.tab === "play") {
    refreshPlayRequirementPills();
    startPlayClear(item);
    return;
  }
  render();
}

function refreshPlayRequirementPills() {
  for (const card of document.querySelectorAll("#play-list .log-card")) {
    if (card.classList.contains("is-clearing") || card.classList.contains("is-complete")) continue;
    const item = state.playLog.find((entry) => entry.id === card.dataset.id);
    if (!item || isComplete(item)) continue;
    const quest = item.type === "quest" || item.type === "miniquest" ? findQuest(item.title) : null;
    const status = playItemStatus(item);
    if (!status) continue;
    const html = statusPillsHtml(status, quest, item);
    const row = card.querySelector(".meta-row");
    if (row) {
      row.querySelectorAll(".pill").forEach((pill) => pill.remove());
      row.querySelector(".why")?.insertAdjacentHTML("afterend", html);
    }
    const pills = card.querySelector(".pills");
    if (pills) pills.innerHTML = html;
    bindQuestJump(card, quest, item);
  }
}

function playClearTone(item) {
  const quest = item.type === "quest" || item.type === "miniquest" ? findQuest(item.title) : null;
  return awardsQuestPoints(item, quest) ? "quest" : "other";
}

function startPlayClear(item) {
  const entry = state.playLog.find((row) => row.id === item.id) || item;
  const card = [...document.querySelectorAll("#play-list .log-card")].find((node) => node.dataset.id === item.id);
  if (!card || clearingPlay.has(item.id)) {
    if (!card) render();
    return;
  }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hold = reduce ? 80 : 280;
  const fade = reduce || !state.hideCompleted ? 0 : 180;
  const session = { tone: playClearTone(entry), fading: false, timer: 0 };
  clearingPlay.set(item.id, session);
  card.classList.add("is-clearing", `is-clearing-${session.tone}`);
  card.querySelectorAll("input, button").forEach((node) => {
    node.disabled = true;
  });
  session.timer = window.setTimeout(() => {
    if (fade) {
      session.fading = true;
      collapsePlayCard(card);
    }
    session.timer = window.setTimeout(() => finishPlayClear(item, card), fade);
  }, hold);
}

function collapsePlayCard(card) {
  card.style.height = `${card.getBoundingClientRect().height}px`;
  card.style.marginBottom = getComputedStyle(card).marginBottom;
  card.style.overflow = "hidden";
  card.classList.add("is-fading", "is-collapsing");
  void card.offsetHeight;
  card.style.height = "0px";
  card.style.marginBottom = "0px";
  card.style.paddingTop = "0px";
  card.style.paddingBottom = "0px";
  card.style.borderTopWidth = "0px";
  card.style.borderBottomWidth = "0px";
}

function finishPlayClear(item, card) {
  const remaining = [...document.querySelectorAll("#play-list .log-card")]
    .map((node) => node.dataset.id)
    .filter((id) => id !== item.id);
  clearingPlay.delete(item.id);
  if (state.tab !== "play") return;
  const next = visiblePlayLog().map((entry) => entry.id);
  if (!card.isConnected || remaining.join("\n") !== next.join("\n")) {
    renderPlay();
    return;
  }
  card.remove();
  syncPlayStats();
  if (!next.length) renderPlay();
}

function syncPlayStats() {
  const items = visiblePlayLog();
  const values = document.querySelectorAll("#view-play .stat strong");
  if (values[0]) values[0].textContent = String(questPoints());
  if (values[1]) values[1].textContent = String(items.filter((entry) => !isComplete(entry)).length);
}

function commitVisiblePlayOrder(movedId, visibleIds) {
  const current = visiblePlayLog().map((item) => item.id);
  if (current.join("\n") === visibleIds.join("\n")) {
    renderPlay();
    return;
  }
  const byId = new Map(state.playLog.map((item) => [item.id, item]));
  const moved = byId.get(movedId);
  if (moved) moved.pinned = true;
  const queue = visibleIds.map((id) => byId.get(id)).filter(Boolean);
  const visible = new Set(visibleIds);
  state.playLog = state.playLog.map((item) => (visible.has(item.id) ? queue.shift() : item));
  refreshDerived({ reposition: false });
  persist();
  renderPlay();
}

function removeItem(id) {
  const removed = state.playLog.find((item) => item.id === id);
  state.playLog = state.playLog.filter((item) => item.id !== id);
  if (removed?.type === "method" || removed?.type === "money") refreshDerived();
  persist();
  renderPlay();
}

function visiblePlayLog() {
  const f2pNeeds = state.f2pOnly ? openF2pSkillNeeds() : null;
  return state.playLog.filter((item) => {
    if (state.f2pOnly && !playItemIsF2p(item, f2pNeeds)) return false;
    return clearingPlay.has(item.id) || !(state.hideCompleted && isComplete(item));
  });
}

function playItemIsF2p(item, f2pNeeds) {
  if (item.type === "custom") return true;
  if (playItemMarkedF2p(item)) return true;
  return item.type === "train" && trainNeededForOpenF2p(item, f2pNeeds);
}

function playItemMarkedF2p(item) {
  if (item.type === "quest" || item.type === "miniquest") {
    const quest = findQuest(item.title);
    if (quest) return !quest.members;
  }
  if (item.type === "obtain" && item.itemName) return !requirementsForItem(item.itemName).members;
  if (item.type === "money") {
    const method = data.money.find((entry) => entry.id === item.moneyId);
    if (method) return !method.members;
  }
  if (item.members === true || item.members === false) return !item.members;
  const step = findRouteStep(item);
  if (step) return !step.members;
  if (item.type === "method") {
    const skill = item.skill === "combat" ? "attack" : item.skill;
    return isF2pSkill(skill);
  }
  return false;
}

function openF2pSkillNeeds() {
  const needs = [];
  for (const item of state.playLog) {
    if (isComplete(item) || !playItemMarkedF2p(item)) continue;
    needs.push(...requirementsForLogItem(item).skills);
  }
  return needs;
}

function isSkillGoalTile(item, skillId) {
  return item?.type === "train" && item.skill === skillId && String(item.id || "").startsWith(`train-goal-${skillId}-`);
}

function skillGoalTarget(skillId) {
  let target = 0;
  for (const item of state.playLog) {
    if (!isSkillGoalTile(item, skillId)) continue;
    target = Math.max(target, Number(item.goalTarget) || Number(item.level) || 0);
  }
  return target;
}

function syncSkillGoalTiles() {
  const skillIds = [
    ...new Set(
      state.playLog
        .filter((item) => String(item.id || "").startsWith("train-goal-") && item.skill)
        .map((item) => item.skill)
    ),
  ];
  for (const skillId of skillIds) {
    for (const item of state.playLog) {
      if (isSkillGoalTile(item, skillId) && !item.goalTarget) item.goalTarget = item.level;
    }
    const methodSkill = recommendedMethodSkillId(skillId);
    if (state.f2pOnly && skillId !== "hitpoints" && !isF2pSkill(methodSkill)) continue;
    const target = skillGoalTarget(skillId);
    const segments = target > skillLevel(skillId) ? trainingSegments(skillId, target) : [];
    replaceOpenSkillGoalTiles(skillId, target, segments);
  }
}

function replaceOpenSkillGoalTiles(skillId, target, segments) {
  const openIds = new Set(
    state.playLog.filter((item) => isSkillGoalTile(item, skillId) && !isComplete(item)).map((item) => item.id)
  );
  const desired = segments
    .filter(
      (segment) =>
        !state.playLog.some((item) => item.id === `train-goal-${skillId}-${segment.level}` && isComplete(item))
    )
    .map((segment) => ({
      id: `train-goal-${skillId}-${segment.level}`,
      type: "train",
      title: `Train ${skillName(skillId)} to ${segment.level}`,
      skill: skillId,
      level: segment.level,
      goalTarget: target,
      why: `Recommended method: ${segment.method.method}.`,
      wiki: methodWikiTarget(skillId, segment.method.method),
      manual: true,
      members: !state.f2pOnly,
    }));
  const currentOpen = state.playLog.filter((item) => openIds.has(item.id));
  const unchanged =
    currentOpen.length === desired.length &&
    currentOpen.every((item, index) => {
      const next = desired[index];
      return (
        item.id === next.id &&
        item.why === next.why &&
        item.members === next.members &&
        item.goalTarget === next.goalTarget &&
        item.wiki === next.wiki
      );
    });
  if (unchanged) return;
  const firstOpen = state.playLog.findIndex((item) => openIds.has(item.id));
  const insertAt = firstOpen < 0 ? firstOpenIndex() : firstOpen;
  state.playLog = state.playLog.filter((item) => !openIds.has(item.id));
  state.playLog.splice(Math.min(insertAt, state.playLog.length), 0, ...desired);
}

async function refreshSkillGoalWikis() {
  const goals = state.playLog.filter(
    (item) => String(item.id || "").startsWith("train-goal-") && item.skill && !isComplete(item)
  );
  if (!goals.length) return;
  const skillIds = [...new Set(goals.map((item) => item.skill))];
  await Promise.allSettled(
    skillIds.flatMap((skillId) => [loadSkillGuide(skillId), loadSkillGuide(recommendedMethodSkillId(skillId))])
  );
  let changed = false;
  for (const skillId of skillIds) {
    const target = skillGoalTarget(skillId);
    const segments = target > skillLevel(skillId) ? trainingSegments(skillId, target) : [];
    for (const segment of segments) {
      const item = state.playLog.find((entry) => entry.id === `train-goal-${skillId}-${segment.level}`);
      if (!item || isComplete(item)) continue;
      const wiki = methodWikiTarget(skillId, segment.method.method);
      if (item.wiki !== wiki) {
        item.wiki = wiki;
        changed = true;
      }
    }
  }
  if (!changed) return;
  persist();
  render();
}

function trainNeededForOpenF2p(train, needs = openF2pSkillNeeds()) {
  const skill = train.skill === "combat" ? "attack" : train.skill;
  if (train.skill !== "combat" && !isF2pSkill(skill)) return false;
  return needs.some(
    (req) => req.skill === skill && train.level >= req.level && skillLevel(skill) < req.level
  );
}

function isComplete(item) {
  if (item.type === "train" && trainMet(item)) return true;
  return Boolean(state.completed[item.id]);
}

function trainMet(item) {
  if (item.skill === "combat") return combatLevel() >= item.level;
  return skillLevel(item.skill) >= item.level;
}

function questStatus(quest) {
  if (state.completed[quest.id]) return { kind: "done", label: "Done", detail: "Marked complete." };
  const needed = collectQuestRequirements(quest);
  const missingSkills = needed.skills.filter((req) => skillLevel(req.skill) < req.level);
  const missingQuests = needed.quests.filter((name) => {
    const prereq = findQuest(name);
    return prereq ? !state.completed[prereq.id] : false;
  });
  const missingQp = quest.questPoints && questPoints() < quest.questPoints;
  const itemNote = (quest.items || []).length ? `Items: ${(quest.items || []).slice(0, 4).join(", ")}` : "";
  if (!missingSkills.length && !missingQuests.length && !missingQp) {
    return { kind: "ready", label: "Ready", needsSkills: false, needsQuests: false };
  }
  if (!missingSkills.length && !missingQuests.length && missingQp) {
    return { kind: "need", label: "Needs quest points", needsSkills: false, needsQuests: false };
  }
  return {
    kind: "need",
    label: missingSkills.length ? "Needs skills" : "Needs quests",
    needsSkills: missingSkills.length > 0,
    needsQuests: missingQuests.length > 0,
  };
}

function progressText(item) {
  if (isComplete(item)) return "Complete.";
  if (item.type === "train") {
    const have = item.skill === "combat" ? combatLevel() : skillLevel(item.skill);
    return `${have}/${item.level} ${item.skill === "combat" ? "Combat" : skillName(item.skill)}`;
  }
  if (item.type === "quest" || item.type === "miniquest") {
    const quest = findQuest(item.title);
    return quest ? questStatus(quest).detail : "Quest progress is tracked on the Quests tab.";
  }
  if (item.type === "obtain" || item.type === "method" || item.type === "money" || item.type === "custom" || item.type === "goal") {
    const needed = requirementsForLogItem(item);
    const req = {
      skills: needed.skills,
      quests: needed.quests,
      members: item.type === "obtain" ? requirementsForItem(item.itemName).members : false,
    };
    return itemMeets(req) ? "You currently meet the known requirements." : missingItemText(req);
  }
  if (item.type === "diary" || item.type === "activity" || item.type === "miniquest") {
    return "Mark this complete when you finish it.";
  }
  return "Custom task.";
}

function parseRecommendedTrainTitle(title) {
  const text = String(title || "");
  for (const skill of SKILLS) {
    const prefix = `Train ${skill.name} with `;
    if (text.startsWith(prefix)) return { skillId: skill.id, method: text.slice(prefix.length) };
  }
  return null;
}

function recommendedMethodRange(skillId, methodName) {
  const sourceId = recommendedMethodSkillId(skillId);
  const pack = data.training[sourceId] || { f2p: [], members: [] };
  const lists = state.f2pOnly ? [pack.f2p, pack.members] : [pack.members, pack.f2p];
  for (const list of lists) {
    const index = (list || []).findIndex((entry) => entry.method === methodName);
    if (index < 0) continue;
    const start = Number(list[index].min) || 1;
    const next = list.slice(index + 1).find((entry) => Number(entry.min) > start);
    const end = next ? Number(next.min) - 1 : 99;
    return { start, end: Math.max(start, end) };
  }
  return null;
}

function recommendedMethodWhy(skillId, methodName) {
  const range = recommendedMethodRange(skillId, methodName);
  if (!range) return "Custom task.";
  if (range.start >= range.end) return `Recommended for level ${range.start}.`;
  return `Recommended for levels ${range.start}-${range.end}.`;
}

function recommendedTrainWhy(item) {
  if (item?.type !== "custom") return "";
  const parsed = parseRecommendedTrainTitle(item.title);
  if (!parsed) return "";
  const why = recommendedMethodWhy(parsed.skillId, parsed.method);
  return why === "Custom task." ? "" : why;
}

function refreshRecommendedMethodWhys() {
  syncRecommendedMethodTasks();
}

function isRecommendedMethodTile(item, skillId) {
  if (!item || item.type !== "custom" || isComplete(item)) return false;
  if (skillId && item.skill && item.skill !== skillId) return false;
  if (String(item.id || "").startsWith(`train-method-${skillId || item.skill || ""}-`)) return true;
  const parsed = parseRecommendedTrainTitle(item.title);
  return Boolean(parsed && (!skillId || parsed.skillId === skillId));
}

function recommendedMethodTile(skillId, segment) {
  return {
    id: `train-method-${skillId}-${segment.level}`,
    type: "custom",
    title: `Train ${skillName(skillId)} with ${segment.method.method}`,
    skill: skillId,
    level: segment.level,
    why: recommendedMethodWhy(skillId, segment.method.method),
    wiki: methodWikiTarget(skillId, segment.method.method),
    manual: true,
    members: !state.f2pOnly,
  };
}

function replaceRecommendedMethodTiles(skillId, segments) {
  const openItems = state.playLog.filter((item) => isRecommendedMethodTile(item, skillId));
  const openIds = new Set(openItems.map((item) => item.id));
  const desired = segments
    .filter((segment) => !state.playLog.some((item) => item.id === `train-method-${skillId}-${segment.level}` && isComplete(item)))
    .map((segment) => recommendedMethodTile(skillId, segment));
  const unchanged =
    openItems.length === desired.length &&
    openItems.every((item, index) => {
      const next = desired[index];
      return item.id === next.id && item.title === next.title && item.why === next.why && item.wiki === next.wiki && item.members === next.members;
    });
  if (unchanged) return;
  const firstOpen = state.playLog.findIndex((item) => openIds.has(item.id));
  const insertAt = firstOpen < 0 ? firstOpenIndex() : firstOpen;
  state.playLog = state.playLog.filter((item) => !openIds.has(item.id));
  state.playLog.splice(Math.min(insertAt, state.playLog.length), 0, ...desired);
}

function addRecommendedMethodPath(skill) {
  if (state.playLog.some((item) => isRecommendedMethodTile(item, skill.id))) {
    flash(`${skill.name} training is already on the Play Log.`);
    return;
  }
  const segments = skillLevel(skill.id) < 99 ? trainingSegments(skill.id, 99) : [];
  if (!segments.length) {
    flash(`${skill.name} is already level ${skillLevel(skill.id)}.`);
    return;
  }
  const insertAt = firstOpenIndex();
  state.playLog.splice(insertAt, 0, ...segments.map((segment) => recommendedMethodTile(skill.id, segment)));
  persist();
  render();
  flash(`Added ${skill.name} training to the Play Log.`);
}

function syncRecommendedMethodTasks() {
  const skillIds = [
    ...new Set(
      state.playLog.flatMap((item) => {
        if (item.type !== "custom" || isComplete(item)) return [];
        if (item.skill && String(item.id || "").startsWith("train-method-")) return [item.skill];
        const parsed = parseRecommendedTrainTitle(item.title);
        return parsed ? [parsed.skillId] : [];
      })
    ),
  ];
  for (const skillId of skillIds) {
    const methodSkill = recommendedMethodSkillId(skillId);
    if (state.f2pOnly && skillId !== "hitpoints" && !isF2pSkill(methodSkill)) continue;
    const segments = skillLevel(skillId) < 99 ? trainingSegments(skillId, 99) : [];
    replaceRecommendedMethodTiles(skillId, segments);
  }
}

async function refreshRecommendedMethodWikis() {
  const tasks = state.playLog.filter((item) => isRecommendedMethodTile(item));
  if (!tasks.length) return;
  const skillIds = [...new Set(tasks.map((item) => item.skill || parseRecommendedTrainTitle(item.title)?.skillId).filter(Boolean))];
  await Promise.allSettled(
    skillIds.flatMap((skillId) => [loadSkillGuide(skillId), loadSkillGuide(recommendedMethodSkillId(skillId))])
  );
  let changed = false;
  for (const item of tasks) {
    const parsed = parseRecommendedTrainTitle(item.title);
    if (!parsed) continue;
    const wiki = methodWikiTarget(parsed.skillId, parsed.method);
    if (item.wiki !== wiki) {
      item.wiki = wiki;
      changed = true;
    }
  }
  if (!changed) return;
  persist();
  render();
}

function displayWhy(item) {
  const recommended = recommendedTrainWhy(item);
  if (recommended) return recommended;
  if (item.addedFor) return item.addedFor;
  const why = item.why || whyText(item);
  return why === "Money making method added from the Money tab."
    ? "Money making method added from the GP/hr tab."
    : why;
}

function whyText(item) {
  if (item.type === "train") return "Needed for a later quest or unlock.";
  if (item.type === "diary") return "Listed on the optimal route for lamps and travel unlocks.";
  if (item.type === "method") return item.why || "Wiki training method added from the Skills tab.";
  if (item.type === "money") return item.why || "Money making method added from the GP/hr tab.";
  return "Part of the optimal road to mastery.";
}

function defaultWhy(step, quest) {
  if (step.type === "train") return step.why || "Needed for the next quest on the optimal route.";
  if (quest) return `Optimal route step · ${quest.qp} QP.`;
  return "Listed on the optimal quest guide.";
}

function moneyInGpHrRange(method) {
  const range = MONEY_GP_HR_RANGES.find((item) => item.id === state.moneyGpHrRange);
  if (!range) return true;
  if (range.min != null) return method.adjusted > range.min;
  return method.adjusted <= range.max;
}

function rankedMoney() {
  return data.money
    .map((method) => evaluateMethod(method))
    .filter((method) => {
      if (state.f2pOnly && method.members) return false;
      if (!state.ironmanMode && isIronmanMethod(method)) return false;
      if (state.onlyUsableMoney && !method.eligible) return false;
      if (!moneyInGpHrRange(method)) return false;
      if (!moneyMatchesCategory(method)) return false;
      if (!moneyMatchesIntensity(method)) return false;
      if (method.profit <= 0) return false;
      return true;
    })
    .sort((a, b) => b.adjusted - a.adjusted);
}

function isIronmanMethod(method) {
  return method.category === "Ironman" || /\(Ironman\)/i.test(method.title || "");
}

function cleanMoneyTitle(title) {
  return String(title || "")
    .replace(/\s*\(Ironman\)\s*/gi, " ")
    .replace(/\s+\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function moneyTitle(method) {
  return cleanMoneyTitle(method.title);
}

function moneyCategory(method) {
  const raw = String(method.category || "").trim();
  if (!raw || raw === "Ironman") return "";
  const category = raw.replace(/\s*\([^)]*\)/g, "").trim();
  const skill = String(method.skillCategory || "").trim();
  if (/^combat(?:\/|$)/i.test(category)) return "Combat";
  if (/^(skilling|processing)$/i.test(category) && skill) return skill;
  return category;
}

function moneyCategories(method) {
  const shown = moneyCategory(method);
  if (!shown) return isIronmanMethod(method) ? ["Ironman"] : [];
  return shown.split(",").map((part) => part.trim()).filter(Boolean);
}

function moneyCategoryOptions() {
  const names = new Set();
  for (const method of data.money) {
    if (!state.ironmanMode && isIronmanMethod(method)) continue;
    if (state.f2pOnly && method.members) continue;
    for (const name of moneyCategories(method)) names.add(name);
  }
  const preferred = ["Combat", "Collecting", "Processing", "Skilling", "Farming", "Recurring", "Minigame", "Ironman"];
  return [...names].sort((a, b) => {
    const ai = preferred.indexOf(a);
    const bi = preferred.indexOf(b);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    return a.localeCompare(b);
  });
}

function selectedMoneyCategories() {
  const options = moneyCategoryOptions();
  if (!Array.isArray(state.moneyCategories)) return options;
  return options.filter((name) => state.moneyCategories.includes(name));
}

function moneyIntensity(method) {
  const value = String(method.intensity || "").trim();
  return MONEY_INTENSITIES.includes(value) ? value : "";
}

function selectedMoneyIntensities() {
  if (!Array.isArray(state.moneyIntensities)) return [...MONEY_INTENSITIES];
  return MONEY_INTENSITIES.filter((name) => state.moneyIntensities.includes(name));
}

function moneyMatchesIntensity(method) {
  if (!Array.isArray(state.moneyIntensities)) return true;
  const selected = selectedMoneyIntensities();
  if (!selected.length) return false;
  if (selected.length === MONEY_INTENSITIES.length) return true;
  return selected.includes(moneyIntensity(method));
}

function moneyMatchesCategory(method) {
  if (!Array.isArray(state.moneyCategories)) return true;
  const selected = selectedMoneyCategories();
  if (!selected.length) return false;
  if (selected.length === moneyCategoryOptions().length) return true;
  return moneyCategories(method).some((name) => selected.includes(name));
}

function moneyCategoryFilterHtml() {
  const options = moneyCategoryOptions();
  const selected = new Set(selectedMoneyCategories());
  const intensities = new Set(selectedMoneyIntensities());
  const allOn = selected.size === options.length && options.length > 0;
  return `
    <div class="money-category-filter">
      <button type="button" class="money-category-toggle" id="money-category-toggle" aria-expanded="${moneyCategoryOpen ? "true" : "false"}" aria-haspopup="listbox" aria-label="Filter methods by category and intensity">Filters</button>
      ${
        moneyCategoryOpen
          ? `<div class="money-category-menu" id="money-category-menu" role="listbox" aria-label="Category and intensity">
        <div class="money-intensity-group">
          <p class="money-intensity-heading">Intensity</p>
          ${MONEY_INTENSITIES.map(
            (name) =>
              `<label class="money-category-option money-intensity-option"><input type="checkbox" data-intensity="${escapeHtml(name)}" ${intensities.has(name) ? "checked" : ""} /> ${escapeHtml(name)}</label>`
          ).join("")}
        </div>
        <div class="money-category-group">
          <p class="money-category-heading">Category</p>
          <label class="money-category-option"><input type="checkbox" data-category-all ${allOn ? "checked" : ""} /> All</label>
          ${options
            .map(
              (name) =>
                `<label class="money-category-option"><input type="checkbox" data-category="${escapeHtml(name)}" ${selected.has(name) ? "checked" : ""} /> ${escapeHtml(name)}</label>`
            )
            .join("")}
        </div>
      </div>`
          : ""
      }
    </div>
  `;
}

function bindMoneyCategoryFilter() {
  const toggle = document.getElementById("money-category-toggle");
  if (!toggle) return;
  toggle.addEventListener("click", () => {
    moneyCategoryOpen = !moneyCategoryOpen;
    renderMoney();
  });
  const menu = document.getElementById("money-category-menu");
  if (!menu) return;
  menu.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const options = moneyCategoryOptions();
    if (input.hasAttribute("data-category-all")) {
      state.moneyCategories = input.checked ? null : [];
    } else if (input.dataset.intensity) {
      const current = new Set(selectedMoneyIntensities());
      if (input.checked) current.add(input.dataset.intensity);
      else current.delete(input.dataset.intensity);
      state.moneyIntensities = current.size === MONEY_INTENSITIES.length ? null : [...current];
    } else {
      const name = input.dataset.category;
      const current = new Set(selectedMoneyCategories());
      if (input.checked) current.add(name);
      else current.delete(name);
      state.moneyCategories = current.size === options.length ? null : [...current];
    }
    moneyCategoryOpen = true;
    persist();
    syncMoneyCategoryMenu();
    refreshMoneyResults();
  });
}

function moneyMethodCountText(methods) {
  return `${methods.length} methods${
    state.ironmanMode || state.onlyUsableMoney || state.f2pOnly
      ? " after eligibility and profit checks"
      : ""
  }`;
}

function paintMoneyList(list, methods) {
  if (!list) return;
  list.innerHTML = "";
  if (loadingPrices && !Object.keys(data.prices).length) {
    list.innerHTML = `<div class="card empty">Loading live Grand Exchange prices...</div>`;
  } else if (!methods.length) {
    list.innerHTML =
      state.moneyGpHrRange && state.onlyUsableMoney
        ? `<div class="card empty">There are no methods. Try a different range.</div>`
        : `<div class="card empty">No methods match the current filters. Turn off "only methods you meet the requirements for" or widen the Category and Intensity filters to review more methods.</div>`;
  } else {
    methods.forEach((method) => list.appendChild(moneyCard(method)));
    bindMoneyProfitTips(list);
    bindMoneyKphInputs(list);
  }
}

function refreshMoneyResults() {
  const methods = rankedMoney();
  const count = document.getElementById("money-method-count");
  if (count) count.textContent = moneyMethodCountText(methods);
  paintMoneyList(document.getElementById("money-list"), methods);
}

function syncMoneyCategoryMenu() {
  const menu = document.getElementById("money-category-menu");
  if (!menu) return;
  const options = moneyCategoryOptions();
  const selected = new Set(selectedMoneyCategories());
  const intensities = new Set(selectedMoneyIntensities());
  menu.querySelectorAll("input[data-intensity]").forEach((input) => {
    input.checked = intensities.has(input.dataset.intensity);
  });
  const all = menu.querySelector("input[data-category-all]");
  if (all) all.checked = selected.size === options.length && options.length > 0;
  menu.querySelectorAll("input[data-category]").forEach((input) => {
    input.checked = selected.has(input.dataset.category);
  });
}

function withMoneyRate(method) {
  const wikiKph = Number(method.kph) || 0;
  const override = Number(state.moneyKph?.[method.id]);
  const kph = Number.isFinite(override) && override > 0 ? override : wikiKph;
  return { ...method, wikiKph, kph };
}

function evaluateMethod(method) {
  const rated = withMoneyRate(method);
  const theoretical = liveProfit(rated);
  const capital = liveCapital(rated);
  const capitalScale = capital > 0 && state.bankedGp > 0 ? Math.min(1, state.bankedGp / capital) : 1;
  const fullVolumeScale = methodVolumeScale(rated, 1);
  const liveVolumeScale = methodVolumeScale(rated, capitalScale);
  const fullLimitScale = methodLimitScale(rated, 1);
  const liveLimitScale = methodLimitScale(rated, capitalScale);
  const fullMarketScale = Math.min(fullVolumeScale, fullLimitScale);
  const liveMarketScale = Math.min(liveVolumeScale, liveLimitScale);
  const profit = Math.round(theoretical * fullMarketScale);
  return {
    ...rated,
    profit,
    capital,
    adjusted: Math.round(theoretical * capitalScale * liveMarketScale),
    volumeLimited: liveVolumeScale < 1,
    limitLimited: liveLimitScale < 1,
    volumeNotes: methodVolumeNotes(rated, capitalScale),
    limitNotes: methodLimitNotes(rated, capitalScale),
    eligible: methodEligible(rated),
  };
}

function moneyMethodRequirements(method) {
  const skills = [...(method.skills || [])];
  const quests = [...(method.quests || [])];
  for (const questName of method.quests || []) {
    const quest = findQuest(questName);
    if (!quest) continue;
    const nested = collectQuestRequirements(quest);
    skills.push(...nested.skills);
    quests.push(quest.name, ...nested.quests);
  }
  return { skills: mergeSkills(skills), quests: unique(quests) };
}

function methodEligible(method) {
  if (state.f2pOnly && method.members) return false;
  if (!state.ironmanMode && isIronmanMethod(method)) return false;
  const needed = moneyMethodRequirements(method);
  if (needed.skills.some((req) => skillLevel(req.skill) < req.level && combatOrSkill(req) < req.level)) return false;
  if (needed.quests.some((name) => {
    const quest = findQuest(name);
    return quest ? !state.completed[quest.id] : false;
  })) return false;
  return true;
}

function combatOrSkill(req) {
  return req.skill === "combat" ? combatLevel() : skillLevel(req.skill);
}

function liveProfit(method) {
  const kph = method.kph || 1;
  const output = valueOf(method.outputs, kph, true);
  const input = valueOf(method.inputs, kph, false);
  const live = output - input;
  if (live) return Math.round(live);
  const wikiKph = method.wikiKph || method.kph || 1;
  return Math.round((method.wikiProfit || 0) * (kph / wikiKph));
}

function liveCapital(method) {
  return Math.max(0, Math.round(valueOf(method.inputs, method.kph || 1, false)));
}

function valueOf(items, kph, selling) {
  return (items || []).reduce((sum, item) => {
    const priced = methodItemPrice(item, selling);
    if (!priced) return sum;
    const qty = item.perHour ? item.qty : item.qty * kph;
    return sum + priced * qty;
  }, 0);
}

function methodItemPrice(item, selling) {
  const live = priceOf(item?.name);
  if (live) return selling ? geTax(live) : live;
  const guide = Number(item?.value) || 0;
  return guide > 0 ? guide : 0;
}

function hourlyItemQty(item, method) {
  if (!item) return 0;
  return item.perHour ? item.qty : item.qty * (method.kph || 1);
}

function methodVolumeScale(method, capitalScale) {
  if (!Object.keys(data.volumes).length) return 1;
  let scale = 1;
  for (const item of method.outputs || []) {
    const note = volumeNoteFor(item, method, capitalScale);
    if (!note) continue;
    const itemScale = note.hourlyVolume > 0 ? Math.min(1, note.hourlyVolume / note.hourly) : 0;
    if (itemScale < scale) scale = itemScale;
  }
  return scale;
}

function methodVolumeNotes(method, capitalScale) {
  if (!Object.keys(data.volumes).length) return [];
  const notes = [];
  for (const item of method.outputs || []) {
    const note = volumeNoteFor(item, method, capitalScale);
    if (note && note.hourlyVolume < note.hourly) notes.push(note);
  }
  return notes;
}

function volumeNoteFor(item, method, capitalScale) {
  const name = String(item?.name || "");
  if (!name || name === "Coins") return null;
  const id = itemId(name);
  if (!id || !Object.prototype.hasOwnProperty.call(data.volumes, id)) return null;
  const hourly = hourlyItemQty(item, method) * capitalScale;
  if (hourly <= 0) return null;
  const daily = Number(data.volumes[id]) || 0;
  return { name, hourly, hourlyVolume: daily > 0 ? daily / 24 : 0 };
}

function methodLimitScale(method, capitalScale) {
  if (!data.mapping.length) return 1;
  let scale = 1;
  for (const note of methodLimitNotes(method, capitalScale, true)) {
    const capacity = note.limit > 0 ? note.limit / 4 : 0;
    const itemScale = capacity > 0 ? Math.min(1, capacity / note.hourly) : 0;
    if (itemScale < scale) scale = itemScale;
  }
  return scale;
}

function methodLimitNotes(method, capitalScale, includeFitting = false) {
  if (!data.mapping.length) return [];
  const notes = [];
  const seen = new Set();
  for (const item of [...(method.inputs || []), ...(method.outputs || [])]) {
    const name = String(item?.name || "");
    if (!name || name === "Coins") continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const limit = itemGeLimit(name);
    if (limit == null) continue;
    const hourly = methodItemHourly(method, name) * capitalScale;
    if (hourly <= 0) continue;
    if (!includeFitting && hourly <= (limit > 0 ? limit / 4 : 0)) continue;
    notes.push({ name, limit, hourly });
  }
  return notes;
}

function methodItemHourly(method, name) {
  const key = String(name || "").toLowerCase();
  let hourly = 0;
  for (const item of [...(method.inputs || []), ...(method.outputs || [])]) {
    if (String(item?.name || "").toLowerCase() !== key) continue;
    hourly = Math.max(hourly, hourlyItemQty(item, method));
  }
  return hourly;
}

function itemGeLimit(name) {
  const hit = mappingEntry(name);
  if (!hit || hit.limit == null || hit.limit === "") return null;
  const limit = Number(hit.limit);
  return Number.isFinite(limit) ? limit : null;
}

function priceOf(name) {
  if (String(name) === "Coins") return 1;
  const id = itemId(name);
  if (!id) return 0;
  const row = data.prices[id];
  if (!row) return 0;
  return row.high || row.low || 0;
}

function mappingEntry(name) {
  if (!mappingByName || mappingCacheLength !== data.mapping.length) {
    mappingByName = new Map();
    for (const item of data.mapping) mappingByName.set(item.name, item);
    mappingCacheLength = data.mapping.length;
  }
  return mappingByName.get(name) || null;
}

function itemId(name) {
  const hit = mappingEntry(name);
  return hit ? String(hit.id) : "";
}

function itemNames() {
  const names = [];
  const seen = new Set();
  const add = (name) => {
    const key = String(name || "").toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    names.push(name);
  };
  for (const item of data.mapping) add(item.name);
  for (const name of data.untradeableItems) add(name);
  for (const name of data.nonTradeableItems) add(name);
  if (!names.length) return Object.keys(data.itemReqs);
  return names;
}

function searchItemNames(query) {
  const q = String(query || "").trim().toLowerCase();
  return itemNames()
    .filter((name) => name.toLowerCase().includes(q))
    .sort((a, b) => {
      const aStarts = a.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.localeCompare(b);
    })
    .slice(0, 8);
}

function requirementsForItem(name) {
  const key = String(name || "");
  if (data.itemReqs[key]) return data.itemReqs[key];
  const matched = Object.keys(data.itemReqs).find((entry) => entry.toLowerCase() === key.toLowerCase());
  if (matched) return data.itemReqs[matched];
  return inferItemReq(name) || {
    skills: [],
    quests: [],
    members: false,
    why: `Added when you can reasonably obtain ${name}.`,
  };
}

function inferItemReq(name) {
  const lower = String(name || "").toLowerCase();
  const metals = {
    bronze: { attack: 1, defence: 1, mining: 1, woodcutting: 1 },
    iron: { attack: 1, defence: 1, mining: 1, woodcutting: 1 },
    steel: { attack: 5, defence: 5, mining: 6, woodcutting: 6 },
    black: { attack: 10, defence: 10, mining: 11, woodcutting: 11 },
    mithril: { attack: 20, defence: 20, mining: 21, woodcutting: 21 },
    adamant: { attack: 30, defence: 30, mining: 31, woodcutting: 31 },
    rune: { attack: 40, defence: 40, mining: 41, woodcutting: 41 },
    dragon: { attack: 60, defence: 60, mining: 61, woodcutting: 61 },
  };
  for (const [metal, levels] of Object.entries(metals)) {
    if (!(lower.startsWith(`${metal} `) || lower.includes(` ${metal} `))) continue;
    if (lower.includes("pickaxe")) {
      return { members: metal === "dragon", skills: [{ skill: "mining", level: levels.mining }], quests: [], why: `${levels.mining} Mining is required to use ${name}.` };
    }
    if (/\baxe\b/.test(lower) && !lower.includes("pickaxe")) {
      return { members: metal === "dragon", skills: [{ skill: "woodcutting", level: levels.woodcutting }], quests: [], why: `${levels.woodcutting} Woodcutting is required to use ${name}.` };
    }
    if (/(platebody|platelegs|plateskirt|chainbody|helm|kiteshield|sq shield|boots)/.test(lower)) {
      return { members: metal === "dragon", skills: [{ skill: "defence", level: levels.defence }], quests: [], why: `${levels.defence} Defence is required to wear ${name}.` };
    }
    if (/(scimitar|sword|dagger|mace|battleaxe|2h|hasta|spear|halberd|claws|whip)/.test(lower)) {
      return { members: metal === "dragon", skills: [{ skill: "attack", level: levels.attack }], quests: [], why: `${levels.attack} Attack is required to use ${name}.` };
    }
  }
  return null;
}

function itemMeets(req) {
  if ((req.skills || []).some((skill) => skillLevel(skill.skill) < skill.level)) return false;
  if ((req.quests || []).some((name) => {
    const quest = findQuest(name);
    return quest ? !state.completed[quest.id] : false;
  })) return false;
  return true;
}

function missingItemText(req) {
  const bits = [];
  for (const skill of req.skills || []) {
    if (skillLevel(skill.skill) < skill.level) bits.push(`${skillName(skill.skill)} ${skillLevel(skill.skill)}/${skill.level}`);
  }
  for (const quest of req.quests || []) {
    const found = findQuest(quest);
    if (found && !state.completed[found.id]) bits.push(quest);
  }
  return bits.length ? `Still need ${bits.join(" · ")}` : "Requirements unknown; placed near your current progress.";
}

function currentMethod(skillId) {
  if (skillId === "hitpoints") return currentMethod(highestCombatMethodSkill());
  const pack = data.training[skillId] || { f2p: [], members: [] };
  const list = [...(state.f2pOnly ? pack.f2p : pack.members.length ? pack.members : pack.f2p)];
  const level = skillLevel(skillId);
  let chosen = list[0] || { method: "Follow the wiki training guide for this skill.", xp: 0, intensity: "Low", items: [] };
  for (const method of list) {
    if (level >= method.min) chosen = method;
  }
  return chosen;
}

function highestCombatMethodSkill() {
  const meleeSkill = ["attack", "strength", "defence"].reduce((best, skillId) =>
    skillLevel(skillId) > skillLevel(best) ? skillId : best
  );
  const meleeLevel = skillLevel(meleeSkill);
  const rangedLevel = skillLevel("ranged");
  const magicLevel = skillLevel("magic");
  if (meleeLevel >= rangedLevel && meleeLevel >= magicLevel) return meleeSkill;
  if (rangedLevel >= magicLevel) return "ranged";
  return "magic";
}

function recommendedMethodSkillId(skillId) {
  return skillId === "hitpoints" ? highestCombatMethodSkill() : skillId;
}

const HITPOINTS_METHOD_TIP =
  "any combat training method that offers a high XP rate will also train Hitpoints at a high rate";

function bindHitpointsMethodTip(card) {
  const link = card.querySelector("[data-method-link]");
  if (!link) return;
  const show = () => {
    ui.skillTip.textContent = HITPOINTS_METHOD_TIP;
    ui.skillTip.classList.add("is-wrap");
    ui.skillTip.classList.remove("hidden");
    positionSkillTip(link);
  };
  link.addEventListener("mouseenter", show);
  link.addEventListener("focus", show);
  link.addEventListener("mouseleave", hideSkillTip);
  link.addEventListener("blur", hideSkillTip);
}

function skillGoalReady(skillId, raw) {
  const target = Number(raw);
  return Number.isInteger(target) && target > skillLevel(skillId) && target <= 99;
}

function trainingMethodsFor(skillId) {
  const sourceId = recommendedMethodSkillId(skillId);
  const pack = data.training[sourceId] || { f2p: [], members: [] };
  return [...(state.f2pOnly ? pack.f2p : pack.members.length ? pack.members : pack.f2p)];
}

function methodAtLevel(skillId, level) {
  const list = trainingMethodsFor(skillId);
  let chosen = list[0] || { min: 1, method: "Follow the wiki training guide for this skill.", xp: 0, intensity: "Low", items: [] };
  for (const method of list) {
    if (level >= method.min) chosen = method;
  }
  return chosen;
}

function trainingSegments(skillId, target) {
  const start = skillLevel(skillId);
  if (target <= start) return [];
  const segments = [];
  let level = start;
  while (level < target) {
    const method = methodAtLevel(skillId, Math.max(level, 1));
    const next = trainingMethodsFor(skillId).find((entry) => entry.min > method.min && entry.min > level);
    const end = next && next.min <= target ? next.min : target;
    segments.push({ level: end, method });
    level = end;
  }
  return segments;
}

function methodWikiTarget(skillId, methodText) {
  const sourceId = recommendedMethodSkillId(skillId);
  const guide = skillGuides[skillGuideKey(sourceId)];
  const page = guide?.page || skillTrainingPage(sourceId);
  const match = matchGuideMethod(methodText, guide?.methods || []);
  return match ? `${page}#${match.anchor}` : page;
}

function bindSkillLevelGoal(card, skill) {
  const goal = card.querySelector(".skill-level-goal");
  const input = card.querySelector(".skill-goal-input");
  const button = card.querySelector("[data-add-goal]");
  if (!goal || !input || !button) return;
  const sync = () => {
    skillLevelGoals[skill.id] = input.value;
    button.classList.toggle("hidden", !skillGoalReady(skill.id, input.value));
  };
  goal.addEventListener("click", (event) => event.stopPropagation());
  input.addEventListener("input", sync);
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (skillGoalReady(skill.id, input.value)) addSkillLevelGoal(skill);
  });
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    addSkillLevelGoal(skill);
  });
}

async function addSkillLevelGoal(skill) {
  await addSkillTrainingToLevel(skill, Number(skillLevelGoals[skill.id]));
}

async function addSkillTrainingToLevel(skill, target) {
  if (!skillGoalReady(skill.id, target)) {
    if (skillLevel(skill.id) >= Number(target)) flash(`${skill.name} is already level ${skillLevel(skill.id)}.`);
    return;
  }
  const segments = trainingSegments(skill.id, target);
  if (!segments.length) {
    flash(`${skill.name} is already level ${skillLevel(skill.id)}.`);
    return;
  }
  await Promise.allSettled([loadSkillGuide(skill.id), loadSkillGuide(recommendedMethodSkillId(skill.id))]);
  let added = 0;
  const pending = [];
  for (const segment of segments) {
    const id = `train-goal-${skill.id}-${segment.level}`;
    if (!state.playLog.some((item) => item.id === id)) {
      pending.push({
        id,
        type: "train",
        title: `Train ${skill.name} to ${segment.level}`,
        skill: skill.id,
        level: segment.level,
        why: `Recommended method: ${segment.method.method}.`,
        wiki: methodWikiTarget(skill.id, segment.method.method),
        manual: true,
        goalTarget: target,
        members: !state.f2pOnly ? true : false,
      });
      added += 1;
    }
  }
  let index = firstOpenIndex();
  for (const item of pending) {
    state.playLog.splice(index, 0, item);
    index += 1;
  }
  refreshDerived();
  persist();
  render();
  flash(added ? `Added ${skill.name} training to the Play Log.` : `${skill.name} training is already on the Play Log.`);
}

function bindSkillMethodSearch(card, skill, method) {
  const input = card.querySelector(".skill-method-search");
  const results = card.querySelector(".skill-method-results");
  if (!input || !results) return;
  const paint = () => renderSkillMethodResults(skill, method, results, input.value);
  input.addEventListener("input", () => {
    skillMethodQueries[skill.id] = input.value;
    paint();
  });
  input.addEventListener("focus", () => {
    paint();
    Promise.allSettled([loadSkillGuide(skill.id), loadSkillGuide(recommendedMethodSkillId(skill.id))]).then((resultsLoad) => {
      if (!card.isConnected) return;
      updateRecommendedMethodLink(card, skill.id, method.method);
      if (resultsLoad[0].status === "rejected") {
        results.innerHTML = `<div class="meta">${escapeHtml(resultsLoad[0].reason?.message || "Could not load wiki methods.")}</div>`;
        return;
      }
      paint();
    });
  });
  Promise.allSettled([loadSkillGuide(skill.id), loadSkillGuide(recommendedMethodSkillId(skill.id))]).then(() => {
    if (!card.isConnected) return;
    updateRecommendedMethodLink(card, skill.id, method.method);
    if (document.activeElement === input || input.value) paint();
  });
  if (input.value) paint();
}

function renderSkillMethodResults(skill, method, results, query) {
  const guide = skillGuides[skillGuideKey(skill.id)];
  if (guide?.error) {
    results.innerHTML = `<div class="meta">${escapeHtml(guide.error)}</div>`;
    return;
  }
  if (!guide?.methods) {
    results.innerHTML = query.trim() ? `<div class="meta">Loading wiki methods...</div>` : "";
    return;
  }
  const hits = guideMethodHits(skill.id, query);
  if (!hits.length) {
    results.innerHTML = query.trim() ? `<div class="meta">No wiki methods matched that search.</div>` : "";
    return;
  }
  results.innerHTML = hits
    .map(
      (hit) => `
        <button type="button" class="ghost search-hit" data-add-method="${escapeHtml(hit.index)}">
          <span>${escapeHtml(hit.title)}</span>
          <span class="meta">Add</span>
        </button>`
    )
    .join("");
  results.querySelectorAll("[data-add-method]").forEach((button) => {
    button.addEventListener("click", () => {
      const hit = guide.methods.find((entry) => String(entry.index) === button.dataset.addMethod);
      if (hit) addSkillMethod(skill, hit);
    });
  });
}

function guideMethodHits(skillId, query) {
  const methods = skillGuides[skillGuideKey(skillId)]?.methods || [];
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) {
    const level = skillLevel(skillId);
    const usable = methods.filter((method) => !method.min || method.min <= Math.max(level, 1));
    return (usable.length ? usable : methods).slice(0, 8);
  }
  const parts = needle.split(/\s+/).filter(Boolean);
  return methods
    .filter((method) => {
      const title = method.title.toLowerCase();
      return title.includes(needle) || parts.every((part) => title.includes(part));
    })
    .slice(0, 10);
}

function recommendedMethodUrl(skillId, methodText) {
  const sourceId = recommendedMethodSkillId(skillId);
  const guide = skillGuides[skillGuideKey(sourceId)];
  const page = guide?.page || skillTrainingPage(sourceId);
  const match = matchGuideMethod(methodText, guide?.methods || []);
  return wikiUrl(match ? `${page}#${match.anchor}` : page);
}

function updateRecommendedMethodLink(card, skillId, methodText) {
  const link = card.querySelector("[data-method-link]");
  if (link) link.href = recommendedMethodUrl(skillId, methodText);
}

function matchGuideMethod(methodText, methods) {
  const tokens = methodTokens(methodText);
  if (!tokens.length) return null;
  let best = null;
  let bestScore = 0;
  let bestHits = 0;
  for (const method of methods) {
    const haystack = method.title.toLowerCase();
    const hits = tokens.filter((token) => methodTokenHits(haystack, token));
    const primary = tokens[0] && methodTokenHits(haystack, tokens[0]) ? 100 : 0;
    const score = hits.reduce((sum, token) => sum + token.length, 0) + primary;
    if (score > bestScore) {
      best = method;
      bestScore = score;
      bestHits = hits.length;
    }
  }
  return bestHits >= 2 || bestScore >= 6 ? best : null;
}

function methodTokens(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(
      (token) =>
        token.length >= 4 &&
        ![
          "then",
          "with",
          "from",
          "into",
          "trees",
          "tree",
          "quest",
          "quests",
          "level",
          "later",
          "crabs",
          "crab",
          "giants",
          "giant",
          "spell",
          "spells",
          "bones",
          "bone",
          "island",
          "guild",
          "combat",
          "melee",
          ...SKILLS.map((skill) => skill.name.toLowerCase()),
        ].includes(token)
    );
}

const METHOD_TOKEN_ALIASES = {
  rings: ["jewellery", "jewelry"],
  amulets: ["jewellery", "jewelry"],
  necklaces: ["jewellery", "jewelry"],
  bracelets: ["jewellery", "jewelry"],
};

function methodTokenHits(haystack, token) {
  if (haystack.includes(token)) return true;
  if (token.endsWith("s") && haystack.includes(token.slice(0, -1))) return true;
  return (METHOD_TOKEN_ALIASES[token] || []).some((alias) => haystack.includes(alias));
}

function skillTrainingPage(skillId) {
  if (state.f2pOnly) {
    if (skillId === "attack" || skillId === "strength" || skillId === "defence") return "Free-to-play Melee training";
    return `Free-to-play ${skillName(skillId)} training`;
  }
  if (skillId === "defence") return "Pay-to-play Melee training";
  return `${skillName(skillId)} training`;
}

function skillGuideKey(skillId) {
  return `${skillId}:${state.f2pOnly ? "f2p" : "p2p"}`;
}

function isF2pSkill(skillId) {
  return F2P_SKILL_IDS.has(skillId);
}

function f2pToggleHtml(id) {
  return `<label class="toggle f2p-toggle"><input type="checkbox" id="${id}" ${state.f2pOnly ? "checked" : ""} /> F2P</label>`;
}

function bindF2pToggle(id) {
  const input = document.getElementById(id);
  if (!input) return;
  input.addEventListener("change", (event) => {
    state.f2pOnly = event.target.checked;
    state.questFilter = state.f2pOnly ? "f2p" : "all";
    state.moneyF2pOnly = state.f2pOnly;
    if (state.f2pOnly && state.expandedSkill && !isF2pSkill(state.expandedSkill)) state.expandedSkill = null;
    if (state.f2pOnly && state.expandedGoal) {
      const category = (data.goals.categories || []).find((entry) => entry.id === state.expandedGoal);
      if (category && !(category.items || []).some((item) => !item.members)) state.expandedGoal = null;
    }
    syncSkillGoalTiles();
    syncRecommendedMethodTasks();
    persist();
    render();
    refreshSkillGoalWikis().catch(() => {});
    refreshRecommendedMethodWikis().catch(() => {});
  });
}

async function loadSkillGuide(skillId) {
  const key = skillGuideKey(skillId);
  const cached = skillGuides[key];
  if (cached?.methods) return cached;
  if (cached?.promise) return cached.promise;
  const promise = (async () => {
    let payload = await wikiApi({
      action: "parse",
      page: skillTrainingPage(skillId),
      prop: "sections",
      redirects: 1,
    });
    let page = payload.parse?.title;
    let sections = payload.parse?.sections || [];
    if (!sections.length && (skillId === "defence" || (state.f2pOnly && (skillId === "attack" || skillId === "strength")))) {
      payload = await wikiApi({
        action: "parse",
        page: state.f2pOnly ? "Free-to-play Melee training" : "Pay-to-play Melee training",
        prop: "sections",
        redirects: 1,
      });
      page = payload.parse?.title;
      sections = payload.parse?.sections || [];
    }
    if (!page) throw new Error("Could not load the wiki training guide.");
    const guide = { page, methods: collectGuideMethods(page, sections) };
    skillGuides[key] = guide;
    return guide;
  })().catch((error) => {
    skillGuides[key] = { error: error.message || "Could not load wiki methods." };
    throw error;
  });
  skillGuides[key] = { promise };
  return promise;
}

function collectGuideMethods(page, sections) {
  const skipStack = [];
  const methods = [];
  for (const section of sections) {
    const level = Number(section.toclevel || section.level || 2);
    while (skipStack.length && skipStack[skipStack.length - 1] >= level) skipStack.pop();
    const skip = SKIP_GUIDE_SECTION.test(section.line);
    if (skip) skipStack.push(level);
    if (skip || skipStack.length) continue;
    methods.push({
      page,
      index: String(section.index),
      title: section.line,
      anchor: section.anchor,
      min: minLevelFromTitle(section.line),
    });
  }
  return methods;
}

function minLevelFromTitle(title) {
  const match = String(title || "").match(/levels?\s+(\d+)/i);
  return match ? Number(match[1]) : 0;
}

async function addSkillMethod(skill, method) {
  const id = `method-${skill.id}-${slug(method.title)}`;
  if (state.playLog.some((item) => item.id === id)) {
    flash(`${method.title} is already on the Play Log.`);
    return;
  }
  flash("Checking wiki prerequisites...");
  let reqs = { skills: method.min > 1 ? [{ skill: skill.id, level: method.min }] : [], quests: [] };
  try {
    reqs = await wikiMethodRequirements(skill, method);
  } catch {
    // Keep the heading level requirement if the section text cannot be loaded.
  }
  insertObtainOrCustom({
    id,
    type: "method",
    title: `Train ${skill.name} with ${method.title}`,
    skill: skill.id,
    wiki: `${method.page}#${method.anchor}`,
    why: `Wiki training method for ${skill.name}.`,
    skills: reqs.skills,
    quests: reqs.quests,
  });
  refreshDerived();
  persist();
  render();
  flash(`Added ${method.title} to the Play Log.`);
}

async function wikiMethodRequirements(skill, method) {
  const payload = await wikiApi({
    action: "parse",
    page: method.page,
    prop: "wikitext",
    section: method.index,
  });
  const text = payload.parse?.wikitext?.["*"] || "";
  return parseMethodRequirements(text, skill.id, method.min);
}

function parseMethodRequirements(text, skillId, minLevel) {
  const skills = [];
  if (minLevel > 1) skills.push({ skill: skillId, level: minLevel });
  const quests = [];
  for (const match of String(text || "").matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
    const quest = findQuest(match[1].replaceAll("_", " ").trim());
    if (quest) quests.push(quest.name);
  }
  for (const match of String(text || "").matchAll(/\{\{Quest\|([^}|]+)/gi)) {
    const quest = findQuest(match[1].trim());
    if (quest) quests.push(quest.name);
  }
  for (const match of String(text || "").matchAll(/\{\{SCP\|([^}|]+)\|(\d{1,2})(?=[|}])/gi)) {
    const id = skillIdFromName(match[1]);
    const level = Number(match[2]);
    if (id && level >= 1 && level <= 99) skills.push({ skill: id, level });
  }
  for (const match of String(text || "").matchAll(
    /(?:require[sd]?|requires|need(?:s|ed)?|must have|minimum(?: of)?|at least)\s+(?:a |an )?(\d+)\s*\[\[([^\]|#]+)/gi
  )) {
    const id = skillIdFromName(match[2]);
    const level = Number(match[1]);
    if (id && level >= 1 && level <= 99) skills.push({ skill: id, level });
  }
  return { skills: mergeSkills(skills), quests: unique(quests) };
}

function skillIdFromName(name) {
  const needle = slug(name);
  return SKILLS.find((skill) => skill.id === needle || slug(skill.name) === needle)?.id || "";
}

async function wikiApi(params) {
  const query = new URLSearchParams({ format: "json", origin: "*", ...params });
  const response = await fetch(`https://oldschool.runescape.wiki/api.php?${query}`);
  if (!response.ok) throw new Error("Wiki lookup failed.");
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.info || "Wiki lookup failed.");
  return payload;
}

function findQuest(name) {
  if (!name) return null;
  if (data.quests[name]) return data.quests[name];
  const needle = slug(name);
  if (questLookup.has(needle)) return questLookup.get(needle);
  const found =
    Object.values(data.quests).find((quest) => quest.id === needle || slug(quest.name) === needle) || null;
  if (Object.keys(data.quests).length) questLookup.set(needle, found);
  return found;
}

function routeIndex(name) {
  const route = data.routes.members;
  const index = route.findIndex((step) => step.title === name);
  return index < 0 ? 9999 : index;
}

function questPoints() {
  return Object.values(data.quests).reduce((sum, quest) => sum + (state.completed[quest.id] ? quest.qp : 0), 0);
}

function summarize() {
  let totalLevel = 0;
  let maxed = 0;
  for (const skill of SKILLS) {
    totalLevel += state.skills[skill.id].level;
    if (state.skills[skill.id].level >= MAX_LEVEL) maxed += 1;
  }
  return { totalLevel, maxed, combat: combatLevel() };
}

function combatLevel() {
  const get = (id) => state.skills[id].level;
  const base = 0.25 * (get("defence") + get("hitpoints") + Math.floor(get("prayer") / 2));
  const melee = 0.325 * (get("attack") + get("strength"));
  const range = 0.325 * Math.floor(get("ranged") * 1.5);
  const mage = 0.325 * Math.floor(get("magic") * 1.5);
  return Math.floor(base + Math.max(melee, range, mage));
}

function skillLevel(id) {
  if (id === "combat") return combatLevel();
  return state.skills[id]?.level || 1;
}

function skillName(id) {
  if (id === "combat") return "Combat";
  return SKILLS.find((skill) => skill.id === id)?.name || id;
}

function defaultSkills() {
  const skills = {};
  for (const skill of SKILLS) {
    skills[skill.id] = { xp: skill.startXp || 0, level: skill.startLevel || 1 };
  }
  return skills;
}

function normalizeSkill(id, level, xp) {
  const skill = SKILLS.find((item) => item.id === id);
  let safeXp = Number(xp);
  if (!Number.isFinite(safeXp) || safeXp < 0) safeXp = skill.startXp || 0;
  safeXp = clamp(Math.floor(safeXp), skill.startXp || 0, MAX_XP);
  return { xp: safeXp, level: Math.max(levelForXp(safeXp), skill.startLevel || 1) };
}

function progressSnapshot() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
}

function exportProgress() {
  const payload = {
    app: "osrs-road-to-mastery",
    version: 2,
    exportedAt: new Date().toISOString(),
    progress: progressSnapshot() || {},
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = URL.createObjectURL(blob);
  link.download = `road-to-mastery-progress-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  flash("Progress exported.");
}

function importProgress(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ""));
      const progress = parsed && parsed.app === "osrs-road-to-mastery" ? parsed.progress : parsed;
      if (!progress || typeof progress !== "object" || Array.isArray(progress)) {
        throw new Error("That file is not a Road to Mastery progress backup.");
      }
      openConfirm(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
        restore();
        refreshDerived();
        persist();
        render();
        flash("Progress imported.");
        setBanner("Imported progress from the backup file.");
      }, "Replace the progress saved in this browser with the backup file?");
    } catch (error) {
      setBanner(error.message || "Could not import that backup.");
    }
  };
  reader.readAsText(file);
}

function openFeedback() {
  const dialog = document.getElementById("feedback");
  document.getElementById("feedback-message").value = "";
  dialog.classList.remove("hidden");
  document.getElementById("feedback-message").focus();
}

function closeFeedback() {
  document.getElementById("feedback").classList.add("hidden");
}

function feedbackReport() {
  const type = document.getElementById("feedback-type").value;
  const message = document.getElementById("feedback-message").value.trim();
  const labels = {
    bug: "Something is broken",
    data: "Wrong or missing game data",
    idea: "Idea for improvement",
  };
  return [
    `Type: ${labels[type] || type}`,
    "",
    message,
    "",
    "App details",
    `Version: ${APP_VERSION}`,
    `Tab: ${state.tab}`,
    `Synced: ${state.player ? "yes" : "no"}`,
    `Mode: ${localApiReady ? "local server" : "public page"}`,
    dataDateLabel(),
    `Browser: ${navigator.userAgent}`,
  ].join("\n");
}

async function submitFeedback(event) {
  event.preventDefault();
  const message = document.getElementById("feedback-message").value.trim();
  if (!message) {
    setBanner("Add a short description before sending feedback.");
    return;
  }
  const report = feedbackReport();
  try {
    await navigator.clipboard.writeText(report);
  } catch {
    // The GitHub issue body still carries the report if copying is blocked.
  }
  if (FEEDBACK_REPO) {
    const type = document.getElementById("feedback-type").value;
    const title = encodeURIComponent(`[${type}] ${message.slice(0, 72)}`);
    const body = encodeURIComponent(report);
    window.open(`https://github.com/${FEEDBACK_REPO}/issues/new?title=${title}&body=${body}`, "_blank", "noopener");
    flash("Feedback report copied. Finish the GitHub issue to send it.");
  } else {
    flash("Feedback report copied. Paste it into a GitHub issue.");
  }
  closeFeedback();
}

function persist() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      tab: state.tab,
      player: state.player,
      skills: state.skills,
      completed: state.completed,
      playLog: state.playLog,
      hideCompleted: state.hideCompleted,
      hideCompletedQuests: state.hideCompletedQuests,
      hideCompletedGoals: state.hideCompletedGoals,
      hideCompletedGoalsDefault: state.hideCompletedGoalsDefault,
      f2pOnly: state.f2pOnly,
      goal200m: state.goal200m,
      questFilter: state.f2pOnly ? "f2p" : "all",
      skillSort: state.skillSort,
      skillDir: state.skillDir,
      onlyUsableMoney: state.onlyUsableMoney,
      moneyF2pOnly: state.f2pOnly,
      ironmanMode: state.ironmanMode,
      bankedGp: state.bankedGp,
      moneyGpHrAsk: state.moneyGpHrAsk,
      moneyGpHrRange: state.moneyGpHrRange,
      moneyOnlyUsableBeforeRange: state.moneyOnlyUsableBeforeRange,
      moneyBankedGoalOpen: state.moneyBankedGoalOpen,
      bankedGpGoal: state.bankedGpGoal,
      moneySearchOpen: state.moneySearchOpen,
      moneyCategories: state.moneyCategories,
      moneyIntensities: state.moneyIntensities,
      moneyKph: state.moneyKph,
      activities: state.activities,
      activitySort: state.activitySort,
      activityDir: state.activityDir,
      expandedSkill: state.expandedSkill,
      expandedGoal: state.expandedGoal,
      syncedAt: state.syncedAt,
    })
  );
}

function restoreMoneyKph(saved) {
  const next = {};
  if (!saved || typeof saved !== "object") return next;
  for (const [id, value] of Object.entries(saved)) {
    const amount = Number(value);
    if (id && Number.isFinite(amount) && amount > 0) next[id] = amount;
  }
  return next;
}

function restore() {
  try {
    if (!localStorage.getItem(STORAGE_KEY)) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) localStorage.setItem(STORAGE_KEY, legacy);
    }
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved) return;
    Object.assign(state, {
      tab: saved.tab || "play",
      player: saved.player || "",
      completed: saved.completed || {},
      playLog: saved.playLog || [],
      hideCompleted: saved.hideCompleted !== false,
      hideCompletedQuests: saved.hideCompletedQuests !== false,
      hideCompletedGoals: restoreHideCompletedGoals(saved.hideCompletedGoals),
      hideCompletedGoalsDefault:
        saved.hideCompletedGoals && typeof saved.hideCompletedGoals === "object"
          ? saved.hideCompletedGoalsDefault !== false
          : saved.hideCompletedQuests !== false,
      f2pOnly: Boolean(saved.f2pOnly) || saved.questFilter === "f2p" || Boolean(saved.moneyF2pOnly),
      goal200m: Boolean(saved.goal200m),
      questFilter: Boolean(saved.f2pOnly) || saved.questFilter === "f2p" || Boolean(saved.moneyF2pOnly) ? "f2p" : "all",
      skillSort: ["level", "xp", "time", "next", "maxed"].includes(saved.skillSort) ? (saved.skillSort === "next" ? "time" : saved.skillSort) : "xp",
      skillDir: saved.skillDir === "asc" ? "asc" : "desc",
      onlyUsableMoney: saved.onlyUsableMoney !== false,
      moneyF2pOnly: Boolean(saved.f2pOnly) || saved.questFilter === "f2p" || Boolean(saved.moneyF2pOnly),
      ironmanMode: Boolean(saved.ironmanMode),
      bankedGp: Number(saved.bankedGp) || 0,
      moneyGpHrAsk: Boolean(saved.moneyGpHrAsk),
      moneyGpHrRange: MONEY_GP_HR_RANGES.some((range) => range.id === saved.moneyGpHrRange) ? saved.moneyGpHrRange : "",
      moneyOnlyUsableBeforeRange: typeof saved.moneyOnlyUsableBeforeRange === "boolean" ? saved.moneyOnlyUsableBeforeRange : null,
      moneyBankedGoalOpen: Boolean(saved.moneyBankedGoalOpen),
      bankedGpGoal: Number(saved.bankedGpGoal) || 0,
      moneySearchOpen: Boolean(saved.moneySearchOpen),
      moneyCategories: Array.isArray(saved.moneyCategories) ? saved.moneyCategories.filter((name) => typeof name === "string") : null,
      moneyIntensities: Array.isArray(saved.moneyIntensities)
        ? saved.moneyIntensities.filter((name) => MONEY_INTENSITIES.includes(name))
        : null,
      moneyKph: restoreMoneyKph(saved.moneyKph),
      activities: Array.isArray(saved.activities) ? saved.activities : [],
      activitySort: ["rank", "score"].includes(saved.activitySort) ? saved.activitySort : "name",
      activityDir: saved.activityDir === "desc" ? "desc" : "asc",
      expandedSkill: saved.expandedSkill || null,
      expandedGoal: saved.expandedGoal || null,
      syncedAt: saved.syncedAt || "",
    });
    for (const skill of SKILLS) {
      const entry = saved.skills?.[skill.id];
      if (entry) state.skills[skill.id] = normalizeSkill(skill.id, entry.level, entry.xp);
    }
    syncBankedGpGoalFloor();
  } catch {
    // Ignore broken local data.
  }
}

function iconFor(item) {
  if (item.type === "train") return skillImg(item.skill === "combat" ? "Attack" : skillName(item.skill));
  if (item.type === "method") return skillImg(skillName(item.skill));
  if (item.type === "money") {
    const method = data.money.find((entry) => entry.id === item.moneyId);
    return itemImg(method?.outputs?.[0]?.name || method?.inputs?.[0]?.name || "Coins");
  }
  if (item.type === "obtain") return itemImg(item.itemName);
  if (item.type === "quest" || item.type === "miniquest") return questIcon(item.title);
  if (item.type === "goal") return goalIcon(item);
  const recommended = parseRecommendedTrainTitle(item.title);
  if (item.type === "custom" && recommended) return skillImg(skillName(recommended.skillId));
  return `<span class="placeholder">·</span>`;
}

function titleHtml(item) {
  const title = item.type === "money" ? cleanMoneyTitle(item.title) : item.title;
  const recommended = item.type === "custom" ? parseRecommendedTrainTitle(item.title) : null;
  const wiki = recommended ? methodWikiTarget(recommended.skillId, recommended.method) : item.wiki;
  if (wiki) return `<a href="${wikiUrl(wiki)}" target="_blank" rel="noreferrer">${escapeHtml(title)}</a>`;
  return escapeHtml(title);
}

function skillImg(name) {
  return imgTag(`${name.replaceAll(" ", "_")}_icon.png`, name);
}

function questIcon(name) {
  return imgTag("Quest_point_icon.png", name);
}

function itemImg(name) {
  return imgTag(itemIconFile(name), name, "Jagex_small_logo.png");
}

function itemIconFile(name) {
  if (String(name) === "Coins") return "Coins_10000.png";
  const mapped = mappingEntry(name);
  if (mapped?.icon) return mapped.icon;
  const lookedUp = data.itemIcons[String(name || "").toLowerCase()];
  if (lookedUp) return lookedUp;
  return `${String(name).replaceAll(" ", "_")}.png`;
}

function goalIcon(item) {
  const html = imgTag(item.icon || "Clue_scroll.png", item.title);
  if (item.mark === "defeated" || String(item.id || "").startsWith("boss-")) {
    return html.replace('class="icon"', 'class="icon boss-icon"');
  }
  return html;
}

function imgTag(file, alt, failFile) {
  const safeFile = String(file).replaceAll(" ", "_");
  const src = "https://oldschool.runescape.wiki/images/" + safeFile;
  const fallback = WIKI_IMG + encodeURIComponent(safeFile);
  const failSrc = failFile ? "https://oldschool.runescape.wiki/images/" + String(failFile).replaceAll(" ", "_") : "";
  const label = escapeHtml(String(alt).slice(0, 2));
  const lastResort = failSrc
    ? `if(this.dataset.fallback==='1'){this.dataset.fallback='2';this.src='${failSrc}'}else{this.replaceWith(Object.assign(document.createElement('span'),{className:'placeholder',textContent:'${label}'}))}`
    : `this.replaceWith(Object.assign(document.createElement('span'),{className:'placeholder',textContent:'${label}'}))`;
  return `<img class="icon" src="${src}" alt="${escapeHtml(alt)}" onerror="if(!this.dataset.fallback){this.dataset.fallback='1';this.src='${fallback}'}else{${lastResort}}" />`;
}

function wikiUrl(page) {
  const raw = String(page || "");
  const hashAt = raw.indexOf("#");
  const name = hashAt >= 0 ? raw.slice(0, hashAt) : raw;
  const hash = hashAt >= 0 ? raw.slice(hashAt + 1) : "";
  const base = "https://oldschool.runescape.wiki/w/" + encodeURIComponent(name.replaceAll(" ", "_"));
  return hash ? `${base}#${hash.replaceAll(" ", "_")}` : base;
}

function setBanner(message) {
  ui.banner.textContent = plainFontText(message);
  syncBanner();
}

function syncBanner() {
  const ready = ui.banner.textContent.startsWith("Ready. Last sync");
  ui.banner.classList.toggle("hidden", ready && state.tab !== "account");
}

function flash(message) {
  ui.toast.textContent = plainFontText(message);
  ui.toast.classList.remove("hidden");
  window.clearTimeout(flash.timer);
  flash.timer = window.setTimeout(() => ui.toast.classList.add("hidden"), 1800);
}

function geTax(price) {
  return Math.max(0, price - Math.min(5_000_000, Math.floor(price * 0.02)));
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-AU").format(Math.round(value || 0));
}

function formatXpRate(value) {
  const amount = Math.round(Number(value) || 0);
  if (Math.abs(amount) <= 1000) return formatNumber(amount);
  const thousands = amount / 1000;
  const rounded = Math.round(thousands * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}k`;
}

function formatGp(value) {
  const amount = Math.round(value || 0);
  if (Math.abs(amount) >= 1_000_000) return `${(amount / 1_000_000).toFixed(2)}M`;
  if (Math.abs(amount) >= 10_000) return `${Math.round(amount / 1000)}k`;
  return formatNumber(amount);
}

function slug(name) {
  return String(name || "")
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function plainFontText(value) {
  return String(value ?? "")
    .replaceAll("…", "...")
    .replaceAll("–", "-")
    .replaceAll("‘", "'")
    .replaceAll("’", "'")
    .replaceAll("“", "\"")
    .replaceAll("”", "\"")
    .replaceAll("•", "·")
    .replaceAll("−", "-");
}

function escapeHtml(value) {
  return plainFontText(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function levelForXp(xp) {
  let level = 1;
  for (let i = 1; i < XP_TABLE.length; i += 1) {
    if (xp >= XP_TABLE[i]) level = i;
    else break;
  }
  return Math.min(level, MAX_LEVEL);
}

function buildXpTable() {
  const table = [0, 0];
  let points = 0;
  for (let level = 1; level < MAX_LEVEL; level += 1) {
    points += Math.floor(level + 300 * 2 ** (level / 7));
    table[level + 1] = Math.floor(points / 4);
  }
  return table;
}
