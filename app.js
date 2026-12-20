import * as L from "./logique.js";
import { icone, CHOIX } from "./icones.js";

const $ = (s, r = document) => r.querySelector(s);
const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const CLE = "cap-abidjan", CLE_DEVISE = "cap-abidjan-devise";

/* ---------- État ---------- */
let d = charger(), devise = lire(CLE_DEVISE) === "XOF" ? "XOF" : "EUR", qui = "", urgents = false, invite = null;

function lire(cle) { try { return localStorage.getItem(cle); } catch { return null; } }
function charger() {
  const brut = lire(CLE);
  if (!brut) return null;
  try { return L.lireSauvegarde(brut); }
  catch { try { localStorage.setItem(CLE + "-illisible", brut); } catch { /* rien de plus à faire */ } return null; }
}
function enregistrer() {
  if (!d) return true;
  try { localStorage.setItem(CLE, JSON.stringify(d)); return true; }
  catch { dire("Enregistrement impossible : la mémoire du téléphone est pleine ou bloquée."); return false; }
}
const sauver = () => { enregistrer(); dessiner(); };
const trouver = (l, id) => d[l].find((x) => x.id === id && !x.suppr);
function poser(l, id, champs) {
  const x = id && trouver(l, id);
  if (x) Object.assign(x, champs, { maj: Date.now() });
  else d[l].push({ id: L.nouvelId(), ...champs, maj: Date.now() });
}
const regler = (champs) => Object.assign(d.reglages, champs, { maj: Date.now() });

/* ---------- Affichage ---------- */
const euros = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " €";
const argent = (n) => (devise === "XOF" ? Math.round(n * L.TAUX_FCFA).toLocaleString("fr-FR") + " FCFA" : euros(n));
const jour = (iso, o = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", o);
const nomQui = (q) => (q === "2" ? "Tous les deux" : d.reglages.personnes[q]);
const s = (n) => (n > 1 ? "s" : "");
let minuteur;
function dire(t) { const i = $("#info"); i.textContent = t; i.classList.add("vu"); clearTimeout(minuteur); minuteur = setTimeout(() => i.classList.remove("vu"), 3500); }

function ligneTache(t, avecCat) {
  const e = L.echeance(t, d.reglages.depart), cat = avecCat && trouver("categories", t.cat)?.nom;
  return `<div class="item ${t.fait ? "fait" : ""}">
    <button class="coche" role="checkbox" aria-checked="${t.fait}" aria-label="${h(t.nom)}" data-a="cocher" data-id="${t.id}"><span>${t.fait ? icone("coche") : ""}</span></button>
    <button class="ouvrir" data-a="tache" data-id="${t.id}"><span class="pousse"><span class="nom">${h(t.nom)}</span><br><span class="doux">${h([nomQui(t.qui), cat, e && !t.fait ? jour(e) : ""].filter(Boolean).join(" · "))}</span></span>
    ${t.urgent && !t.fait ? '<span class="puce vif">Urgent</span>' : ""}</button></div>`;
}
const jauge = (pct) => `<div class="jauge"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
const titre = (t, bouton = "") => `<div class="ligne entre"><h1 tabindex="-1">${t}</h1>${bouton}</div>`;
const ajouter = (a, label) => `<button class="rond" data-a="${a}" aria-label="${label}">${icone("plus")}</button>`;

const ECRANS = {
  accueil() {
    const a = L.avancement(d.taches), auj = L.aujourdhui(), dep = d.reglages.depart, n = dep && L.ecartJours(auj, dep);
    const p = L.priorites(d.taches, dep, auj), urg = L.actifs(d.taches).filter((t) => t.urgent && !t.fait).length;
    const compte = !dep ? "Date à choisir" : n > 0 ? `${n} jour${s(n)}` : n === 0 ? "C’est aujourd’hui" : `Jour ${-n}`;
    return titre("Cap sur Abidjan", `<button class="rond" data-a="aller" data-vers="reglages" aria-label="Réglages">${icone("reglages")}</button>`) +
    `<section class="bandeau"><div class="gros chiffre">${compte}</div><p>${!dep ? "Ta date de départ calcule les échéances." : n >= 0 ? `avant le départ, le ${jour(dep)}` : "depuis ton arrivée"}</p>
      ${dep ? "" : '<button class="b plein large" data-a="depart" style="margin-top:12px">Choisir ma date de départ</button>'}
      ${jauge(a.pct)}<div class="ligne entre chiffre"><span>${a.faites} sur ${a.total} faites</span><span>${urg} urgence${s(urg)}</span></div></section>
    <h2>À faire en premier</h2>${p.map((t) => ligneTache(t, true)).join("") || `<p class="doux">${a.total ? "Aucune urgence en attente." : "Ajoute ta première tâche dans l’onglet Tâches."}</p>`}
    <h2>Avancement par personne</h2>${["a", "b", "2"].map((q) => { const x = L.avancement(d.taches.filter((t) => t.qui === q)); return `<div style="padding:10px 0"><div class="ligne entre chiffre" style="margin-bottom:6px"><span>${h(nomQui(q))}</span><span class="doux">${x.faites} sur ${x.total}</span></div>${jauge(x.pct)}</div>`; }).join("")}`;
  },
  taches(cat) {
    const c = cat && trouver("categories", cat), T = L.actifs(d.taches);
    if (c) {
      const t = T.filter((x) => x.cat === c.id && (!qui || x.qui === qui || x.qui === "2") && (!urgents || (x.urgent && !x.fait)));
      const f = (v, n) => `<button data-a="qui" data-v="${v}" aria-pressed="${qui === v}">${h(n)}</button>`;
      return `<div class="ligne"><button class="rond" style="margin-left:-10px" data-a="aller" data-vers="taches" aria-label="Retour aux catégories">${icone("retour")}</button><h1 class="pousse" tabindex="-1" style="font-size:21px">${h(c.nom)}</h1>${ajouter("nouvelle-tache", "Ajouter une tâche")}</div>
      ${c.note ? `<p class="doux" style="margin-top:8px">${h(c.note)}</p>` : ""}
      <div class="filtres">${f("", "Tout")}${f("a", nomQui("a"))}${f("b", nomQui("b"))}<button data-a="urgents" aria-pressed="${urgents}">Urgences</button></div>
      ${[...t.filter((x) => !x.fait), ...t.filter((x) => x.fait)].map((x) => ligneTache(x)).join("") || '<p class="doux" style="padding:20px 0">Aucune tâche ici avec ce filtre.</p>'}`;
    }
    return titre("Tâches", ajouter("nouvelle-tache", "Ajouter une tâche")) + '<div style="margin-top:10px">' + L.actifs(d.categories).map((k) => {
      const x = T.filter((t) => t.cat === k.id), u = x.filter((t) => t.urgent && !t.fait).length, a = L.avancement(x);
      return `<div class="item"><button class="ouvrir" data-a="aller" data-vers="taches/${k.id}">${icone(k.icone)}<span class="pousse">${h(k.nom)}</span>${u ? `<span class="puce vif">${u} urgent${s(u)}</span>` : ""}<span class="doux chiffre">${a.faites}/${a.total}</span></button></div>`;
    }).join("") + '</div><button class="b large" data-a="categorie" style="margin-top:18px">Ajouter une catégorie</button>';
  },
  agenda() {
    const auj = L.aujourdhui(), dep = d.reglages.depart;
    const ev = [
      ...L.actifs(d.rdv).filter((r) => r.date).map((r) => ({ t: "rdv", id: r.id, date: r.date, heure: r.heure, nom: r.nom, sous: [r.heure, nomQui(r.qui), r.lieu] })),
      ...L.actifs(d.taches).filter((t) => !t.fait && L.echeance(t, dep)).map((t) => ({ t: "tache", id: t.id, date: L.echeance(t, dep), nom: t.nom, sous: ["Échéance", nomQui(t.qui)] })),
      ...(dep ? [{ t: "depart", id: "", date: dep, nom: "Départ pour Abidjan", sous: ["Documents originaux en bagage cabine"] }] : []),
    ].sort((x, y) => (x.date + (x.heure || "")).localeCompare(y.date + (y.heure || "")));
    const li = (e) => `<div class="item"><button class="ouvrir" data-a="${e.t}" data-id="${e.id}"><span class="puce chiffre ${e.date < auj && e.t === "tache" ? "vif" : ""}">${jour(e.date, e.date.slice(0, 4) === auj.slice(0, 4) ? { day: "numeric", month: "short" } : undefined)}</span><span class="pousse">${h(e.nom)}<br><span class="doux">${h(e.sous.filter(Boolean).join(" · "))}</span></span></button></div>`;
    const venir = ev.filter((e) => e.date >= auj), retard = ev.filter((e) => e.date < auj && e.t === "tache"), passes = ev.filter((e) => e.date < auj && e.t !== "tache").reverse();
    const prendre = L.actifs(d.taches).filter((t) => t.rdv && !t.fait).sort((x, y) => (x.rang ?? 99) - (y.rang ?? 99));
    return titre("Agenda", ajouter("nouveau-rdv", "Ajouter un rendez-vous")) +
      (dep ? "" : '<p class="doux" style="margin:10px 0">Choisis ta date de départ pour calculer les échéances.</p><button class="b" data-a="depart">Choisir la date</button>') +
      (retard.length ? `<h2>Date dépassée</h2>${retard.map(li).join("")}` : "") +
      `<h2>À venir</h2>${venir.map(li).join("") || '<p class="doux">Aucun rendez-vous prévu.</p>'}` +
      (prendre.length ? `<h2>Rendez-vous à prendre</h2>${prendre.map((t) => `<div class="item"><button class="ouvrir" data-a="prendre" data-id="${t.id}"><span class="pousse">${h(t.nom)}<br><span class="doux">${h(nomQui(t.qui))}</span></span>${t.urgent ? '<span class="puce vif">Urgent</span>' : ""}${icone("suite")}</button></div>`).join("")}` : "") +
      (passes.length ? `<h2>Passés</h2>${passes.map(li).join("")}` : "");
  },
  budget() {
    const b = L.bilanBudget(d), dep = L.actifs(d.depenses).sort((x, y) => (y.date ?? "").localeCompare(x.date ?? ""));
    const lb = (n, v) => `<div class="ligne entre chiffre" style="margin-top:4px"><span>${n}</span><span>${v}</span></div>`;
    return titre("Budget", `<button class="b" style="min-height:44px;padding:0 14px" data-a="devise" aria-label="Changer de devise">${devise === "XOF" ? "Voir en €" : "Voir en FCFA"}</button>`) +
    `<section class="bandeau">${b.total == null ? '<div class="gros">Budget à fixer</div><button class="b plein large" data-a="total" style="margin-top:12px">Fixer mon budget total</button>'
      : `<p>${b.marge < 0 ? "Dépassement prévu" : "Marge restante"}</p><div class="gros chiffre">${argent(Math.abs(b.marge))}</div>${jauge(b.total ? (b.prevu / b.total) * 100 : 100)}`}
      ${lb("Prévu, hypothèse haute", argent(b.prevu))}${lb("Déjà payé", argent(b.paye))}${b.total == null ? "" : lb("Budget total", argent(b.total))}</section>
    ${b.aChiffrer ? `<p class="doux" style="margin-top:10px">${b.aChiffrer} poste${s(b.aChiffrer)} sans montant : la marge réelle sera plus petite.</p>` : ""}
    <button class="b plein large" data-a="depense" style="margin-top:14px">Ajouter une dépense</button>
    <div class="ligne entre" style="margin-top:20px"><h2 style="margin:0">Postes</h2>${ajouter("poste", "Ajouter un poste")}</div>
    ${L.actifs(d.postes).map((p) => { const x = L.bilanPoste(p, d.depenses);
      const est = p.haut == null ? "Estimation à ajouter" : p.bas != null && p.bas !== p.haut ? `${argent(p.bas)} à ${argent(p.haut)}` : argent(p.haut);
      return `<div class="item"><button class="ouvrir" data-a="poste" data-id="${p.id}"><span class="pousse">${h(p.nom)}<br><span class="doux chiffre">${est}</span></span>${x.paye ? `<span class="puce chiffre">${p.solde ? "Soldé" : "Payé"} ${argent(x.paye)}</span>` : p.solde ? '<span class="puce">Soldé</span>' : x.aChiffrer ? '<span class="puce vif">À chiffrer</span>' : ""}</button></div>`; }).join("")}
    ${dep.length ? `<h2>Dépenses</h2>${dep.map((x) => `<div class="item"><button class="ouvrir" data-a="depense" data-id="${x.id}"><span class="pousse">${h(x.nom || trouver("postes", x.poste)?.nom || "Dépense")}<br><span class="doux">${h([trouver("postes", x.poste)?.nom ?? "Sans poste", x.date && jour(x.date)].filter(Boolean).join(" · "))}</span></span><span class="chiffre">${argent(x.montant)}</span></button></div>`).join("")}` : ""}`;
  },
  reglages() {
    const r = d.reglages, installe = matchMedia("(display-mode: standalone)").matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const l = (a, n, v) => `<div class="item"><button class="ouvrir" data-a="${a}"><span class="pousse">${n}</span><span class="doux">${h(v)}</span>${icone("suite")}</button></div>`;
    return `<div class="ligne"><button class="rond" style="margin-left:-10px" data-a="aller" data-vers="accueil" aria-label="Retour à l’accueil">${icone("retour")}</button><h1 tabindex="-1">Réglages</h1></div>
    <div style="margin-top:10px">${l("depart", "Date de départ", r.depart ? jour(r.depart) : "À choisir")}${l("total", "Budget total", r.budget == null ? "À fixer" : argent(r.budget))}${l("prenoms", "Prénoms", `${r.personnes.a}, ${r.personnes.b}`)}</div>
    <h2>Partager entre vos deux téléphones</h2><p class="doux">Envoie ta liste ou copie-la dans un message, puis importe-la sur l’autre téléphone. Les deux listes sont réunies et la modification la plus récente est gardée. Elle contient toutes tes données : envoie-la seulement à une personne de confiance.</p>
    <div class="actions"><button class="b plein" data-a="envoyer">Envoyer ma liste</button><button class="b" data-a="copier">Copier ma liste</button></div><button class="b large" data-a="importer" style="margin-top:10px">Importer une liste</button>
    ${installe ? "" : `<h2>Installer sur l’écran d’accueil</h2>${invite ? '<button class="b large" data-a="installer" style="margin-top:8px">Installer l’application</button>' : ios
      ? '<ol class="etapes"><li>Ouvre cette page dans Safari.</li><li>Appuie sur le bouton Partager.</li><li>Choisis « Sur l’écran d’accueil ».</li></ol>'
      : '<ol class="etapes"><li>Ouvre cette page dans Chrome.</li><li>Appuie sur le menu à trois points.</li><li>Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</li></ol>'}`}
    <h2>Tes données</h2><p class="doux">Elles restent sur ce téléphone. Envoie-toi ta liste de temps en temps pour garder une copie.</p>
    <button class="b danger" data-a="effacer" style="margin-top:12px">Tout effacer sur ce téléphone</button>`;
  },
};
const ONGLETS = [["accueil", "Accueil"], ["taches", "Tâches"], ["agenda", "Agenda"], ["budget", "Budget"]];

function route() { const [e, id] = location.hash.slice(1).split("/"); return [Object.hasOwn(ECRANS, e) ? e : "accueil", id]; }
function dessiner() {
  if (!d) {
    $("#nav").innerHTML = "";
    $("#ecran").innerHTML = `<div class="accueil-vide"><img src="icones/icone-192.png" alt=""><h1 tabindex="-1">Organise ton départ pour Abidjan</h1><p>Tâches, rendez-vous et budget au même endroit, même sans connexion.</p>
      <button class="b plein large" data-a="importer">Importer ma liste</button><button class="b large" data-a="vide">Commencer une liste vide</button></div>`;
    return;
  }
  const [e, id] = route();
  $("#ecran").innerHTML = ECRANS[e](id);
  $("#nav").innerHTML = ONGLETS.map(([k, n]) => `<button data-a="aller" data-vers="${k}" ${k === e ? 'aria-current="page"' : ""}>${icone(k)}${n}</button>`).join("");
}

/* ---------- Feuilles de saisie ---------- */
const champ = (n, label, v = "", attr = "") => `<label class="champ">${label}<input name="${n}" value="${h(v)}" ${attr}></label>`;
const zone = (n, label, v = "") => `<label class="champ">${label}<textarea name="${n}" maxlength="1000">${h(v)}</textarea></label>`;
const choix = (n, label, opts, v) => `<label class="champ">${label}<select name="${n}">${opts.map(([k, t]) => `<option value="${h(k)}" ${k === v ? "selected" : ""}>${h(t)}</option>`).join("")}</select></label>`;
const oui = (n, label, v) => `<label class="oui"><input type="checkbox" name="${n}" ${v ? "checked" : ""}>${label}</label>`;
const pers = (v = "2") => choix("qui", "Pour qui", [["2", "Tous les deux"], ["a", nomQui("a")], ["b", nomQui("b")]], v);
const saisie = (n) => (n == null ? "" : String(n).replace(".", ","));

// valider(formulaire) renvoie un message d’erreur, ou rien si tout est bon.
function feuille(t, corps, valider, { supprimer, calendrier, bouton = "Enregistrer" } = {}) {
  const f = $("#feuille");
  f.innerHTML = `<form novalidate autocomplete="off"><div class="ligne entre"><h2 id="feuille-titre">${t}</h2><button type="button" class="rond" data-f="fermer" aria-label="Fermer">${icone("fermer")}</button></div>${corps}
    <div class="erreur" role="alert"></div>${calendrier ? '<button type="button" class="b large" data-f="cal">Ajouter au calendrier du téléphone</button>' : ""}
    <div class="actions">${supprimer ? '<button type="button" class="b danger" data-f="suppr">Supprimer</button>' : ""}<button class="b plein">${bouton}</button></div></form>`;
  const form = $("form", f), err = (m) => { $(".erreur", f).textContent = m; };
  form.onsubmit = (e) => { e.preventDefault(); const m = valider(form.elements); if (m) return err(m); f.close(); sauver(); };
  form.oninput = () => err("");
  form.onclick = (e) => {
    const b = e.target.closest("[data-f]"); if (!b) return;
    if (b.dataset.f === "fermer") f.close();
    if (b.dataset.f === "cal") versCalendrier(calendrier);
    if (b.dataset.f === "suppr") {
      if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Confirmer ?"; return; }
      const m = supprimer(); if (m) return err(m); f.close(); sauver();
    }
  };
  if (!f.open) f.showModal();
}
const val = (x) => x.value.trim();
const effacer = (l, id) => () => { Object.assign(trouver(l, id), { suppr: true, maj: Date.now() }); };

const FEUILLES = {
  tache(id, cat) {
    const t = id ? trouver("taches", id) : { cat: cat ?? L.actifs(d.categories)[0]?.id };
    if (!t) return;
    const e = id && L.echeance(t, d.reglages.depart);
    feuille(id ? "Modifier la tâche" : "Nouvelle tâche",
      champ("nom", "Tâche", t.nom, 'maxlength="200"') + zone("note", "Détails", t.note) +
      choix("cat", "Catégorie", L.actifs(d.categories).map((c) => [c.id, c.nom]), t.cat) +
      `<div class="deux">${pers(t.qui)}${champ("date", "Échéance", e ?? "", 'type="date"')}</div>` +
      (id && !t.date && Number.isInteger(t.ecart) ? `<p class="doux" style="margin-top:6px">${t.ecart < 0 ? `${-t.ecart} jours avant` : `${t.ecart} jours après`} le départ, calculé automatiquement.</p>` : "") +
      oui("urgent", "Urgent", t.urgent) + oui("rdv", "Rendez-vous à prendre", t.rdv),
      (f) => {
        if (!val(f.nom)) return "Écris le nom de la tâche.";
        // Une échéance calculée et laissée telle quelle continue de suivre la date de départ.
        const auto = e && !t.date && f.date.value === e;
        poser("taches", id, { nom: val(f.nom), note: val(f.note), cat: f.cat.value, qui: f.qui.value, urgent: f.urgent.checked, rdv: f.rdv.checked, fait: !!t.fait, rang: t.rang ?? null,
          date: auto ? null : f.date.value || null, ecart: auto || (!d.reglages.depart && !f.date.value) ? t.ecart ?? null : null });
      },
      { supprimer: id && effacer("taches", id), calendrier: e && { id, nom: t.nom, date: e } });
  },
  rdv(id, depuis) {
    const r = id ? trouver("rdv", id) : { nom: depuis?.nom, qui: depuis?.qui };
    if (!r) return;
    feuille(id ? "Modifier le rendez-vous" : "Nouveau rendez-vous",
      champ("nom", "Rendez-vous", r.nom, 'maxlength="200"') + `<div class="deux">${champ("date", "Date", r.date ?? "", 'type="date"')}${champ("heure", "Heure", r.heure, 'type="time"')}</div>` + champ("lieu", "Lieu", r.lieu, 'maxlength="200"') + pers(r.qui),
      (f) => {
        if (!val(f.nom)) return "Écris le nom du rendez-vous.";
        if (!f.date.value) return "Choisis la date du rendez-vous.";
        poser("rdv", id, { nom: val(f.nom), date: f.date.value, heure: f.heure.value, lieu: val(f.lieu), qui: f.qui.value });
        if (depuis) poser("taches", depuis.id, { rdv: false });
      }, { supprimer: id && effacer("rdv", id), calendrier: id && r });
  },
  poste(id) {
    const p = id ? trouver("postes", id) : {};
    if (!p) return;
    feuille(id ? "Modifier le poste" : "Nouveau poste",
      champ("nom", "Nom du poste", p.nom, 'maxlength="80"') + `<div class="deux">${champ("bas", "Estimation basse (€)", saisie(p.bas), 'inputmode="decimal"')}${champ("haut", "Estimation haute (€)", saisie(p.haut), 'inputmode="decimal"')}</div>` + oui("solde", "Poste soldé, plus rien à payer", p.solde),
      (f) => {
        if (!val(f.nom)) return "Écris le nom du poste.";
        let bas = L.lireMontant(f.bas.value), haut = L.lireMontant(f.haut.value);
        if ((val(f.bas) && bas == null) || (val(f.haut) && haut == null)) return "Écris les montants en chiffres, par exemple 1500.";
        haut ??= bas;
        if (bas != null && bas > haut) return "L’estimation haute doit dépasser l’estimation basse.";
        poser("postes", id, { nom: val(f.nom), bas, haut, solde: f.solde.checked });
      }, { supprimer: id && (() => L.actifs(d.depenses).some((x) => x.poste === id) ? "Ce poste contient des dépenses. Déplace-les ou supprime-les d’abord." : effacer("postes", id)()) });
  },
  depense(id) {
    const x = id ? trouver("depenses", id) : { date: L.aujourdhui() }, P = L.actifs(d.postes);
    if (!x) return;
    if (!P.length) return FEUILLES.poste();
    const cur = id ? "EUR" : devise;
    feuille(id ? "Modifier la dépense" : "Nouvelle dépense",
      `<div class="deux">${champ("montant", "Montant", saisie(x.montant), 'inputmode="decimal"')}${choix("devise", "Devise", [["EUR", "Euros"], ["XOF", "FCFA"]], cur)}</div>` +
      choix("poste", "Poste", P.map((p) => [p.id, p.nom]), x.poste) + champ("nom", "Description", x.nom, 'maxlength="120"') + champ("date", "Date", x.date ?? "", 'type="date"'),
      (f) => {
        const m = L.lireMontant(f.montant.value);
        if (!m) return "Écris un montant supérieur à 0.";
        poser("depenses", id, { montant: L.arrondi(L.enEuros(m, f.devise.value)), poste: f.poste.value, nom: val(f.nom), date: f.date.value || null });
      }, { supprimer: id && effacer("depenses", id) });
  },
  categorie() {
    const noms = { liste: "Liste", sante: "Santé", chat: "Chat", document: "Document", bateau: "Bateau", voiture: "Voiture", batiment: "Bâtiment", globe: "Globe", carte: "Carte bancaire", ordinateur: "Ordinateur" };
    feuille("Nouvelle catégorie", champ("nom", "Nom", "", 'maxlength="80"') + choix("icone", "Icône", CHOIX.map((c) => [c, noms[c]]), "liste"),
      (f) => { if (!val(f.nom)) return "Écris le nom de la catégorie."; poser("categories", null, { nom: val(f.nom), icone: f.icone.value, note: "" }); });
  },
  depart() {
    feuille("Date de départ", champ("date", "Date", d.reglages.depart ?? "", 'type="date"') + '<p class="doux" style="margin-top:8px">Les échéances des apostilles, du certificat des chats et de la carte de séjour suivent cette date.</p>',
      (f) => { regler({ depart: f.date.value || null }); });
  },
  total() {
    feuille("Budget total", champ("m", "Montant en euros", saisie(d.reglages.budget), 'inputmode="decimal"'),
      (f) => { const m = L.lireMontant(f.m.value); if (val(f.m) && m == null) return "Écris le montant en chiffres, par exemple 20000."; regler({ budget: m }); });
  },
  prenoms() {
    const p = d.reglages.personnes;
    feuille("Prénoms", champ("a", "Première personne", p.a, 'maxlength="30"') + champ("b", "Deuxième personne", p.b, 'maxlength="30"'),
      (f) => { if (!val(f.a) || !val(f.b)) return "Écris les deux prénoms."; regler({ personnes: { a: val(f.a), b: val(f.b) } }); });
  },
  importer() {
    feuille("Importer une liste", `<label class="champ">Colle ta liste ici<textarea name="t" style="min-height:170px" placeholder="Courses&#10;- Adaptateurs&#10;- Moustiquaire" autocapitalize="off" spellcheck="false"></textarea></label>
      <p class="doux" id="apercu" role="status" style="margin-top:8px">Une sauvegarde Cap Abidjan ou une simple liste de texte.</p>
      <div class="actions"><button type="button" class="b" data-i="coller">Coller</button><button type="button" class="b" data-i="fichier">Choisir un fichier</button></div>`,
      (f) => { if (!val(f.t)) return "Colle d’abord une liste, ou choisis un fichier."; try { dire(importerTexte(f.t.value)); } catch (x) { return x.message; } }, { bouton: "Importer" });
    const z = $("#feuille textarea"), voir = () => { $("#apercu").textContent = apercu(z.value); $("#feuille .erreur").textContent = ""; };
    z.addEventListener("input", voir);
    $("[data-i=fichier]").onclick = () => { $("#feuille").close(); $("#fichier").click(); };
    $("[data-i=coller]").onclick = async () => {
      try { z.value = await navigator.clipboard.readText(); voir(); }
      catch { $("#feuille .erreur").textContent = "Collage automatique bloqué. Appuie longuement dans le champ, puis choisis « Coller »."; z.focus(); }
    };
  },
  effacer() {
    feuille("Tout effacer ?", "<p>Tâches, rendez-vous et budget seront supprimés de ce téléphone, sans retour possible. Envoie-toi d’abord ta liste si tu veux en garder une copie.</p>",
      () => { try { localStorage.removeItem(CLE); localStorage.removeItem(CLE + "-illisible"); } catch { return "Suppression impossible sur ce téléphone."; } d = null; }, { bouton: "Tout effacer" });
  },
};

/* ---------- Import et export ---------- */
function apercu(t) {
  if (!t.trim()) return "Une sauvegarde Cap Abidjan ou une simple liste de texte.";
  if (L.estSauvegarde(t)) return "Sauvegarde Cap Abidjan reconnue.";
  const l = L.lireListe(t, (d ?? L.donneesVides()).reglages.personnes), c = l.categories.length;
  return l.total ? `${l.total} tâche${s(l.total)} reconnue${s(l.total)} dans ${c} catégorie${s(c)}.` : "Aucune tâche reconnue pour l’instant.";
}
// Accepte une sauvegarde ou une liste en texte libre, et renvoie le message à afficher.
function importerTexte(t) {
  if (t.length > 5e6) throw new Error("Cette liste est trop longue pour être importée.");
  if (L.estSauvegarde(t)) {
    const extrait = L.extraireSauvegarde(t);
    try { JSON.parse(extrait); } catch { throw new Error("Cette sauvegarde est incomplète ou abîmée. Copie-la de nouveau en entier."); }
    const recu = L.lireSauvegarde(extrait);
    d = d ? L.fusionner(d, recu) : recu;
    return "Liste importée.";
  }
  if (/^\s*[{[]\s*["{]/.test(t)) throw new Error("Cette sauvegarde est incomplète ou abîmée. Copie-la de nouveau en entier.");
  const base = d ?? L.donneesVides(), l = L.lireListe(t, base.reglages.personnes);
  if (!l.total) throw new Error("Aucune tâche trouvée. Écris une tâche par ligne.");
  const b = L.ajouterListe(base, l);
  d = base;
  return `${b.ajoutees} tâche${s(b.ajoutees)} ajoutée${s(b.ajoutees)}${b.presentes ? `, ${b.presentes} déjà présente${s(b.presentes)}` : ""}.`;
}
async function donner(contenu, nom, type) {
  const f = new File([contenu], nom, { type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const u = URL.createObjectURL(f), a = Object.assign(document.createElement("a"), { href: u, download: nom });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
  dire("Fichier enregistré dans tes téléchargements.");
}
const versCalendrier = (e) => donner(L.fichierIcs(e), "rendez-vous.ics", "text/calendar");

$("#fichier").onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 5e6) throw new Error("Ce fichier est trop lourd pour être une sauvegarde.");
    if (/^(image|video|audio)\//.test(f.type) || f.type === "application/pdf") throw new Error("Ce fichier n’est pas du texte. Colle plutôt ta liste.");
    const m = importerTexte(await f.text());
    $("#feuille").close();
    if (enregistrer()) dire(m);
    dessiner();
  } catch (x) { const z = $("#feuille[open] .erreur"); if (z) z.textContent = x.message; else dire(x.message); }
};

/* ---------- Actions ---------- */
const ACTIONS = {
  aller: (b) => { location.hash = b.dataset.vers; },
  cocher: (b) => { const t = trouver("taches", b.dataset.id); poser("taches", t.id, { fait: !t.fait }); sauver(); $(`[data-a=cocher][data-id="${t.id}"]`)?.focus({ preventScroll: true }); },
  "nouvelle-tache": () => (L.actifs(d.categories).length ? FEUILLES.tache(null, route()[1]) : FEUILLES.categorie()),
  tache: (b) => FEUILLES.tache(b.dataset.id), rdv: (b) => FEUILLES.rdv(b.dataset.id),
  "nouveau-rdv": () => FEUILLES.rdv(), prendre: (b) => FEUILLES.rdv(null, trouver("taches", b.dataset.id)),
  poste: (b) => FEUILLES.poste(b.dataset.id), depense: (b) => FEUILLES.depense(b.dataset.id),
  categorie: () => FEUILLES.categorie(), depart: () => FEUILLES.depart(), total: () => FEUILLES.total(), prenoms: () => FEUILLES.prenoms(), effacer: () => FEUILLES.effacer(),
  qui: (b) => { qui = b.dataset.v; dessiner(); }, urgents: () => { urgents = !urgents; dessiner(); },
  devise: () => { devise = devise === "XOF" ? "EUR" : "XOF"; try { localStorage.setItem(CLE_DEVISE, devise); } catch { /* simple préférence */ } dessiner(); },
  envoyer: () => donner(JSON.stringify(d), `cap-abidjan-${L.aujourdhui()}.txt`, "text/plain"),
  copier: async () => { try { await navigator.clipboard.writeText(JSON.stringify(d)); dire("Liste copiée. Colle-la dans un message."); } catch { dire("Copie bloquée par le téléphone. Utilise « Envoyer ma liste »."); } },
  importer: () => FEUILLES.importer(),
  vide: () => { d = L.donneesVides(); sauver(); },
  installer: async () => { const i = invite; invite = null; await i?.prompt(); dessiner(); },
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) ACTIONS[b.dataset.a]?.(b); });
$("#feuille").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
addEventListener("hashchange", () => { $("#feuille").close(); urgents = false; dessiner(); scrollTo(0, 0); $("h1")?.focus({ preventScroll: true }); });
addEventListener("storage", (e) => { if (e.key === CLE) { d = charger(); dessiner(); } });
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invite = e; if (d && route()[0] === "reglages") dessiner(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("#feuille").open) dessiner(); });

dessiner();
navigator.storage?.persist?.();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
