import { createTestTicket } from "../access";

type RecordValue = Record<string, unknown>;
const stringValue = (value: unknown) => typeof value === "string" ? value : null;

const departments = [
  { code: "34", name: "Hérault" },
  { code: "11", name: "Aude" },
  { code: "30", name: "Gard" },
  { code: "66", name: "Pyrénées-Orientales" },
  { code: "48", name: "Lozère" },
  { code: "12", name: "Aveyron" },
];

async function search(params: URLSearchParams, apiKey: string, forceRefresh: boolean) {
  return fetch(`https://api.pappers.fr/v2/recherche?${params}`, {
    headers: { "api-key": apiKey, Accept: "application/json" },
    ...(forceRefresh ? { cache: "no-store" as const } : { next: { revalidate: 21600 } }),
  });
}

function failedResponse(response: Response) {
  const status = response.status === 401 ? 502 : response.status === 404 ? 404 : response.status >= 500 ? 503 : response.status;
  const message = response.status === 401 ? "Pappers refuse la clé API : vérifie PAPPERS_API_KEY dans Vercel."
    : response.status === 403 ? "L’accès à cette recherche n’est pas autorisé pour le compte Pappers."
    : response.status === 429 ? "Limite temporaire atteinte côté Pappers."
    : "Pappers n’a pas pu traiter la recherche.";
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.PAPPERS_API_KEY;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });

  let forceRefresh = false;
  try { const body = await request.json() as { forceRefresh?: unknown }; forceRefresh = body.forceRefresh === true; } catch { /* empty POST is allowed */ }

  const companies: Array<RecordValue & { departmentCode: string; departmentName: string }> = [];
  const allResponses: Response[] = [];

  // Deux requêtes complémentaires par département : CA minimum ou taille d’effectif.
  for (const department of departments) {
    const base = {
      bases: "entreprises",
      departement: department.code,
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
    allResponses.push(...responses);
    const failed = responses.find((response) => !response.ok);
    if (failed) return failedResponse(failed);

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
    companies.push(...[...unique.values()].slice(0, 5).map((company) => ({
      ...company,
      departmentCode: department.code,
      departmentName: department.name,
    })));
  }

  const candidates = companies.map((company) => {
    const siren = stringValue(company.siren)!;
    const seat = typeof company.siege === "object" && company.siege !== null ? company.siege as RecordValue : {};
    return {
      name: stringValue(company.nom_entreprise) ?? stringValue(company.denomination) ?? "Nom non renseigné",
      siren,
      legalForm: stringValue(company.forme_juridique),
      postalCode: stringValue(seat.code_postal) ?? stringValue(company.code_postal),
      city: stringValue(seat.ville) ?? stringValue(company.ville),
      departmentCode: company.departmentCode,
      departmentName: company.departmentName,
      accessTicket: createTestTicket(siren, apiKey),
    };
  });

  const requestCost = allResponses.map((response) => Number(response.headers.get("X-Request-Cost") ?? 0)).reduce((sum, cost) => sum + (Number.isFinite(cost) ? cost : 0), 0);
  return Response.json({
    location: "Occitanie",
    departments,
    criteria: "CA ≥ 10 M€ ou effectif ≥ 50 salariés",
    total: candidates.length,
    requestCost: requestCost ? String(requestCost) : null,
    maximumSearchCost: 3.6,
    companies: candidates,
  });
}
