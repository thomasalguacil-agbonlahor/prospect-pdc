import { isValidTestTicket } from "../access";

type RecordValue = Record<string, unknown>;

function findToken(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const token = findToken(entry);
      if (token) return token;
    }
  } else if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value as RecordValue)) {
      if (key.toLocaleLowerCase("fr") === "token" && typeof child === "string") return child;
    }
    for (const child of Object.values(value as RecordValue)) {
      const token = findToken(child);
      if (token) return token;
    }
  }
  return null;
}

function getText(record: RecordValue, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

export async function POST(request: Request) {
  const apiKey = process.env.PAPPERS_API_KEY;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });

  let body: { siren?: unknown; ticket?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Demande invalide." }, { status: 400 }); }
  const siren = typeof body.siren === "string" ? body.siren.replace(/[^0-9]/g, "") : "";
  if (!/^\\d{9}$/.test(siren) || typeof body.ticket !== "string" || !isValidTestTicket(siren, body.ticket, apiKey)) return Response.json({ error: "Cette recherche est limitée aux résultats récents du test Montpellier." }, { status: 403 });

  const params = new URLSearchParams({
    siren,
    q: "commissaire aux comptes",
    page: "1",
    par_page: "5",
    precision: "standard",
  });

  let upstream: Response;
  try {
    upstream = await fetch(`https://api.pappers.fr/v2/recherche-documents?${params}`, {
      headers: { "api-key": apiKey, Accept: "application/json" },
      next: { revalidate: 21600 },
    });
  } catch {
    return Response.json({ error: "Pappers est momentanément inaccessible." }, { status: 502 });
  }

  if (upstream.status === 404) {
    return Response.json({ documents: [], requestCost: upstream.headers.get("X-Request-Cost"), maximumSearchCost: 0.5 });
  }
  if (!upstream.ok) {
    const message = upstream.status === 401 ? "Pappers refuse la clé API : vérifie PAPPERS_API_KEY dans Vercel."
      : upstream.status === 403 ? "L’accès à la recherche de documents n’est pas autorisé pour le compte Pappers."
      : upstream.status === 429 ? "Limite temporaire atteinte côté Pappers."
      : "Pappers n’a pas pu rechercher dans les actes.";
    return Response.json({ error: message }, { status: upstream.status >= 500 ? 503 : upstream.status });
  }

  let data: RecordValue;
  try { data = await upstream.json() as RecordValue; } catch { return Response.json({ error: "Réponse Pappers illisible." }, { status: 502 }); }
  const results = Array.isArray(data.resultats) ? data.resultats.slice(0, 5) : [];
  const documents = results.filter((item): item is RecordValue => typeof item === "object" && item !== null).map((doc) => {
    const nestedActs = Array.isArray(doc.actes) ? doc.actes.filter((entry): entry is RecordValue => typeof entry === "object" && entry !== null) : [];
    const nestedTitle = nestedActs.map((entry) => getText(entry, ["type", "libelle", "type_acte", "intitule"])).filter(Boolean).join(" · ");
    return {
      title: getText(doc, ["type", "libelle", "type_acte", "nom_document", "intitule", "description", "nom"]) ?? (nestedTitle || "Document d’entreprise"),
      date: getText(doc, ["date_depot", "date_depot_document", "date_acte"]),
      token: findToken(doc),
    };
  });

  return Response.json({
    documents,
    requestCost: upstream.headers.get("X-Request-Cost"),
    maximumSearchCost: 0.5,
  });
}
