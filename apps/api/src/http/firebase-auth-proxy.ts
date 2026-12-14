// Pages de connexion de Firebase (/__/auth/handler, /__/auth/iframe…), relayées sous le domaine du
// site : `authDomain` est ce domaine, et la connexion reste sur la même origine que l'éditeur.
// Méthode « reverse proxy » de la documentation Firebase (signInWithRedirect, option 3).

export const isFirebaseAuthPath = (pathname: string) =>
  pathname.startsWith("/__/auth/") || pathname.startsWith("/__/firebase/");

export function proxyFirebaseAuth(
  request: Request,
  projectId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  // L'hôte est fixe : seuls le chemin et les paramètres viennent du visiteur
  const target = new URL(`https://${projectId}.firebaseapp.com`);
  const { pathname, search } = new URL(request.url);
  target.pathname = pathname;
  target.search = search;
  return fetchImpl(new Request(target, request), { redirect: "manual" });
}
