import { resolve4, resolve6 } from "node:dns/promises";
import type { Resolve, Transport } from "./guarded-fetch.js";

// Réseau du nœud HTTP sur Cloudflare Workers (équivalent de lookup et de transport.ts sous Node)

// Durée de réutilisation d'une résolution : chaque question DNS compte dans les 50 sous-requêtes
// d'une requête (offre gratuite), et un workflow appelle souvent plusieurs fois le même service
const DNS_CACHE_MS = 60_000;
const DNS_CACHE_MAX_ENTRIES = 500;

const LOCALHOST = /^(.+\.)?localhost\.?$/i;
// Réponses DNS valides : le nom n'existe pas, ou n'a pas d'adresse de ce type
const NO_ADDRESS_CODES = new Set(["ENOTFOUND", "ENODATA"]);

const hasNoAddress = (error: unknown) =>
  error instanceof Error && "code" in error && NO_ADDRESS_CODES.has(String(error.code));

type Query = (hostname: string) => Promise<string[]>;

/** Adresses IPv4 et IPv6 d'un nom, par DNS sur HTTPS (node:dns de Workers). */
export function createWorkerResolve(
  queries: Query[] = [resolve4, resolve6],
  now = () => Date.now(),
): Resolve {
  const cache = new Map<string, { addresses: string[]; expiresAt: number }>();

  return async (hostname) => {
    // Pas de fichier hosts sur Workers : même réponse que sous Node, que la politique refuse
    if (LOCALHOST.test(hostname)) return ["127.0.0.1"];

    const cached = cache.get(hostname);
    if (cached && cached.expiresAt > now()) return cached.addresses;

    const answers = await Promise.allSettled(queries.map((query) => query(hostname)));
    const addresses = answers.flatMap((answer) =>
      answer.status === "fulfilled" ? answer.value : [],
    );
    if (addresses.length === 0) {
      // Service DNS en panne : à distinguer d'un nom qui n'existe pas (liste vide)
      const failure = answers.find(
        (answer) => answer.status === "rejected" && !hasNoAddress(answer.reason),
      );
      if (failure?.status === "rejected") {
        throw Object.assign(new Error(`EAI_AGAIN ${hostname}`, { cause: failure.reason }), {
          code: "EAI_AGAIN",
        });
      }
      return [];
    }
    if (cache.size >= DNS_CACHE_MAX_ENTRIES) cache.clear();
    cache.set(hostname, { addresses, expiresAt: now() + DNS_CACHE_MS });
    return addresses;
  };
}

/**
 * Envoi par le fetch de Workers. Il ne permet pas d'imposer l'adresse vérifiée : il refait sa
 * propre résolution. C'est acceptable ici seulement, car un Worker n'a ni réseau privé, ni boucle
 * locale, ni serveur de métadonnées à atteindre (docs/security/http-node.md).
 */
export const workerTransport: Transport = (url, init) =>
  fetch(url, { ...init, redirect: "manual", cache: "no-store" });
