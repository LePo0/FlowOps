import { describe, expect, it, vi } from "vitest";
import { createGuardedFetch, TargetDeniedError } from "./guarded-fetch.js";
import { createNetworkPolicy } from "./policy.js";
import { createWorkerResolve } from "./worker-network.js";

const dnsError = (code: string) => Object.assign(new Error(code), { code });

describe("createWorkerResolve", () => {
  it("réunit les adresses IPv4 et IPv6", async () => {
    const resolve = createWorkerResolve([async () => ["93.184.216.34"], async () => ["2606::1"]]);
    expect(await resolve("exemple.fr")).toEqual(["93.184.216.34", "2606::1"]);
  });

  it("accepte un nom qui n'a qu'un type d'adresse", async () => {
    const resolve = createWorkerResolve([
      async () => ["93.184.216.34"],
      () => Promise.reject(dnsError("ENODATA")),
    ]);
    expect(await resolve("exemple.fr")).toEqual(["93.184.216.34"]);
  });

  it("rend une liste vide pour un nom inconnu", async () => {
    const resolve = createWorkerResolve([() => Promise.reject(dnsError("ENOTFOUND"))]);
    expect(await resolve("inconnu.fr")).toEqual([]);
  });

  it("signale une panne du service DNS", async () => {
    const resolve = createWorkerResolve([() => Promise.reject(dnsError("ESERVFAIL"))]);
    await expect(resolve("exemple.fr")).rejects.toMatchObject({ code: "EAI_AGAIN" });
  });

  it("réutilise une réponse pendant une minute", async () => {
    let time = 0;
    const query = vi.fn(async () => ["93.184.216.34"]);
    const resolve = createWorkerResolve([query], () => time);
    await resolve("exemple.fr");
    time = 59_999;
    await resolve("exemple.fr");
    expect(query).toHaveBeenCalledTimes(1);
    time = 60_000;
    await resolve("exemple.fr");
    expect(query).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["localhost", "C2"],
    ["api.localhost", "C2"],
    ["interne.test", "C8"],
  ])("la garde refuse %s sans rien envoyer (%s)", async (hostname) => {
    const transport = vi.fn();
    const guarded = createGuardedFetch({
      policy: createNetworkPolicy(),
      resolve: createWorkerResolve([async () => ["10.0.0.1"]]),
      transport,
    });
    await expect(guarded(`http://${hostname}/`)).rejects.toBeInstanceOf(TargetDeniedError);
    expect(transport).not.toHaveBeenCalled();
  });
});
