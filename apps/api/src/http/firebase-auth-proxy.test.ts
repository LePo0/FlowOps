import { describe, expect, it, vi } from "vitest";
import { isFirebaseAuthPath, proxyFirebaseAuth } from "./firebase-auth-proxy.js";

describe("pages de connexion Firebase", () => {
  it.each([
    ["/__/auth/handler", true],
    ["/__/firebase/init.json", true],
    ["/__/autre", false],
    ["/api/workflows", false],
  ])("%s relayé : %s", (pathname, expected) => {
    expect(isFirebaseAuthPath(pathname)).toBe(expected);
  });

  it.each(["/__/auth/handler?state=a%20b", "//evil.test/__/auth/handler"])(
    "ne contacte que le projet Firebase (%s)",
    async (path) => {
      const fetchMock = vi.fn<typeof fetch>(async () => new Response("ok"));
      await proxyFirebaseAuth(new Request(`https://site.test${path}`), "projet", fetchMock);
      const sent = fetchMock.mock.calls[0]![0] as Request;
      expect(new URL(sent.url).origin).toBe("https://projet.firebaseapp.com");
      expect(sent.url.endsWith(path)).toBe(true);
      expect(fetchMock.mock.calls[0]![1]).toEqual({ redirect: "manual" });
    },
  );
});
