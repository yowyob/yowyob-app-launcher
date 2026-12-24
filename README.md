# @yowyob/app-launcher

Le bouton en grille de points qui liste les applications Yowyob et y mène **sans reconnexion**.

Avant, chaque front portait sa propre liste codée en dur — `AppLauncher.tsx` recopié de Stockman
dans Fabric, `services.ts` dans KSM, `products.ts` sur le site. Ajouter une application demandait
une pull request dans chacun. Ici la liste vient du noyau : ce qu'un administrateur valide (nom,
icône, adresse de présentation, adresse d'entrée) apparaît partout au prochain chargement.

## Installation

Le paquet n'est pas publié sur un registre public : il s'installe depuis son dépôt, à une version
figée par étiquette.

Membre de l'organisation `yowyob` (accès en lecture par défaut), votre clé SSH GitHub suffit :

```bash
npm install git+ssh://git@github.com/yowyob/yowyob-app-launcher.git#v0.1.0
```

Front hébergé hors de l'organisation, ou intégration continue : demandez une clé de déploiement en
lecture sur ce dépôt plutôt qu'un jeton personnel, qui donnerait accès à tout le reste.

Épinglez toujours l'étiquette. Sans elle, `npm install` suit `main` et une évolution du paquet
arrive sans que vous l'ayez décidé.

## Usage

```tsx
import { AppLauncher } from "@yowyob/app-launcher";

<AppLauncher
  kernelBaseUrl={process.env.NEXT_PUBLIC_KERNEL_URL!}
  currentContext={() => ({
    organizationId: session.organizationId,
    agencyId: session.agencyId,
  })}
  grantedServiceCodes={session.services}
/>;
```

`currentContext` est une **fonction**, et c'est volontaire : elle est appelée au clic. Entre
l'ouverture du menu et le clic, la personne a pu changer d'organisation, et une adresse calculée au
rendu l'enverrait dans l'ancienne.

`grantedServiceCodes` grise les applications que l'organisation courante n'a pas souscrites ; leur
tuile mène alors à leur page de présentation, qui dit ce qu'il faut souscrire. Omettez-le et rien
n'est grisé.

## Environnement

L'environnement se déduit de l'adresse de la page : `localhost`, `127.`, un domaine qui commence par
`dev.` ou dont le premier label finit par `-dev`. En développement, l'adresse validée devient sa
variante `-dev` (`fabric.yowyob.com` → `fabric-dev.yowyob.com`), sans quoi un front de développement
enverrait les gens en production. Une application qui ne suit pas cette convention se déclare :

```tsx
developmentOverrides={{ "ksm-front": "https://ksm-dev.yowyob.com" }}
```

## Sans React

```ts
import { fetchLauncherEntries, resolveOrigin, buildLaunchUrl, detectEnvironment } from "@yowyob/app-launcher";

const entries = await fetchLauncherEntries({ kernelBaseUrl });
const env = detectEnvironment(location.hostname);
const href = buildLaunchUrl(resolveOrigin(entries[0], env), entries[0], { organizationId });
```

## Ce que le noyau publie

`GET /api/public/application-launcher` rend les applications actives dont l'adresse d'entrée est
validée : `clientId`, `name`, `launchUrl`, `landingPageUrl`, `iconUri`, `accessServiceCodes`, `sso`.
Rien n'y entre sans validation explicite d'un administrateur.

`sso` dit si le passage par jeton est possible, c'est-à-dire si l'application a une adresse de
retour validée. Sinon la tuile ouvre son adresse telle quelle, et la personne s'y connecte.

## Côté développeur d'application

Sur DevStarter, déclarez l'adresse d'entrée, l'icône et la page de présentation ; un administrateur
valide les trois ensemble. Tant que l'adresse d'entrée n'est pas validée, l'application ne figure
pas dans le lanceur : une tuile sans adresse ne mènerait nulle part.

## Chaîne de recopie

Mère `Savhel/yowyob-app-launcher` → miroir `yowyob/yowyob-app-launcher`, par un cron toutes les cinq
minutes sur le serveur de développement (`~/recopie-app-launcher`). En avance simple uniquement :
si le miroir a divergé, la recopie s'arrête et le journalise plutôt que de forcer.

Le workflow `mirror-to-yowyob.yml` fait la même chose et reste en place, mais ne démarre pas tant
que la facturation GitHub Actions du compte est bloquée.
