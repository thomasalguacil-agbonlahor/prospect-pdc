import { isValidTestTicket } from "../access";

type RecordValue = Record<string, unknown>;

const getText = (r: RecordValue, keys: string[]) => {
  for (const key of keys) if (typeof r[key] === "string" && (r[key] as string).trim()) return (r[key] as string).trim();
  return null;
};

export async function POST(request: Request) {
  const apiKey = process.env.PAPPERS_API_KEY;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });
  let body: { siren?: unknown; ticket?: unknown; forceRefresh?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Demande invalide." }, { status: 400 }); }
  const siren = typeof body.siren === "string" ? [...body.siren].filter((c) => c >= "0" && c <= "9").join("") : "";
  if (siren.length !== 9) return Response.json({ error: "Le SIREN doit contenir 9 chiffres." }, { status: 400 });
  if (typeof body.ticket !== "string" || !isValidTestTicket(siren, body.ticket, apiKey)) return Response.json({ error: "Cette fiche ne fait pas partie des résultats récents du test Montpellier." }, { status: 403 });

  const forceRefresh = body.forceRefresh === true;
  let upstream: Response;
  try {
    upstream = await fetch(`https://api.pappers.fr/v2/entreprise?siren=${encodeURIComponent(siren)}`, {
      headers: { "api-key": apiKey, Accept: "application/json" },
      ...(forceRefresh ? { cache: "no-store" as const } : { next: { revalidate: 21600 } }),
    });
  } catch {
    return Response.json({ error: "Pappers est momentanément inaccessible." }, { status: 502 });
  }
  if (!upstream.ok) {
    const status = upstream.status === 401 ? 502 : upstream.status === 404 ? 404 : upstream.status >= 500 ? 503 : upstream.status;
    const message = upstream.status === 401 ? "Pappers refuse la clé API : vérifie PAPPERS_API_KEY dans Vercel."
      : upstream.status === 403 ? "L’accès à cette donnée n’est pas autorisé pour le compte Pappers."
      : upstream.status === 404 ? "Aucune entreprise trouvée pour ce SIREN."
      : upstream.status === 429 ? "Limite temporaire atteinte côté Pappers."
      : "Pappers n’a pas pu traiter la demande.";
    return Response.json({ error: message }, { status });
  }

  let data: RecordValue;
  try { data = await upstream.json() as RecordValue; } catch { return Response.json({ error: "Réponse Pappers illisible." }, { status: 502 }); }
  const seat = typeof data.siege === "object" && data.siege ? data.siege as RecordValue : {};
  const representatives = Array.isArray(data.representants) ? data.representants : [];
  const acts = Array.isArray(data.depots_actes) ? data.depots_actes.filter((entry): entry is RecordValue => typeof entry === "object" && entry !== null).map((act) => {
    const nestedActs = Array.isArray(act.actes) ? act.actes.filter((entry): entry is RecordValue => typeof entry === "object" && entry !== null) : [];
    const nestedTitle = nestedActs.map((entry) => getText(entry, ["type", "libelle", "type_acte", "intitule"])).filter(Boolean).join(" · ");
    const title = getText(act, ["type", "libelle", "type_acte", "nom_document", "intitule", "description"]) ?? (nestedTitle || "Acte déposé");
    const date = getText(act, ["date_depot", "date_depot_document", "date_acte"]);
    const token = getText(act, ["token"]);
    return { title, date, token };
  }) : [];
  const auditors = representatives
    .filter((entry): entry is RecordValue => typeof entry === "object" && entry !== null)
    .filter((entry) => {
      const role = (getText(entry, ["qualite", "fonction", "role"]) ?? "").toLocaleLowerCase("fr");
      return role.includes("commissaire") && role.includes("comptes") || role.includes("cac");
    })
    .map((entry) => {
      const dateKey = Object.keys(entry).find((key) => {
        const lower = key.toLocaleLowerCase("fr");
        return lower.includes("date") && (lower.includes("nomination") || lower.includes("poste") || lower.includes("debut") || lower.includes("fonction"));
      });
      return {
        role: getText(entry, ["qualite", "fonction", "role"]) ?? "Commissaire aux comptes",
        name: getText(entry, ["denomination", "nom_complet", "nom"]),
        appointmentDate: dateKey && typeof entry[dateKey] === "string" ? entry[dateKey] : null,
      };
    });

  return Response.json({
    company: {
      name: getText(data, ["nom_entreprise", "denomination", "nom"]),
      siren: typeof data.siren === "string" ? data.siren : siren,
      legalForm: getText(data, ["forme_juridique", "forme_exercice"]),
      creationDate: typeof data.date_creation === "string" ? data.date_creation : null,
      city: getText(seat, ["ville"]),
      postalCode: getText(seat, ["code_postal"]),
      auditors,
      acts,
    },
    requestCost: upstream.headers.get("X-Request-Cost"),
    refreshedAt: new Date().toISOString(),
  });
}
