"use strict";
/* VOXIS 纯单机版：界面+词库全在 APK 内，零联网。
   发音只有美音 = APK 内置离线模型（原生插件 VoxisTts）。 */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const BOOKS = [
  { id: "cet4", label: "四级" }, { id: "cet6", label: "六级" },
  { id: "ielts", label: "雅思" }, { id: "daily", label: "高频日常词" }
];
const bookLabel = id => (BOOKS.find(b => b.id === id) || {}).label || id;

/* ---------------- 本地状态 ---------------- */
const LS_KEY = "voxis_v1";
let S = {
  settings: { speed: 1, autoRead: false, theme: "#0a84ff", dark: "auto", frost: true },
  profile: { name: "世", sig: "慢慢学，一天一点点。", school: "东京大学", country: "日本",
             gender: "男", age: "18岁", avatar: "", cover: "", coverScope: "half", learnBg: "", learnBgScope: "half" },
  favs: {}, likes: {}, learned: {}, srs: {},
  today: { date: "", know: 0, fuzzy: 0, unknown: 0 }
};
function reloadState() { // 从本地存储重读最新状态（手势刷新/进页面时用）
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    S.settings = Object.assign(S.settings, p.settings || {});
    S.profile = Object.assign(S.profile, p.profile || {});
    S.favs = p.favs || {}; S.likes = p.likes || {}; S.learned = p.learned || {};
    S.srs = p.srs || {}; S.today = p.today || S.today;
    delete S.settings.accent; // v2.1 起只有美音，旧口音设置直接丢弃
  } catch (e) {}
}
reloadState();
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { toast("本地空间不够，图片没存下"); } }
function todayStr() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth()+1) + "-" + d.getDate(); }
if (S.today.date !== todayStr()) { S.today = { date: todayStr(), know: 0, fuzzy: 0, unknown: 0 }; }

/* ---------------- 词库 ---------------- */
const bookData = {};           // id -> words[]
const wordIndex = new Map();   // word(lower) -> {book, e}
async function loadBook(id) {
  if (bookData[id]) return bookData[id];
  const r = await fetch("data/" + id + ".json");
  const d = await r.json();
  bookData[id] = d.words;
  for (const e of d.words) { const k = e.w.toLowerCase(); if (!wordIndex.has(k)) wordIndex.set(k, { book: id, e }); }
  return d.words;
}
async function loadAllBooks() { for (const b of BOOKS) await loadBook(b.id); }
function lookup(word) { return wordIndex.get(String(word).toLowerCase()) || null; }
function meaningOf(e) { return (e.t || []).map(x => (x[0] ? x[0] + " " : "") + x[1]).join("；"); }
function phonOf(e) { return e.us ? "/" + e.us + "/" : ""; }

/* ---------------- 发音（只有美音） ----------------
   原生离线模型插件（APK 内）；没有插件时（电脑预览）用系统 en-US 兜底。 */
let speakSeq = 0;
function nativeTts() {
  try { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VoxisTts) || null; }
  catch (e) { return null; }
}
function sysSpeak(text, lang, rate) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = rate;
  try {
    const vs = speechSynthesis.getVoices() || [];
    const norm = v => (v.lang || "").replace("_", "-").toLowerCase();
    u.voice = vs.find(v => norm(v) === lang.toLowerCase())
           || vs.find(v => norm(v).startsWith(lang.slice(0, 2).toLowerCase())) || null;
  } catch (e) {}
  speechSynthesis.speak(u);
}
function speak(text) {
  if (!text) return;
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (!clean) return;
  stopSpeak();
  const seq = ++speakSeq;
  const rate = S.settings.speed || 1;
  const nt = nativeTts();
  if (nt && nt.speak) {
    nt.speak({ text: clean, rate: rate }).catch(() => { if (seq === speakSeq) sysSpeak(clean, "en-US", rate); });
  } else sysSpeak(clean, "en-US", rate);
}
function stopSpeak() {
  speakSeq++;
  try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) {}
  const nt = nativeTts();
  if (nt && nt.stop) nt.stop().catch(() => {});
}
if ("speechSynthesis" in window) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; } catch (e) {} }

/* ---------------- 小工具 ---------------- */
let toastTimer = null;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 1800);
}
function mulberry32(a) { return function() { a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function shuffled(arr, rnd) { const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function openSheet(html) { $("#sheetBody").innerHTML = html; $("#sheetWrap").classList.remove("hidden"); $("#sheetBody").scrollTop = 0; }
function closeSheet() { $("#sheetWrap").classList.add("hidden"); }
$("#sheetMask").addEventListener("click", closeSheet);

/* 收藏/喜欢（全站同一份数据，点了立刻变） */
function isFav(w) { return !!S.favs[w]; }
function setFav(w, book, cls) { // cls: null=未分类, know/fuzzy/unknown
  if (cls === undefined) { if (S.favs[w]) delete S.favs[w]; else S.favs[w] = { cls: null, book: book, ts: Date.now() }; }
  else S.favs[w] = { cls: cls, book: book, ts: Date.now() };
  save();
}
function toggleLike(w) { if (S.likes[w]) delete S.likes[w]; else S.likes[w] = 1; save(); return !!S.likes[w]; }
function markLearned(w, cls) {
  S.learned[w] = todayStr();
  if (S.today.date !== todayStr()) S.today = { date: todayStr(), know: 0, fuzzy: 0, unknown: 0 };
  if (cls === "know") S.today.know++; else if (cls === "fuzzy") S.today.fuzzy++; else if (cls === "unknown") S.today.unknown++;
  const steps = [1, 3, 7, 15, 30];
  const cur = S.srs[w] || { step: 0 };
  cur.step = cls === "know" ? Math.min(cur.step + 1, steps.length - 1) : 0;
  cur.due = Date.now() + steps[cur.step] * 86400000;
  S.srs[w] = cur; save(); renderTodayStat();
}
function renderTodayStat() {
  const favN = Object.keys(S.favs).length;
  $("#todayStat").textContent = "今日 认" + S.today.know + " 模" + S.today.fuzzy + " 不" + S.today.unknown + " · 收藏 " + favN;
}

/* ---------------- 主题/设置应用 ---------------- */
function applySettings() {
  document.documentElement.style.setProperty("--accent", S.settings.theme);
  const dark = S.settings.dark === "dark" ||
    (S.settings.dark === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  document.body.classList.toggle("dark", !!dark);
  document.body.classList.toggle("noFrost", !S.settings.frost);
  $$("#speedSeg button").forEach(b => b.classList.toggle("on", parseFloat(b.dataset.speed) === S.settings.speed));
  $("#autoReadChk").checked = !!S.settings.autoRead;
  applyLearnBg();
  renderTodayStat();
}
$("#speedSeg").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  S.settings.speed = parseFloat(b.dataset.speed); save(); applySettings();
});
$("#autoReadChk").addEventListener("change", e => { S.settings.autoRead = e.target.checked; save(); });

/* ---------------- 底部栏：点选 + 拖动玻璃泡 ---------------- */
let currentPage = "learn";
const tabOrder = ["home", "learn", "me"];
function moveBubble(idx, instant) {
  const bar = $("#tabbar"), bub = $("#tabBubble");
  const w = (bar.clientWidth - 10) / 3;
  bub.style.width = w + "px";
  bub.style.transition = instant ? "none" : "";
  bub.style.transform = "translateX(" + (idx * w) + "px)";
}
function showPage(page) {
  if (page !== currentPage) stopSpeak();
  currentPage = page;
  tabOrder.forEach(p => $("#page-" + p).classList.toggle("active", p === page));
  $$(".tabBtn").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  moveBubble(tabOrder.indexOf(page));
  if (page === "me") { reloadState(); renderMe(); } // 进「我的」永远是最新收藏/喜欢/已学
  if (page === "learn" && currentSub === "favbook") { reloadState(); renderFavBook(); }
  if (page === "home") maybeAutoReadFeed();
}
$$(".tabBtn").forEach(b => b.addEventListener("click", () => showPage(b.dataset.page)));
(function tabDrag() {
  const bar = $("#tabbar"); let dragging = false, startX = 0, startIdx = 1, moved = false;
  bar.addEventListener("pointerdown", e => { dragging = true; moved = false; startX = e.clientX;
    startIdx = tabOrder.indexOf(currentPage); bar.setPointerCapture(e.pointerId); });
  bar.addEventListener("pointermove", e => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    if (!moved) return;
    const w = (bar.clientWidth - 10) / 3;
    let pos = startIdx * w + dx;
    const max = 2 * w, over = 28; // 橡皮筋：最多 overshoot 约一个字
    if (pos < 0) pos = -over * (1 - Math.exp(pos / over));
    if (pos > max) pos = max + over * (1 - Math.exp(-(pos - max) / over));
    const bub = $("#tabBubble");
    bub.style.transition = "none"; bub.style.width = w + "px";
    bub.style.transform = "translateX(" + pos + "px) scale(1.06)";
    const near = Math.max(0, Math.min(2, Math.round(pos / w)));
    $$(".tabBtn").forEach((b, i) => b.classList.toggle("active", i === near)); // 只有一个蓝
  });
  const end = e => {
    if (!dragging) return; dragging = false;
    if (!moved) return;
    const w = (bar.clientWidth - 10) / 3;
    const idx = Math.max(0, Math.min(2, Math.round((startIdx * w + (e.clientX - startX)) / w)));
    showPage(tabOrder[idx]);
  };
  bar.addEventListener("pointerup", end); bar.addEventListener("pointercancel", end);
})();
window.addEventListener("resize", () => moveBubble(tabOrder.indexOf(currentPage), true));

/* ---------------- 深挖 / 单词详情（离线，只用词库数据） ---------------- */
function deepHtml(book, e) {
  const senses = (e.t || []).map((x, i) =>
    '<div class="ruleLine"><b>意思' + (i + 1) + "</b>　" + esc(x[0]) + " " + esc(x[1]) + "</div>").join("");
  const phrases = (e.p || []).map(p =>
    '<button class="dialogLine" data-say="' + esc(p[0]) + '"><div class="en">' + esc(p[0]) +
    '</div><div class="zh">' + esc(p[1]) + "　🔊 点读</div></button>").join("");
  const sents = (e.s || []).slice().sort((a, b) => a[0].length - b[0].length).map(s =>
    '<button class="dialogLine" data-say="' + esc(s[0]) + '"><div class="en">' + esc(s[0]) +
    '</div><div class="zh">' + esc(s[1]) + "　🔊 点读</div></button>").join("");
  const syn = (e.y || []).length
    ? '<h3 class="secTitle">近义词 / 易混词</h3><div class="chipRow">' +
      e.y.map(y => '<button class="chip" data-say="' + esc(y) + '">' + esc(y) + " 🔊</button>").join("") + "</div>" : "";
  return '<div class="bigWord">' + esc(e.w) + '</div><div class="phon">' + esc(phonOf(e)) +
    '　<span class="tag">' + esc(bookLabel(book)) + '</span></div>' +
    '<div class="btnRow"><button class="btn primary" data-say="' + esc(e.w) + '">🔊 读单词</button>' +
    '<button class="btn' + (isFav(e.w) ? " marked" : "") + '" id="deepFav">' + (isFav(e.w) ? "★ 已收藏" : "☆ 收藏") + "</button></div>" +
    '<h3 class="secTitle">核心意思</h3>' + (senses || '<div class="muted">词库里暂无释义</div>') +
    (phrases ? '<h3 class="secTitle">常用短语</h3>' + phrases : "") +
    (sents ? '<h3 class="secTitle">例句（简单→难）</h3>' + sents : "") + syn +
    '<div class="muted small" style="margin-top:14px">深挖内容来自内置词库数据，纯离线。</div>';
}
function openDeep(book, e) {
  openSheet(deepHtml(book, e));
  const f = $("#deepFav");
  if (f) f.addEventListener("click", () => {
    setFav(e.w, book); f.textContent = isFav(e.w) ? "★ 已收藏" : "☆ 收藏";
    f.classList.toggle("marked", isFav(e.w)); renderTodayStat(); refreshFavButtons(e.w);
  });
}
function openQuoteDeep(q) {
  const key = "quote:" + q.id;
  openSheet('<div class="feedTags" style="margin-bottom:10px"><span class="tag">名言</span></div>' +
    '<div class="quoteBig">“' + esc(q.en) + '”</div>' +
    '<div class="phon">— ' + esc(q.author) + '</div>' +
    '<div class="meaning">' + esc(q.zh) + "</div>" +
    '<div class="btnRow"><button class="btn primary" data-say="' + esc(q.en) + '">🔊 读名言</button>' +
    '<button class="btn' + (isFav(key) ? " marked" : "") + '" id="deepFav">' + (isFav(key) ? "★ 已收藏" : "☆ 收藏") + "</button></div>");
  const f = $("#deepFav");
  if (f) f.addEventListener("click", () => {
    setFav(key, "quotes"); f.textContent = isFav(key) ? "★ 已收藏" : "☆ 收藏";
    f.classList.toggle("marked", isFav(key)); renderTodayStat(); refreshFavButtons(key);
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-say]");
  if (b) { e.stopPropagation(); speak(b.dataset.say); }
});
function refreshFavButtons(word) {
  $$('[data-favword="' + CSS.escape(word) + '"]').forEach(b => {
    b.classList.toggle("on", isFav(word));
    const star = b.querySelector(".rc"); if (star) star.textContent = isFav(word) ? "★" : "☆";
  });
}


/* 名言（内置，英文原句 + 作者 + 中文翻译，点卡美音朗读） */
const QUOTES = [
["When something is important enough, you do it even if the odds are not in your favor.","Elon Musk","当一件事足够重要时，即使胜算不大，你也要去做。"],
["I think it is possible for ordinary people to choose to be extraordinary.","Elon Musk","我认为普通人也可以选择变得非凡。"],
["Stay hungry, stay foolish.","Steve Jobs","求知若饥，虚心若愚。"],
["The only way to do great work is to love what you do.","Steve Jobs","成就伟业的唯一途径，就是热爱你所做的事。"],
["Innovation distinguishes between a leader and a follower.","Steve Jobs","创新是领导者与跟随者的区别。"],
["Imagination is more important than knowledge.","Albert Einstein","想象力比知识更重要。"],
["Life is like riding a bicycle. To keep your balance, you must keep moving.","Albert Einstein","人生就像骑自行车，想保持平衡，就得一直向前。"],
["In the middle of difficulty lies opportunity.","Albert Einstein","困难之中，藏着机会。"],
["Success is not final, failure is not fatal: it is the courage to continue that counts.","Winston Churchill","成功不是终点，失败也不是末日，重要的是继续前行的勇气。"],
["If you're going through hell, keep going.","Winston Churchill","如果你正经历地狱，那就继续走下去。"],
["The only thing we have to fear is fear itself.","Franklin D. Roosevelt","我们唯一需要恐惧的，就是恐惧本身。"],
["Believe you can and you're halfway there.","Theodore Roosevelt","相信你能做到，你就已经成功了一半。"],
["Do what you can, with what you have, where you are.","Theodore Roosevelt","在你所在之处，用你所有之物，做你能做之事。"],
["The best and most beautiful things in the world cannot be seen or even touched. They must be felt with the heart.","Helen Keller","世上最美好、最美丽的事物，看不见也摸不着，必须用心去感受。"],
["Alone we can do so little; together we can do so much.","Helen Keller","一个人能做的很少，一起能做的很多。"],
["The secret of getting ahead is getting started.","Mark Twain","领先的秘诀，就是开始行动。"],
["Twenty years from now you will be more disappointed by the things you didn't do than by the ones you did do.","Mark Twain","二十年后，让你更失望的会是那些你没做的事，而不是你做过的事。"],
["Be yourself; everyone else is already taken.","Oscar Wilde","做你自己吧，别人都已经有人做了。"],
["We are all in the gutter, but some of us are looking at the stars.","Oscar Wilde","我们都在阴沟里，但总有人仰望星空。"],
["Be the change that you wish to see in the world.","Mahatma Gandhi","成为你希望在世界上看到的改变。"],
["The future depends on what you do today.","Mahatma Gandhi","未来取决于你今天所做的事。"],
["It always seems impossible until it's done.","Nelson Mandela","事情在做成之前，总是看似不可能。"],
["Education is the most powerful weapon which you can use to change the world.","Nelson Mandela","教育是你能用来改变世界的最强大的武器。"],
["The more I study, the more insatiable do I feel my genius for it to be.","Ada Lovelace","我学得越多，就越觉得自己对学习的渴望永不满足。"],
["One never notices what has been done; one can only see what remains to be done.","Marie Curie","人从不注意已经做完的，只看见还有什么没做完。"],
["Genius is one percent inspiration and ninety-nine percent perspiration.","Thomas Edison","天才是百分之一的灵感，加上百分之九十九的汗水。"],
["I have not failed. I've just found 10,000 ways that won't work.","Thomas Edison","我没有失败，我只是发现了一万种行不通的方法。"],
["Whether you think you can or you think you can't, you're right.","Henry Ford","无论你认为自己能还是不能，你都是对的。"],
["If I had asked people what they wanted, they would have said faster horses.","Henry Ford","如果我问人们想要什么，他们会说要更快的马。"],
["The journey of a thousand miles begins with a single step.","Lao Tzu","千里之行，始于足下。"],
["Knowing yourself is the beginning of all wisdom.","Aristotle","认识自己，是一切智慧的开端。"],
["We are what we repeatedly do. Excellence, then, is not an act, but a habit.","Aristotle","我们重复做的事造就了我们。卓越不是一种行为，而是一种习惯。"],
["The unexamined life is not worth living.","Socrates","未经审视的人生不值得过。"],
["I know that I know nothing.","Socrates","我只知道我一无所知。"],
["That which does not kill us makes us stronger.","Friedrich Nietzsche","那些杀不死我们的，终将使我们更强大。"],
["He who has a why to live can bear almost any how.","Friedrich Nietzsche","一个人知道自己为什么而活，就能忍受任何一种生活。"],
["To be, or not to be, that is the question.","William Shakespeare","生存还是毁灭，这是一个问题。"],
["All the world's a stage, and all the men and women merely players.","William Shakespeare","全世界是一个舞台，所有男女都只是演员。"],
["It is never too late to be what you might have been.","George Eliot","成为你本可以成为的人，永远不晚。"],
["No one can make you feel inferior without your consent.","Eleanor Roosevelt","未经你的同意，没有人能让你感到自卑。"],
["The future belongs to those who believe in the beauty of their dreams.","Eleanor Roosevelt","未来属于那些相信梦想之美的人。"],
["In three words I can sum up everything I've learned about life: it goes on.","Robert Frost","我可以用三个词总结人生的一切：它还在继续。"],
["Two roads diverged in a wood, and I took the one less traveled by.","Robert Frost","林中有两条路，我选择了人迹更少的那一条。"],
["Hope is the thing with feathers that perches in the soul.","Emily Dickinson","希望是栖息在灵魂中的羽毛之物。"],
["There is no greater agony than bearing an untold story inside you.","Maya Angelou","没有什么痛苦比心里藏着一个未讲述的故事更大。"],
["You may encounter many defeats, but you must not be defeated.","Maya Angelou","你可能会遭遇许多失败，但你绝不能被打败。"],
["Darkness cannot drive out darkness; only light can do that.","Martin Luther King Jr.","黑暗驱逐不了黑暗，只有光可以。"],
["The time is always right to do what is right.","Martin Luther King Jr.","做正确的事，任何时候都是对的时机。"],
["Ask not what your country can do for you; ask what you can do for your country.","John F. Kennedy","不要问国家能为你做什么，要问你能为国家做什么。"],
["That's one small step for a man, one giant leap for mankind.","Neil Armstrong","这是我个人的一小步，却是人类的一大步。"],
["The beginning is the most important part of the work.","Plato","开始，是工作中最重要的一部分。"],
["Simplicity is the ultimate sophistication.","Leonardo da Vinci","简约是极致的精致。"],
["Learning never exhausts the mind.","Leonardo da Vinci","学习永远不会使心灵疲惫。"],
["Quality means doing it right when no one is looking.","Henry Ford","品质，就是没人看着的时候也把事情做对。"],
["It does not matter how slowly you go as long as you do not stop.","Confucius","只要不停止，走得再慢也没有关系。"],
["Everything has beauty, but not everyone sees it.","Confucius","一切都有美，但不是每个人都看得见。"],
["The best time to plant a tree was twenty years ago. The second best time is now.","Chinese Proverb","种一棵树最好的时间是二十年前，其次是现在。"],
["In the midst of chaos, there is also opportunity.","Sun Tzu","混乱之中，也藏着机会。"],
["What we achieve inwardly will change outer reality.","Plutarch","内在的成就，会改变外在的现实。"],
["Happiness depends upon ourselves.","Aristotle","幸福取决于我们自己。"],
["Turn your wounds into wisdom.","Oprah Winfrey","把你的伤口变成智慧。"],
["The biggest adventure you can take is to live the life of your dreams.","Oprah Winfrey","你能经历的最大冒险，就是过你梦想中的生活。"],
["Do not wait to strike till the iron is hot; but make it hot by striking.","William Butler Yeats","不要等铁热了再打，要靠打让它变热。"],
["Education is not the filling of a pail, but the lighting of a fire.","William Butler Yeats","教育不是灌满一桶水，而是点燃一把火。"],
["It is not the strongest of the species that survives, nor the most intelligent, but the one most responsive to change.","Charles Darwin","生存下来的不是最强壮的，也不是最聪明的，而是最能适应变化的。"],
["Nothing in life is to be feared, it is only to be understood. Now is the time to understand more, so that we may fear less.","Marie Curie","生活中没有什么可怕的，只有需要理解的。现在是理解更多的时候，这样我们就能少一点恐惧。"]
].map((q, i) => ({ id: "q" + i, en: q[0], author: q[1], zh: q[2] }));
const quoteById = id => QUOTES.find(q => q.id === id) || null;

/* 学习页背景：半面 = 上半屏，整页 = 铺满整个学习页；选完立刻生效 */
function applyLearnBg() {
  const layer = $("#learnBgLayer"); if (!layer) return;
  const bg = S.profile.learnBg || "";
  layer.classList.toggle("hidden", !bg);
  layer.classList.toggle("full", S.profile.learnBgScope === "full");
  layer.classList.toggle("half", S.profile.learnBgScope !== "full");
  layer.style.backgroundImage = bg ? 'url("' + bg + '")' : "";
  document.body.classList.toggle("hasLearnBg", !!bg);
}

/* ---------------- 主页 feed ---------------- */
let feedFilter = "all", feedSeed = Date.now(), feedItems = [], feedRendered = 0, feedCurrent = 0;
const FEED_FILTERS = [["all", "全部"], ["cet4", "四级"], ["cet6", "六级"], ["ielts", "雅思"], ["daily", "日常"], ["quotes", "名言"]];
function renderFeedFilters() {
  $("#feedFilters").innerHTML = FEED_FILTERS.map(f =>
    '<button class="feedChip' + (feedFilter === f[0] ? " on" : "") + '" data-ff="' + f[0] + '">' + f[1] + "</button>").join("") +
    '<button class="feedChip" data-ff="__new">换一批</button>';
}
$("#feedFilters").addEventListener("click", e => {
  const b = e.target.closest("[data-ff]"); if (!b) return;
  if (b.dataset.ff === "__new") {
    feedSeed = Date.now() + Math.floor(Math.random() * 100000);
  } else feedFilter = b.dataset.ff;
  renderFeedFilters(); buildFeed();
});
function feedPool() {
  const ids = feedFilter === "all" ? BOOKS.map(b => b.id) : [feedFilter];
  const pool = [];
  for (const id of ids) for (const e of (bookData[id] || [])) pool.push({ book: id, e });
  return pool;
}
function buildFeed() {
  stopSpeak();
  const rnd = mulberry32(hashStr(feedFilter + ":" + feedSeed));
  if (feedFilter === "quotes") {
    feedItems = shuffled(QUOTES, rnd).map(q => ({ quote: q, bg: Math.floor(rnd() * 8) }));
  } else {
    const pool = shuffled(feedPool(), rnd);
    feedItems = pool.slice(0, 400).map(it => {
      const useSentence = it.e.s && it.e.s.length && rnd() < 0.3;
      return { book: it.book, e: it.e, sentence: useSentence ? it.e.s[0] : null, bg: Math.floor(rnd() * 8) };
    });
    if (feedFilter === "all") { // 全部里偶尔混入名言，约每 7 张一张
      const qs = shuffled(QUOTES, rnd);
      for (let i = 6, qi = 0; i < feedItems.length && qi < qs.length; i += 7, qi++)
        feedItems.splice(i, 0, { quote: qs[qi], bg: Math.floor(rnd() * 8) });
    }
  }
  feedRendered = 0; feedCurrent = 0;
  $("#feed").innerHTML = ""; $("#feed").scrollTop = 0;
  appendFeedCards(12);
}
function feedCardHtml(it, idx) {
  const ghost = '<div class="feedGhost">' + String(idx + 1).padStart(2, "0") + "</div>";
  if (it.quote) {
    const q = it.quote, key = "quote:" + q.id, fav = isFav(key), liked = !!S.likes[key];
    return '<div class="feedCard bg' + it.bg + (it.bg === 7 ? " darkCard" : "") + '" data-idx="' + idx +
      '" data-saycard="' + esc(q.en) + '">' + ghost +
      '<div class="feedInner"><div class="feedTags"><span>名言</span><span>' + esc(q.author) + "</span></div>" +
      '<div class="feedQuote">“' + esc(q.en) + '”</div>' +
      '<div class="feedAuthor">— ' + esc(q.author) + '</div>' +
      '<div class="feedMean">' + esc(q.zh) + "</div>" +
      '<button class="feedPlay" data-say="' + esc(q.en) + '">▶ 点卡片听发音</button></div>' +
      '<div class="feedRail">' +
        '<button class="railBtn' + (liked ? " liked" : "") + '" data-like="' + key + '"><span class="rc">' + (liked ? "♥" : "♡") + '</span>喜欢</button>' +
        '<button class="railBtn" data-deepquote="' + idx + '"><span class="rc">⌕</span>深挖</button>' +
        '<button class="railBtn' + (fav ? " on" : "") + '" data-favword="' + key + '" data-favbook="quotes"><span class="rc">' + (fav ? "★" : "☆") + '</span>收藏</button>' +
      "</div>" +
      '<div class="feedCaption"><div class="who">@世的英语</div><div class="cap">' + esc(q.author) +
      '</div><div class="hash">#名言 #英语学习 #VOXIS</div></div></div>';
  }
  const e = it.e, fav = isFav(e.w), liked = !!S.likes[e.w];
  const main = it.sentence
    ? '<div class="feedSentence">' + esc(it.sentence[0]) + '</div><div class="feedMean">' + esc(it.sentence[1]) + "</div>"
    : '<div class="feedWord' + (e.w.length > 12 ? " long" : "") + '">' + esc(e.w) + "</div>" +
      '<div class="feedPhon">' + esc(phonOf(e)) + '</div><div class="feedMean">' + esc(meaningOf(e)) + "</div>" +
      (e.s && e.s[0] ? '<div class="feedEx"><div>' + esc(e.s[0][0]) + '</div><div class="zh">' + esc(e.s[0][1]) + "</div></div>" : "");
  const sayText = it.sentence ? it.sentence[0] : e.w;
  return '<div class="feedCard bg' + it.bg + (it.bg === 7 ? " darkCard" : "") + '" data-idx="' + idx + '" data-saycard="' + esc(sayText) + '">' + ghost +
    '<div class="feedInner"><div class="feedTags"><span>' + esc(bookLabel(it.book)) + "</span><span>" +
    (it.sentence ? "句子" : "单词") + "</span></div>" + main +
    '<button class="feedPlay" data-say="' + esc(sayText) + '">▶ 点卡片听发音</button></div>' +
    '<div class="feedRail">' +
      '<button class="railBtn' + (liked ? " liked" : "") + '" data-like="' + esc(e.w) + '"><span class="rc">' + (liked ? "♥" : "♡") + '</span>喜欢</button>' +
      '<button class="railBtn" data-deep="' + idx + '"><span class="rc">⌕</span>深挖</button>' +
      '<button class="railBtn' + (fav ? " on" : "") + '" data-favword="' + esc(e.w) + '" data-favbook="' + it.book + '"><span class="rc">' + (fav ? "★" : "☆") + '</span>收藏</button>' +
    "</div>" +
    '<div class="feedCaption"><div class="who">@世的英语</div><div class="cap">' + esc(meaningOf(e)) +
    '</div><div class="hash">#' + esc(bookLabel(it.book)) + " #英语学习 #VOXIS</div></div></div>";
}
function appendFeedCards(n) {
  const feed = $("#feed"); let html = "";
  const end = Math.min(feedRendered + n, feedItems.length);
  for (let i = feedRendered; i < end; i++) html += feedCardHtml(feedItems[i], i);
  feed.insertAdjacentHTML("beforeend", html);
  feedRendered = end;
}
$("#feed").addEventListener("click", e => {
  const like = e.target.closest("[data-like]");
  if (like) { const on = toggleLike(like.dataset.like);
    like.classList.toggle("liked", on); like.querySelector(".rc").textContent = on ? "♥" : "♡"; return; }
  const deep = e.target.closest("[data-deep]");
  if (deep) { const it = feedItems[+deep.dataset.deep]; if (it) { stopSpeak(); openDeep(it.book, it.e); } return; }
  const dq = e.target.closest("[data-deepquote]");
  if (dq) { const it = feedItems[+dq.dataset.deepquote]; if (it && it.quote) { stopSpeak(); openQuoteDeep(it.quote); } return; }
  const fav = e.target.closest("[data-favword]");
  if (fav) { setFav(fav.dataset.favword, fav.dataset.favbook); refreshFavButtons(fav.dataset.favword); renderTodayStat(); return; }
  if (e.target.closest("[data-say]")) return; // 全局 data-say 处理
  const card = e.target.closest(".feedCard");
  if (card) speak(card.dataset.saycard);
});
let feedScrollTimer = null;
$("#feed").addEventListener("scroll", () => {
  stopSpeak(); // 一滑走立刻断声
  clearTimeout(feedScrollTimer);
  feedScrollTimer = setTimeout(() => {
    const feed = $("#feed");
    feedCurrent = Math.round(feed.scrollTop / feed.clientHeight);
    if (feedRendered - feedCurrent < 6 && feedRendered < feedItems.length) appendFeedCards(12);
    maybeAutoReadFeed();
  }, 260);
}, { passive: true });
function maybeAutoReadFeed() {
  if (currentPage !== "home" || !S.settings.autoRead) return;
  const it = feedItems[feedCurrent]; if (!it) return;
  speak(it.quote ? it.quote.en : (it.sentence ? it.sentence[0] : it.e.w));
}

/* ---------------- 学习子页 ---------------- */
const SUBS = [["cards","背词"],["favbook","收藏本"],["blind","盲听"],["phon","音标"],
              ["search","查词"],["speak","口语角"],["daily","日常对话"],["numbers","数字"]];
let currentSub = "cards";
function renderSubTabs() {
  $("#subTabs").innerHTML = SUBS.map(s =>
    '<button class="subTab' + (currentSub === s[0] ? " on" : "") + '" data-sub="' + s[0] + '">' + s[1] + "</button>").join("");
  const on = $("#subTabs .on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
}
$("#subTabs").addEventListener("click", e => {
  const b = e.target.closest("[data-sub]"); if (!b) return;
  currentSub = b.dataset.sub; stopSpeak(); renderSubTabs(); renderLearn();
});
function renderLearn() {
  ({ cards: () => renderCards(true), favbook: () => { reloadState(); renderFavBook(); }, blind: renderBlind, phon: renderPhon,
     search: renderSearch, speak: renderSpeakCorner, daily: renderDailyTalk, numbers: renderNumbers }
   [currentSub] || renderCards)();
}
function bookChips(cur, attr) {
  return '<div class="chipRow">' + BOOKS.map(b =>
    '<button class="chip' + (cur === b.id ? " on" : "") + '" data-' + attr + '="' + b.id + '">' + b.label + "</button>").join("") + "</div>";
}

/* 背词：每日 15 词（按日期固定） */
let cardBook = "cet4", cardList = [], cardIdx = 0, cardRevealed = false;
function dailyWords(book) {
  const words = bookData[book] || [];
  const rnd = mulberry32(hashStr(todayStr() + ":" + book));
  const idx = shuffled(words.map((_, i) => i), rnd).slice(0, 15);
  return idx.map(i => words[i]);
}
function renderCards(reset) {
  if (reset || !cardList.length) { cardList = dailyWords(cardBook); cardIdx = 0; cardRevealed = false; }
  const e = cardList[cardIdx]; if (!e) { $("#learnBody").innerHTML = '<div class="emptyBox">词库加载中…</div>'; return; }
  const fav = S.favs[e.w];
  $("#learnBody").innerHTML = bookChips(cardBook, "cardbook") +
    '<div class="muted small">第 ' + (cardIdx + 1) + " / " + cardList.length + " 个 · 已收藏 " +
      Object.keys(S.favs).length + ' 个</div><div class="progressBar"><i style="width:' +
      ((cardIdx + 1) / cardList.length * 100) + '%"></i></div>' +
    '<div class="card"><div style="display:flex;align-items:flex-start;gap:10px">' +
      '<div style="flex:1"><div class="bigWord">' + esc(e.w) + '</div><div class="phon">' + esc(phonOf(e)) + "</div></div>" +
      '<button class="iconBtn" data-say="' + esc(e.w) + '" aria-label="朗读">🔊</button>' +
      '<button class="iconBtn' + (fav ? " on" : "") + '" id="cardFav" aria-label="收藏">' + (fav ? "★" : "☆") + "</button></div>" +
    (cardRevealed
      ? '<div class="meaning">' + esc(meaningOf(e)) + "</div>" +
        (e.s && e.s[0] ? '<div class="example"><div class="en">' + esc(e.s[0][0]) +
          ' <button data-say="' + esc(e.s[0][0]) + '">🔊</button></div><div class="zh">' + esc(e.s[0][1]) + "</div></div>" : "") +
        (e.p && e.p[0] ? '<div class="muted" style="margin-top:10px">' + esc(e.p[0][0]) + "　" + esc(e.p[0][1]) + "</div>" : "")
      : '<button class="revealBox" id="revealBtn">先想想意思，再点这里看释义</button>') +
    '<div class="btnRow">' +
      '<button class="btn' + (fav && fav.cls === "know" ? " marked" : "") + '" data-mark="know">✓ 认识</button>' +
      '<button class="btn' + (fav && fav.cls === "fuzzy" ? " marked" : "") + '" data-mark="fuzzy">～ 模糊</button>' +
      '<button class="btn' + (fav && fav.cls === "unknown" ? " marked" : "") + '" data-mark="unknown">✕ 不会</button></div>' +
    '<div class="btnRow"><button class="btn" id="cardPrev" ' + (cardIdx === 0 ? "disabled style=opacity:.4" : "") + '>← 上一个</button>' +
      '<button class="btn" id="cardDeep">深挖</button>' +
      '<button class="btn" id="cardNext">' + (cardIdx === cardList.length - 1 ? "完成 ✓" : "下一个 →") + "</button></div></div>" +
    '<button class="btn" id="blindEntry" style="width:100%">🎧 盲听训练（30–300 个）→</button>';
  $$("#learnBody [data-cardbook]").forEach(b => b.addEventListener("click", () => { cardBook = b.dataset.cardbook; renderCards(true); }));
  const rv = $("#revealBtn"); if (rv) rv.addEventListener("click", () => { cardRevealed = true; renderCards(false); });
  $("#cardFav").addEventListener("click", () => openFavChooser(cardBook, e, () => renderCards(false)));
  $$("#learnBody [data-mark]").forEach(b => b.addEventListener("click", () => {
    setFav(e.w, cardBook, b.dataset.mark); markLearned(e.w, b.dataset.mark); cardRevealed = true; renderCards(false);
  }));
  $("#cardPrev").addEventListener("click", () => { if (cardIdx > 0) { cardIdx--; cardRevealed = false; stopSpeak(); renderCards(false); } });
  $("#cardNext").addEventListener("click", () => {
    stopSpeak();
    if (cardIdx < cardList.length - 1) { cardIdx++; cardRevealed = false; renderCards(false);
      if (S.settings.autoRead) speak(cardList[cardIdx].w); }
    else toast("今日 15 词背完啦 🎉");
  });
  $("#cardDeep").addEventListener("click", () => openDeep(cardBook, e));
  $("#blindEntry").addEventListener("click", () => { currentSub = "blind"; renderSubTabs(); renderBlind(); });
}
function openFavChooser(book, e, done) {
  if (isFav(e.w) && S.favs[e.w].cls) { // 已分类收藏：再点星星取消
    setFav(e.w, book); renderTodayStat(); if (done) done(); return;
  }
  openSheet('<div class="sheetTitle">收藏「' + esc(e.w) + '」</div><div class="muted" style="margin-bottom:12px">选一个状态，词就进收藏本：</div>' +
    '<div class="btnRow" style="margin-top:0"><button class="btn" data-cls="know">✓ 认识</button>' +
    '<button class="btn" data-cls="fuzzy">～ 模糊</button><button class="btn" data-cls="unknown">✕ 不会</button></div>' +
    (isFav(e.w) ? '<button class="btn" id="favRemove" style="width:100%;margin-top:12px">取消收藏</button>' : ""));
  $$("#sheetBody [data-cls]").forEach(b => b.addEventListener("click", () => {
    setFav(e.w, book, b.dataset.cls); markLearned(e.w, b.dataset.cls); closeSheet(); renderTodayStat(); if (done) done();
  }));
  const rm = $("#favRemove"); if (rm) rm.addEventListener("click", () => { setFav(e.w, book); closeSheet(); renderTodayStat(); if (done) done(); });
}

/* 收藏本 */
let favFilter = "all";
function renderFavBook() {
  const filters = [["all","全部"],["unknown","不会"],["fuzzy","模糊"],["know","认识"]];
  const entries = Object.keys(S.favs)
    .filter(w => favFilter === "all" || S.favs[w].cls === favFilter)
    .sort((a, b) => (S.favs[b].ts || 0) - (S.favs[a].ts || 0));
  const clsName = { know: "认识", fuzzy: "模糊", unknown: "不会" };
  $("#learnBody").innerHTML =
    '<div class="chipRow">' + filters.map(f =>
      '<button class="chip' + (favFilter === f[0] ? " on" : "") + '" data-favf="' + f[0] + '">' + f[1] + "</button>").join("") +
    (Object.keys(S.favs).length ? '<button class="chip" id="favClear" style="margin-left:auto">一键清空</button>' : "") + "</div>" +
    (entries.length ? '<div class="card" style="padding:6px 16px">' + entries.map(w => {
        const fav = S.favs[w];
        if (w.startsWith("quote:")) {
          const q = quoteById(w.slice(6)); if (!q) return "";
          return '<div class="listItem"><button style="flex:1;text-align:left;display:flex;gap:10px;align-items:center;min-width:0" data-favopen="' + esc(w) + '">' +
            '<span class="w" style="font-size:15px">“' + esc(q.en) + '”</span><span class="m">' + esc(q.author) + " · " + esc(q.zh) + "</span></button>" +
            '<span class="tag">名言</span>' +
            '<button class="iconBtn" data-say="' + esc(q.en) + '">🔊</button>' +
            '<button class="iconBtn" data-favdel="' + esc(w) + '" aria-label="取消收藏">✕</button></div>';
        }
        const hit = lookup(w), e = hit ? hit.e : null;
        return '<div class="listItem"><button style="flex:1;text-align:left;display:flex;gap:10px;align-items:center;min-width:0" data-favopen="' + esc(w) + '">' +
          '<span class="w">' + esc(w) + '</span><span class="m">' + esc(e ? meaningOf(e) : "") + "</span></button>" +
          (fav.cls ? '<span class="tag">' + clsName[fav.cls] + '</span>' : '<span class="tag grey">未分类</span>') +
          '<button class="iconBtn" data-say="' + esc(w) + '">🔊</button>' +
          '<button class="iconBtn" data-favdel="' + esc(w) + '" aria-label="取消收藏">✕</button></div>';
      }).join("") + "</div>"
      : '<div class="emptyBox">还没有收藏。主页卡片右边点星星，或在学习里收藏认识/模糊/不会，词都会进这里。<br><button id="goHome">去主页刷卡</button></div>');
  $$("#learnBody [data-favf]").forEach(b => b.addEventListener("click", () => { favFilter = b.dataset.favf; renderFavBook(); }));
  $$("#learnBody [data-favopen]").forEach(b => b.addEventListener("click", () => {
    const w = b.dataset.favopen;
    if (w.startsWith("quote:")) { const q = quoteById(w.slice(6)); if (q) openQuoteDeep(q); return; }
    const hit = lookup(w); if (hit) openDeep(hit.book, hit.e);
  }));
  $$("#learnBody [data-favdel]").forEach(b => b.addEventListener("click", () => {
    const w = b.dataset.favdel;
    delete S.favs[w]; save(); renderTodayStat(); refreshFavButtons(w); renderFavBook(); toast("已取消收藏");
  }));
  const clr = $("#favClear");
  if (clr) clr.addEventListener("click", () => {
    openSheet('<div class="sheetTitle">清空收藏本？</div><div class="muted">全部 ' + Object.keys(S.favs).length +
      ' 个收藏词都会删掉，不能恢复。</div><div class="btnRow"><button class="btn" id="clrNo">取消</button>' +
      '<button class="btn primary" id="clrYes">确认清空</button></div>');
    $("#clrNo").addEventListener("click", closeSheet);
    $("#clrYes").addEventListener("click", () => { S.favs = {}; save(); closeSheet(); renderTodayStat(); renderFavBook(); });
  });
  const gh = $("#goHome"); if (gh) gh.addEventListener("click", () => showPage("home"));
}

/* 盲听 */
let blindCfg = { book: "all", type: "word", count: 30 }, blindList = [], blindIdx = 0, blindRevealed = false, blindMissed = [];
function renderBlind() {
  if (!blindList.length) {
    $("#learnBody").innerHTML =
      '<div class="card"><div class="sheetTitle" style="margin-top:0">盲听训练</div>' +
      '<div class="muted" style="margin-bottom:12px">先听声音，在心里想意思，再翻开看。听不懂的会记下来，最后可以重听。</div>' +
      '<div class="small muted">词书</div><div class="chipRow" style="margin-top:6px">' +
        [["all","全部"]].concat(BOOKS.map(b => [b.id, b.label])).map(f =>
          '<button class="chip' + (blindCfg.book === f[0] ? " on" : "") + '" data-bbook="' + f[0] + '">' + f[1] + "</button>").join("") + "</div>" +
      '<div class="small muted">听什么</div><div class="chipRow" style="margin-top:6px">' +
        [["word","单词"],["sentence","例句"],["mixed","混合"]].map(f =>
          '<button class="chip' + (blindCfg.type === f[0] ? " on" : "") + '" data-btype="' + f[0] + '">' + f[1] + "</button>").join("") + "</div>" +
      '<div class="small muted">一轮几个</div><div class="chipRow" style="margin-top:6px">' +
        [30,50,100,200,300].map(n =>
          '<button class="chip' + (blindCfg.count === n ? " on" : "") + '" data-bcount="' + n + '">' + n + "</button>").join("") + "</div>" +
      '<button class="btn primary" id="blindStart" style="width:100%">开始盲听</button></div>';
    $$("#learnBody [data-bbook]").forEach(b => b.addEventListener("click", () => { blindCfg.book = b.dataset.bbook; renderBlind(); }));
    $$("#learnBody [data-btype]").forEach(b => b.addEventListener("click", () => { blindCfg.type = b.dataset.btype; renderBlind(); }));
    $$("#learnBody [data-bcount]").forEach(b => b.addEventListener("click", () => { blindCfg.count = +b.dataset.bcount; renderBlind(); }));
    $("#blindStart").addEventListener("click", startBlind);
    return;
  }
  const it = blindList[blindIdx];
  if (!it) {
    $("#learnBody").innerHTML = '<div class="card" style="text-align:center"><div class="bigWord" style="font-size:30px">本轮完成 🎉</div>' +
      '<div class="muted" style="margin:10px 0">没听出来的 ' + blindMissed.length + " 个</div>" +
      (blindMissed.length ? '<button class="btn primary" id="blindRedo" style="width:100%;margin-bottom:10px">重听没听出来的</button>' : "") +
      '<button class="btn" id="blindAgain" style="width:100%">再来一轮</button></div>';
    const rd = $("#blindRedo");
    if (rd) rd.addEventListener("click", () => { blindList = blindMissed; blindMissed = []; blindIdx = 0; blindRevealed = false; renderBlind(); speak(blindText()); });
    $("#blindAgain").addEventListener("click", () => { blindList = []; renderBlind(); });
    return;
  }
  $("#learnBody").innerHTML =
    '<div class="muted small">盲听 ' + (blindIdx + 1) + " / " + blindList.length + ' · 没听出 ' + blindMissed.length + ' 个</div>' +
    '<div class="progressBar"><i style="width:' + ((blindIdx + 1) / blindList.length * 100) + '%"></i></div>' +
    '<div class="card" style="text-align:center">' +
      '<button class="iconBtn" id="blindPlay" style="width:84px;height:84px;font-size:36px">🔊</button>' +
      '<div class="muted small" style="margin-top:8px">点喇叭再听一遍</div>' +
      (blindRevealed
        ? '<div class="bigWord" style="font-size:32px;margin-top:16px">' + esc(it.e.w) + '</div><div class="phon">' + esc(phonOf(it.e)) +
          '</div><div class="meaning">' + esc(meaningOf(it.e)) + "</div>" +
          (it.sentence ? '<div class="example" style="text-align:left"><div class="en">' + esc(it.sentence[0]) +
            '</div><div class="zh">' + esc(it.sentence[1]) + "</div></div>" : "")
        : '<button class="revealBox" id="blindReveal">想好了，翻开看</button>') +
      '<div class="btnRow"><button class="btn" id="blindMiss">✕ 没听出</button>' +
      '<button class="btn primary" id="blindGot">✓ 听出来了</button></div>' +
      '<button class="btn" id="blindQuit" style="width:100%;margin-top:10px">结束本轮</button></div>';
  $("#blindPlay").addEventListener("click", () => speak(blindText()));
  const rv = $("#blindReveal"); if (rv) rv.addEventListener("click", () => { blindRevealed = true; renderBlind(); });
  const next = missed => {
    if (missed) { blindMissed.push(it); setFav(it.e.w, it.book, "unknown"); }
    blindIdx++; blindRevealed = false; renderBlind();
    if (blindList[blindIdx]) speak(blindText());
  };
  $("#blindMiss").addEventListener("click", () => next(true));
  $("#blindGot").addEventListener("click", () => next(false));
  $("#blindQuit").addEventListener("click", () => { stopSpeak(); blindList = []; renderBlind(); });
}
function blindText() {
  const it = blindList[blindIdx]; if (!it) return "";
  return it.sentence ? it.sentence[0] : it.e.w;
}
function startBlind() {
  const ids = blindCfg.book === "all" ? BOOKS.map(b => b.id) : [blindCfg.book];
  let pool = [];
  for (const id of ids) for (const e of (bookData[id] || [])) {
    if (blindCfg.type === "sentence" && !(e.s && e.s.length)) continue;
    pool.push({ book: id, e });
  }
  pool = shuffled(pool, Math.random).slice(0, blindCfg.count);
  blindList = pool.map(it => ({
    book: it.book, e: it.e,
    sentence: (blindCfg.type === "sentence" || (blindCfg.type === "mixed" && Math.random() < 0.5)) && it.e.s && it.e.s.length ? it.e.s[0] : null
  }));
  blindIdx = 0; blindMissed = []; blindRevealed = false;
  renderBlind(); speak(blindText());
}

/* 音标 */
const PHON = {
  vowels: [["iː","sheep","嘴角拉开，像微笑，音拉长"],["ɪ","ship","短促放松，嘴巴微开"],["e","bed","嘴巴半开，短音"],
    ["æ","cat","嘴巴张大，介于 a 和 e 之间"],["ɑː","car","嘴巴张大，音从喉咙深处出"],["ɒ","hot","嘴唇收圆，短音"],
    ["ɔː","door","嘴唇收圆，音拉长"],["ʊ","book","嘴唇微圆，短促"],["uː","food","嘴唇收小收圆，音拉长"],
    ["ʌ","cup","嘴巴半开，短促有力"],["ɜː","bird","嘴巴微开，音拉长，不卷舌"],["ə","about","最弱的音，轻轻带过"]],
  diph: [["eɪ","day","从 e 滑到 ɪ"],["aɪ","my","从 a 滑到 ɪ"],["ɔɪ","boy","从 ɔ 滑到 ɪ"],
    ["əʊ","go","从 ə 滑到 ʊ（美音常读 oʊ）"],["aʊ","now","从 a 滑到 ʊ"],["ɪə","here","从 ɪ 滑到 ə"],
    ["eə","hair","从 e 滑到 ə"],["ʊə","tour","从 ʊ 滑到 ə"]],
  cons: [["p","pen","双唇爆破，不振动声带"],["b","bed","双唇爆破，振动声带"],["t","tea","舌尖顶上齿龈"],
    ["d","dog","舌尖顶上齿龈，振动"],["k","cat","舌根顶软腭"],["ɡ","go","舌根顶软腭，振动"],
    ["f","fish","上齿轻咬下唇吹气"],["v","very","上齿轻咬下唇，振动"],["θ","think","舌尖轻咬在齿间吹气"],
    ["ð","this","舌尖轻咬在齿间，振动"],["s","see","舌尖近齿龈，气流摩擦"],["z","zoo","同 s，振动声带"],
    ["ʃ","she","嘴唇微圆，气流摩擦"],["ʒ","measure","同 ʃ，振动"],["tʃ","chair","先 t 后 ʃ，连读"],
    ["dʒ","jump","先 d 后 ʒ，连读"],["m","man","双唇闭合，鼻音"],["n","no","舌尖顶齿龈，鼻音"],
    ["ŋ","sing","舌根顶软腭，鼻音"],["l","leg","舌尖顶齿龈，气流两边出"],["r","red","舌头卷起不碰上颚"],
    ["j","yes","舌面抬高，快速滑出"],["w","we","嘴唇收圆再打开"],["h","hat","喉咙轻轻哈气"]]
};
let phonQuiz = null;
function phonGrid(title, arr) {
  return '<h3 class="secTitle">' + title + '</h3><div class="grid">' + arr.map(p =>
    '<button class="gridCell" data-say="' + esc(p[1]) + '"><div class="g1">/' + esc(p[0]) + '/</div>' +
    '<div class="g2">' + esc(p[1]) + " 🔊</div><div class=\"g2\">" + esc(p[2]) + "</div></button>").join("") + "</div>";
}
function renderPhon() {
  $("#learnBody").innerHTML =
    '<div class="muted small">点卡片听例词。先听，再跟着念，嘴巴形状看卡片下面的小提示。</div>' +
    phonGrid("元音（12 个）", PHON.vowels) + phonGrid("双元音（8 个）", PHON.diph) + phonGrid("辅音（24 个）", PHON.cons) +
    '<h3 class="secTitle">拼读小规律</h3>' +
    [["a_e / i_e / o_e","cake / bike / home —— 词尾 e 不发音，前面元音读字母本身的音"],
     ["ee / ea","see / tea —— 多读 /iː/"],["oo","food 读 /uː/，book 读 /ʊ/，看词记"],
     ["th","think 读 /θ/（吹气），this 读 /ð/（振动）"],["-tion","nation —— 读 /ʃən/"],
     ["kn- / wr-","know / write —— k 和 w 不发音"],["ph","phone —— 读 /f/"],
     ["-ed 结尾","wanted 读 /ɪd/，played 读 /d/，worked 读 /t/"]]
     .map(r => '<div class="ruleLine"><b>' + esc(r[0]) + "</b>　" + esc(r[1]) + "</div>").join("") +
    '<h3 class="secTitle">听音选音标</h3><div id="phonQuizBox"></div>';
  renderPhonQuiz();
}
function renderPhonQuiz() {
  const all = PHON.vowels.concat(PHON.diph, PHON.cons);
  if (!phonQuiz) {
    const ans = all[Math.floor(Math.random() * all.length)];
    const opts = shuffled([ans].concat(shuffled(all.filter(p => p !== ans), Math.random).slice(0, 3)), Math.random);
    phonQuiz = { ans, opts, picked: null };
  }
  $("#phonQuizBox").innerHTML =
    '<button class="btn primary" id="pqPlay" style="width:100%;margin-bottom:12px">🔊 听例词，选它的音标</button>' +
    phonQuiz.opts.map(p => {
      let cls = "quizOpt";
      if (phonQuiz.picked) { if (p === phonQuiz.ans) cls += " right"; else if (p === phonQuiz.picked) cls += " wrong"; }
      return '<button class="' + cls + '" data-pq="' + esc(p[0]) + '">/' + esc(p[0]) + "/</button>";
    }).join("") +
    (phonQuiz.picked ? '<div class="muted" style="margin:6px 0 12px">' +
      (phonQuiz.picked === phonQuiz.ans ? "✓ 对了！" : "✕ 是 /" + esc(phonQuiz.ans[0]) + "/") +
      " 例词 " + esc(phonQuiz.ans[1]) + " —— " + esc(phonQuiz.ans[2]) + "</div>" +
      '<button class="btn" id="pqNext" style="width:100%">下一题</button>' : "");
  $("#pqPlay").addEventListener("click", () => speak(phonQuiz.ans[1]));
  $$("#phonQuizBox [data-pq]").forEach(b => b.addEventListener("click", () => {
    if (phonQuiz.picked) return;
    phonQuiz.picked = phonQuiz.opts.find(p => p[0] === b.dataset.pq);
    renderPhonQuiz();
  }));
  const nx = $("#pqNext"); if (nx) nx.addEventListener("click", () => { phonQuiz = null; renderPhonQuiz(); speak(phonQuiz.ans[1]); });
}

/* 查词 */
function renderSearch() {
  $("#learnBody").innerHTML =
    '<input class="searchBox" id="searchInput" type="text" placeholder="输入英文或中文，如 happy / 快乐" autocomplete="off">' +
    '<div id="searchResults" style="margin-top:14px"><div class="muted small">在四级、六级、雅思、高频日常词四本词库里查，纯离线。</div></div>';
  const input = $("#searchInput");
  let timer = null;
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => doSearch(input.value.trim()), 220); });
}
function doSearch(q) {
  const box = $("#searchResults"); if (!box) return;
  if (!q) { box.innerHTML = '<div class="muted small">在四本词库里查，纯离线。</div>'; return; }
  const ql = q.toLowerCase(), hits = [];
  for (const b of BOOKS) for (const e of (bookData[b.id] || [])) {
    if (e.w.toLowerCase().includes(ql) || meaningOf(e).includes(q)) {
      hits.push({ book: b.id, e }); if (hits.length >= 60) break;
    }
    if (hits.length >= 60) break;
  }
  hits.sort((a, b) => (a.e.w.toLowerCase() === ql ? -1 : 0) - (b.e.w.toLowerCase() === ql ? -1 : 0) ||
                      a.e.w.length - b.e.w.length);
  box.innerHTML = hits.length
    ? '<div class="card" style="padding:6px 16px">' + hits.map((h, i) =>
        '<div class="listItem"><button style="flex:1;text-align:left;display:flex;gap:10px;align-items:center;min-width:0" data-hit="' + i + '">' +
        '<span class="w">' + esc(h.e.w) + '</span><span class="m">' + esc(meaningOf(h.e)) + "</span></button>" +
        '<span class="tag">' + esc(bookLabel(h.book)) + '</span>' +
        '<button class="iconBtn" data-say="' + esc(h.e.w) + '">🔊</button></div>').join("") + "</div>"
    : '<div class="emptyBox">词库里没找到「' + esc(q) + '」<br><span class="small">换个拼法试试，或查中文意思</span></div>';
  $$("#searchResults [data-hit]").forEach(b => b.addEventListener("click", () => {
    const h = hits[+b.dataset.hit]; if (h) openDeep(h.book, h.e);
  }));
}

/* 口语角 + 日常对话（内置原创内容，点句朗读） */
const DIALOGUES = [
  { title: "打招呼", lines: [["A","Hi! How are you today?","嗨！你今天怎么样？"],["B","I'm great, thanks. How about you?","我很好，谢谢。你呢？"],["A","Pretty good. Long time no see!","挺好的。好久不见！"],["B","Yeah, we should catch up sometime.","是啊，我们该找时间聚聚。"]] },
  { title: "买咖啡", lines: [["A","Hi, can I get a latte, please?","你好，我要一杯拿铁。"],["B","Sure. Hot or iced?","好的。热的还是冰的？"],["A","Iced, please. And less sugar.","冰的，少糖。"],["B","That'll be five dollars.","一共五美元。"],["A","Here you are. Thank you!","给你。谢谢！"]] },
  { title: "问路", lines: [["A","Excuse me, where is the subway station?","打扰一下，地铁站在哪？"],["B","Go straight and turn left at the corner.","直走，在拐角左转。"],["A","Is it far from here?","离这儿远吗？"],["B","No, about five minutes on foot.","不远，走路五分钟。"]] },
  { title: "在餐厅", lines: [["A","A table for two, please.","请给我一张两人桌。"],["B","This way, please. Here is the menu.","这边请，这是菜单。"],["A","I'd like the chicken and a salad.","我要鸡肉和一份沙拉。"],["B","Anything to drink?","喝点什么吗？"],["A","Just water, thanks.","水就好，谢谢。"]] },
  { title: "谈天气", lines: [["A","It's so cold today!","今天好冷啊！"],["B","Yeah, it might snow tonight.","是啊，今晚可能会下雪。"],["A","I hope it gets warmer this weekend.","希望周末暖和一点。"],["B","Me too. I want to go for a walk.","我也希望，我想去散步。"]] },
  { title: "上班日常", lines: [["A","Morning! Did you sleep well?","早上好！睡得好吗？"],["B","Not really. I stayed up late.","不太好，我熬夜了。"],["A","We have a meeting at ten.","我们十点有个会。"],["B","Thanks for reminding me.","谢谢你提醒我。"]] }
];
const DAILY_SENTENCES = [
  { title: "起床出门", items: [["I wake up at seven every day.","我每天七点起床。"],["Time to get up!","该起床了！"],["I need to hurry, or I'll be late.","我得快点，不然要迟到了。"],["Don't forget your keys.","别忘了你的钥匙。"],["Have a nice day!","祝你今天愉快！"]] },
  { title: "吃饭喝水", items: [["I'm hungry. Let's eat something.","我饿了，吃点东西吧。"],["This tastes really good.","这个真好吃。"],["Can I have some water?","能给我点水吗？"],["I'm full, thank you.","我吃饱了，谢谢。"],["Let's order takeout tonight.","今晚点外卖吧。"]] },
  { title: "学习英语", items: [["I practice English every day.","我每天练英语。"],["Can you say that again, slowly?","你能慢慢再说一遍吗？"],["What does this word mean?","这个词是什么意思？"],["I don't understand yet, but I'm learning.","我还不懂，但我在学。"],["Small steps every day make a big difference.","每天一小步，积累大改变。"]] },
  { title: "心情状态", items: [["I'm a little tired today.","我今天有点累。"],["That made me really happy.","那让我特别开心。"],["Take a rest. You deserve it.","休息一下，你值得的。"],["Everything will be okay.","一切都会好起来的。"],["I'm proud of you.","我为你骄傲。"]] },
  { title: "购物出行", items: [["How much is this?","这个多少钱？"],["That's too expensive for me.","对我来说太贵了。"],["I'll take it.","我买这个。"],["Which bus goes to the station?","哪路公交去车站？"],["Please stop here.","请在这里停。"]] }
];
function renderSpeakCorner() {
  $("#learnBody").innerHTML = '<div class="muted small" style="margin-bottom:12px">点任意一句听朗读，跟着念出来。语速用上面学习页的全局设置，美音离线朗读。</div>' +
    DIALOGUES.map(d => '<h3 class="secTitle">' + esc(d.title) + "</h3>" + d.lines.map(l =>
      '<button class="dialogLine" data-say="' + esc(l[1]) + '"><div class="who">' + esc(l[0]) +
      '</div><div class="en">' + esc(l[1]) + '</div><div class="zh">' + esc(l[2]) + "　🔊</div></button>").join("")).join("");
}
function renderDailyTalk() {
  $("#learnBody").innerHTML = '<div class="muted small" style="margin-bottom:12px">日常高频句，点一句听一句，念熟了就能直接用。</div>' +
    DAILY_SENTENCES.map(g => '<h3 class="secTitle">' + esc(g.title) + "</h3>" + g.items.map(it =>
      '<button class="dialogLine" data-say="' + esc(it[0]) + '"><div class="en">' + esc(it[0]) +
      '</div><div class="zh">' + esc(it[1]) + "　🔊</div></button>").join("")).join("");
}

/* 数字 */
const ONES = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve",
  "thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function numWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  if (n < 1000) return ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " and " + numWords(n % 100) : "");
  if (n < 1000000) return numWords(Math.floor(n / 1000)) + " thousand" + (n % 1000 ? " " + numWords(n % 1000) : "");
  if (n < 1000000000) return numWords(Math.floor(n / 1000000)) + " million" + (n % 1000000 ? " " + numWords(n % 1000000) : "");
  return numWords(Math.floor(n / 1000000000)) + " billion" + (n % 1000000000 ? " " + numWords(n % 1000000000) : "");
}
let numFilter = "all", numQuiz = null, numSeqTimer = null;
function numChip(n, extra) {
  return '<button class="gridCell" data-say="' + esc(numWords(n)) + '"><div class="g1">' + n +
    '</div><div class="g2">' + esc(numWords(n)) + (extra ? "<br>" + esc(extra) : "") + "</div></button>";
}
function renderNumbers() {
  const ranges = { "1-20": [1, 20], "21-50": [21, 50], "51-100": [51, 100], all: [1, 100] };
  const r = ranges[numFilter];
  let grid = "";
  for (let n = r[0]; n <= r[1]; n++) grid += numChip(n);
  $("#learnBody").innerHTML =
    '<div class="card"><div class="sheetTitle" style="margin-top:0">数字规律，先懂规则再记</div>' +
    '<div class="ruleLine"><b>1–10</b>　one two three four five six seven eight nine ten，背下来。</div>' +
    '<div class="ruleLine"><b>11–19</b>　eleven、twelve 是特殊的；thirteen、fifteen 拼写有变化，其余多是数字 + teen。</div>' +
    '<div class="ruleLine"><b>整十</b>　twenty thirty <b>forty</b>（没有 u！）fifty sixty seventy eighty ninety。</div>' +
    '<div class="ruleLine"><b>21–99</b>　整十 + 连字符 + 个位，如 twenty-one、forty-five。</div>' +
    '<div class="ruleLine"><b>100 / 1000</b>　one hundred、two hundred、one thousand。</div></div>' +
    '<h3 class="secTitle">1–100 点读</h3><div class="chipRow">' +
      [["1-20","1–20"],["21-50","21–50"],["51-100","51–100"],["all","全部"]].map(f =>
        '<button class="chip' + (numFilter === f[0] ? " on" : "") + '" data-numf="' + f[0] + '">' + f[1] + "</button>").join("") +
      '<button class="chip" id="numSeq">▶ 顺序朗读</button><button class="chip" id="numSeqStop">■ 停</button></div>' +
    '<div class="grid">' + grid + "</div>" +
    '<h3 class="secTitle">大数字：中文按万分组，英文按千分组</h3>' +
    '<div class="muted small" style="margin-bottom:10px">英文每 3 位一个逗号：thousand（千）→ million（百万）→ billion（十亿）。</div>' +
    '<div class="grid">' +
      [[1000,"1千"],[10000,"1万"],[100000,"10万"],[1000000,"100万"],[10000000,"1000万"],
       [100000000,"1亿"],[1000000000,"10亿"]].map(x =>
        '<button class="gridCell" data-say="' + esc(numWords(x[0])) + '"><div class="g1" style="font-size:15px">' +
        x[0].toLocaleString("en-US") + '</div><div class="g2">' + x[1] + "<br>" + esc(numWords(x[0])) + "</div></button>").join("") +
    "</div>" +
    '<h3 class="secTitle">实际读法</h3>' +
    [['123,456', numWords(123456), "逗号处停顿：one hundred twenty-three thousand, four hundred fifty-six"],
     ["$12.50", "twelve dollars fifty", "价格：12 美元 50 美分"],
     ["138 0013 8000", "one three eight, zero zero one three, eight zero zero zero", "电话号码一位一位读，0 读 zero 或 oh"],
     ["2026 年", "twenty twenty-six", "年份两段读：twenty + twenty-six"],
     ["3.14", "three point one four", "小数点读 point，后面一位一位读"]]
     .map(x => '<button class="dialogLine" data-say="' + esc(x[1]) + '"><div class="en">' + esc(x[0]) +
       "　→　" + esc(x[1]) + '</div><div class="zh">' + esc(x[2]) + "　🔊</div></button>").join("") +
    '<h3 class="secTitle">听数字选一选</h3><div id="numQuizBox"></div>';
  $$("#learnBody [data-numf]").forEach(b => b.addEventListener("click", () => { numFilter = b.dataset.numf; renderNumbers(); }));
  $("#numSeq").addEventListener("click", () => {
    clearInterval(numSeqTimer); let n = r[0];
    const step = () => { if (n > r[1]) { clearInterval(numSeqTimer); return; } speak(numWords(n)); n++; };
    step(); numSeqTimer = setInterval(step, Math.round(1150 / (S.settings.speed || 1)));
  });
  $("#numSeqStop").addEventListener("click", () => { clearInterval(numSeqTimer); stopSpeak(); });
  renderNumQuiz();
}
function renderNumQuiz() {
  if (!numQuiz) {
    const ans = 1 + Math.floor(Math.random() * 100);
    const set = new Set([ans]);
    while (set.size < 4) set.add(1 + Math.floor(Math.random() * 100));
    numQuiz = { ans, opts: shuffled(Array.from(set), Math.random), picked: null };
  }
  $("#numQuizBox").innerHTML =
    '<button class="btn primary" id="nqPlay" style="width:100%;margin-bottom:12px">🔊 听数字，选对的那个</button>' +
    '<div class="grid" style="grid-template-columns:1fr 1fr">' + numQuiz.opts.map(n => {
      let style = "";
      if (numQuiz.picked !== null) {
        if (n === numQuiz.ans) style = "border-color:#2fbf71;color:#1d9e5f;font-weight:700";
        else if (n === numQuiz.picked) style = "border-color:#e5534b;color:#e5534b";
      }
      return '<button class="gridCell" style="' + style + '" data-nq="' + n + '"><div class="g1">' + n + "</div></button>";
    }).join("") + "</div>" +
    (numQuiz.picked !== null
      ? '<div class="muted" style="margin:10px 0">' + (numQuiz.picked === numQuiz.ans ? "✓ 对了！" : "✕ 是 " + numQuiz.ans) +
        " —— " + esc(numWords(numQuiz.ans)) + '</div><button class="btn" id="nqNext" style="width:100%">下一题</button>' : "");
  $("#nqPlay").addEventListener("click", () => speak(numWords(numQuiz.ans)));
  $$("#numQuizBox [data-nq]").forEach(b => b.addEventListener("click", () => {
    if (numQuiz.picked !== null) return; numQuiz.picked = +b.dataset.nq; renderNumQuiz();
  }));
  const nx = $("#nqNext");
  if (nx) nx.addEventListener("click", () => { numQuiz = null; renderNumQuiz(); speak(numWords(numQuiz.ans)); });
}

/* ---------------- 我的 ---------------- */
let meTab = "fav";
function profileInfoText() {
  const p = S.profile;
  return [p.country, p.school, p.gender, p.age].filter(x => x && String(x).trim()).join(" · ");
}
function renderMe() {
  const p = S.profile;
  const avatar = p.avatar
    ? '<img class="meAvatar" src="' + p.avatar + '" alt="">'
    : '<div class="meAvatar">' + esc((p.name || "世").slice(0, 1)) + "</div>";
  $("#meBody").innerHTML =
    '<div class="meCover' + (p.coverScope === "full" ? " full" : "") + '">' +
      (p.cover ? '<img class="coverImg" src="' + p.cover + '" alt="">' : "") +
      '<button class="gearBtn" id="gearBtn" aria-label="设置">⚙</button>' +
      '<div class="inner">' + avatar +
      '<div class="meName">' + esc(p.name) + '</div>' +
      (p.sig ? '<div class="meSig">' + esc(p.sig) + "</div>" : "") +
      (profileInfoText() ? '<div class="meInfo">' + esc(profileInfoText()) + "</div>" : "") +
      "</div></div>" +
    '<div class="meTabs">' +
      [["fav","收藏"],["like","喜欢"],["learned","已学单词本"]].map(t =>
        '<button data-metab="' + t[0] + '"' + (meTab === t[0] ? ' class="on"' : "") + ">" + t[1] + "</button>").join("") +
    '</div><div class="meList" id="meList"></div>';
  $("#gearBtn").addEventListener("click", openSettings);
  $$("#meBody [data-metab]").forEach(b => b.addEventListener("click", () => { meTab = b.dataset.metab; renderMe(); }));
  renderMeList();
}
function meWordList(words, emptyText, kind) {
  if (!words.length) return '<div class="emptyBox">' + emptyText + '<br><button id="meGoHome">去主页刷卡</button></div>';
  const cancelLabel = kind === "like" ? "取消喜欢" : kind === "fav" ? "取消收藏" : "移出已学";
  return words.map(w => {
    let title, sub, say;
    if (w.startsWith("quote:")) {
      const q = quoteById(w.slice(6)); if (!q) return "";
      title = "“" + q.en + "”"; sub = q.author + " · " + q.zh; say = q.en;
    } else {
      const hit = lookup(w);
      title = w; sub = hit ? meaningOf(hit.e) : ""; say = w;
    }
    return '<div class="listItem"><button style="flex:1;text-align:left;display:flex;gap:10px;align-items:center;min-width:0" data-meopen="' + esc(w) + '">' +
      '<span class="w"' + (w.startsWith("quote:") ? ' style="font-size:15px"' : "") + '>' + esc(title) + '</span><span class="m">' + esc(sub) + "</span></button>" +
      '<button class="iconBtn" data-say="' + esc(say) + '">🔊</button>' +
      '<button class="iconBtn meCancel" data-meremove="' + esc(w) + '" aria-label="' + cancelLabel + '" title="' + cancelLabel + '">✕</button></div>';
  }).join("");
}
function renderMeList() {
  const box = $("#meList"); if (!box) return;
  if (meTab === "fav") box.innerHTML = meWordList(
    Object.keys(S.favs).sort((a, b) => (S.favs[b].ts || 0) - (S.favs[a].ts || 0)),
    "还没有收藏。主页点星星，或学习里收藏，词都会进这里。", "fav");
  else if (meTab === "like") box.innerHTML = meWordList(Object.keys(S.likes),
    "还没有喜欢的。主页卡片右边点爱心，就会到这里。", "like");
  else box.innerHTML = meWordList(
    Object.keys(S.learned).sort((a, b) => String(S.learned[b]).localeCompare(String(S.learned[a]))),
    "还没有学过的词。去学习里背今日 15 词吧。", "learned");
  $$("#meList [data-meopen]").forEach(b => b.addEventListener("click", () => {
    const w = b.dataset.meopen;
    if (w.startsWith("quote:")) { const q = quoteById(w.slice(6)); if (q) openQuoteDeep(q); return; }
    const hit = lookup(w); if (hit) openDeep(hit.book, hit.e);
  }));
  $$("#meList [data-meremove]").forEach(b => b.addEventListener("click", () => {
    const w = b.dataset.meremove;
    if (meTab === "like") {
      delete S.likes[w]; save();
      $$('[data-like="' + CSS.escape(w) + '"]').forEach(h => {
        h.classList.remove("liked"); const rc = h.querySelector(".rc"); if (rc) rc.textContent = "♡";
      });
      toast("已取消喜欢");
    } else if (meTab === "fav") {
      delete S.favs[w]; save(); renderTodayStat(); refreshFavButtons(w); toast("已取消收藏");
    } else {
      delete S.learned[w]; save(); toast("已移出已学单词本");
    }
    renderMeList();
  }));
  const gh = $("#meGoHome"); if (gh) gh.addEventListener("click", () => showPage("home"));
}

/* 「我的」手势刷新：没有刷新按键。像抖音一样往上滑，就地把最新
   收藏/喜欢/已学刷进来，人还留在「我的」当前标签；顶部下拉也行。 */
let meRefreshAt = 0, meTipTimer = null;
function showMeRefreshTip() { // 被动小提示，不可点
  let tip = $("#meRefreshTip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "meRefreshTip"; tip.setAttribute("aria-hidden", "true");
    tip.innerHTML = '<span class="meSpin"></span>已刷新';
    document.body.appendChild(tip);
  }
  tip.classList.add("show");
  clearTimeout(meTipTimer);
  meTipTimer = setTimeout(() => tip.classList.remove("show"), 1100);
}
function refreshMeInPlace() {
  const now = Date.now();
  if (now - meRefreshAt < 800) return false; // 防连滑刷屏
  meRefreshAt = now;
  const page = $("#page-me");
  const st = page ? page.scrollTop : 0;
  reloadState();          // 重读本地最新收藏/喜欢/已学
  renderMe();             // meTab 不变，还留在当前标签
  if (page) page.scrollTop = st;
  renderTodayStat();
  showMeRefreshTip();
  return true;
}
(function meSwipeRefresh() {
  const page = $("#page-me"); if (!page) return;
  let sx = 0, sy = 0, st0 = 0, startScroll = 0, tracking = false;
  const point = e => (e.changedTouches && e.changedTouches[0]) ||
                     (e.touches && e.touches[0]) || null;
  page.addEventListener("touchstart", e => {
    const t = point(e); if (!t) return;
    sx = t.clientX; sy = t.clientY; st0 = Date.now();
    startScroll = page.scrollTop; tracking = true;
  }, { passive: true });
  page.addEventListener("touchend", e => {
    if (!tracking) return; tracking = false;
    if (currentPage !== "me") return;
    if (!$("#sheetWrap").classList.contains("hidden")) return; // 设置/弹层开着不刷
    if (e.target.closest && e.target.closest("#tabbar,input,textarea,select")) return;
    const t = point(e); if (!t) return;
    const dx = t.clientX - sx, dy = t.clientY - sy, dt = Date.now() - st0;
    if (dt > 900) return;                       // 慢慢拖着滚不算滑动刷新
    if (Math.abs(dy) < 70) return;              // 幅度不够不刷
    if (Math.abs(dy) < Math.abs(dx) * 1.5) return; // 横滑不刷
    if (dy <= -70) refreshMeInPlace();          // 往上滑：主手势，任何位置
    else if (dy >= 70 && startScroll <= 2) refreshMeInPlace(); // 顶部下拉：顺带支持
  }, { passive: true });
  page.addEventListener("touchcancel", () => { tracking = false; }, { passive: true });
})();

/* 设置（齿轮里；编辑资料也只在这里） */
const THEMES = ["#0a84ff", "#2fbf71", "#ff5b8f", "#8b5cf6", "#f59e0b"];
function openSettings() {
  const s = S.settings;
  openSheet('<div class="sheetTitle">设置</div>' +
    '<button class="setLine" id="setEditProfile"><span>编辑资料</span><span class="arr">›</span></button>' +
    '<div class="setLine"><span>主题色</span><span class="themeDots">' +
      THEMES.map(c => '<button class="themeDot' + (s.theme === c ? " on" : "") + '" data-theme="' + c +
        '" style="background:' + c + '" aria-label="主题色"></button>').join("") + "</span></div>" +
    '<div class="setLine"><span>深色模式</span><span class="seg" id="darkSeg">' +
      [["auto","跟随系统"],["light","浅色"],["dark","深色"]].map(d =>
        '<button data-dark="' + d[0] + '"' + (s.dark === d[0] ? ' class="on"' : "") + ">" + d[1] + "</button>").join("") +
      "</span></div>" +
    '<div class="setLine"><span>磨砂玻璃</span><label class="autoRead"><input type="checkbox" id="frostChk"' +
      (s.frost ? " checked" : "") + '><span class="switch"></span></label></div>' +
    '<div class="muted small" style="margin-top:14px">VOXIS 纯单机版：词库和美音离线模型都在手机里，英语，不必在线。收藏、喜欢、资料都只存在这台手机。在「我的」页面往上滑，就能刷新最新收藏。</div>');
  $("#setEditProfile").addEventListener("click", openEditProfile);
  $$("#sheetBody [data-theme]").forEach(b => b.addEventListener("click", () => {
    S.settings.theme = b.dataset.theme; save(); applySettings(); openSettings();
  }));
  $$("#darkSeg button").forEach(b => b.addEventListener("click", () => {
    S.settings.dark = b.dataset.dark; save(); applySettings(); openSettings();
  }));
  $("#frostChk").addEventListener("change", e => { S.settings.frost = e.target.checked; save(); applySettings(); });
}
function pickImage(maxSize, cb) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*";
  input.addEventListener("change", () => {
    const f = input.files && input.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      cb(cv.toDataURL("image/jpeg", 0.82));
    };
    img.src = URL.createObjectURL(f);
  });
  input.click();
}
function openEditProfile() {
  const p = S.profile;
  const field = (label, id, val, ph) =>
    '<div class="formRow"><label>' + label + '</label><input type="text" id="' + id + '" value="' +
    esc(val || "") + '" placeholder="' + esc(ph || "") + '"></div>';
  openSheet('<div class="sheetTitle">编辑资料</div>' +
    field("昵称", "pfName", p.name, "世") + field("签名", "pfSig", p.sig, "慢慢学，一天一点点。") +
    '<div class="btnRow" style="margin:0 0 14px"><button class="btn" id="pfAvatar">换头像</button>' +
    '<button class="btn" id="pfCover">换背景图</button></div>' +
    '<div class="formRow"><label>我的背景范围（点完立刻生效）</label><div class="seg" id="coverScopeSeg">' +
      [["half","半面"],["full","整页"]].map(x =>
        '<button data-scope="' + x[0] + '"' + (p.coverScope === x[0] ? ' class="on"' : "") + ">" + x[1] + "</button>").join("") +
      "</div></div>" +
    '<div class="btnRow" style="margin:0 0 14px"><button class="btn" id="pfLearnBg">换学习背景</button>' +
    '<button class="btn" id="pfLearnBgClear">清除学习背景</button></div>' +
    '<div class="formRow"><label>学习背景范围（点完立刻生效）</label><div class="seg" id="learnScopeSeg">' +
      [["half","半面"],["full","整页"]].map(x =>
        '<button data-lscope="' + x[0] + '"' + (p.learnBgScope === x[0] ? ' class="on"' : "") + ">" + x[1] + "</button>").join("") +
      "</div></div>" +
    field("学校", "pfSchool", p.school, "如 东京大学") + field("国家/地区", "pfCountry", p.country, "如 日本") +
    field("性别", "pfGender", p.gender, "女 / 男 / 保密") + field("年龄", "pfAge", p.age, "如 18岁，可留空") +
    '<button class="btn primary" id="pfSave" style="width:100%">保存</button>' +
    '<button class="btn" id="pfReset" style="width:100%;margin-top:10px">恢复默认头像和背景</button>');
  $$("#coverScopeSeg button").forEach(b => b.addEventListener("click", () => {
    S.profile.coverScope = b.dataset.scope; save(); renderMe();
    $$("#coverScopeSeg button").forEach(x => x.classList.toggle("on", x === b));
    toast(b.dataset.scope === "full" ? "我的背景：整页" : "我的背景：半面");
  }));
  $$("#learnScopeSeg button").forEach(b => b.addEventListener("click", () => {
    S.profile.learnBgScope = b.dataset.lscope; save(); applyLearnBg();
    $$("#learnScopeSeg button").forEach(x => x.classList.toggle("on", x === b));
    toast(b.dataset.lscope === "full" ? "学习背景：整页全屏" : "学习背景：半面");
  }));
  $("#pfLearnBg").addEventListener("click", () => pickImage(1080, url => {
    S.profile.learnBg = url; save(); applyLearnBg(); toast("学习背景换好了，去学习页看");
  }));
  $("#pfLearnBgClear").addEventListener("click", () => {
    S.profile.learnBg = ""; save(); applyLearnBg(); toast("学习背景已清除");
  });
  $("#pfAvatar").addEventListener("click", () => pickImage(512, url => { S.profile.avatar = url; save(); renderMe(); toast("头像换好了"); }));
  $("#pfCover").addEventListener("click", () => pickImage(1080, url => { S.profile.cover = url; save(); renderMe(); toast("背景换好了"); }));
  $("#pfReset").addEventListener("click", () => { S.profile.avatar = ""; S.profile.cover = ""; S.profile.learnBg = ""; save(); renderMe(); applyLearnBg(); toast("已恢复默认"); });
  $("#pfSave").addEventListener("click", () => {
    S.profile.name = $("#pfName").value.trim() || "世";
    S.profile.sig = $("#pfSig").value.trim();
    S.profile.school = $("#pfSchool").value.trim();
    S.profile.country = $("#pfCountry").value.trim();
    S.profile.gender = $("#pfGender").value.trim();
    S.profile.age = $("#pfAge").value.trim();
    save(); closeSheet(); renderMe(); toast("资料保存好了");
  });
}

/* ---------------- 启动 ---------------- */
(async function boot() {
  applySettings();
  renderSubTabs();
  moveBubble(1, true);
  try {
    await loadBook("daily"); await loadBook("cet4");
    renderCards(true); renderFeedFilters(); buildFeed();
    $("#bootTip").classList.add("hidden");
    const nt = nativeTts();
    if (nt && nt.prepare) nt.prepare().catch(() => {}); // 后台预热离线美音模型
    await loadBook("cet6"); await loadBook("ielts");
    if (feedFilter === "all") buildFeed();
  } catch (e) {
    $("#bootTip").textContent = "词库加载失败，请重开 VOXIS";
  }
})();
