import { useEffect, useRef, useState } from "react";
import { useLauncher, type LauncherApp, type UseLauncherOptions } from "./useLauncher.js";

export interface AppLauncherProps extends UseLauncherOptions {
  /** Libellés, pour que le paquet n'impose aucune langue. */
  labels?: {
    open?: string;
    title?: string;
    empty?: string;
    loading?: string;
    unavailable?: string;
    /** Titre du groupe de tête : les applications où le compte tient un rôle. */
    mine?: string;
  };
  className?: string;
  /** Rendu libre d'une tuile, si l'habillage par défaut ne convient pas. */
  renderApp?: (app: LauncherApp, onOpen: () => void) => React.ReactNode;
}

const FR = {
  open: "Applications",
  title: "Applications Yowyob",
  empty: "Aucune application publiée.",
  loading: "Chargement…",
  unavailable: "Abonnement requis",
  mine: "Mes applications",
};

/**
 * La grille de points : liste les applications Yowyob et y mène sans reconnexion.
 *
 * <p>Un front l'installe et l'affiche. Il ne déclare aucune application : la liste, les noms, les
 * icônes et les adresses viennent du noyau, et ce qu'un administrateur valide apparaît partout.</p>
 */
export function AppLauncher({ labels, className, renderApp, ...options }: AppLauncherProps) {
  const texte = { ...FR, ...labels };
  const { apps, groups, loading, hrefFor } = useLauncher(options);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const auClic = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const auClavier = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", auClic);
    document.addEventListener("keydown", auClavier);
    return () => {
      document.removeEventListener("mousedown", auClic);
      document.removeEventListener("keydown", auClavier);
    };
  }, [open]);

  // Calculée au clic, pas au rendu : entre l'ouverture du menu et le clic, la personne a pu
  // changer d'organisation, et la tuile l'enverrait dans l'ancienne.
  const ouvrir = (app: LauncherApp) => {
    const cible = app.available ? hrefFor(app) : (app.landingPageUrl ?? app.href);
    window.location.assign(cible);
  };

  return (
    <div ref={boxRef} className={className} style={{ position: "relative" }}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={texte.open}
        onClick={() => setOpen((etat) => !etat)}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 4px)",
          gap: 3,
          padding: 10,
          border: 0,
          borderRadius: 8,
          background: "transparent",
          cursor: "pointer",
        }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            style={{ width: 4, height: 4, borderRadius: "50%", background: "currentColor" }}
          />
        ))}
      </button>

      {open && (
        <div
          role="menu"
          aria-label={texte.title}
          style={{
            position: "absolute",
            right: 0,
            marginTop: 8,
            width: 320,
            maxHeight: 420,
            overflowY: "auto",
            padding: 12,
            borderRadius: 12,
            background: "#fff",
            color: "#111",
            boxShadow: "0 12px 32px rgba(0,0,0,.18)",
            zIndex: 1000,
          }}
        >
          {loading && <p style={{ margin: 8, fontSize: 13 }}>{texte.loading}</p>}
          {!loading && apps.length === 0 && (
            <p style={{ margin: 8, fontSize: 13 }}>{texte.empty}</p>
          )}
          {/* Un titre par groupe, sauf s'il n'y en a qu'un : nommer l'unique groupe n'apprend
              rien et ajoute une ligne entre la personne et ce qu'elle cherche. */}
          {groups.map((groupe) => (
            <div key={groupe.key}>
              {groups.length > 1 && (
                <p
                  style={{
                    margin: "8px 8px 4px",
                    fontSize: 11,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: ".04em",
                    color: "#666",
                  }}
                >
                  {groupe.mine ? texte.mine : groupe.label}
                </p>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {groupe.apps.map((app) =>
              renderApp ? (
                <div key={app.clientId}>{renderApp(app, () => ouvrir(app))}</div>
              ) : (
                <button
                  key={app.clientId}
                  type="button"
                  role="menuitem"
                  onClick={() => ouvrir(app)}
                  title={app.available ? app.name : `${app.name} — ${texte.unavailable}`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 6,
                    padding: 10,
                    border: 0,
                    borderRadius: 10,
                    background: "transparent",
                    cursor: "pointer",
                    opacity: app.available ? 1 : 0.45,
                  }}
                >
                  {app.iconUri ? (
                    <img src={app.iconUri} alt="" width={32} height={32} style={{ borderRadius: 8 }} />
                  ) : (
                    <span
                      aria-hidden="true"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        display: "grid",
                        placeItems: "center",
                        background: "#eef0f3",
                        fontWeight: 600,
                      }}
                    >
                      {app.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span style={{ fontSize: 12, textAlign: "center", lineHeight: 1.25 }}>
                    {app.name}
                  </span>
                </button>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
