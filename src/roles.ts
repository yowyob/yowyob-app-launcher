/**
 * QUELS SERVICES LE COMPTE CONNECTÉ PEUT-IL VRAIMENT OUVRIR.
 *
 * <p>Un jeton du noyau porte des permissions (« inventory:read », « manufacturing:write »), pas des
 * codes de service (« INVENTORY », « MANUFACTURING »). Le lanceur, lui, raisonne en services : il
 * lui faut donc la correspondance, et elle doit être écrite UNE fois.</p>
 *
 * <p>Elle vivait dans le portail, et chaque front qui aurait voulu ranger ses tuiles l'aurait
 * recopiée — exactement ce que ce paquet existe pour éviter. Elle est donc ici.</p>
 *
 * <p>Ce n'est pas un contrôle d'accès : un front ne décide rien de ce qu'il a le droit de faire.
 * C'est un classement d'affichage. Le refus, s'il doit venir, vient du noyau.</p>
 */

/**
 * Les préfixes de permission qui font reconnaître un service.
 *
 * <p>Plusieurs préfixes par service, parce qu'une application en recouvre plusieurs : ouvrir la
 * fabrication suppose de toucher au stock, aux articles et aux ressources. Un service absent de
 * cette table retombe sur son propre nom en minuscules, ce qui couvre le cas courant.</p>
 */
export const PERMISSION_PREFIXES: Record<string, string[]> = {
  COMMERCIAL: ["commercial:", "sales:", "crm:"],
  SALES: ["sales:", "commercial:"],
  INVENTORY: ["inventory:"],
  PRODUCT: ["product:"],
  HRM: ["hrm:", "hr:"],
  PAYROLL: ["payroll:"],
  ACCOUNTING: ["accounting:"],
  BILLING: ["billing:"],
  CASHIER: ["cashier:"],
  BANKING: ["treasury:", "banking:"],
  RESOURCE: ["resource:"],
  ORGANIZATION: ["organization:"],
  KYC: ["kyc:"],
  PAYMENT: ["payment:"],
  STORE_FRONT: ["store_front:", "store-front:", "inventory:", "product:"],
  MANUFACTURING: ["manufacturing:", "production:", "inventory:", "product:", "resource:"],
};

/** Les préfixes d'un service, ou son nom en minuscules s'il n'est pas décrit. */
export function prefixesOf(serviceCode: string): string[] {
  return PERMISSION_PREFIXES[serviceCode.toUpperCase()] ?? [`${serviceCode.toLowerCase()}:`];
}

/**
 * Tient-on un rôle sur ce service ?
 *
 * <p>Le propriétaire et le gérant passent partout : leur rôle n'énumère pas les services, il les
 * couvre. Sans cette règle, une propriétaire ne verrait en tête que les applications dont elle
 * détient par hasard une permission nommée.</p>
 *
 * <p>Une permission peut être limitée à une organisation (« …#ORGANIZATION:<id> »). Quand on sait
 * dans laquelle on travaille, une permission limitée à une AUTRE ne compte pas : elle mettrait en
 * tête une application qui refuse l'entrée ici.</p>
 */
export function hasRoleOnService(
  serviceCode: string,
  permissions: string[],
  organizationId?: string,
): boolean {
  const prefixes = prefixesOf(serviceCode);
  return permissions.some((permission) => {
    // Une permission sans portée est globale ; la découpe rend donc une seule part, et le second
    // élément est absent. Le typage strict de ce paquet l'exige explicitement.
    const parts = permission.split("#", 2);
    const base = parts[0] ?? "";
    const scope = parts[1];
    const bonneOrganisation = !organizationId || !scope || scope === `ORGANIZATION:${organizationId}`;
    const couvreTout = /(^|:)owner$|ROLE_.*(OWNER|MANAGER)/i.test(base);
    return (
      bonneOrganisation &&
      (couvreTout || prefixes.some((prefixe) => base.toLowerCase().startsWith(prefixe)))
    );
  });
}

/**
 * Les services, parmi ceux proposés, sur lesquels le compte tient un rôle.
 *
 * <p>À passer en {@code roleServiceCodes} au lanceur. On lui donne la liste des services à
 * examiner — ceux que les applications publiées exigent — plutôt que de parcourir toute la table :
 * un service qu'aucune application ne demande n'a pas à peser dans le classement.</p>
 */
export function servicesWithRole(
  serviceCodes: Iterable<string>,
  permissions: string[],
  organizationId?: string,
): string[] {
  const out: string[] = [];
  for (const code of new Set(serviceCodes)) {
    if (hasRoleOnService(code, permissions, organizationId)) {
      out.push(code);
    }
  }
  return out;
}
