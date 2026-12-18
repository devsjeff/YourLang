// Bottom sheets: the Plus offer (a demo), the grown-up gate, and the parent corner.
// Nothing here takes money or card details. "Plus" only flips a switch on this device.
import { app } from "../app.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { h, ico, sheet, toast } from "../lib/dom.js";
import { getLang, langMeta, t } from "../lib/strings.js";
import { PRICES, doneCount, me, minutesThisWeek, money, save, savePercent, totalStars } from "../lib/store.js";

const locale = () => (getLang() === "hn" ? "en-IN" : langMeta().voice);
const region = () => langMeta().price;

// ---------------------------------------------------------------- the Plus offer
export function openPlus() {
  if (me.plus) return openPlusManage();
  let plan = me.plan === "month" ? "month" : "year";
  const r = region();
  const prices = PRICES[r] || PRICES.us;
  const box = h("div", { class: "stack" });
  const planBtn = (id, label, price, per, best) => h("button", {
    class: "plan", type: "button", "aria-pressed": String(plan === id), "data-plan": id,
    onclick: () => { plan = id; me.plan = id; box.querySelectorAll(".plan").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.plan === plan))); sfx.click(); },
  }, h("div", {}, h("b", { text: label }), h("div", { class: "small muted", text: per })),
  h("span", { class: "price", text: price }),
  best ? h("span", { class: "best", text: `${t("bestValue")} · ${t("save", { n: savePercent(r) })}` }) : null);
  box.append(
    h("div", { class: "center" },
      h("div", { html: ico("crown"), class: "crown-ico" }),
      h("h2", { class: "display", text: t("plusTitle") }),
      h("p", { class: "muted", text: t("plusLead") })),
    h("ul", { class: "feat" }, ["f1", "f2", "f3", "f4", "f5"].map((k) => h("li", {}, h("span", { html: ico("check") }), t(k)))),
    h("div", { class: "plans" },
      planBtn("year", t("planYear"), money(r, prices.year, locale()), t("perYear"), true),
      planBtn("month", t("planMonth"), money(r, prices.month, locale()), t("perMonth"))),
    h("button", { class: "btn gold block", type: "button", onclick: () => { s.close(); parentGate(() => demoCheckout(plan)); } }, t("trial")),
    h("p", { class: "note-box", text: `${t("demoNote")} ${t("payPlanned", { methods: prices.methods })}` }),
    h("button", { class: "btn ghost block", type: "button", onclick: () => s.close() }, t("maybeLater")));
  const s = sheet(box);
}

function openPlusManage() {
  const s = sheet(h("div", { class: "stack" },
    h("h2", { class: "display center", text: t("demoOn") }),
    h("button", { class: "btn block", type: "button", onclick: () => { me.plus = false; save(); s.close(); app.refresh(); } }, t("demoOff")),
    h("button", { class: "btn ghost block", type: "button", onclick: () => s.close() }, t("close"))));
}

/** The pretend checkout. It takes no money and asks for no card: it only flips a flag on this device. */
function demoCheckout(plan) {
  me.plus = true; me.plan = plan; save();
  sfx.win(); confetti();
  toast(t("demoOn"));
  app.refresh();
}

// ---------------------------------------------------------------- grown-ups only
export function parentGate(onPass) {
  const a = 3 + Math.floor(Math.random() * 7), b = 4 + Math.floor(Math.random() * 6);
  const input = h("input", { class: "gate-in", inputmode: "numeric", pattern: "[0-9]*", "aria-label": t("gateQ", { a, b }), autocomplete: "off" });
  const msg = h("p", { class: "center small err", text: "" });
  const go = () => {
    if (Number(input.value.trim()) === a * b) { s.close(); onPass(); }
    else { msg.textContent = t("gateWrong"); input.value = ""; sfx.oops(); }
  };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  const s = sheet(h("div", { class: "stack" },
    h("div", { class: "center crown-ico blue", html: ico("shield") }),
    h("h2", { class: "display center", text: t("gateTitle") }),
    h("p", { class: "gate-q", text: t("gateQ", { a, b }) }),
    input, msg,
    h("button", { class: "btn go block", type: "button", onclick: go }, t("gateOk"))));
  input.focus();
}

// ---------------------------------------------------------------- parent corner
export function openParent() { parentGate(showParent); }

function showParent() {
  const done = doneCount();
  const nameInput = h("input", { class: "field", value: me.name, placeholder: t("certName"), maxlength: "40", "aria-label": t("certName") });
  const certWho = h("div", { class: "who", text: me.name });
  nameInput.addEventListener("input", () => { me.name = nameInput.value; certWho.textContent = me.name; save(); });
  const stat = (label, value) => h("div", { class: "stat" }, h("b", { text: String(value) }), h("span", { class: "muted small", text: label }));
  const cert = me.plus && done >= 10;
  const s = sheet(h("div", { class: "stack" },
    h("h2", { class: "display", text: t("parentTitle") }),
    h("p", { class: "muted", text: t("parentSub") }),
    h("div", { class: "stats flat" }, stat(t("pDone"), `${done}/48`), stat(t("pStars"), totalStars()), stat(t("pStreak"), me.bestStreak), stat(t("pTime"), minutesThisWeek())),
    me.custom ? h("p", {}, h("b", { text: `${t("myLang")}: ` }), me.custom.name) : null,
    h("h3", { class: "display", text: t("certTitle") }),
    cert
      ? h("div", { class: "stack" }, nameInput,
        h("div", { class: "cert" }, h("div", { html: ico("trophy"), class: "cert-ico" }), h("h3", { text: t("certTitle") }), certWho,
          h("p", { text: t("certFor", { n: done }) }), h("p", { class: "small", text: `YourLang · ${new Date().toLocaleDateString(locale())}` })),
        h("button", { class: "btn blue block", type: "button", onclick: () => window.print() }, h("span", { html: ico("print") }), t("certPrint")))
      : h("div", { class: "note-box", text: me.plus ? t("certLocked") : `${t("certLocked")} · ${t("plusTag")}` }),
    !me.plus ? h("button", { class: "btn gold block", type: "button", onclick: () => { s.close(); openPlus(); } }, h("span", { html: ico("crown") }), t("plusTitle")) : null,
    h("p", { class: "note-box", text: t("pNote") }),
    h("button", { class: "btn block", type: "button", onclick: () => s.close() }, t("close"))));
}
