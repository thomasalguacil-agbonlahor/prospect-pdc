import { timingSafeEqual } from "node:crypto";

type RecordValue = Record<string, unknown>;
const stringValue = (value: unknown) => typeof value === "string" ? value : null;

export async function POST(request: Request) {
  const apiKey = process.env.PAPPERS_API_KEY;
  const expectedCode = process.env.PAPPERS_ACCESS_CODE;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });
  if (!expectedCode) return Response.json({ error: "Ajoute PAPPERS_ACCESS_CODE dans Vercel, puis redéploie." }, { status: 503 });

  let body: { accessCode?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Demande invalide." }, { status: 400 }); }
  const supplied = typeof body.accessCode === "string" ? Buffer.from(body.accessCode) : Buffer.alloc(0);
  const expected = Buffer.from(expectedCode);
  if (!supplied.length || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ error: "Code d’accès incorrect." }, { status: 401 });
  }

  let upstream: Response;
  try {
    const params = new URLSearchParams({
      bases: "entreprises",
      code_postal: "30250",
      siege: "true",
      page: "1",
      par_page: "5",
    });
    upstream = await fetch(`https://api.pappers.fr/v2/recherche?${params}`, {
      headers: { "api-key": apiKey, Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "Pappers est momentanément inaccessible." }, { status: 502 });
  }

  if (!upstream.ok) {
    const status = upstream.status === 401 ? 502 : upstream.status === 404 ? 404 : upstream.status >= 500 ? 503 : upstream.status;
    const message = upstream.status === 401 ? "Pappers refuse la clé API : vérifie PAPPERS_API_KEY dans Vercel."
      : upstream.status === 403 ? "L’accès à cette recherche n’est pas autorisé pour le compte Pappers."
      : upstream.status === 429 ? "Limite temporaire atteinte côté Pappers."
      : "Pappers n’a pas pu traiter la recherche.";
    return Response.json({ error: message }, { status });
  }

  let data: RecordValue;
  try { data = await upstream.json() as RecordValue; } catch { return Response.json({ error: "Réponse Pappers illisible." }, { status: 502 }); }
  const results = Array.isArray(data.resultats) ? data.resultats.slice(0, 5) : [];
  return Response.json({
    location: "Sommières (30250)",
    total: typeof data.total === "number" ? data.total : results.length,
    requestCost: upstream.headers.get("X-Request-Cost"),
    maximumSearchCost: 0.5,
    companies: results.filter((item): item is RecordValue => typeof item === "object" && item !== null).map((company) => {
      const seat = typeof company.siege === "object" && company.siege !== null ? company.siege as RecordValue : {};
      return {
        name: stringValue(company.nom_entreprise) ?? stringValue(company.denomination) ?? "Nom non renseigné",
        siren: stringValue(company.siren) ?? "",
        legalForm: stringValue(company.forme_juridique),
        postalCode: stringValue(seat.code_postal) ?? stringValue(company.code_postal),
        city: stringValue(seat.ville) ?? stringValue(company.ville),
      };
    }),
  });
}
