import type { LauncherEntry } from "./directory.js";

/**
 * Où l'on tourne, déduit de l'adresse de la page.
 *
 * <p>Les règles viennent du cahier : {@code localhost}, {@code 127.}, un domaine qui commence par
 * {@code dev.} ou dont le premier label finit par {@code -dev}.</p>
 */
export type Environment = "development" | "production";

export function detectEnvironment(hostname: string): Environment {
  if (hostname === "localhost" || hostname.startsWith("127.") || hostname.endsWith(".localhost")) {
    return "development";
  }
  const [first = ""] = hostname.split(".");
  if (hostname.startsWith("dev.") || first.endsWith("-dev")) {
    return "development";
  }
  return "production";
}

/**
 * L'adresse d'entrée à utiliser depuis l'environnement courant.
 *
 * <p>L'annuaire ne porte qu'une adresse, celle que l'administrateur a validée. Depuis un front de
 * développement, y envoyer quelqu'un le ferait sortir vers la production : on applique donc la
 * convention du projet, {@code fabric.yowyob.com} devenant {@code fabric-dev.yowyob.com}.</p>
 *
 * <p>Une application dont l'instance de développement ne suit pas cette convention se déclare dans
 * {@code developmentOverrides} : le SDK n'invente rien, il applique ce qu'on lui donne.</p>
 */
export function resolveOrigin(
  entry: LauncherEntry,
  environment: Environment,
  developmentOverrides: Record<string, string> = {},
): string {
  const declared = entry.launchUrl.replace(/\/+$/, "");
  if (environment === "production") {
    return declared;
  }
  const override = developmentOverrides[entry.clientId];
  if (override) {
    return override.replace(/\/+$/, "");
  }
  try {
    const url = new URL(declared);
    const labels = url.hostname.split(".");
    const [first] = labels;
    if (first && !first.endsWith("-dev")) {
      labels[0] = `${first}-dev`;
      url.hostname = labels.join(".");
    }
    return url.toString().replace(/\/+$/, "");
  } catch {
    return declared;
  }
}

export interface WorkContext {
  organizationId?: string | null;
  agencyId?: string | null;
}

/**
 * Construit l'adresse du passage sans reconnexion.
 *
 * <p>À appeler AU CLIC, jamais au rendu de la liste : entre les deux, la personne a pu changer
 * d'organisation ou d'agence, et la tuile l'enverrait dans l'ancien contexte.</p>
 *
 * <p>Sans adresse de retour validée, le noyau ne peut pas remettre de jeton à l'application :
 * on ouvre alors son adresse telle quelle, et la personne s'y connecte normalement.</p>
 */
export function buildLaunchUrl(origin: string, entry: LauncherEntry, context: WorkContext): string {
  if (!entry.sso) {
    return origin;
  }
  const url = new URL(`${origin}/api/auth/sso/start`);
  if (context.organizationId) {
    url.searchParams.set("organization_id", context.organizationId);
  }
  if (context.agencyId) {
    url.searchParams.set("agency_id", context.agencyId);
  }
  return url.toString();
}
