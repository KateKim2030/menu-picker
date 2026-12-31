// node tools/test.js — checks the recipe data and the app's rules.
"use strict";
const assert = require("assert");
const path = require("path");
const D = require(path.join(__dirname, "..", "recipes.js"));
const M = require(path.join(__dirname, "..", "logic.js"));
const ART = require(path.join(__dirname, "..", "art.js"));
const R = D.RECIPES, P = D.PANTRY;
let n = 0;
const test = (name, fn) => { fn(); n++; console.log("  ok  " + name); };
const rec = (id) => R.find((r) => r.id === id);

test("모든 요리에 이름·재료·순서·시간·칼로리·그림·칸이 있다", () => {
  const errs = M.validate(D, ART.check);
  assert.deepStrictEqual(errs, [], errs.join("\n"));
});
test("검사기가 빠진 내용을 잡아낸다", () => {
  const bad = { id: "Bad Id", name: "", tags: ["nope"], kind: "x", meals: ["brunch"], time: 200, ingredients: [{ name: "두부", sauce: true }], steps: [""], art: { dish: "cup" } };
  const errs = M.validate(Object.assign({}, D, { RECIPES: [bad, R[0], R[0], Object.assign({}, R[1], { meals: [] })] }), ART.check);
  ["id 는", "이름 없음", "모르는 주재료", "모르는 종류", "모르는 칸", "meals 없음", "조리 시간", "칼로리", "단백질", "재료가 2개 미만", "양념장 재료 표시", "순서가 2개 미만", "모르는 그릇", "id 겹침"]
    .forEach((w) => assert(errs.some((e) => e.includes(w)), "못 잡음: " + w));
});
test("홈 화면 다섯 칸: 아침·점심·저녁·건강식·캠핑요리, 칸마다 메뉴 10개 이상", () => {
  assert.deepStrictEqual(D.MEALS.map((m) => m.name), ["아침", "점심", "저녁", "건강식", "캠핑요리"]);
  D.MEALS.forEach((m) => {
    const list = M.list(R, m.id);
    assert(list.length >= 10, m.name + " " + list.length);
    list.forEach((r) => assert(r.meals.includes(m.id)));
    assert(m.desc && ART.icons.includes(m.id), "설명이나 아이콘 없음: " + m.name);
  });
  assert.strictEqual(M.list(R, "brunch").length, 0);
  // dishes written for a box (it is their first meal) lead that box's list
  const camp = M.list(R, "camping"), own = camp.filter((r) => r.meals[0] === "camping").length;
  assert(own >= 6 && camp.slice(0, own).every((r) => r.meals[0] === "camping"));
});
test("양배추·두부·계란은 대표 메뉴가 8개 이상", () => {
  ["cabbage", "tofu", "egg"].forEach((t) => assert(R.filter((r) => r.tags[0] === t).length >= 8, t));
});
test("모든 그림이 그려진다", () => {
  R.forEach((r) => assert(ART.dish(r.art).length > 300, r.id));
});
test("우리 집 재료는 모두 어떤 요리에 쓰이고, 요리마다 따질 재료가 있다", () => {
  const used = new Set();
  R.forEach((r) => r.ingredients.forEach((g) => { const it = M.itemOf(g.name, P); if (it) used.add(it); }));
  P.forEach((p) => assert(used.has(p.id), "안 쓰이는 재료: " + p.name));
  R.forEach((r) => assert(r.ingredients.some((g) => M.itemOf(g.name, P) && !g.opt), "따질 재료가 없음: " + r.name));
});

test("칸 안에서 재료로 좁히기: 그 칸의 그 재료만, 대표 재료가 먼저", () => {
  const eggs = M.list(R, "breakfast", "egg");
  assert(eggs.length >= 5);
  eggs.forEach((r) => assert(r.meals.includes("breakfast") && r.tags.includes("egg")));
  const firstOther = eggs.findIndex((r) => r.tags[0] !== "egg");
  assert(firstOther > 0 && eggs.slice(firstOther).every((r) => r.tags[0] !== "egg"));
  assert.strictEqual(M.list(R, "breakfast", "all").length, M.list(R, "breakfast").length);
});
test("재료 버튼은 그 칸에 실제로 있는 재료만", () => {
  D.MEALS.forEach((m) => {
    const all = M.list(R, m.id), tags = M.tagsIn(all, D.INGREDIENTS);
    assert(tags.length >= 2, m.name);
    tags.forEach((t) => assert(M.list(R, m.id, t.id).length >= 1, m.name + " " + t.name));
    D.INGREDIENTS.filter((t) => !tags.includes(t)).forEach((t) => assert.strictEqual(M.list(R, m.id, t.id).length, 0));
  });
  assert(M.tagsIn(M.list(R, "camping"), D.INGREDIENTS).some((t) => t.id === "seafood"));
});
test("찜: 켜고 끄기, 찜한 것이 위로", () => {
  let f = M.toggle([], "egg-soup"); f = M.toggle(f, "gambas");
  assert.deepStrictEqual(f, ["gambas", "egg-soup"]);
  const list = M.list(R, "breakfast"), p = M.pinFavs(list, f);
  assert.deepStrictEqual(p.favs.map((r) => r.id), ["egg-soup"]); // gambas is not a breakfast, so it stays out of this box
  assert(!p.rest.some((r) => r.id === "egg-soup"));
  assert.strictEqual(p.favs.length + p.rest.length, list.length);
  assert.deepStrictEqual(M.toggle(f, "egg-soup"), ["gambas"]);
});
test("재료 나누기: 있음 / 살 것 / 없어도 됨 / 양념", () => {
  const s = M.split(rec("tofu-mushroom-hotpot"), ["tofu", "napa"], P);
  assert.deepStrictEqual(s.have.map((g) => g.name), ["두부", "배추"]);
  assert.deepStrictEqual(s.need.map((g) => g.name), ["버섯"]);
  assert.deepStrictEqual(s.opt.map((g) => g.name), ["대파"]);
  assert(s.season.some((g) => g.name === "국간장"));
  assert.strictEqual(s.have.length + s.need.length + s.opt.length + s.season.length, rec("tofu-mushroom-hotpot").ingredients.length);
  assert.strictEqual(M.itemOf("방울토마토", P), "tomato");
  assert.strictEqual(M.itemOf("간장", P), null);
});
test("지금 재료로 되는 메뉴: 살 것이 1개 이하인 것만, 적은 순서로", () => {
  assert.deepStrictEqual(M.cookable(R, [], P, 4), []);
  const list = M.cookable(R, ["egg", "cabbage"], P, 50);
  assert(list.length >= 3);
  list.forEach((x) => assert(x.s.have.length >= 1 && x.s.need.length <= 1));
  for (let i = 1; i < list.length; i++) assert(list[i - 1].s.need.length <= list[i].s.need.length);
  assert(list.some((x) => x.r.id === "cabbage-egg-stirfry" && x.s.need.length === 0));
  assert.strictEqual(M.cookable(R, ["egg", "cabbage"], P, 2).length, 2);
});
test("저장: 되돌려 읽기, 없어진 요리·이상한 값은 버림", () => {
  const mem = { v: {}, getItem(k) { return k in this.v ? this.v[k] : null; }, setItem(k, x) { this.v[k] = String(x); } };
  assert.deepStrictEqual(M.load(mem, D), M.fresh());
  M.save(mem, { favs: ["egg-soup"], have: ["egg"] });
  assert.deepStrictEqual(M.load(mem, D), { favs: ["egg-soup"], have: ["egg"] });
  mem.v[M.KEY] = JSON.stringify({ favs: ["gone", "egg-soup", "egg-soup"], have: "x", cands: ["egg-soup"] });
  assert.deepStrictEqual(M.load(mem, D), { favs: ["egg-soup"], have: [] }); // "cands" is from the first version and is dropped
  mem.v[M.KEY] = "{broken";
  assert.deepStrictEqual(M.load(mem, D), M.fresh());
});
test("내 레시피: 적은 글을 재료·양·순서로 나누기", () => {
  assert.deepStrictEqual(M.parseIng("두부 반 모"), { name: "두부", amount: "반 모" });
  assert.deepStrictEqual(M.parseIng("다진 마늘 1큰술"), { name: "다진 마늘", amount: "1큰술" });
  assert.deepStrictEqual(M.parseIng("돼지고기 앞다리 300g (찌개용)"), { name: "돼지고기 앞다리", amount: "300g (찌개용)" });
  assert.deepStrictEqual(M.parseIng("소금"), { name: "소금", amount: "" });
  R.forEach((r) => M.lines(M.ingText(r.ingredients)).forEach((l) => { const g = M.parseIng(l); assert.strictEqual((g.name + " " + g.amount).trim(), l.replace(/\s+/g, " ")); }));
  assert.deepStrictEqual(M.stepsOf("1. 끓여요\n\n 2) 먹어요 \n3분 더 끓여요"), ["끓여요", "먹어요", "3분 더 끓여요"]);
  assert.deepStrictEqual(M.guessTags([{ name: "돼지고기" }, { name: "김치" }]), ["meat", "kimchi"]);
});
test("내 레시피: 이상한 값은 거르고, 찜은 지워지지 않는다", () => {
  const good = { id: "my-a1", name: " 우리집 찌개 ", meals: ["dinner", "x", "dinner"], time: "20", ingredients: [{ name: "두부", amount: "반 모" }, {}, null], steps: ["끓여요", ""], photo: "data:image/jpeg;base64,AAAA" };
  const c = M.cleanMine(good, D);
  assert.deepStrictEqual([c.name, c.meals, c.time, c.ingredients.length, c.steps, c.tags, c.photo], ["우리집 찌개", ["dinner"], 20, 1, ["끓여요"], ["tofu"], good.photo]);
  assert.deepStrictEqual(M.cleanMine(c, D), c);
  [null, {}, { id: "egg-soup", name: "x" }, { id: "my-1", name: " " }, { id: 'my-"><b>', name: "x" }].forEach((x) => assert.strictEqual(M.cleanMine(x, D), null));
  ["javascript:alert(1)", 'data:image/png;base64,A" onerror="x', "https://a.b/c.jpg"].forEach((p) => assert.strictEqual(M.cleanMine(Object.assign({}, good, { photo: p }), D).photo, ""));
  assert.deepStrictEqual(M.clean({ favs: ["my-a1", "gone", "egg-soup"], have: [] }, D).favs, ["my-a1", "egg-soup"]);
});
test("영상을 보고 쓴 요리: 영상 주소·만든 사람·인분이 맞고, 고쳐 저장해도 영상이 남는다", () => {
  const v = R.filter((r) => r.video);
  assert(v.length >= 8); assert.strictEqual(new Set(v.map((r) => r.video)).size, v.length);
  v.forEach((r) => { assert(/^[\w-]{11}$/.test(r.video) && r.by, r.id); assert(r.serves >= 1 && r.serves <= 6, r.id); });
  const c = M.cleanMine(Object.assign({}, v[0], { id: "my-1" }), D);
  assert.deepStrictEqual([c.video, c.by], [v[0].video, v[0].by]);
  assert.strictEqual(M.cleanMine({ id: "my-1", name: "x", video: '"><script>' }, D).video, "");
});
test("양념장: 섞는 요리는 네모 칸이 있고, 재료·양이 고쳐 저장해도 남는다", () => {
  R.filter((r) => r.steps.some((s) => /양념장을 만들|양념을 만들|소스를 만들|드레싱을 만들/.test(s))).forEach((r) => assert(r.ingredients.some((g) => g.sauce), "양념장 칸 없음: " + r.name));
  R.filter((r) => r.sauceName).forEach((r) => assert(r.ingredients.some((g) => !g.sauce) && r.ingredients.filter((g) => g.sauce).length >= 2, r.name));
  const j = rec("potato-pork-jjageuli"), c = M.cleanMine(Object.assign({}, j, { id: "my-1" }), D), amt = (r) => r.ingredients.filter((g) => g.sauce).map((g) => g.name + " " + g.amount);
  assert.deepStrictEqual(amt(c), amt(j)); assert(amt(j).includes("고추장 3~4숟갈")); assert.strictEqual(c.sauceName, "양념장");
});
test("지금 끼니", () => {
  assert.deepStrictEqual([7, 12, 19].map(M.mealNow), ["breakfast", "lunch", "dinner"]);
});
test("사진 목록: 있는 요리의 것만, 파일도 실제로 있다", () => {
  const PH = require(path.join(__dirname, "..", "photos.js")), fs = require("fs");
  PH.forEach((id) => { assert(rec(id), "없는 요리의 사진: " + id); assert(fs.existsSync(path.join(__dirname, "..", "photos", id + ".jpg")), "사진 파일 없음: " + id); });
});
test("홈 화면 다섯 칸의 대표 사진이 실제로 있다", () => {
  const fs = require("fs"), root = path.join(__dirname, ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cover = new Function("return " + html.match(/const COVER = (\{.*?\});/)[1])();
  D.MEALS.forEach((m) => { assert(rec(cover[m.id]).meals.includes(m.id), m.name); assert(fs.existsSync(path.join(root, "photos", cover[m.id] + ".jpg")), m.name); });
});
console.log("\n" + n + "개 시험 통과 · 요리 " + R.length + "개");
