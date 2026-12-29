/**
 * L'annuaire des applications, tel que le noyau le publie.
 *
 * <p>Une seule source : ce qu'un administrateur a validé. Quand il valide une icône, une adresse
 * de présentation ou une adresse d'entrée, la tuile change chez tout le monde au prochain
 * chargement, sans qu'aucun front ne soit redéployé.</p>
 */
export interface LauncherEntry {
  clientId: string;
  name: string;
  /** Adresse d'ENTRÉE validée : la racine sur laquelle on construit le passage sans reconnexion. */
  launchUrl: string;
  /** Page qui explique ce qu'il faut pour s'abonner, montrée quand l'organisation n'a pas le droit. */
  landingPageUrl: string | null;
  iconUri: string | null;
  /** Vide : l'application s'ouvre dans toute organisation. */
  accessServiceCodes: string[];
  /** L'application a une adresse de retour validée, donc le passage par jeton est possible. */
  sso: boolean;
  /**
   * La famille sous laquelle ranger la tuile — « KSM », « Let's go », « Utilitaires ».
   *
   * <p>Posée par l'administration. <strong>Nulle est un cas normal</strong> : l'application se
   * range alors avec les autres, sous « Autres ». Facultative aussi dans le type, parce qu'un
   * noyau antérieur à la version 324 ne rend pas ce champ du tout — le lanceur doit continuer de
   * fonctionner en face de lui plutôt que de rendre une grille vide.</p>
   */
  family?: string | null;
}

export interface DirectoryOptions {
  /** Racine du noyau, par exemple https://kernel-core-dev.yowyob.com */
  kernelBaseUrl: string;
  /** Durée de validité du cache en mémoire, en millisecondes. 5 minutes par défaut. */
  cacheMs?: number;
  fetchImpl?: typeof fetch;
}

interface Cached {
  at: number;
  entries: LauncherEntry[];
}

const cache = new Map<string, Cached>();

/**
 * Lit l'annuaire, avec un cache court.
 *
 * <p>Le cache est volontairement court : une validation d'administrateur doit se voir vite. Il
 * évite seulement de rappeler le noyau à chaque ouverture du menu.</p>
 */
export async function fetchLauncherEntries(options: DirectoryOptions): Promise<LauncherEntry[]> {
  const base = options.kernelBaseUrl.replace(/\/+$/, "");
  const ttl = options.cacheMs ?? 5 * 60 * 1000;
  const hit = cache.get(base);
  if (hit && Date.now() - hit.at < ttl) {
    return hit.entries;
  }
  const doFetch = options.fetchImpl ?? fetch;
  const response = await doFetch(`${base}/api/public/application-launcher`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    // Une panne d'annuaire ne doit pas casser la page qui porte le bouton : on rend la
    // dernière liste connue, même périmée, et une liste vide si l'on n'en a aucune.
    return hit?.entries ?? [];
  }
  const body = (await response.json()) as { data?: LauncherEntry[] };
  const entries = Array.isArray(body?.data) ? body.data : [];
  cache.set(base, { at: Date.now(), entries });
  return entries;
}

/** Vide le cache : utile après qu'un administrateur vient de valider quelque chose. */
export function clearLauncherCache(): void {
  cache.clear();
}
