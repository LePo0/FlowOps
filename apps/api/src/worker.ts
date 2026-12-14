import { httpServerHandler } from "cloudflare:node";
import { DurableObject } from "cloudflare:workers";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import {
  createEmulatorTokenVerifier,
  createFirebaseTokenVerifier,
} from "./auth/firebase-token-verifier.js";
import { createPrismaUserDirectory } from "./auth/prisma-user-directory.js";
import { env as config } from "./config/env.js";
import { loadServerConfig } from "./config/server-config.js";
import { createPrismaClient } from "./db/client.js";
import { createPrismaDemoSessionCleaner, DEMO_SESSION_MAX_IDLE_MS } from "./demo/cleanup.js";
import { DEMO_EXAMPLES } from "./demo/examples.js";
import { createGuardedFetch } from "./engine/network/guarded-fetch.js";
import { createWorkerResolve, workerTransport } from "./engine/network/worker-network.js";
import { isFirebaseAuthPath, proxyFirebaseAuth } from "./http/firebase-auth-proxy.js";
import { createPrismaRunRepository } from "./modules/runs/prisma-run.repository.js";
import { createPrismaWorkflowRepository } from "./modules/workflows/prisma-workflow.repository.js";

// Entrée Cloudflare Workers : la même application Express que index.ts, sans serveur à louer.
//
// Cloudflare sert lui-même les fichiers de l'éditeur et n'appelle le Worker que pour les chemins
// de `run_worker_first` (wrangler.jsonc). Le Worker ne fait que transmettre ; l'API tourne dans un Durable Object unique :
// - 30 s de calcul par requête, contre 10 ms pour un Worker de l'offre gratuite ;
// - un seul processus qui dure : les limites d'exécution en mémoire restent exactes, et les
//   connexions à la base servent à plusieurs requêtes.

interface WorkerEnv {
  API: DurableObjectNamespace<ApiServer>;
}

// Port fictif : clé de routage entre httpServerHandler et le serveur Express, rien n'écoute.
// Un par instance : Cloudflare peut recréer l'objet dans le même isolat, où l'ancien port reste pris.
let nextPort = 8080;

// Fenêtre des limites par minute (usage/run-limits.ts). Sans minuterie en attente, l'objet serait
// retiré de la mémoire après 10 s sans requête, et ses compteurs avec lui.
const KEEP_IN_MEMORY_MS = 60_000;

function startApi() {
  // Même refus qu'au démarrage sous Node : la configuration fautive est nommée dans les journaux
  const loaded = loadServerConfig(config);
  if (!loaded.ok) throw new Error(loaded.error);
  const { databaseUrl, firebaseProjectId, authEmulatorHost, networkPolicy } = loaded.config;

  const prisma = createPrismaClient(databaseUrl);
  const app = createApp({
    fetch: createGuardedFetch({
      policy: networkPolicy,
      resolve: createWorkerResolve(),
      transport: workerTransport,
    }),
    auth: {
      verifyToken:
        authEmulatorHost === undefined
          ? createFirebaseTokenVerifier(firebaseProjectId)
          : createEmulatorTokenVerifier(firebaseProjectId),
      users: createPrismaUserDirectory(prisma, { demoExamples: DEMO_EXAMPLES }),
      demoSessionsEnabled: config.DEMO_SESSIONS_ENABLED,
    },
    workflows: createPrismaWorkflowRepository(prisma),
    runs: createPrismaRunRepository(prisma),
  });
  const port = nextPort++;
  createServer(app).listen(port);

  return {
    handler: httpServerHandler({ port }),
    deleteInactiveDemoSessions: createPrismaDemoSessionCleaner(prisma),
  };
}

export class ApiServer extends DurableObject<WorkerEnv> {
  private readonly api = startApi();
  private keepInMemory: ReturnType<typeof setTimeout> | undefined;

  override async fetch(request: Request): Promise<Response> {
    clearTimeout(this.keepInMemory);
    this.keepInMemory = setTimeout(() => {}, KEEP_IN_MEMORY_MS);
    return this.api.handler.fetch!(
      request as Parameters<NonNullable<typeof this.api.handler.fetch>>[0],
      this.env,
      this.ctx as unknown as ExecutionContext,
    );
  }

  async cleanUpDemoSessions(): Promise<void> {
    const count = await this.api.deleteInactiveDemoSessions(
      new Date(Date.now() - DEMO_SESSION_MAX_IDLE_MS),
    );
    if (count > 0) console.info(`Sessions de démo inactives supprimées : ${count}`);
  }
}

// Instance unique, créée en Europe de l'Ouest : au plus près de la base Neon
const apiServer = (env: WorkerEnv) => env.API.getByName("api", { locationHint: "weur" });

export default {
  async fetch(request, env) {
    if (isFirebaseAuthPath(new URL(request.url).pathname)) {
      return proxyFirebaseAuth(request, config.FIREBASE_PROJECT_ID ?? "");
    }
    const headers = new Headers(request.headers);
    // Adresse du visiteur vue par Cloudflare : remplace ce que le client aurait inventé
    headers.set("X-Forwarded-For", request.headers.get("CF-Connecting-IP") ?? "");
    return apiServer(env).fetch(new Request(request, { headers }));
  },

  async scheduled(_controller, env) {
    await apiServer(env).cleanUpDemoSessions();
  },
} satisfies ExportedHandler<WorkerEnv>;
