import { timingSafeEqual } from "node:crypto";

type RecordValue = Record<string, unknown>;
const getText = (r: RecordValue, keys: string[]) => {
  for (const key of keys) if (typeof r[key] === "string" && (r[key] as string).trim()) return (r[key] as string).trim();
  return null;
};

export async function POST(request: Request) {
  const apiKey = process.env.PAPPERS_API_KEY;
  const expectedCode = process.env.PAPPERS_ACCESS_CODE;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });
  if (!expectedCode) return Response.json({ error: "Ajoute d’abord PAPPERS_ACCESS_CODE dans les variables Vercel." }, { status: 503 });

  let body: { siren?: unknown; accessCode?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Demande invalide." }, { status: 400 }); }
  const supplied = typeof body.accessCode === "string" ? Buffer.from(body.accessCode) : Buffer.alloc(0);
  const expected = Buffer.from(expectedCode);
  if (!supplied.length || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ error: "Code d’accès incorrect." }, { status: 401 });
  }

  const siren = typeof body.siren === "string" ? [...body.siren].filter((c) => c >= "0" && c <= "9").join("") : "";
  if (siren.length !== 9) return Response.json({ error: "Le SIREN doit contenir 9 chiffres." }, { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(`https://api.pappers.fr/v2/entreprise?siren=${encodeURIComponent(siren)}`, {
      headers: { "api-key": apiKey, Accept: "application/json" },
      cache: "no-store",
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
    },
    requestCost: upstream.headers.get("X-Request-Cost"),
  });
}
