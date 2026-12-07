"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Command,
  FileSpreadsheet,
  Filter,
  LayoutDashboard,
  MapPin,
  MoreHorizontal,
  Search,
  RefreshCw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UsersRound,
} from "lucide-react";

type PappersCandidate = { name: string; siren: string; legalForm: string | null; postalCode: string | null; city: string | null; accessTicket: string };
type PappersDetail = { auditors: { role: string; name: string | null; appointmentDate: string | null }[] };
type PappersCacFilter = "all" | "found" | "missing" | "unchecked";

type Prospect = {
  company: string;
  siren: string;
  department: string;
  city: string;
  cac: string;
  appointment: string;
  endDate: string;
  status: "À vérifier" | "Mandat en cours" | "Échéance proche";
  source: string;
};

const departments = [
  { code: "34", name: "Hérault" },
  { code: "11", name: "Aude" },
  { code: "30", name: "Gard" },
  { code: "66", name: "Pyrénées-Orientales" },
  { code: "48", name: "Lozère" },
  { code: "12", name: "Aveyron" },
];

const demoProspects: Prospect[] = [
  { company: "Entreprise exemple 01", siren: "—", department: "34", city: "Montpellier", cac: "Cabinet CAC Démo", appointment: "12 mars 2022", endDate: "31 déc. 2027", status: "Mandat en cours", source: "Donnée de démonstration" },
  { company: "Entreprise exemple 02", siren: "—", department: "30", city: "Nîmes", cac: "Cabinet CAC Démo", appointment: "4 juin 2021", endDate: "30 juin 2027", status: "Échéance proche", source: "Donnée de démonstration" },
  { company: "Entreprise exemple 03", siren: "—", department: "11", city: "Narbonne", cac: "À confirmer", appointment: "Date à confirmer", endDate: "—", status: "À vérifier", source: "Acte à contrôler" },
  { company: "Entreprise exemple 04", siren: "—", department: "66", city: "Perpignan", cac: "Cabinet CAC Démo", appointment: "18 sept. 2023", endDate: "30 sept. 2029", status: "Mandat en cours", source: "Donnée de démonstration" },
  { company: "Entreprise exemple 05", siren: "—", department: "12", city: "Rodez", cac: "À confirmer", appointment: "Date à confirmer", endDate: "—", status: "À vérifier", source: "Acte à contrôler" },
  { company: "Entreprise exemple 06", siren: "—", department: "48", city: "Mende", cac: "Cabinet CAC Démo", appointment: "7 févr. 2020", endDate: "28 févr. 2026", status: "Échéance proche", source: "Donnée de démonstration" },
  { company: "Entreprise exemple 07", siren: "—", department: "34", city: "Béziers", cac: "Cabinet CAC Démo", appointment: "15 nov. 2024", endDate: "30 nov. 2030", status: "Mandat en cours", source: "Donnée de démonstration" },
];

const regionBars = [
  { code: "34", count: 38, width: 92 },
  { code: "30", count: 27, width: 68 },
  { code: "11", count: 19, width: 49 },
  { code: "66", count: 16, width: 42 },
  { code: "12", count: 11, width: 31 },
  { code: "48", count: 8, width: 23 },
];

function StatusBadge({ status }: { status: Prospect["status"] }) {
  const icon = status === "Mandat en cours" ? <Check size={12} /> : status === "Échéance proche" ? <Clock3 size={12} /> : <CircleHelp size={12} />;
  return <span className={`status-badge ${status === "Mandat en cours" ? "status-ok" : status === "Échéance proche" ? "status-soon" : "status-review"}`}>{icon}{status}</span>;
}

export default function Home() {
  const [department, setDepartment] = useState("Tous");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous les statuts");
  const [sortNewest, setSortNewest] = useState(false);
  const [pappersCompanies, setPappersCompanies] = useState<PappersCandidate[]>([]);
  const [pappersDetails, setPappersDetails] = useState<Record<string, PappersDetail>>({});
  const [pappersCacFilter, setPappersCacFilter] = useState<PappersCacFilter>("all");
  const [pappersSearchCost, setPappersSearchCost] = useState<string | null>(null);
  const [pappersError, setPappersError] = useState("");
  const [refreshingCompanies, setRefreshingCompanies] = useState(false);
  const [loadingCompanySiren, setLoadingCompanySiren] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    const rows = demoProspects.filter((prospect) => {
      const matchesDepartment = department === "Tous" || prospect.department === department;
      const matchesSearch = !query || [prospect.company, prospect.cac, prospect.city, prospect.siren].some((value) => value.toLocaleLowerCase("fr").includes(query));
      const matchesStatus = statusFilter === "Tous les statuts" || prospect.status === statusFilter;
      return matchesDepartment && matchesSearch && matchesStatus;
    });
    return sortNewest ? [...rows].reverse() : rows;
  }, [department, search, statusFilter, sortNewest]);

  const pappersFilteredCompanies = pappersCompanies.filter((item) => {
    const detail = pappersDetails[item.siren];
    if (pappersCacFilter === "found") return detail?.auditors.length > 0;
    if (pappersCacFilter === "missing") return detail !== undefined && detail.auditors.length === 0;
    if (pappersCacFilter === "unchecked") return detail === undefined;
    return true;
  });

  const refreshPappersCompanies = async () => {
    setRefreshingCompanies(true);
    setPappersError("");
    try {
      const response = await fetch("/api/pappers/recherche-montpellier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ forceRefresh: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La mise à jour des entreprises a échoué.");
      setPappersCompanies(result.companies ?? []);
      setPappersDetails({});
      setPappersSearchCost(result.requestCost ?? null);
      setPappersCacFilter("all");
    } catch (reason) {
      setPappersError(reason instanceof Error ? reason.message : "La mise à jour des entreprises a échoué.");
    } finally {
      setRefreshingCompanies(false);
    }
  };

  const loadPappersDetail = async (item: PappersCandidate) => {
    const forceRefresh = pappersDetails[item.siren] !== undefined;
    setLoadingCompanySiren(item.siren);
    setPappersError("");
    try {
      const response = await fetch("/api/pappers/entreprise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: forceRefresh ? "no-store" : "default",
        body: JSON.stringify({ siren: item.siren, ticket: item.accessTicket, forceRefresh }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La fiche n’a pas pu être chargée.");
      setPappersDetails((previous) => ({ ...previous, [item.siren]: result.company }));
    } catch (reason) {
      setPappersError(reason instanceof Error ? reason.message : "La fiche n’a pas pu être chargée.");
    } finally {
      setLoadingCompanySiren(null);
    }
  };

  const exportCsv = () => {
    const headings = ["Entreprise", "SIREN", "Département", "Ville", "CAC titulaire", "Date de nomination", "Échéance estimée", "Statut", "Source"];
    const rows = filtered.map((item) => [item.company, item.siren, item.department, item.city, item.cac, item.appointment, item.endDate, item.status, item.source]);
    const csv = [headings, ...rows].map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "prospecte-pouya-demonstration.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><span /></div>
          <div className="brand-name">prospecte<span>·</span>pouya</div>
          <button className="icon-button sidebar-collapse" aria-label="Réduire le menu"><ChevronDown size={16} /></button>
        </div>

        <div className="workspace-label">ESPACE DE TRAVAIL</div>
        <nav className="main-nav" aria-label="Navigation principale">
          <a className="nav-item active" href="#overview"><LayoutDashboard size={18} /><span>Vue d’ensemble</span></a>
          <a className="nav-item" href="#prospects"><BriefcaseBusiness size={18} /><span>Entreprises</span><span className="nav-count">—</span></a>
          <a className="nav-item" href="#mandates"><CalendarDays size={18} /><span>Mandats</span></a>
          <a className="nav-item" href="#territory"><MapPin size={18} /><span>Territoires</span></a>
        </nav>

        <div className="sidebar-divider" />
        <div className="sidebar-section-heading"><span>VOTRE PÉRIMÈTRE</span><button className="icon-button tiny" aria-label="Modifier le périmètre"><Settings2 size={15} /></button></div>
        <div className="sidebar-departments">
          {departments.map((item) => <button key={item.code} className={`sidebar-dept ${department === item.code ? "selected" : ""}`} onClick={() => setDepartment(department === item.code ? "Tous" : item.code)}><span className="dept-dot">{item.code}</span><span>{item.name}</span></button>)}
        </div>

        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={16} /></div><div><strong>Besoin d’aide ?</strong><span>Comprendre les données</span></div><ArrowRight size={14} /></div>
          <button className="profile-button"><div className="avatar">P</div><div className="profile-copy"><strong>Pouya</strong><span>Compte personnel</span></div><MoreHorizontal size={17} /></button>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb"><span>Prospection</span><span className="crumb-slash">/</span><strong>Vue d’ensemble</strong></div>
          <div className="topbar-actions"><div className="search-global"><Search size={16} /><span>Rechercher</span><kbd><Command size={11} /> K</kbd></div><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button><div className="top-avatar">P</div></div>
        </header>

        <div className="content" id="overview">
          <div className="demo-banner"><Sparkles size={15} /><span><strong>Liste Pappers connectée</strong> — la liste Montpellier ci-dessous utilise des données réelles. Les autres indicateurs et le tableau exemple restent fictifs.</span><button onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })}>En savoir plus <ArrowRight size={13} /></button></div>

          <div className="page-heading">
            <div><div className="eyebrow">TABLEAU DE BORD <span className="eyebrow-dot" /> OCCITANIE</div><h1>Bonjour Pouya <span className="wave">✳</span></h1><p className="page-subtitle">Suivez les mandats CAC et repérez les prochaines échéances.</p></div>
            <div className="heading-actions"><button className="button button-primary" onClick={refreshPappersCompanies} disabled={refreshingCompanies}><RefreshCw size={15} /> {refreshingCompanies ? "Actualisation…" : "Actualiser Montpellier · max 0,6 crédit"}</button><button className="button button-secondary"><CalendarDays size={15} /> Cette année <ChevronDown size={14} /></button><button className="button button-primary" onClick={exportCsv}><ArrowDownToLine size={16} /> Exporter</button></div>
          </div>

          <section className="panel table-panel" id="pappers-companies">
            <div className="table-heading">
              <div><div className="table-title-line"><h2>Entreprises Pappers · Montpellier</h2><span className="table-count">{pappersFilteredCompanies.length} résultat{pappersFilteredCompanies.length > 1 ? "s" : ""}</span></div><p>Sièges sociaux · CA ≥ 10 M€ ou effectif ≥ 50 salariés · 5 entreprises maximum</p></div>
              <button className="button button-primary button-compact" onClick={refreshPappersCompanies} disabled={refreshingCompanies}><RefreshCw size={14} /> {refreshingCompanies ? "Mise à jour…" : "Actualiser les entreprises"}</button>
            </div>
            <div className="filter-toolbar">
              <div className="status-filter"><Filter size={14} /><select aria-label="Filtrer selon les CAC" value={pappersCacFilter} onChange={(event) => setPappersCacFilter(event.target.value as PappersCacFilter)}><option value="all">Tous les résultats</option><option value="found">CAC indiqué dans la fiche</option><option value="missing">CAC non trouvé dans la fiche</option><option value="unchecked">Fiche non consultée</option></select><ChevronDown size={13} /></div>
              <span className="result-hint">Actualiser la liste : jusqu’à 0,6 crédit · Fiche : 1 crédit</span>
            </div>
            {pappersError && <p role="alert" style={{ margin: "10px 17px", color: "#a33131" }}>{pappersError}</p>}
            {pappersSearchCost && <p style={{ margin: "10px 17px", color: "#71838a", fontSize: 9 }}>Dernière recherche : {Number(pappersSearchCost).toFixed(1)} crédit(s). Les fiches ne sont chargées qu’à ta demande.</p>}
            <div className="table-scroll"><table><thead><tr><th>ENTREPRISE</th><th>VILLE</th><th>CAC DANS LA FICHE</th><th>DATE DE NOMINATION</th><th>SOURCE</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>
              {pappersFilteredCompanies.map((item, index) => {
                const detail = pappersDetails[item.siren];
                const auditors = detail?.auditors ?? [];
                const cacText = detail ? auditors.length ? auditors.map((auditor) => auditor.name ?? auditor.role).join(", ") : "Non trouvé dans la fiche" : "Fiche non consultée";
                const appointment = auditors.map((auditor) => auditor.appointmentDate).filter(Boolean).join(", ") || "—";
                return <tr key={item.siren}><td><div className="company-cell"><div className={`company-avatar company-avatar-${index % 5}`}>{item.name.slice(-2)}</div><div className="company-copy"><strong>{item.name}</strong><span>SIREN {item.siren} · {item.legalForm ?? "Forme juridique non renseignée"}</span></div></div></td><td>{item.postalCode ?? ""} {item.city ?? ""}</td><td><span className={detail && auditors.length ? "cac-name" : "cac-pending"}>{cacText}</span></td><td><span className={appointment === "—" ? "date-pending" : "date-cell"}>{appointment}</span></td><td><span className="source-note">{detail ? "Pappers · fiche consultée" : "Pappers · candidat"}</span></td><td><button className="button button-secondary button-compact" onClick={() => loadPappersDetail(item)} disabled={loadingCompanySiren === item.siren}>{loadingCompanySiren === item.siren ? "Chargement…" : detail ? "Actualiser fiche · 1 crédit" : "Voir fiche · 1 crédit"}</button></td></tr>;
              })}
              {pappersCompanies.length === 0 && <tr><td className="empty-row" colSpan={6}>Clique sur « Actualiser les entreprises » pour importer jusqu’à 5 candidates de Montpellier.</td></tr>}
              {pappersCompanies.length > 0 && pappersFilteredCompanies.length === 0 && <tr><td className="empty-row" colSpan={6}>Aucune entreprise ne correspond à ce filtre.</td></tr>}
            </tbody></table></div>
            <div className="table-footer"><span>Les critères de taille servent à présélectionner des candidates ; ils ne confirment pas qu’un mandat CAC est en cours.</span><span className="footer-demo">Source : Pappers</span></div>
          </section>

          <section className="kpi-grid" aria-label="Indicateurs clés">
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">Entreprises suivies</span><span className="kpi-icon kpi-icon-blue"><BriefcaseBusiness size={17} /></span></div><div className="kpi-value">119</div><div className="kpi-foot"><span className="trend-positive"><ArrowDown size={13} /> 8,4 %</span><span>sur la période précédente</span></div><div className="kpi-spark spark-blue"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">Mandats à échéance</span><span className="kpi-icon kpi-icon-amber"><Clock3 size={17} /></span></div><div className="kpi-value">14</div><div className="kpi-foot"><span className="foot-neutral">Dans les 12 prochains mois</span></div><div className="kpi-spark spark-amber"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">À vérifier</span><span className="kpi-icon kpi-icon-violet"><CircleHelp size={17} /></span></div><div className="kpi-value">23</div><div className="kpi-foot"><span className="foot-neutral">Date ou titulaire à confirmer</span></div><div className="kpi-spark spark-violet"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
            <article className="kpi-card"><div className="kpi-top"><span className="kpi-label">Couverture du territoire</span><span className="kpi-icon kpi-icon-green"><MapPin size={17} /></span></div><div className="kpi-value">6<span className="kpi-unit"> départements</span></div><div className="kpi-foot"><span className="coverage-dots"><i/><i/><i/><i/><i/><i/></span><span>Occitanie ciblée</span></div><div className="coverage-track"><span /></div></article>
          </section>

          <section className="insight-grid" id="territory">
            <article className="panel region-panel">
              <div className="panel-heading"><div><h2>Répartition territoriale</h2><p>Entreprises par département <span className="demo-mini">DÉMO</span></p></div><button className="icon-button" aria-label="Plus d'options"><MoreHorizontal size={19} /></button></div>
              <div className="region-content">
                <div className="region-total"><strong>119</strong><span>entreprises</span><div className="region-sub">sur 6 départements</div></div>
                <div className="region-bars">{regionBars.map((bar) => <button className="region-row" key={bar.code} onClick={() => setDepartment(department === bar.code ? "Tous" : bar.code)}><span className="region-code">{bar.code}</span><span className="bar-track"><i style={{ width: `${bar.width}%` }} /></span><span className="bar-count">{bar.count}</span></button>)}</div>
              </div>
              <div className="panel-foot"><span><i className="legend-dot" /> Portefeuille exemple</span><button onClick={() => setDepartment("Tous")}>Voir les 6 départements <ArrowRight size={13} /></button></div>
            </article>
            <article className="panel activity-panel" id="mandates">
              <div className="panel-heading"><div><h2>Points d’attention</h2><p>Éléments nécessitant un suivi</p></div><span className="attention-count">03</span></div>
              <div className="attention-list">
                <div className="attention-item"><span className="attention-symbol amber"><Clock3 size={14} /></span><div className="attention-copy"><strong>Échéances à anticiper</strong><span>14 mandats dans les 12 mois</span></div><ArrowRight size={14} /></div>
                <div className="attention-item"><span className="attention-symbol violet"><CircleHelp size={14} /></span><div className="attention-copy"><strong>Dates à vérifier</strong><span>23 dossiers incomplets</span></div><ArrowRight size={14} /></div>
                <div className="attention-item"><span className="attention-symbol green"><ShieldCheck size={14} /></span><div className="attention-copy"><strong>Sources documentées</strong><span>Une source pour chaque dossier</span></div><ArrowRight size={14} /></div>
              </div>
              <div className="activity-footer"><span className="activity-dot" /> Données de démonstration <span className="activity-time">Mis à jour à l’instant</span></div>
            </article>
          </section>

          <section className="panel table-panel" id="prospects">
            <div className="table-heading">
              <div><div className="table-title-line"><h2>Entreprises</h2><span className="table-count">{filtered.length} exemple{filtered.length > 1 ? "s" : ""}</span></div><p>Mandat CAC titulaire et prochaine échéance estimée</p></div>
              <button className="button button-secondary button-compact" onClick={exportCsv}><FileSpreadsheet size={15} /> Export CSV</button>
            </div>
            <div className="filter-toolbar">
              <label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Entreprise, CAC, ville…" /></label>
              <div className="department-filter"><MapPin size={15} /><select aria-label="Filtrer par département" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="Tous">Tous les départements</option>{departments.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select><ChevronDown size={13} /></div>
              <div className="status-filter"><Filter size={14} /><select aria-label="Filtrer par statut" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Tous les statuts</option><option>Mandat en cours</option><option>Échéance proche</option><option>À vérifier</option></select><ChevronDown size={13} /></div>
              <button className={`sort-button ${sortNewest ? "sort-active" : ""}`} onClick={() => setSortNewest(!sortNewest)}><SlidersHorizontal size={14} /><span>Trier</span></button>
            </div>
            <div className="active-filters">{department !== "Tous" && <button className="filter-chip" onClick={() => setDepartment("Tous")}>Dépt. {department} <span>×</span></button>}{statusFilter !== "Tous les statuts" && <button className="filter-chip" onClick={() => setStatusFilter("Tous les statuts")}>{statusFilter} <span>×</span></button>}<span className="result-hint">{filtered.length} résultat{filtered.length > 1 ? "s" : ""}</span></div>
            <div className="table-scroll"><table><thead><tr><th>ENTREPRISE</th><th>DÉPARTEMENT</th><th>CAC TITULAIRE</th><th>DATE DE NOMINATION</th><th>ÉCHÉANCE ESTIMÉE</th><th>STATUT</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
              {filtered.map((prospect, index) => <tr key={prospect.company}><td><div className="company-cell"><div className={`company-avatar company-avatar-${index % 5}`}>{prospect.company.slice(-2)}</div><div className="company-copy"><strong>{prospect.company}</strong><span>SIREN {prospect.siren}</span></div></div></td><td><span className="dept-cell"><span className="dept-tag">{prospect.department}</span>{departments.find((item) => item.code === prospect.department)?.name}</span><span className="city-cell">{prospect.city}</span></td><td><span className={prospect.cac === "À confirmer" ? "cac-pending" : "cac-name"}>{prospect.cac}</span></td><td><span className={prospect.appointment === "Date à confirmer" ? "date-pending" : "date-cell"}>{prospect.appointment}</span></td><td><span className={prospect.endDate === "—" ? "date-pending" : "date-cell"}>{prospect.endDate}</span></td><td><div className="status-wrap"><StatusBadge status={prospect.status} /><span className="source-note">{prospect.source}</span></div></td><td><button className="row-action" aria-label={`Options pour ${prospect.company}`}><MoreHorizontal size={17} /></button></td></tr>)}
              {filtered.length === 0 && <tr><td className="empty-row" colSpan={7}>Aucune entreprise ne correspond à ces filtres.</td></tr>}
            </tbody></table></div>
            <div className="table-footer"><span>Affichage de <strong>{filtered.length}</strong> entreprise{filtered.length > 1 ? "s" : ""} <span className="footer-demo">(données de démonstration)</span></span><div className="pagination"><button disabled aria-label="Page précédente">‹</button><button className="current-page">1</button><button disabled aria-label="Page suivante">›</button></div></div>
          </section>
          <footer className="page-footer"><span><ShieldCheck size={14} /> Les informations de mandat devront être vérifiées à partir de leur source.</span><span>Prospecte Pouya <i/> Prototype</span></footer>
        </div>
      </section>
    </main>
  );
}
