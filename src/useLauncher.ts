import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchLauncherEntries, type DirectoryOptions, type LauncherEntry } from "./directory.js";
import {
  buildLaunchUrl,
  detectEnvironment,
  resolveOrigin,
  type Environment,
  type WorkContext,
} from "./environment.js";

export interface UseLauncherOptions extends DirectoryOptions {
  /**
   * Ce que la personne a sous les yeux au moment du clic. Une FONCTION, pas une valeur : elle est
   * appelée au clic, pour que changer d'organisation entre-temps ne mène pas dans l'ancienne.
   */
  currentContext: () => WorkContext;
  /** Services d'accès dont l'organisation courante dispose ; absent, aucune tuile n'est grisée. */
  grantedServiceCodes?: string[];
  /**
   * Services sur lesquels LE COMPTE CONNECTÉ tient au moins un rôle.
   *
   * <p>À ne pas confondre avec {@link grantedServiceCodes}, qui dit ce que l'ORGANISATION a
   * souscrit. Une organisation peut avoir souscrit la fabrication sans que la personne connectée
   * y ait le moindre rôle : la tuile s'ouvrirait sur un refus. Les deux listes répondent donc à
   * deux questions différentes, et seule celle-ci dit « je peux y entrer ».</p>
   *
   * <p>Absente, aucune distinction n'est faite : les tuiles ne sont rangées que par famille. Le
   * lanceur ne devine pas de rôles — il n'en a pas les moyens, et se tromper mettrait en tête des
   * applications qui refusent l'entrée.</p>
   */
  roleServiceCodes?: string[];
  /** Adresses de développement qui ne suivent pas la convention {@code <nom>-dev}. */
  developmentOverrides?: Record<string, string>;
  /** Forcer l'environnement ; par défaut déduit de l'adresse de la page. */
  environment?: Environment;
}

export interface LauncherApp extends LauncherEntry {
  /** L'organisation courante a les services d'accès que l'application exige. */
  available: boolean;
  /**
   * Le compte connecté y tient au moins un rôle : il peut vraiment y entrer.
   *
   * <p>Faux quand {@code roleServiceCodes} n'est pas fourni — on ne prétend pas savoir.</p>
   */
  mine: boolean;
  /** Où mène la tuile, calculé maintenant. */
  href: string;
}

/** Un groupe de tuiles, tel que le lanceur propose de les présenter. */
export interface LauncherGroup {
  /** Ce qui l'identifie : « mine » pour le premier groupe, sinon le nom de la famille. */
  key: string;
  /** Titre à afficher ; pour le premier groupe, à traduire par l'application appelante. */
  label: string;
  /** Vrai pour le groupe de tête : les applications où le compte tient un rôle. */
  mine: boolean;
  apps: LauncherApp[];
}

/** Le nom du groupe qui réunit les applications sans famille. */
export const FAMILLE_PAR_DEFAUT = "Autres";

/**
 * L'état du lanceur : la liste validée, et une fonction qui calcule où mener au clic.
 *
 * <p>C'est tout ce qu'un front a besoin d'écrire. La liste, les icônes et les adresses viennent du
 * noyau ; aucune n'est codée en dur ici, et aucune n'a besoin de l'être dans l'application.</p>
 */
export function useLauncher(options: UseLauncherOptions) {
  const [entries, setEntries] = useState<LauncherEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const { kernelBaseUrl, cacheMs, fetchImpl } = options;

  useEffect(() => {
    let vivant = true;
    setLoading(true);
    fetchLauncherEntries({ kernelBaseUrl, cacheMs, fetchImpl })
      .then((found) => {
        if (vivant) {
          setEntries(found);
        }
      })
      .finally(() => {
        if (vivant) {
          setLoading(false);
        }
      });
    return () => {
      vivant = false;
    };
  }, [kernelBaseUrl, cacheMs, fetchImpl]);

  const environment = useMemo(
    () =>
      options.environment ??
      detectEnvironment(typeof window === "undefined" ? "" : window.location.hostname),
    [options.environment],
  );

  const granted = options.grantedServiceCodes;
  const roles = options.roleServiceCodes;
  const overrides = options.developmentOverrides;
  const context = options.currentContext;

  /** À brancher sur le clic de la tuile : l'adresse est calculée à cet instant. */
  const hrefFor = useCallback(
    (entry: LauncherEntry) =>
      buildLaunchUrl(resolveOrigin(entry, environment, overrides), entry, context()),
    [environment, overrides, context],
  );

  const apps: LauncherApp[] = useMemo(
    () =>
      entries.map((entry) => {
        const available =
          granted === undefined ||
          entry.accessServiceCodes.length === 0 ||
          entry.accessServiceCodes.every((code) => granted.includes(code));
        // « L'organisation a souscrit » et « j'ai un rôle ici » sont deux questions distinctes.
        // Une application sans service d'accès s'ouvre à tout le monde : elle est donc mienne dès
        // lors qu'on sait quelque chose de mes rôles, sans en exiger un qu'elle ne demande pas.
        const mine =
          roles !== undefined &&
          available &&
          (entry.accessServiceCodes.length === 0 ||
            entry.accessServiceCodes.some((code) => roles.includes(code)));
        return {
          ...entry,
          available,
          mine,
          // Pour un rendu de secours : un lien qui marche même sans gestionnaire de clic. Les
          // applications hors de portée mènent à leur page de présentation, qui dit quoi souscrire.
          href: available
            ? resolveOrigin(entry, environment, overrides)
            : (entry.landingPageUrl ?? resolveOrigin(entry, environment, overrides)),
        };
      }),
    [entries, granted, roles, environment, overrides],
  );

  /**
   * Les tuiles rangées : d'abord celles où le compte tient un rôle, puis les autres par famille.
   *
   * <p>Un seul groupe de tête, et non une famille par famille à l'intérieur : ce qu'on cherche en
   * ouvrant le lanceur, c'est « où puis-je aller tout de suite ». Le reste est un catalogue, et un
   * catalogue se range par gamme.</p>
   *
   * <p>Les familles sortent dans l'ordre alphabétique, « Autres » toujours en dernier : un groupe
   * fourre-tout en tête ferait manquer les vrais.</p>
   */
  const groups: LauncherGroup[] = useMemo(() => {
    const miennes = apps.filter((app) => app.mine);
    const reste = apps.filter((app) => !app.mine);

    const parFamille = new Map<string, LauncherApp[]>();
    for (const app of reste) {
      const famille = app.family?.trim() || FAMILLE_PAR_DEFAUT;
      const deja = parFamille.get(famille);
      if (deja) {
        deja.push(app);
      } else {
        parFamille.set(famille, [app]);
      }
    }

    const familles = [...parFamille.keys()].sort((a, b) => {
      if (a === FAMILLE_PAR_DEFAUT) return 1;
      if (b === FAMILLE_PAR_DEFAUT) return -1;
      return a.localeCompare(b, "fr");
    });

    return [
      // Le groupe de tête ne paraît que s'il a quelque chose à montrer : un titre suivi du vide
      // laisserait croire à une panne de droits.
      ...(miennes.length > 0
        ? [{ key: "mine", label: "Mes applications", mine: true, apps: miennes }]
        : []),
      ...familles.map((famille) => ({
        key: famille,
        label: famille,
        mine: false,
        apps: parFamille.get(famille) ?? [],
      })),
    ];
  }, [apps]);

  return { apps, groups, loading, environment, hrefFor };
}
