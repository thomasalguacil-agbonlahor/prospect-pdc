"use client";

import { FormEvent, useState } from "react";

type ListedCompany = {
  name: string;
  siren: string;
  legalForm: string | null;
  postalCode: string | null;
  city: string | null;
  accessTicket: string;
};
type MatchingDocument = { title: string; date: string | null; token: string | null };
type CacFilter = "all" | "found" | "missing" | "unchecked";
type CompanyDetail = {
  name: string | null;
  siren: string;
  legalForm: string | null;
  creationDate: string | null;
  city: string | null;
  postalCode: string | null;
  auditors: { role: string; name: string | null; appointmentDate: string | null }[];
  acts: { title: string; date: string | null; token: string | null }[];
};
const inputStyle = { width: "100%", boxSizing: "border-box" as const, padding: "12px 13px", borderRadius: 9, border: "1px solid #ccd5e1", color: "#172033", fontSize: 15, background: "#fff" };
const buttonStyle = { border: 0, borderRadius: 10, padding: "12px 16px", background: "#1d4f91", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" };

export default function PappersTestPage() {
  const [companies, setCompanies] = useState<ListedCompany[]>([]);
  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [activeTicket, setActiveTicket] = useState<string | null>(null);
  const [cacStatusBySiren, setCacStatusBySiren] = useState<Record<string, boolean>>({});
  const [cacFilter, setCacFilter] = useState<CacFilter>("all");
  const [detailRefreshedAt, setDetailRefreshedAt] = useState<string | null>(null);
  const [searchCost, setSearchCost] = useState<string | null>(null);
  const [detailCost, setDetailCost] = useState<string | null>(null);
  const [matchingDocuments, setMatchingDocuments] = useState<MatchingDocument[]>([]);
  const [documentSearchCost, setDocumentSearchCost] = useState<string | null>(null);
  const [documentSearchDone, setDocumentSearchDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function searchVillage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setCompanies([]);
    setCompany(null);
    setActiveTicket(null);
    setCacStatusBySiren({});
    setCacFilter("all");
    setDetailRefreshedAt(null);
    setSearchCost(null);
    setDetailCost(null);
    setMatchingDocuments([]);
    setDocumentSearchCost(null);
    setDocumentSearchDone(false);
    try {
      const response = await fetch("/api/pappers/recherche-montpellier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La recherche a échoué.");
      setCompanies(result.companies ?? []);
      setSearchCost(result.requestCost ?? null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La recherche a échoué.");
    } finally {
      setLoading(false);
    }
  }

  async function searchActMentions(siren: string, ticket: string) {
    setLoading(true);
    setError("");
    setMatchingDocuments([]);
    setDocumentSearchCost(null);
    setDocumentSearchDone(false);
    try {
      const response = await fetch("/api/pappers/recherche-actes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siren, ticket }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La recherche dans les actes a échoué.");
      setMatchingDocuments(result.documents ?? []);
      setDocumentSearchCost(result.requestCost ?? null);
      setDocumentSearchDone(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La recherche dans les actes a échoué.");
    } finally {
      setLoading(false);
    }
  }

  async function showDetails(siren: string, ticket: string, forceRefresh = false) {
    setLoading(true);
    setError("");
    if (!forceRefresh) {
      setCompany(null);
      setDetailCost(null);
      setMatchingDocuments([]);
      setDocumentSearchCost(null);
      setDocumentSearchDone(false);
    }
    setActiveTicket(ticket);
    try {
      const response = await fetch("/api/pappers/entreprise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: forceRefresh ? "no-store" : "default",
        body: JSON.stringify({ siren, ticket, forceRefresh }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La fiche n’a pas pu être récupérée.");
      setCompany(result.company);
      setDetailCost(result.requestCost ?? (forceRefresh ? "1" : null));
      setDetailRefreshedAt(result.refreshedAt ?? new Date().toISOString());
      setCacStatusBySiren((previous) => ({ ...previous, [siren]: Array.isArray(result.company?.auditors) && result.company.auditors.length > 0 }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La fiche n’a pas pu être récupérée.");
      if (!forceRefresh) setCompany(null);
    } finally {
      setLoading(false);
    }
  }

  const visibleCompanies = companies.filter((item) => {
    const status = cacStatusBySiren[item.siren];
    if (cacFilter === "found") return status === true;
    if (cacFilter === "missing") return status === false;
    if (cacFilter === "unchecked") return status === undefined;
    return true;
  });

  return (
    <main style={{ minHeight: "100vh", background: "#f4f6fa", padding: "48px 20px", color: "#172033", fontFamily: "Arial, sans-serif" }}>
      <section style={{ maxWidth: 850, margin: "0 auto" }}>
        <a href="/" style={{ color: "#47617f", fontSize: 14, textDecoration: "none" }}>← Retour au tableau de bord</a>
        <div style={{ background: "#fff", border: "1px solid #e1e7ef", borderRadius: 18, padding: 32, marginTop: 18, boxShadow: "0 12px 36px rgba(20,40,70,.06)" }}>
          <div style={{ color: "#52749a", fontSize: 12, fontWeight: 700, letterSpacing: ".12em" }}>TEST LIMITÉ · PAPPERS</div>
          <h1 style={{ fontSize: 30, margin: "10px 0 8px" }}>Entreprises à Montpellier</h1>
          <p style={{ color: "#65748b", lineHeight: 1.6, marginTop: 0 }}>Recherche sur les sièges sociaux de Montpellier (codes postaux 34000, 34070, 34080 et 34090). Présélection des sociétés avec un chiffre d’affaires d’au moins 10 M€ ou au moins 50 salariés. Deux recherches limitées à 3 résultats chacune, dédupliquées et affichées dans la limite de 5 entreprises : coût maximal estimé 0,6 crédit. Ce filtre repère des candidates ; il ne confirme ni l’obligation légale ni l’existence d’un mandat CAC. Une fiche détaillée est chargée uniquement à ta demande.</p>
          <form onSubmit={searchVillage} style={{ display: "grid", gap: 16, marginTop: 24 }}>
            <button disabled={loading} type="submit" style={{ ...buttonStyle, background: loading ? "#8da2bd" : "#1d4f91", cursor: loading ? "wait" : "pointer" }}>
              {loading ? "Recherche en cours…" : "Rechercher 5 entreprises maximum"}
            </button>
          </form>
          {error && <p role="alert" style={{ marginTop: 20, color: "#a33131", background: "#fff1f0", border: "1px solid #f1c9c6", borderRadius: 10, padding: 14 }}>{error}</p>}
          {companies.length > 0 && <section style={{ marginTop: 26, borderTop: "1px solid #e7ebf1", paddingTop: 22 }}>
            <div style={{ color: "#56735f", fontSize: 12, fontWeight: 700, letterSpacing: ".1em" }}>RÉSULTATS PAPPERS{searchCost ? ` · COÛT ${searchCost} CRÉDIT(S)` : " · 5 RÉSULTATS MAXIMUM"}</div>
            <h2 style={{ fontSize: 21, margin: "9px 0 14px" }}>{visibleCompanies.length} entreprise{visibleCompanies.length > 1 ? "s" : ""} affichée{visibleCompanies.length > 1 ? "s" : ""}</h2>
            <label style={{ display: "grid", gap: 7, maxWidth: 360, color: "#47566b", fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Filtrer selon le CAC dans la fiche
              <select value={cacFilter} onChange={(event) => setCacFilter(event.target.value as CacFilter)} style={inputStyle}>
                <option value="all">Toutes les entreprises</option>
                <option value="found">CAC indiqué dans la fiche</option>
                <option value="missing">CAC non trouvé dans la fiche</option>
                <option value="unchecked">Fiche non consultée</option>
              </select>
            </label>
            <div style={{ display: "grid", gap: 10 }}>
              {visibleCompanies.map((item) => <article key={item.siren} style={{ display: "flex", gap: 16, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", padding: 16, border: "1px solid #e1e7ef", borderRadius: 12 }}>
                <div>
                  <strong>{item.name}</strong>
                  <div style={{ color: "#65748b", fontSize: 13, marginTop: 5 }}>SIREN {item.siren}{item.legalForm ? ` · ${item.legalForm}` : ""}{item.city ? ` · ${item.postalCode ?? ""} ${item.city}` : ""}</div>
                  <div style={{ color: cacStatusBySiren[item.siren] === true ? "#28734c" : cacStatusBySiren[item.siren] === false ? "#8a5a18" : "#65748b", fontSize: 12, marginTop: 7, fontWeight: 700 }}>{cacStatusBySiren[item.siren] === true ? "CAC indiqué dans la fiche" : cacStatusBySiren[item.siren] === false ? "CAC non trouvé dans la fiche" : "Fiche non consultée"}</div>
                </div>
                <button disabled={loading} type="button" onClick={() => showDetails(item.siren, item.accessTicket)} style={{ ...buttonStyle, padding: "10px 13px", background: "#fff", color: "#1d4f91", border: "1px solid #b9c9de" }}>Voir la fiche · 1 crédit</button>
              </article>)}
            </div>
          </section>}
          {companies.length === 0 && searchCost !== null && <p style={{ marginTop: 20, color: "#65748b" }}>Aucune entreprise répondant aux critères n’a été trouvée dans Montpellier.</p>}
          {company && <article style={{ marginTop: 26, borderTop: "1px solid #e7ebf1", paddingTop: 22 }}>
            <div style={{ color: "#56735f", fontSize: 12, fontWeight: 700, letterSpacing: ".1em" }}>FICHE DÉTAILLÉE{detailCost ? ` · COÛT ${detailCost} CRÉDIT(S)` : ""}</div>
            <h2 style={{ fontSize: 23, margin: "9px 0 14px" }}>{company.name ?? "Entreprise sans dénomination disponible"}</h2>
            <button disabled={loading} type="button" onClick={() => activeTicket && showDetails(company.siren, activeTicket, true)} style={{ ...buttonStyle, background: loading ? "#8da2bd" : "#fff", color: "#1d4f91", border: "1px solid #b9c9de", marginBottom: 12, cursor: loading ? "wait" : "pointer" }}>{loading ? "Actualisation en cours…" : "Actualiser la fiche · 1 crédit"}</button>
            {detailRefreshedAt && <p style={{ color: "#7b8797", fontSize: 12, margin: "0 0 14px" }}>Données récupérées le {new Date(detailRefreshedAt).toLocaleString("fr-FR")}{detailCost ? ` · coût ${detailCost} crédit(s)` : ""}.</p>}
            <p style={{ color: "#47566b", margin: "6px 0" }}>SIREN : {company.siren}</p>
            <p style={{ color: "#47566b", margin: "6px 0" }}>Forme juridique : {company.legalForm ?? "Non renseignée"}</p>
            <p style={{ color: "#47566b", margin: "6px 0" }}>Création : {company.creationDate ?? "Non renseignée"}</p>
            <p style={{ color: "#47566b", margin: "6px 0" }}>Siège : {[company.postalCode, company.city].filter(Boolean).join(" ") || "Non renseigné"}</p>
            <h3 style={{ fontSize: 17, margin: "24px 0 10px" }}>Commissaires aux comptes identifiés dans la fiche</h3>
            {company.auditors.length ? <ul style={{ paddingLeft: 21, color: "#47566b", lineHeight: 1.7 }}>
              {company.auditors.map((auditor, index) => <li key={index}>{auditor.role}{auditor.name ? ` — ${auditor.name}` : ""}{auditor.appointmentDate ? ` · date indiquée : ${auditor.appointmentDate}` : " · date de nomination non fournie dans ce champ"}</li>)}
            </ul> : <p style={{ color: "#65748b" }}>Aucun CAC n’a été identifié dans les représentants renvoyés. Sa nomination ou sa date peut apparaître dans un acte déposé ; la fiche seule ne suffit pas toujours.</p>}
            <h3 style={{ fontSize: 17, margin: "24px 0 10px" }}>Chercher le CAC dans les actes</h3>
            <p style={{ color: "#65748b", lineHeight: 1.55, marginTop: 0 }}>La recherche parcourt le texte des documents et affiche au plus 5 résultats. Elle peut coûter jusqu’à 0,5 crédit. Ouvrir un PDF coûte jusqu’à 3 crédits.</p>
            <button disabled={loading} type="button" onClick={() => activeTicket && searchActMentions(company.siren, activeTicket)} style={{ ...buttonStyle, opacity: loading ? 0.65 : 1, cursor: loading ? "wait" : "pointer" }}>{loading ? "Recherche en cours…" : "Rechercher « commissaire aux comptes »"}</button>
            {documentSearchDone && <section style={{ marginTop: 15, padding: 14, borderRadius: 10, background: "#f4f7fb" }}>
              <strong>Résultats de la recherche dans les actes{documentSearchCost ? ` · ${documentSearchCost} crédit(s)` : ""}</strong>
              {matchingDocuments.length ? <ul style={{ paddingLeft: 21, lineHeight: 1.8 }}>{matchingDocuments.map((doc, index) => <li key={`${doc.token ?? doc.title}-${index}`}>{doc.title}{doc.date ? ` · déposé le ${doc.date}` : ""}{doc.token ? <> · <a href={`/api/pappers/document?siren=${encodeURIComponent(company.siren)}&token=${encodeURIComponent(doc.token)}&ticket=${encodeURIComponent(activeTicket ?? "")}`} target="_blank" rel="noreferrer" style={{ color: "#1d4f91", fontWeight: 700 }}>Ouvrir le PDF · jusqu’à 3 crédits</a></> : ""}</li>)}</ul> : <p style={{ color: "#65748b", marginBottom: 0 }}>Aucun document correspondant à ces mots n’a été trouvé.</p>}
            </section>}
            <h3 style={{ fontSize: 17, margin: "24px 0 10px" }}>Tous les actes déposés</h3>
            {company.acts.length ? <ul style={{ paddingLeft: 21, color: "#47566b", lineHeight: 1.8 }}>
              {company.acts.map((act, index) => <li key={`${act.token ?? act.title}-${index}`}>
                {act.title}{act.date ? ` · déposé le ${act.date}` : ""}{act.token ? <> · <a href={`/api/pappers/document?siren=${encodeURIComponent(company.siren)}&token=${encodeURIComponent(act.token)}&ticket=${encodeURIComponent(activeTicket ?? "")}`} target="_blank" rel="noreferrer" style={{ color: "#1d4f91", fontWeight: 700 }}>Ouvrir le PDF · jusqu’à 3 crédits</a></> : ""}
              </li>)}
            </ul> : <p style={{ color: "#65748b" }}>Aucun acte transmis dans la fiche Pappers.</p>}
            <p style={{ fontSize: 12, color: "#7b8797", marginTop: 18 }}>Source : Pappers. L’acte officiel permet de vérifier le titulaire et la date du mandat.</p>
          </article>}
          <p style={{ fontSize: 12, color: "#7b8797", marginTop: 26 }}>La recherche est limitée à 5 résultats. Les détails sont chargés uniquement à ta demande. Aucun document n’est téléchargé pendant ce test.</p>
        </div>
      </section>
    </main>
  );
}
