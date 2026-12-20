// Fonctions pures : aucun accès à l’écran ni au stockage, donc testables seules.
export const TAUX_FCFA = 655.957; // parité fixe 1 € = 655,957 FCFA
export const VERSION = 1;
export const LISTES = ["categories", "taches", "rdv", "postes", "depenses"];
const JOUR = 864e5;

export const nouvelId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function donneesVides() {
  return {
    app: "cap-abidjan", version: VERSION,
    reglages: { depart: null, budget: null, personnes: { a: "Moi", b: "Partenaire" }, maj: 0 },
    categories: [], taches: [], rdv: [], postes: [], depenses: [],
  };
}

// Les éléments supprimés restent marqués « suppr » pour que la fusion ne les ressuscite pas.
export const actifs = (liste) => liste.filter((x) => !x.suppr);

/* ---------- Dates (au format AAAA-MM-JJ, sans fuseau horaire) ---------- */
const enUtc = (iso) => { const [a, m, j] = iso.split("-").map(Number); return Date.UTC(a, m - 1, j); };
export const ajouterJours = (iso, n) => new Date(enUtc(iso) + n * JOUR).toISOString().slice(0, 10);
export const ecartJours = (de, vers) => Math.round((enUtc(vers) - enUtc(de)) / JOUR);
export const dateValide = (s) =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(enUtc(s)) &&
  new Date(enUtc(s)).toISOString().slice(0, 10) === s;
export const aujourdhui = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Une tâche peut porter sa propre date, ou un écart en jours par rapport au départ.
export function echeance(tache, depart) {
  if (tache.date) return tache.date;
  if (depart && Number.isFinite(tache.ecart)) return ajouterJours(depart, tache.ecart);
  return null;
}

/* ---------- Tâches ---------- */
export function avancement(taches) {
  const t = actifs(taches), faites = t.filter((x) => x.fait).length;
  return { faites, total: t.length, pct: t.length ? Math.round((faites / t.length) * 100) : 0 };
}

// Ordre : échéance dépassée ou dans les 14 jours, puis urgent, puis rang choisi, puis échéance.
export function priorites(taches, depart, jour, n = 3) {
  const cle = (t) => {
    const e = echeance(t, depart);
    const proche = e && ecartJours(jour, e) <= 14;
    return [proche ? 0 : 1, t.urgent ? 0 : 1, t.rang ?? 99, e ?? "9999"];
  };
  return actifs(taches)
    .filter((t) => !t.fait && (t.urgent || cle(t)[0] === 0))
    .map((t) => [cle(t), t])
    .sort(([x], [y]) => { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; })
    .slice(0, n).map(([, t]) => t);
}

/* ---------- Budget (tout est stocké en euros) ---------- */
export const enEuros = (montant, devise) => (devise === "XOF" ? montant / TAUX_FCFA : montant);
export function lireMontant(texte) {
  const s = String(texte ?? "").replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
export const arrondi = (n) => Math.round(n * 100) / 100;

export function bilanPoste(poste, depenses) {
  const paye = arrondi(actifs(depenses).filter((d) => d.poste === poste.id).reduce((s, d) => s + d.montant, 0));
  const haut = poste.haut ?? 0;
  // Poste soldé : seul le montant payé compte. Sinon on garde l’hypothèse haute.
  const prevu = poste.solde ? paye : Math.max(haut, paye);
  return { paye, prevu, aChiffrer: !poste.solde && poste.haut == null && paye === 0 };
}
export const sansPoste = (depenses, postes) => {
  const ids = new Set(actifs(postes).map((p) => p.id));
  return actifs(depenses).filter((d) => !ids.has(d.poste));
};
export function bilanBudget({ postes, depenses, reglages }) {
  const vivants = actifs(postes), b = vivants.map((p) => bilanPoste(p, depenses));
  // Après une fusion, une dépense peut viser un poste supprimé sur l’autre téléphone : elle compte quand même.
  const seules = sansPoste(depenses, vivants).reduce((s, d) => s + d.montant, 0);
  const prevu = arrondi(b.reduce((s, x) => s + x.prevu, seules));
  const paye = arrondi(b.reduce((s, x) => s + x.paye, seules));
  const total = reglages.budget;
  return { prevu, paye, total, marge: total == null ? null : arrondi(total - prevu), aChiffrer: b.filter((x) => x.aChiffrer).length };
}

/* ---------- Sauvegarde et fusion entre deux téléphones ---------- */
const texte = (v, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const nombre = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const ID = /^[\w-]{1,40}$/;
const NETTOYER = {
  categories: (x) => ({ nom: texte(x.nom, 80), icone: ID.test(x.icone) ? x.icone : "liste", note: texte(x.note) }),
  taches: (x) => ({
    cat: ID.test(x.cat) ? x.cat : "", nom: texte(x.nom, 200), note: texte(x.note, 1000),
    qui: ["a", "b", "2"].includes(x.qui) ? x.qui : "2", urgent: !!x.urgent, fait: !!x.fait,
    date: dateValide(x.date) ? x.date : null, ecart: Number.isInteger(x.ecart) ? x.ecart : null,
    rang: Number.isInteger(x.rang) ? x.rang : null, rdv: !!x.rdv,
  }),
  rdv: (x) => ({
    nom: texte(x.nom, 200), lieu: texte(x.lieu, 200), qui: ["a", "b", "2"].includes(x.qui) ? x.qui : "2",
    date: dateValide(x.date) ? x.date : null, heure: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.heure) ? x.heure : "",
  }),
  postes: (x) => ({ nom: texte(x.nom, 80), bas: nombre(x.bas), haut: nombre(x.haut), solde: !!x.solde }),
  depenses: (x) => ({ poste: ID.test(x.poste) ? x.poste : "", nom: texte(x.nom, 120), montant: nombre(x.montant) ?? 0, date: dateValide(x.date) ? x.date : null }),
};

// Lit un fichier de sauvegarde et ne garde que des champs connus et valides.
export function lireSauvegarde(brut) {
  let d;
  try { d = JSON.parse(brut); } catch { throw new Error("Ce fichier n’est pas une sauvegarde Cap Abidjan."); }
  if (!d || d.app !== "cap-abidjan") throw new Error("Ce fichier n’est pas une sauvegarde Cap Abidjan.");
  if (!(d.version <= VERSION)) throw new Error("Cette sauvegarde vient d’une version plus récente. Mets l’application à jour.");
  const r = d.reglages ?? {}, vide = donneesVides();
  const propre = {
    ...vide,
    reglages: {
      depart: dateValide(r.depart) ? r.depart : null, budget: nombre(r.budget),
      personnes: { a: texte(r.personnes?.a, 30) || "Moi", b: texte(r.personnes?.b, 30) || "Partenaire" },
      maj: nombre(r.maj) ?? 0,
    },
  };
  for (const l of LISTES) {
    propre[l] = (Array.isArray(d[l]) ? d[l] : [])
      .filter((x) => x && typeof x.id === "string" && ID.test(x.id))
      .map((x) => ({ id: x.id, ...NETTOYER[l](x), maj: nombre(x.maj) ?? 0, ...(x.suppr ? { suppr: true } : {}) }));
  }
  return propre;
}

// Pour chaque élément, la modification la plus récente l’emporte.
export function fusionner(ici, recu) {
  const res = { ...ici, reglages: recu.reglages.maj > ici.reglages.maj ? recu.reglages : ici.reglages };
  for (const l of LISTES) {
    const m = new Map(ici[l].map((x) => [x.id, x]));
    for (const x of recu[l]) { const y = m.get(x.id); if (!y || x.maj > y.maj) m.set(x.id, x); }
    res[l] = [...m.values()];
  }
  return res;
}

/* ---------- Export vers le calendrier du téléphone (.ics) ---------- */
const ics = (s) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
export function fichierIcs({ id, nom, date, heure, lieu }, maintenant = new Date()) {
  const j = date.replace(/-/g, "");
  let quand;
  if (heure) {
    const [h, m] = heure.split(":").map(Number), fin = h * 60 + m + 60;
    const jf = fin >= 1440 ? ajouterJours(date, 1).replace(/-/g, "") : j;
    const p = (n) => String(n).padStart(2, "0");
    quand = [`DTSTART:${j}T${p(h)}${p(m)}00`, `DTEND:${jf}T${p(Math.floor(fin / 60) % 24)}${p(fin % 60)}00`];
  } else quand = [`DTSTART;VALUE=DATE:${j}`, `DTEND;VALUE=DATE:${ajouterJours(date, 1).replace(/-/g, "")}`];
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cap Abidjan//FR", "BEGIN:VEVENT", `UID:${id}@cap-abidjan`,
    `DTSTAMP:${maintenant.toISOString().replace(/[-:]|\.\d{3}/g, "")}`, ...quand, `SUMMARY:${ics(nom)}`,
    ...(lieu ? [`LOCATION:${ics(lieu)}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${ics(nom)}`, "TRIGGER:-P1D", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}

/* ---------- Liste collée en texte libre ---------- */
const PUCE = /^\s*(?:[*\-–•·▪◦‣]\s+|\d{1,3}[.)]\s+)/u, CASE = /^\s*(?:\[\s*([xX✓✔]?)\s*\]|(☐|⬜|◻)|(☑|☒|✅|✔))\uFE0F?\s*/u;
const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]/gu;
const ICONES = { "🏥": "sante", "🐱": "chat", "🐶": "chat", "📄": "document", "🚢": "bateau", "📦": "bateau", "🚗": "voiture", "🪪": "batiment", "🏛": "batiment", "🌍": "globe", "✈": "globe", "💳": "carte", "💰": "carte", "💻": "ordinateur" };
const net = (s) => s.replace(/\*\*|__/g, "").replace(EMOJI, "").replace(/\s+/g, " ").trim();
const cle = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const PREFIXE = /^(\p{Lu}[\p{L}'’-]{1,29}|Tous les deux)\s+[—–-]\s+(?=\S)/u;

export const estSauvegarde = (s) => /"app"\s*:\s*"cap-abidjan"/.test(s);
// Un message peut entourer la sauvegarde de texte : on garde ce qui est entre les accolades.
export const extraireSauvegarde = (s) => s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1);

export function lireListe(brut, personnes) {
  const lignes = String(brut).split(/\r?\n/), avecPuces = lignes.some((l) => PUCE.test(l) || CASE.test(l));
  const categories = [];
  let c = null;
  const ouvrir = (l) => {
    const symbole = Object.keys(ICONES).find((e) => l.includes(e));
    c = { nom: net(l.replace(/^\s*#+\s*/, "").replace(/\s*:\s*$/, "")).slice(0, 80), icone: ICONES[symbole] ?? "liste", note: "", taches: [] };
    if (c.nom) categories.push(c); else c = null;
  };
  for (const l of lignes) {
    if (!l.trim()) continue;
    const apres = l.replace(PUCE, ""), k = apres.match(CASE);
    const tache = avecPuces ? apres !== l || k : !/^\s*#|:\s*$/.test(l);
    if (!tache) {
      // Une ligne de texte juste sous un titre devient la note de la catégorie.
      if (c && !c.taches.length && !/^\s*#/.test(l)) c.note = `${c.note} ${net(l)}`.trim().slice(0, 500);
      else ouvrir(l);
      continue;
    }
    let texteLigne = k ? apres.slice(k[0].length) : apres;
    const urgent = /⚡|🔥|❗|‼/u.test(texteLigne);
    texteLigne = net(texteLigne);
    if (!texteLigne) continue;
    if (!c) { c = { nom: "À classer", icone: "liste", note: "", taches: [] }; categories.push(c); }
    const p = texteLigne.match(PREFIXE);
    c.taches.push({ qui: p?.[1] ?? null, brut: texteLigne, reste: p ? texteLigne.slice(p[0].length) : texteLigne, urgent, fait: !!(k && (k[1] || k[3])) });
  }
  const pleines = categories.filter((x) => x.taches.length);
  // Prénoms encore par défaut : on adopte ceux de la liste, s’il y en a un ou deux.
  const vus = [...new Set(pleines.flatMap((x) => x.taches).map((t) => t.qui).filter((q) => q && q !== "Tous les deux"))];
  const defaut = personnes.a === "Moi" && personnes.b === "Partenaire";
  const noms = defaut && vus.length === 2 ? { a: vus[0], b: vus[1] } : defaut && vus.length === 1 ? { a: vus[0], b: personnes.b } : personnes;
  for (const t of pleines.flatMap((x) => x.taches)) {
    const q = t.qui === "Tous les deux" ? "2" : ["a", "b"].find((x) => t.qui && cle(noms[x]) === cle(t.qui));
    Object.assign(t, { qui: q ?? "2", nom: (q ? t.reste[0].toUpperCase() + t.reste.slice(1) : t.brut).slice(0, 200) });
    delete t.brut; delete t.reste;
  }
  return { categories: pleines, personnes: noms, total: pleines.reduce((s, x) => s + x.taches.length, 0) };
}

// Ajoute la liste lue aux données. Une tâche déjà présente n’est pas doublée, mais peut être cochée.
export function ajouterListe(donnees, liste, maintenant = Date.now()) {
  const bilan = { ajoutees: 0, presentes: 0 };
  if (liste.personnes !== donnees.reglages.personnes) Object.assign(donnees.reglages, { personnes: liste.personnes, maj: maintenant });
  for (const l of liste.categories) {
    let cat = actifs(donnees.categories).find((x) => cle(x.nom) === cle(l.nom));
    if (!cat) { cat = { id: nouvelId(), nom: l.nom, icone: l.icone, note: l.note, maj: maintenant }; donnees.categories.push(cat); }
    for (const t of l.taches) {
      const deja = actifs(donnees.taches).find((x) => x.cat === cat.id && x.qui === t.qui && cle(x.nom) === cle(t.nom));
      if (deja) { bilan.presentes++; if (t.fait && !deja.fait) Object.assign(deja, { fait: true, maj: maintenant }); continue; }
      donnees.taches.push({ id: nouvelId(), cat: cat.id, nom: t.nom, note: "", qui: t.qui, urgent: t.urgent, fait: t.fait, date: null, ecart: null, rang: null, rdv: false, maj: maintenant });
      bilan.ajoutees++;
    }
  }
  return bilan;
}
