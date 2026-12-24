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
  /** Adresses de développement qui ne suivent pas la convention {@code <nom>-dev}. */
  developmentOverrides?: Record<string, string>;
  /** Forcer l'environnement ; par défaut déduit de l'adresse de la page. */
  environment?: Environment;
}

export interface LauncherApp extends LauncherEntry {
  /** L'organisation courante a les services d'accès que l'application exige. */
  available: boolean;
  /** Où mène la tuile, calculé maintenant. */
  href: string;
}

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
        return {
          ...entry,
          available,
          // Pour un rendu de secours : un lien qui marche même sans gestionnaire de clic. Les
          // applications hors de portée mènent à leur page de présentation, qui dit quoi souscrire.
          href: available
            ? resolveOrigin(entry, environment, overrides)
            : (entry.landingPageUrl ?? resolveOrigin(entry, environment, overrides)),
        };
      }),
    [entries, granted, environment, overrides],
  );

  return { apps, loading, environment, hrefFor };
}
