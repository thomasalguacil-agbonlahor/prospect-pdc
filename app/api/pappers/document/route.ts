import type { NextRequest } from "next/server";
import { isValidTestTicket } from "../access";

type RecordValue = Record<string, unknown>;

function findToken(value: unknown, token: string): boolean {
  if (Array.isArray(value)) return value.some((entry) => findToken(entry, token));
  if (typeof value !== "object" || value === null) return false;
  const record = value as RecordValue;
  return Object.entries(record).some(([key, child]) =>
    key.toLocaleLowerCase("fr") === "token" && child === token || findToken(child, token)
  );
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.PAPPERS_API_KEY;
  if (!apiKey) return Response.json({ error: "Clé Pappers absente de la configuration Vercel." }, { status: 503 });

  const siren = request.nextUrl.searchParams.get("siren")?.replace(/\\D/g, "") ?? "";
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const ticket = request.nextUrl.searchParams.get("ticket") ?? "";
  if (!/^\\d{9}$/.test(siren) || !isValidTestTicket(siren, ticket, apiKey) || token.length < 8 || token.length > 500) {
    return Response.json({ error: "Acte non autorisé dans le test Montpellier." }, { status: 400 });
  }

  try {
    const companyResponse = await fetch(`https://api.pappers.fr/v2/entreprise?siren=${encodeURIComponent(siren)}`, {
      headers: { "api-key": apiKey, Accept: "application/json" },
      next: { revalidate: 21600 },
    });
    if (!companyResponse.ok) return Response.json({ error: "Impossible de vérifier l’acte auprès de Pappers." }, { status: 502 });
    const company = await companyResponse.json() as RecordValue;
    if (!findToken(company.depots_actes, token)) {
      return Response.json({ error: "Cet acte n’est pas associé à cette entreprise." }, { status: 404 });
    }

    const documentResponse = await fetch(`https://api.pappers.fr/v2/document/telechargement?token=${encodeURIComponent(token)}`, {
      headers: { "api-key": apiKey, Accept: "application/pdf" },
      next: { revalidate: 21600 },
    });
    if (!documentResponse.ok) return Response.json({ error: "Pappers n’a pas pu fournir ce document." }, { status: documentResponse.status >= 500 ? 503 : documentResponse.status });
    return new Response(await documentResponse.arrayBuffer(), {
      headers: {
        "Content-Type": documentResponse.headers.get("content-type") ?? "application/pdf",
        "Content-Disposition": "inline; filename=\"acte-entreprise.pdf\"",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return Response.json({ error: "Pappers est momentanément inaccessible." }, { status: 502 });
  }
}
