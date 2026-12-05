// Three languages: "uz" (Oʻzbek lotin), "uzc" (Ўзбек кирилл, generated from Latin), "en" (English).
// To change a Cyrillic text, change the Latin one — Cyrillic is transliterated automatically.

const EN = {
  app: "Family Tree",
  quote: "When we know who we are, our future grows stronger.",
  signin: "Sign in", signup: "Create account", email: "Email", password: "Password",
  fullname: "Full name", forgot: "Forgot password?", resetSent: "We sent a reset link to your email.",
  newPassword: "New password", checkEmail: "Check your email to confirm the account, then sign in.",
  needEmail: "Write your email first.",
  pendingTitle: "Waiting for approval",
  pendingText: "A family admin must approve your account before you can see the tree.",
  rejectedText: "Your account was not approved. Please ask the family admin.",
  checkAgain: "Check again", signout: "Sign out",
  search: "Search by name or place", members: "Members", notifications: "Notifications",
  admin: "Admin", settings: "Settings", addPerson: "Add person",
  emptyTitle: "The tree is empty", emptyText: "Add the first ancestor to plant your family tree.",
  addFirst: "Add the first ancestor",
  male: "Male", female: "Female", gender: "Gender", born: "Born", died: "Died", place: "Place",
  bio: "About", parents: "Parents", spouse: "Spouse", children: "Children", photo: "Photo",
  account: "Account", generation: "Generation",
  age: "{n} years old", lived: "lived {n} years",
  edit: "Edit", changePhoto: "Change photo", addChild: "Add child", addSpouse: "Add spouse",
  thisIsMe: "This is me", del: "Delete", close: "Close", save: "Save", cancel: "Cancel",
  sentForApproval: "Sent to the admins for approval", saved: "Saved",
  confirmDelete: "Delete {name}? Their children stay in the tree, but lose this parent link.",
  yesDelete: "Yes, delete",
  birthdays: "Upcoming birthdays", today: "Today!", inDays: "in {n} days", tomorrow: "tomorrow",
  turns: "turns {n}", events: "Recent events", nothingYet: "Nothing yet",
  enableAlerts: "Alert me on this device", alertsOn: "Alerts are on for this device",
  bdayAlert: "Today is {name}'s birthday!",
  n_add_person: "{name} was added to the tree", n_edit_person: "{name}'s details were updated",
  n_photo: "New photo of {name}", n_delete_person: "{name} was removed from the tree",
  n_link_me: "{name} linked their account", n_joined: "{name} joined the family site",
  n_approved: "Your request about {name} was approved", n_rejected: "Your request about {name} was rejected",
  justNow: "just now", minAgo: "{n} min ago", hAgo: "{n} h ago", dAgo: "{n} d ago",
  requests: "Requests", accounts: "Accounts", approve: "Approve", reject: "Reject",
  reasonOpt: "Reason (optional)", noPending: "No pending requests",
  k_add_person: "New person", k_edit_person: "Edit details", k_photo: "New photo",
  k_delete_person: "Delete person", k_link_me: "Link account",
  by: "from {name}", waitingAccounts: "Waiting for approval", familyAccounts: "Family members",
  role: "Role", roleAdmin: "Admin", roleMember: "Member", linkedTo: "Person in the tree",
  notLinked: "Not linked", you: "you", noAccounts: "No new accounts",
  language: "Language", theme: "Day / night", auto: "Auto", day: "Day", night: "Night",
  myName: "My name", meInTree: "Me in the tree", myRequests: "My requests",
  st_pending: "waiting", st_approved: "approved", st_rejected: "rejected",
  newPersonTitle: "New person", editTitle: "Edit: {name}", childOf: "Child of {name}",
  spouseOf: "Spouse of {name}", parent: "Parent (in the tree)", noParent: "No parent — first ancestor",
  noSpouse: "No spouse", isMe: "This person is me", photoHint: "JPG or PNG. It will be made smaller automatically.",
  nameRequired: "Please write a name", error: "Something went wrong: {msg}",
  zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Fit", note: "Note", from: "was", to: "now",
  living: "living", openTree: "Show in tree",
  months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
};

const UZ = {
  app: "Oila shajarasi",
  quote: "Biz kim ekanimizni bilsak, kelajagimiz yanada mustahkam boʻladi.",
  signin: "Kirish", signup: "Roʻyxatdan oʻtish", email: "Elektron pochta", password: "Parol",
  fullname: "Ism-familiya", forgot: "Parolni unutdingizmi?", resetSent: "Pochtangizga parolni tiklash havolasi yuborildi.",
  newPassword: "Yangi parol", checkEmail: "Hisobni tasdiqlash uchun pochtangizni tekshiring, soʻng kiring.",
  needEmail: "Avval pochtangizni yozing.",
  pendingTitle: "Tasdiqlash kutilmoqda",
  pendingText: "Shajarani koʻrish uchun hisobingizni oila admini tasdiqlashi kerak.",
  rejectedText: "Hisobingiz tasdiqlanmadi. Oila adminiga murojaat qiling.",
  checkAgain: "Qayta tekshirish", signout: "Chiqish",
  search: "Ism yoki joy boʻyicha qidirish", members: "Aʼzolar", notifications: "Bildirishnomalar",
  admin: "Admin", settings: "Sozlamalar", addPerson: "Shaxs qoʻshish",
  emptyTitle: "Shajara hozircha boʻsh", emptyText: "Oila daraxtini ekish uchun birinchi ajdodni qoʻshing.",
  addFirst: "Birinchi ajdodni qoʻshish",
  male: "Erkak", female: "Ayol", gender: "Jinsi", born: "Tugʻilgan", died: "Vafot etgan", place: "Joy",
  bio: "Hayoti haqida", parents: "Ota-onasi", spouse: "Turmush oʻrtogʻi", children: "Farzandlari", photo: "Surat",
  account: "Hisob", generation: "Avlod",
  age: "{n} yosh", lived: "{n} yil umr koʻrgan",
  edit: "Tahrirlash", changePhoto: "Suratni almashtirish", addChild: "Farzand qoʻshish", addSpouse: "Turmush oʻrtogʻini qoʻshish",
  thisIsMe: "Bu men", del: "Oʻchirish", close: "Yopish", save: "Saqlash", cancel: "Bekor qilish",
  sentForApproval: "Admin tasdigʻiga yuborildi", saved: "Saqlandi",
  confirmDelete: "{name} oʻchirilsinmi? Farzandlari shajarada qoladi, lekin bu bogʻlanish uziladi.",
  yesDelete: "Ha, oʻchirish",
  birthdays: "Yaqin tugʻilgan kunlar", today: "Bugun!", inDays: "{n} kundan keyin", tomorrow: "ertaga",
  turns: "{n} yoshga toʻladi", events: "Soʻnggi voqealar", nothingYet: "Hozircha hech narsa yoʻq",
  enableAlerts: "Shu qurilmada eslatib turish", alertsOn: "Shu qurilmada eslatmalar yoqilgan",
  bdayAlert: "Bugun {name}ning tugʻilgan kuni!",
  n_add_person: "{name} shajaraga qoʻshildi", n_edit_person: "{name} maʼlumotlari yangilandi",
  n_photo: "Yangi surat: {name}", n_delete_person: "{name} shajaradan oʻchirildi",
  n_link_me: "{name} hisobini bogʻladi", n_joined: "{name} oila saytiga qoʻshildi",
  n_approved: "{name} haqidagi soʻrovingiz tasdiqlandi", n_rejected: "{name} haqidagi soʻrovingiz rad etildi",
  justNow: "hozirgina", minAgo: "{n} daqiqa oldin", hAgo: "{n} soat oldin", dAgo: "{n} kun oldin",
  requests: "Soʻrovlar", accounts: "Hisoblar", approve: "Tasdiqlash", reject: "Rad etish",
  reasonOpt: "Sabab (ixtiyoriy)", noPending: "Kutilayotgan soʻrovlar yoʻq",
  k_add_person: "Yangi shaxs", k_edit_person: "Tahrir", k_photo: "Yangi surat",
  k_delete_person: "Oʻchirish", k_link_me: "Hisobni bogʻlash",
  by: "{name} yubordi", waitingAccounts: "Tasdiqlash kutilmoqda", familyAccounts: "Oila aʼzolari",
  role: "Rol", roleAdmin: "Admin", roleMember: "Aʼzo", linkedTo: "Shajaradagi shaxs",
  notLinked: "Bogʻlanmagan", you: "siz", noAccounts: "Yangi hisoblar yoʻq",
  language: "Til", theme: "Kun / tun", auto: "Avto", day: "Kun", night: "Tun",
  myName: "Ismim", meInTree: "Shajaradagi men", myRequests: "Mening soʻrovlarim",
  st_pending: "kutilmoqda", st_approved: "tasdiqlandi", st_rejected: "rad etildi",
  newPersonTitle: "Yangi shaxs", editTitle: "Tahrirlash: {name}", childOf: "{name} farzandi",
  spouseOf: "{name} turmush oʻrtogʻi", parent: "Ota yoki ona (shajarada)", noParent: "Yoʻq — birinchi ajdod",
  noSpouse: "Turmush oʻrtogʻi yoʻq", isMe: "Bu shaxs — menman", photoHint: "Rasm avtomatik kichraytiriladi.",
  nameRequired: "Iltimos, ismni yozing", error: "Xatolik yuz berdi: {msg}",
  zoomIn: "Kattalashtirish", zoomOut: "Kichraytirish", fit: "Sigʻdirish", note: "Izoh", from: "edi", to: "endi",
  living: "hayot", openTree: "Shajarada koʻrsatish",
  months: ["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentabr","oktabr","noyabr","dekabr"],
};

// ---- Latin → Cyrillic transliteration for Uzbek ----
const OKINA = /[ʻ‘`'’]/;
const PAIRS = { sh: "ш", ch: "ч", yo: "ё", yu: "ю", ya: "я", ye: "е", "oʻ": "ў", "gʻ": "ғ" };
const ONE = { a:"а",b:"б",d:"д",f:"ф",g:"г",h:"ҳ",i:"и",j:"ж",k:"к",l:"л",m:"м",n:"н",o:"о",p:"п",q:"қ",
  r:"р",s:"с",t:"т",u:"у",v:"в",x:"х",y:"й",z:"з",c:"с",w:"в" };
export function toCyr(s) {
  let out = "", i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "{") { const j = s.indexOf("}", i); out += s.slice(i, j + 1); i = j + 1; continue; }
    const a = ch.toLowerCase(), b = (s[i + 1] || "").toLowerCase();
    const key = (a === "o" || a === "g") && OKINA.test(b) ? a + "ʻ" : a + b;
    const up = ch !== a;
    if (a === "y" && b === "o" && OKINA.test(s[i + 2] || "")) { out += up ? "Й" : "й"; i++; continue; }
    if (PAIRS[key]) { const c = PAIRS[key]; out += up ? c.toUpperCase() : c; i += 2; continue; }
    if (a === "e") {
      const prev = s[i - 1] || " ";
      const c = /[a-zʻʼ'‘`’]/i.test(prev) ? "е" : "э";
      out += up ? c.toUpperCase() : c; i++; continue;
    }
    if (ch === "ʼ" || ch === "'" || ch === "’") { out += "ъ"; i++; continue; }
    if (ONE[a]) { out += up ? ONE[a].toUpperCase() : ONE[a]; i++; continue; }
    out += ch; i++;
  }
  return out;
}

const UZC = {};
for (const [k, v] of Object.entries(UZ)) UZC[k] = Array.isArray(v) ? v.map(toCyr) : toCyr(v);
UZC.app = "Оила шажараси";

const DICTS = { uz: UZ, uzc: UZC, en: EN };
export const LANGS = [["uz", "Oʻzbekcha"], ["uzc", "Ўзбекча"], ["en", "English"]];
let lang = "uz";
export function setLang(l) { lang = DICTS[l] ? l : "uz"; document.documentElement.lang = lang === "en" ? "en" : lang === "uzc" ? "uz-Cyrl" : "uz"; }
export function getLang() { return lang; }
export function t(key, vars = {}) {
  let s = DICTS[lang][key] ?? EN[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.split("{" + k + "}").join(v);
  return s;
}
export function fmtDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const mon = DICTS[lang].months[m - 1];
  if (lang === "en") return `${d} ${mon} ${y}`;
  return `${y}-${lang === "uzc" ? "йил" : "yil"} ${d}-${mon}`;
}
export function fmtDay(m, d) {
  const mon = DICTS[lang].months[m - 1];
  return lang === "en" ? `${d} ${mon}` : `${d}-${mon}`;
}
