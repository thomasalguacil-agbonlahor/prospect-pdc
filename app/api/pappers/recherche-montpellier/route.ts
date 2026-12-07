import { createTestTicket } from "../access";

type RecordValue = Record<string, unknown>;
const stringValue = (value: unknown) => typeof value === "string" ? value : null;

async function search(params: URLSearchParams, apiKey: string, forceRefresh: boolean) {
  return fetch(`https://api.pappers.fr/v2/recherche?${params}`, {
    headers: { "api-key": apiKey, Accept: "application/json" },
    ...(forceRefresh ? { cache: "no-store" as const } : { next: { revalidate: 21600 } }),
  });
}

export async function POST(request: Request) {
  const apiKey = process.env.PAPPERS_API_KEY;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });

  let forceRefresh = false;
  try { const body = await request.json() as { forceRefresh?: unknown }; forceRefresh = body.forceRefresh === true; } catch { /* empty POST is allowed */ }

  const base = {
    bases: "entreprises",
    code_postal: "34000,34070,34080,34090",
    siege: "true",
    entreprise_cessee: "false",
    page: "1",
    par_page: "3",
  };
  const searches = [
    new URLSearchParams({ ...base, chiffre_affaires_min: "10000000" }),
    new URLSearchParams({ ...base, tranche_effectif_min: "21" }),
  ];

  let responses: Response[];
  try {
    responses = await Promise.all(searches.map((params) => search(params, apiKey, forceRefresh)));
  } catch {
    return Response.json({ error: "Pappers est momentanément inaccessible." }, { status: 502 });
  }

  const failed = responses.find((response) => !response.ok);
  if (failed) {
    const status = failed.status === 401 ? 502 : failed.status === 404 ? 404 : failed.status >= 500 ? 503 : failed.status;
    const message = failed.status === 401 ? "Pappers refuse la clé API : vérifie PAPPERS_API_KEY dans Vercel."
      : failed.status === 403 ? "L’accès à cette recherche n’est pas autorisé pour le compte Pappers."
      : failed.status === 429 ? "Limite temporaire atteinte côté Pappers."
      : "Pappers n’a pas pu traiter la recherche.";
    return Response.json({ error: message }, { status });
  }

  let datasets: RecordValue[][];
  try {
    datasets = await Promise.all(responses.map(async (response) => {
      const data = await response.json() as RecordValue;
      return Array.isArray(data.resultats) ? data.resultats.filter((item): item is RecordValue => typeof item === "object" && item !== null) : [];
    }));
  } catch {
    return Response.json({ error: "Réponse Pappers illisible." }, { status: 502 });
  }

  const unique = new Map<string, RecordValue>();
  for (const result of datasets.flat()) {
    const siren = stringValue(result.siren);
    if (siren && /^\d{9}$/.test(siren) && result.personne_morale !== false) unique.set(siren, result);
  }

  const companies = [...unique.values()].slice(0, 5).map((company) => {
    const siren = stringValue(company.siren)!;
    const seat = typeof company.siege === "object" && company.siege !== null ? company.siege as RecordValue : {};
    return {
      name: stringValue(company.nom_entreprise) ?? stringValue(company.denomination) ?? "Nom non renseigné",
      siren,
      legalForm: stringValue(company.forme_juridique),
      postalCode: stringValue(seat.code_postal) ?? stringValue(company.code_postal),
      city: stringValue(seat.ville) ?? stringValue(company.ville),
      accessTicket: createTestTicket(siren, apiKey),
    };
  });

  const requestCost = responses.map((response) => Number(response.headers.get("X-Request-Cost") ?? 0)).reduce((sum, cost) => sum + (Number.isFinite(cost) ? cost : 0), 0);
  return Response.json({
    location: "Montpellier",
    criteria: "CA ≥ 10 M€ ou effectif ≥ 50 salariés",
    total: companies.length,
    requestCost: requestCost ? String(requestCost) : null,
    maximumSearchCost: 0.6,
    companies,
  });
}
