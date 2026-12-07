"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Filter,
  LayoutDashboard,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";

type PappersCandidate = {
  name: string;
  siren: string;
  legalForm: string | null;
  postalCode: string | null;
  city: string | null;
  departmentCode?: string;
  departmentName?: string;
  accessTicket: string;
};
type Auditor = { role: string; name: string | null; appointmentDate: string | null };
type PappersDetail = { auditors: Auditor[] };
type CacFilter = "all" | "found" | "missing" | "unchecked";
type VerificationStatus = "to_verify" | "cac_confirmed" | "no_cac_found";
type VerificationRecord = { status: VerificationStatus; endDate: string | null; source: string; verifiedAt: string | null };
type PriorityFilter = "all" | "near" | "soon" | "unknown" | "past" | "later" | "estimated";

const departments = [{ code: "34", name: "Hérault" }, { code: "11", name: "Aude" }, { code: "30", name: "Gard" }, { code: "66", name: "Pyrénées-Orientales" }, { code: "48", name: "Lozère" }, { code: "12", name: "Aveyron" }];
const storageKey = "prospecte-pouya:pappers-montpellier:v1";

function formatLongDate(value: string) {
  const normalized = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return value;
  const [year, month, day] = normalized.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)));
}

function isTicketActive(ticket: string) {
  const expirySeconds = Number(ticket.split(".")[0]);
  return Number.isFinite(expirySeconds) && expirySeconds * 1000 > Date.now();
}

const buttonStyle = { border: 0, borderRadius: 8, padding: "10px 14px", background: "#16786f", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" };

export default function Home() {
  const [companies, setCompanies] = useState<PappersCandidate[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>(departments.map((item) => item.code));
  const [cacThisYearOnly, setCacThisYearOnly] = useState(false);
  const [details, setDetails] = useState<Record<string, PappersDetail>>({});
  const [verification, setVerification] = useState<Record<string, VerificationRecord>>({});
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [editingSiren, setEditingSiren] = useState<string | null>(null);
  const [trackingStatus, setTrackingStatus] = useState<VerificationStatus>("to_verify");
  const [trackingEndDate, setTrackingEndDate] = useState("");
  const [trackingSource, setTrackingSource] = useState("");
  const [cacFilter, setCacFilter] = useState<CacFilter>("all");
  const [search, setSearch] = useState("");
  const [requestCost, setRequestCost] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loadingSiren, setLoadingSiren] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as { companies?: PappersCandidate[]; details?: Record<string, PappersDetail>; verification?: Record<string, VerificationRecord>; requestCost?: string | null; lastUpdated?: string | null };
        if (Array.isArray(saved.companies)) setCompanies(saved.companies.map((item) => ({ ...item, accessTicket: isTicketActive(item.accessTicket ?? "") ? item.accessTicket : "" })));
        if (saved.details && typeof saved.details === "object") setDetails(saved.details);
        if (saved.verification && typeof saved.verification === "object") setVerification(saved.verification);
        if (typeof saved.requestCost === "string" || saved.requestCost === null) setRequestCost(saved.requestCost);
        if (typeof saved.lastUpdated === "string" || saved.lastUpdated === null) setLastUpdated(saved.lastUpdated);
      }
    } catch {
      window.localStorage.removeItem(storageKey);
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ companies, details, verification, requestCost, lastUpdated }));
    } catch {
      setError("Le navigateur n’a pas pu enregistrer les résultats localement.");
    }
  }, [storageReady, companies, details, verification, requestCost, lastUpdated]);

  async function refreshCompanies() {
    setRefreshing(true);
    setError("");
    try {
      const response = await fetch("/api/pappers/recherche-montpellier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ forceRefresh: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La mise à jour des entreprises a échoué.");
      const refreshedCompanies = result.companies ?? [];
      const refreshedSirens = new Set(refreshedCompanies.map((item: PappersCandidate) => item.siren));
      setCompanies(refreshedCompanies);
      setDetails((previous) => Object.fromEntries(Object.entries(previous).filter(([siren]) => refreshedSirens.has(siren))));
      setVerification((previous) => Object.fromEntries(Object.entries(previous).filter(([siren]) => refreshedSirens.has(siren))));
      setCacFilter("all");
      setRequestCost(result.requestCost ?? null);
      setLastUpdated(new Date().toISOString());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La mise à jour des entreprises a échoué.");
    } finally {
      setRefreshing(false);
    }
  }

  async function loadCompanyDetail(item: PappersCandidate) {
    if (!item.accessTicket || !isTicketActive(item.accessTicket)) {
      setError("Le lien temporaire vers cette fiche a expiré. Actualise d’abord la liste des entreprises.");
      return;
    }
    const forceRefresh = details[item.siren] !== undefined;
    setLoadingSiren(item.siren);
    setError("");
    try {
      const response = await fetch("/api/pappers/entreprise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: forceRefresh ? "no-store" : "default",
        body: JSON.stringify({ siren: item.siren, ticket: item.accessTicket, forceRefresh }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La fiche n’a pas pu être chargée.");
      setDetails((previous) => ({ ...previous, [item.siren]: result.company }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La fiche n’a pas pu être chargée.");
    } finally {
      setLoadingSiren(null);
    }
  }

  function categoryForDate(dateValue: string): Exclude<PriorityFilter, "all" | "estimated"> {
    const [year, month, day] = dateValue.split("-").map(Number);
    const today = new Date();
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const endUtc = Date.UTC(year, month - 1, day);
    const days = Math.ceil((endUtc - todayUtc) / 86400000);
    if (days < 0) return "past";
    if (days <= 183) return "near";
    if (days <= 365) return "soon";
    return "later";
  }

  function estimatedEndDate(siren: string): string | null {
    const appointmentDates = [...new Set((details[siren]?.auditors ?? []).map((auditor) => auditor.appointmentDate).filter((value): value is string => Boolean(value && /^\d{4}-\d{2}-\d{2}/.test(value))))];
    const estimates = appointmentDates.map((value) => {
      const [year, month, day] = value.slice(0, 10).split("-").map(Number);
      return new Date(Date.UTC(year + 6, month - 1, day)).toISOString().slice(0, 10);
    }).sort();
    if (!estimates.length) return null;
    const today = new Date().toISOString().slice(0, 10);
    return estimates.find((date) => date >= today) ?? estimates[estimates.length - 1];
  }

  function endDateInfo(siren: string) {
    const record = verification[siren];
    if (record?.status === "cac_confirmed" && record.endDate) return { date: record.endDate, verified: true };
    return { date: estimatedEndDate(siren), verified: false };
  }

  function expiryCategory(siren: string): Exclude<PriorityFilter, "all" | "estimated"> {
    const record = verification[siren];
    if (!record || record.status !== "cac_confirmed" || !record.endDate) return "unknown";
    return categoryForDate(record.endDate);
  }

  function contactPriority(siren: string) {
    const info = endDateInfo(siren);
    if (!info.date) return "Date à confirmer";
    const category = categoryForDate(info.date);
    const timing = category === "near" ? "Échéance proche · moins de 6 mois"
      : category === "soon" ? "À anticiper · 6 à 12 mois"
      : category === "past" ? "Échéance théorique passée · renouvellement à vérifier"
      : "Échéance à plus de 12 mois";
    return info.verified ? timing : "Estimation indicative · " + timing.toLocaleLowerCase("fr");
  }

  function expiryLabel(siren: string) {
    const record = verification[siren];
    if (record?.status === "no_cac_found") return "Acte vérifié · aucun CAC trouvé";
    if (record?.status === "cac_confirmed" && record.endDate) return contactPriority(siren);
    if (record?.status === "cac_confirmed") return "CAC confirmé · date de fin à compléter";
    const estimate = estimatedEndDate(siren);
    return estimate ? contactPriority(siren) : "Échéance à confirmer";
  }

  function openTracking(item: PappersCandidate) {
    setEditingSiren(item.siren);
    const saved = verification[item.siren];
    setTrackingStatus(saved?.status ?? "to_verify");
    setTrackingEndDate(saved?.endDate ?? estimatedEndDate(item.siren) ?? "");
    setTrackingSource(saved?.source ?? "");
    setError("");
  }

  function saveTracking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingSiren) return;
    if (trackingStatus !== "to_verify" && !trackingSource.trim()) {
      setError("Indique la référence de l’acte ou de la source officielle consultée.");
      return;
    }
    const record: VerificationRecord = {
      status: trackingStatus,
      endDate: trackingEndDate || null,
      source: trackingSource.trim(),
      verifiedAt: trackingStatus === "to_verify" ? null : new Date().toISOString(),
    };
    setVerification((previous) => ({ ...previous, [editingSiren]: record }));
    setEditingSiren(null);
    setError("");
  }

  function toggleDepartment(code: string) {
    setSelectedDepartments((previous) => previous.includes(code) ? previous.filter((item) => item !== code) : [...previous, code]);
  }

  const scopedCompanies = useMemo(() => companies.filter((item) => selectedDepartments.includes(item.departmentCode ?? "34")), [companies, selectedDepartments]);

  const filteredCompanies = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    return companies.filter((item) => {
      const detail = details[item.siren];
      const matchesDepartment = selectedDepartments.includes(item.departmentCode ?? "34");
      const matchesFilter = cacFilter === "all"
        || cacFilter === "found" && Boolean(detail?.auditors.length)
        || cacFilter === "missing" && detail !== undefined && detail.auditors.length === 0
        || cacFilter === "unchecked" && detail === undefined;
      const matchesSearch = !query || [item.name, item.siren, item.city ?? "", item.departmentCode ?? "", item.departmentName ?? ""].some((value) => value.toLocaleLowerCase("fr").includes(query));
      const dateInfo = endDateInfo(item.siren);
      const matchesPriority = priorityFilter === "all"
        ? true
        : priorityFilter === "estimated"
          ? Boolean(dateInfo.date && !dateInfo.verified)
          : priorityFilter === "unknown"
            ? !dateInfo.date
            : Boolean(dateInfo.date && categoryForDate(dateInfo.date) === priorityFilter);
      return matchesDepartment && matchesFilter && matchesSearch && matchesPriority;
    });
  }, [companies, details, cacFilter, search, priorityFilter, verification, selectedDepartments]);

  function clearSavedData() {
    window.localStorage.removeItem(storageKey);
    setCompanies([]);
    setDetails({});
    setVerification({});
    setEditingSiren(null);
    setRequestCost(null);
    setLastUpdated(null);
    setCacFilter("all");
    setPriorityFilter("all");
    setSearch("");
    setError("");
  }

  const companiesWithCac = scopedCompanies.filter((item) => (details[item.siren]?.auditors.length ?? 0) > 0 || verification[item.siren]?.status === "cac_confirmed");
  const now = new Date();
  const currentYear = String(now.getFullYear());
  const todayIso = currentYear + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  const visibleCacCompanies = cacThisYearOnly
    ? companiesWithCac.filter((item) => {
        const date = endDateInfo(item.siren).date;
        return Boolean(date && date.slice(0, 4) === currentYear && date.slice(0, 10) >= todayIso);
      })
    : companiesWithCac;
  const companiesToCheck = scopedCompanies.filter((item) => !companiesWithCac.some((verified) => verified.siren === item.siren));
  const checkedCount = scopedCompanies.filter((item) => details[item.siren] !== undefined).length;
  const cacFoundCount = companiesWithCac.length;
  const nearEndCount = scopedCompanies.filter((item) => expiryCategory(item.siren) === "near").length;
  const soonEndCount = scopedCompanies.filter((item) => expiryCategory(item.siren) === "soon").length;
  const nextYearCount = nearEndCount + soonEndCount;
  const exportCsv = () => {
    const headings = ["Entreprise", "SIREN", "Forme juridique", "Code postal", "Ville", "CAC Pappers", "Date de nomination Pappers", "Statut de vérification", "Échéance confirmée", "Priorité", "Source de vérification", "Vérifié le"];
    const rows = filteredCompanies.map((item) => {
      const auditors = details[item.siren]?.auditors ?? [];
      return [item.name, item.siren, item.legalForm ?? "", item.postalCode ?? "", item.city ?? "",
        auditors.length ? auditors.map((auditor) => auditor.name ?? auditor.role).join(", ") : details[item.siren] ? "Non trouvé dans la fiche" : "Fiche non consultée",
        auditors.map((auditor) => auditor.appointmentDate ?? "").filter(Boolean).map(formatLongDate).join(", "),
        verification[item.siren]?.status === "cac_confirmed" ? "CAC confirmé dans l’acte" : verification[item.siren]?.status === "no_cac_found" ? "Acte vérifié · aucun CAC trouvé" : "À vérifier",
        verification[item.siren]?.endDate ?? "", expiryLabel(item.siren), verification[item.siren]?.source ?? "", verification[item.siren]?.verifiedAt ?? ""];
    });
    const csv = [headings, ...rows].map((row) => row.map((field) => "\"" + String(field).replaceAll("\"", "\"\"") + "\"").join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "prospecte-pouya-occitanie.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><span /></div>
          <div className="brand-name">prospecte<span>·</span>pouya</div>
        </div>
        <div className="workspace-label">ESPACE DE TRAVAIL</div>
        <nav className="main-nav" aria-label="Navigation principale">
          <a className="nav-item active" href="#overview"><LayoutDashboard size={18} /><span>Vue d’ensemble</span></a>
          <a className="nav-item" href="#companies"><BriefcaseBusiness size={18} /><span>Entreprises</span><span className="nav-count">{companies.length || "—"}</span></a>
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-section-heading"><span>DÉPARTEMENTS</span><button type="button" className="sidebar-reset" onClick={() => setSelectedDepartments(departments.map((item) => item.code))}>Tout</button></div>
        <div className="sidebar-region-name">OCCITANIE</div>
        <div className="sidebar-departments" aria-label="Filtrer par département">
          {departments.map((department) => {
            const selected = selectedDepartments.includes(department.code);
            const count = companies.filter((item) => (item.departmentCode ?? "34") === department.code).length;
            return <button type="button" key={department.code} className={selected ? "sidebar-dept selected" : "sidebar-dept"} aria-pressed={selected} onClick={() => toggleDepartment(department.code)}>
              <span className="dept-dot">{department.code}</span><span className="dept-name">{department.name}</span><span className="dept-result-count">{count}</span>
            </button>;
          })}
        </div>
        <div className="sidebar-filter-caption">{selectedDepartments.length} département{selectedDepartments.length > 1 ? "s" : ""} sélectionné{selectedDepartments.length > 1 ? "s" : ""}</div>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={16} /></div><div><strong>Source des données</strong><span>Fiches et actes Pappers</span></div><ShieldCheck size={14} /></div>
          <div className="profile-button"><div className="avatar">P</div><div className="profile-copy"><strong>Pouya</strong><span>Prospection CAC</span></div></div>
        </div>
      </aside>

      <section className="main-panel" id="overview">
        <header className="topbar">
          <div className="breadcrumb"><span>Prospection</span><span className="crumb-slash">/</span><strong>Entreprises</strong></div>
          <div className="topbar-actions"><div className="search-global"><Search size={16} /><span>Occitanie · 6 départements</span></div><div className="top-avatar">P</div></div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">PAPPERS <span className="eyebrow-dot" /> OCCITANIE</div>
              <h1>Entreprises à prospecter</h1>
              <p className="page-subtitle">Entreprises actives par siège social · 5 résultats maximum dans chacun des 6 départements</p>
            </div>
            <div className="heading-actions">
              <button className="button button-primary" onClick={refreshCompanies} disabled={refreshing}>
                <RefreshCw size={15} />{refreshing ? "Actualisation…" : "Actualiser · jusqu’à 30 entreprises · max 3,6 crédits"}
              </button>
              <button className="button button-secondary" onClick={exportCsv} disabled={companies.length === 0}>Exporter CSV</button>
            </div>
          </div>

          <section className="kpi-grid" aria-label="Résumé des résultats Pappers">
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">Entreprises importées</span><span className="kpi-icon kpi-icon-blue"><BriefcaseBusiness size={17} /></span></div><div className="kpi-value">{companies.length}</div><div className="kpi-foot"><span>Résultats réels de la dernière recherche Pappers</span></div></article>
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">Fiches consultées</span><span className="kpi-icon kpi-icon-violet"><Search size={17} /></span></div><div className="kpi-value">{checkedCount}</div><div className="kpi-foot"><span>Chargées uniquement à ta demande</span></div></article>
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">CAC indiqué dans la fiche</span><span className="kpi-icon kpi-icon-green"><Check size={17} /></span></div><div className="kpi-value">{cacFoundCount}</div><div className="kpi-foot"><span>Parmi les fiches consultées</span></div></article>
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">Échéances confirmées ≤ 12 mois</span><span className="kpi-icon kpi-icon-amber"><Clock3 size={17} /></span></div><div className="kpi-value">{nextYearCount}</div><div className="kpi-foot"><span>{nearEndCount} proche(s) ≤ 6 mois · {soonEndCount} à anticiper</span></div></article>
          </section>

          <section className="insight-grid" aria-label="Suivi des commissaires aux comptes">
            <article className="panel activity-panel">
              <div className="panel-heading"><div><h2>CAC confirmé</h2><p>{visibleCacCompanies.length} entreprise{visibleCacCompanies.length > 1 ? "s" : ""} · dates estimées ou confirmées</p></div><div className="panel-heading-tools"><label className="year-filter"><input type="checkbox" checked={cacThisYearOnly} onChange={(event) => setCacThisYearOnly(event.target.checked)} /><span>Cette année</span></label><span className="attention-count">{visibleCacCompanies.length.toString().padStart(2, "0")}</span></div></div>
              <div className="attention-list">
                {visibleCacCompanies.map((item) => {
                  const auditors = details[item.siren]?.auditors ?? [];
                  const names = auditors.map((auditor) => auditor.name ?? auditor.role).join(", ") || "CAC confirmé dans l’acte";
                  const dates = [...new Set(auditors.map((auditor) => auditor.appointmentDate).filter((value): value is string => Boolean(value)))].map(formatLongDate).join(", ");
                  const record = verification[item.siren];
                  const info = endDateInfo(item.siren);
                  const category = info.date ? categoryForDate(info.date) : "unknown";
                  const priority = !info.date ? "Date à compléter" : !info.verified ? "Estimation à vérifier"
                    : category === "past" ? "Échéance passée · à vérifier"
                    : category === "near" ? "Échéance proche"
                    : category === "soon" ? "À anticiper"
                    : "À plus de 12 mois";
                  return <div className="cac-summary-item" key={item.siren}>
                    <span className="cac-summary-symbol"><Check size={15} /></span>
                    <div className="cac-summary-copy">
                      <div className="cac-summary-title"><strong>{item.name}</strong><span className={info.verified ? "cac-priority-pill confirmed" : "cac-priority-pill"}>{priority}</span></div>
                      <div className="cac-summary-meta"><span>{names}</span>{dates && <span>Nomination · {dates}</span>}</div>
                    </div>
                    <div className={info.verified ? "cac-date-card confirmed" : "cac-date-card"}>
                      <span>{info.date ? info.verified ? "FIN CONFIRMÉE" : "FIN ESTIMÉE" : "ÉCHÉANCE"}</span>
                      <strong>{info.date ? formatLongDate(info.date) : "À compléter"}</strong>
                    </div>
                  </div>;
                })}
                {visibleCacCompanies.length === 0 && <div className="attention-item"><span className="attention-symbol green"><Check size={14} /></span><div className="attention-copy"><strong>{cacThisYearOnly ? "Aucun CAC avec échéance cette année" : "Aucun CAC chargé pour l’instant"}</strong><span>{cacThisYearOnly ? "Les dates estimées et confirmées de l’année en cours apparaîtront ici." : "Consulte une fiche Pappers pour alimenter cet encart."}</span></div></div>}
              </div>
              <div className="activity-footer"><span>Les fins estimées ajoutent 6 ans à la date de nomination Pappers. Vérifie la durée exacte et l’échéance dans l’acte officiel.</span></div>
            </article>
            <article className="panel activity-panel">
              <div className="panel-heading"><div><h2>CAC absent / à vérifier</h2><p>Fiche non consultée, ou CAC non trouvé dans Pappers</p></div><span className="attention-count">{companiesToCheck.length.toString().padStart(2, "0")}</span></div>
              <div className="attention-list">
                {companiesToCheck.map((item) => {
                  const detail = details[item.siren];
                  const record = verification[item.siren];
                  const status = record?.status === "no_cac_found" ? "Acte vérifié · aucun CAC trouvé" : detail ? "Aucun CAC renvoyé par Pappers · vérifier les actes" : "Fiche non consultée";
                  return <div className="attention-item" key={item.siren}><span className="attention-symbol amber"><CircleHelp size={14} /></span><div className="attention-copy"><strong>{item.name}</strong><span>{status}</span><span>{expiryLabel(item.siren)}</span></div><button className="button button-secondary button-compact" onClick={() => openTracking(item)}>Suivre</button></div>;
                })}
                {companiesToCheck.length === 0 && <div className="attention-item"><span className="attention-symbol amber"><CircleHelp size={14} /></span><div className="attention-copy"><strong>Aucune fiche à vérifier</strong><span>Actualise la liste ou vérifie les actes des entreprises concernées.</span></div></div>}
              </div>
              <div className="activity-footer"><span>« Non trouvé » ne signifie pas forcément « aucun mandat ».</span></div>
            </article>
          </section>

          <section className="panel table-panel" id="companies">
            <div className="table-heading">
              <div><div className="table-title-line"><h2>Liste Pappers · Occitanie</h2><span className="table-count">{filteredCompanies.length} résultat{filteredCompanies.length > 1 ? "s" : ""}</span></div><p>Jusqu’à 5 entreprises par département · CA ≥ 10 M€ ou effectif ciblé</p></div>
              <button className="button button-primary button-compact" onClick={refreshCompanies} disabled={refreshing}><RefreshCw size={14} />{refreshing ? "Mise à jour…" : "Actualiser"}</button>
            </div>
            <div className="filter-toolbar">
              <details className="mobile-department-picker"><summary>Départements · {selectedDepartments.length}/6</summary><div className="mobile-department-menu">
                {departments.map((department) => <label key={department.code}><input type="checkbox" checked={selectedDepartments.includes(department.code)} onChange={() => toggleDepartment(department.code)} />{department.code} · {department.name}</label>)}
              </div></details>
              <label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Entreprise, SIREN, ville…" /></label>
              <div className="status-filter"><Filter size={14} /><select aria-label="Filtrer selon les CAC" value={cacFilter} onChange={(event) => setCacFilter(event.target.value as CacFilter)}><option value="all">Tous les résultats CAC</option><option value="found">CAC indiqué / confirmé</option><option value="missing">CAC à vérifier</option><option value="unchecked">Fiche non consultée</option></select><ChevronDown size={13} /></div>
              <div className="status-filter"><Clock3 size={14} /><select aria-label="Filtrer par échéance" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}><option value="all">Toutes les échéances</option><option value="near">Échéance proche · moins de 6 mois</option><option value="soon">À anticiper · 6 à 12 mois</option><option value="unknown">Date à confirmer</option><option value="past">Date passée · à vérifier</option><option value="later">Plus de 12 mois</option><option value="estimated">Estimations uniquement</option></select><ChevronDown size={13} /></div>
              <span className="result-hint">Recherche ≤ 3,6 crédits · Fiche 1 crédit</span>
            </div>
            {error && <p role="alert" style={{ margin: "12px 17px", color: "#a33131", background: "#fff1f0", border: "1px solid #f1c9c6", padding: 10, borderRadius: 6 }}>{error}</p>}
            {lastUpdated && <p style={{ margin: "10px 17px", color: "#87979d", fontSize: 9 }}>Dernière actualisation : {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(lastUpdated))}{requestCost ? " · " + Number(requestCost).toFixed(1) + " crédit(s)" : ""}.</p>}
            <div className="table-scroll"><table><thead><tr><th>ENTREPRISE</th><th>VILLE</th><th>CAC TROUVÉ</th><th>DATE NOMINATION</th><th>ÉCHÉANCE / PRIORITÉ</th><th>SOURCE</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
              {filteredCompanies.map((item, index) => {
                const detail = details[item.siren];
                const auditors = detail?.auditors ?? [];
                const record = verification[item.siren];
                const cacText = auditors.length ? auditors.map((auditor) => auditor.name ?? auditor.role).join(", ")
                  : record?.status === "cac_confirmed" ? "CAC confirmé dans l’acte"
                  : record?.status === "no_cac_found" ? "Acte contrôlé · aucun CAC trouvé"
                  : detail ? "Non trouvé dans la fiche" : "Fiche non consultée";
                const appointment = [...new Set(auditors.map((auditor) => auditor.appointmentDate).filter((value): value is string => Boolean(value)))].map(formatLongDate).join(", ") || "—";
                const info = endDateInfo(item.siren);
                const endDate = info.date ? formatLongDate(info.date) : "—";
                const category = expiryCategory(item.siren);
                return <tr key={item.siren}>
                  <td><div className="company-cell"><div className={"company-avatar company-avatar-" + (index % 5)}>{item.name.slice(-2)}</div><div className="company-copy"><strong>{item.name}</strong><span>SIREN {item.siren} · {item.legalForm ?? "Forme juridique non renseignée"}</span></div></div></td>
                  <td>{item.postalCode ?? ""} {item.city ?? ""}<span className="source-note" style={{ display: "block" }}>{item.departmentCode ? item.departmentCode + " · " + item.departmentName : ""}</span></td>
                  <td><span className={auditors.length || record?.status === "cac_confirmed" ? "cac-name" : "cac-pending"}>{cacText}</span></td>
                  <td><span className={appointment === "—" ? "date-pending" : "date-cell"}>{appointment}</span></td>
                  <td><div className="status-wrap"><span className={info.verified && category === "near" ? "status-badge status-soon" : info.verified && category === "soon" ? "status-badge status-review" : info.date ? "status-badge status-review" : "date-pending"}>{info.date ? (info.verified ? "Fin confirmée : " : "Fin estimée : ") + endDate : "Fin à confirmer"}</span><span className="source-note">{expiryLabel(item.siren)}</span></div></td>
                  <td><span className="source-note">{record?.source || "Pappers"}{record?.verifiedAt ? " · vérifié " + formatLongDate(record.verifiedAt) : ""}</span></td>
                  <td><div style={{ display: "grid", gap: 5, justifyItems: "end" }}><button className="button button-secondary button-compact" onClick={() => loadCompanyDetail(item)} disabled={loadingSiren === item.siren || !isTicketActive(item.accessTicket)}>{loadingSiren === item.siren ? "Chargement…" : !isTicketActive(item.accessTicket) ? "Actualiser la liste d’abord" : detail ? "Actualiser fiche · 1 crédit" : "Voir fiche · 1 crédit"}</button><button className="button button-secondary button-compact" onClick={() => openTracking(item)}>Gérer le suivi</button></div></td>
                </tr>;
              })}
              {companies.length === 0 && <tr><td className="empty-row" colSpan={7}>Clique sur « Actualiser les entreprises » pour importer jusqu’à 5 entreprises dans chacun des 6 départements.</td></tr>}
              {companies.length > 0 && filteredCompanies.length === 0 && <tr><td className="empty-row" colSpan={7}>Aucune entreprise ne correspond à ces filtres.</td></tr>}
            </tbody></table></div>
            {editingSiren && <div role="presentation" onClick={() => setEditingSiren(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(13, 30, 40, .48)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
              <section role="dialog" aria-modal="true" aria-labelledby="tracking-dialog-title" onClick={(event) => event.stopPropagation()} className="panel" style={{ width: "min(640px, 100%)", maxHeight: "90vh", overflowY: "auto", padding: 22, boxShadow: "0 24px 80px rgba(13,30,40,.25)" }}>
                <form onSubmit={saveTracking} style={{ display: "grid", gap: 12 }}>
                  <div><h2 id="tracking-dialog-title" style={{ color: "#264355", fontFamily: "Manrope, sans-serif", fontSize: 16 }}>Suivi du mandat · {companies.find((item) => item.siren === editingSiren)?.name}</h2><p style={{ marginTop: 5, color: "#84939c", fontSize: 10 }}>La date proposée est une estimation Pappers + 6 ans, pas une échéance vérifiée. Confirme-la dans un acte officiel avant de marquer le mandat comme vérifié.</p></div>
                  <label style={{ display: "grid", gap: 5, color: "#536873", fontSize: 10 }}>Vérification
                    <select value={trackingStatus} onChange={(event) => setTrackingStatus(event.target.value as VerificationStatus)} style={{ border: "1px solid #e2e8e9", borderRadius: 6, padding: 9, background: "#fff" }}>
                      <option value="to_verify">À vérifier</option><option value="cac_confirmed">CAC confirmé dans l’acte</option><option value="no_cac_found">Acte vérifié · aucun CAC trouvé</option>
                    </select>
                  </label>
                  <label style={{ display: "grid", gap: 5, color: "#536873", fontSize: 10 }}>Date estimée de fin · à confirmer dans l’acte officiel
                    <input type="date" value={trackingEndDate} onChange={(event) => setTrackingEndDate(event.target.value)} style={{ border: "1px solid #e2e8e9", borderRadius: 6, padding: 9, background: "#fff" }} />
                  </label>
                  <label style={{ display: "grid", gap: 5, color: "#536873", fontSize: 10 }}>Référence / source de vérification {trackingStatus !== "to_verify" ? "(obligatoire)" : ""}
                    <input value={trackingSource} onChange={(event) => setTrackingSource(event.target.value)} placeholder="Ex. procès-verbal d’AG du 15/06/2024" style={{ border: "1px solid #e2e8e9", borderRadius: 6, padding: 9, background: "#fff" }} />
                  </label>
                  <div style={{ display: "flex", gap: 8 }}><button className="button button-primary" type="submit">Enregistrer le suivi</button><button className="button button-secondary" type="button" onClick={() => setEditingSiren(null)}>Annuler</button></div>
                </form>
              </section>
            </div>}
            <div className="table-footer"><span>{lastUpdated ? "Résultats et fiches conservés dans ce navigateur. " : "Les données apparaîtront ici après la première recherche. "}Une fiche sans CAC identifié ne prouve pas l’absence de mandat.</span><button onClick={clearSavedData} disabled={companies.length === 0} style={{ border: 0, background: "transparent", color: "#71838a", cursor: companies.length ? "pointer" : "default", fontSize: 9 }}>Effacer les données enregistrées</button></div>
          </section>
          <footer className="page-footer"><span><ShieldCheck size={14} /> Les informations de mandat doivent être vérifiées à partir de leur source.</span><span>Prospecte Pouya</span></footer>
        </div>
      </section>
    </main>
  );
}
