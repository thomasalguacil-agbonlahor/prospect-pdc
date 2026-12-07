"use client";

import { FormEvent, useState } from "react";

type Company = {
  name: string | null;
  siren: string;
  legalForm: string | null;
  creationDate: string | null;
  city: string | null;
  postalCode: string | null;
  auditors: { role: string; name: string | null; appointmentDate: string | null }[];
};

const inputStyle = { width: "100%", boxSizing: "border-box" as const, padding: "12px 13px", borderRadius: 9, border: "1px solid #ccd5e1", color: "#172033", fontSize: 15, background: "#fff" };

export default function PappersTestPage() {
  const [siren, setSiren] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [company, setCompany] = useState<Company | null>(null);
  const [cost, setCost] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setCompany(null);
    setCost(null);
    try {
      const response = await fetch("/api/pappers/entreprise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siren, accessCode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La recherche a échoué.");
      setCompany(result.company);
      setCost(result.requestCost);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La recherche a échoué.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f4f6fa", padding: "48px 20px", color: "#172033", fontFamily: "Arial, sans-serif" }}>
      <section style={{ maxWidth: 760, margin: "0 auto" }}>
        <a href="/" style={{ color: "#47617f", fontSize: 14, textDecoration: "none" }}>← Retour au tableau de bord</a>
        <div style={{ background: "#fff", border: "1px solid #e1e7ef", borderRadius: 18, padding: 32, marginTop: 18, boxShadow: "0 12px 36px rgba(20,40,70,.06)" }}>
          <div style={{ color: "#52749a", fontSize: 12, fontWeight: 700, letterSpacing: ".12em" }}>CONNEXION PAPPERS</div>
          <h1 style={{ fontSize: 30, margin: "10px 0 8px" }}>Tester une entreprise</h1>
          <p style={{ color: "#65748b", lineHeight: 1.6, marginTop: 0 }}>Une fiche entreprise coûte généralement 1 crédit. La clé API reste sur le serveur et n’est jamais envoyée au navigateur.</p>
          <form onSubmit={submit} style={{ display: "grid", gap: 16, marginTop: 24 }}>
            <label style={{ display: "grid", gap: 7, fontSize: 14, fontWeight: 600 }}>
              Code d’accès
              <input type="password" autoComplete="off" required value={accessCode} onChange={(event) => setAccessCode(event.target.value)} placeholder="Code défini dans PAPPERS_ACCESS_CODE sur Vercel" style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: 7, fontSize: 14, fontWeight: 600 }}>
              SIREN de l’entreprise
              <input inputMode="numeric" required value={siren} onChange={(event) => setSiren(event.target.value)} placeholder="9 chiffres" style={inputStyle} />
            </label>
            <button disabled={loading} type="submit" style={{ border: 0, borderRadius: 10, padding: "13px 18px", background: loading ? "#8da2bd" : "#1d4f91", color: "#fff", fontWeight: 700, fontSize: 15, cursor: loading ? "wait" : "pointer" }}>
              {loading ? "Recherche en cours…" : "Rechercher sur Pappers"}
            </button>
          </form>
          {error && <p role="alert" style={{ marginTop: 20, color: "#a33131", background: "#fff1f0", border: "1px solid #f1c9c6", borderRadius: 10, padding: 14 }}>{error}</p>}
          {company && <article style={{ marginTop: 24, borderTop: "1px solid #e7ebf1", paddingTop: 22 }}>
            <div style={{ color: "#56735f", fontSize: 12, fontWeight: 700, letterSpacing: ".1em" }}>RÉSULTAT PAPPERS{cost ? ` · COÛT ${cost} CRÉDIT(S)` : ""}</div>
            <h2 style={{ fontSize: 23, margin: "9px 0 14px" }}>{company.name ?? "Entreprise sans dénomination disponible"}</h2>
            <p style={{ color: "#47566b", margin: "6px 0" }}>SIREN : {company.siren}</p>
            <p style={{ color: "#47566b", margin: "6px 0" }}>Forme juridique : {company.legalForm ?? "Non renseignée"}</p>
            <p style={{ color: "#47566b", margin: "6px 0" }}>Création : {company.creationDate ?? "Non renseignée"}</p>
            <p style={{ color: "#47566b", margin: "6px 0" }}>Siège : {[company.postalCode, company.city].filter(Boolean).join(" ") || "Non renseigné"}</p>
            <h3 style={{ fontSize: 17, margin: "24px 0 10px" }}>Commissaires aux comptes identifiés dans la fiche</h3>
            {company.auditors.length ? <ul style={{ paddingLeft: 21, color: "#47566b", lineHeight: 1.7 }}>
              {company.auditors.map((auditor, index) => <li key={index}>{auditor.role}{auditor.name ? ` — ${auditor.name}` : ""}{auditor.appointmentDate ? ` · date indiquée : ${auditor.appointmentDate}` : " · date de nomination non fournie dans ce champ"}</li>)}
            </ul> : <p style={{ color: "#65748b" }}>Aucun CAC n’a été identifié dans les représentants renvoyés. Sa nomination ou sa date peut apparaître dans un acte déposé ; la fiche seule ne suffit pas toujours.</p>}
            <p style={{ fontSize: 12, color: "#7b8797", marginTop: 18 }}>Source : Pappers. Vérifier la date et la durée du mandat dans l’acte officiel avant de prospecter.</p>
          </article>}
        </div>
      </section>
    </main>
  );
}
