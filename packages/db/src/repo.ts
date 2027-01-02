/** "https://GitHub.com/a/B.git/tree/x" and "github.com/a/b" are both "github.com/a/b". Null if it names no repo. */
export function repoKey(url: string | null) {
  if (!url) return null;
  const [host, ...path] = url.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[?#]/)[0]!.split("/");
  let parts = path.filter(Boolean);
  // A branch or file path still names the same repository. GitLab nests groups, so its whole path counts.
  if (host === "github.com" || host === "codeberg.org") parts = parts.slice(0, 2);
  if (!host || parts.length < 2) return null;
  parts[parts.length - 1] = parts.at(-1)!.replace(/\.git$/, "");
  return [host, ...parts].join("/");
}

/** The pull request, folder or file of a GitHub repository that a link points at. "" for the repository as a whole. */
function repoPart(url: string) {
  const [host, , , kind, ref, ...path] = url.trim().replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "").split(/[?#]/)[0]!.split("/").filter(Boolean);
  if (host?.toLowerCase() !== "github.com") return "";
  if (kind === "pull" && ref) return `pull/${ref}`;
  // Without a path after it, `ref` is only a branch or commit of the whole repository.
  return (kind === "tree" || kind === "blob") && path.length ? path.join("/") : "";
}

/**
 * For each of one person's ships, a key that is the same for ships of one project in one program,
 * and the part of the repository that sets it apart. A project is a repository, except where one
 * repository holds several: in someone else's, each pull request, folder or file is its own. In the
 * person's own, folders and files are only once they shipped two different ones, and pull requests
 * are updates to the same project.
 */
export function projectKeys(ships: { shipId: string; programSlug: string; codeUrl: string | null }[], handles: string[]) {
  const own = new Set(handles.map((h) => h.toLowerCase()));
  const read = ships.map((ship) => {
    const repo = repoKey(ship.codeUrl);
    return {
      base: `${ship.programSlug}|${repo ?? ship.shipId}`,
      part: repo ? repoPart(ship.codeUrl!) : "",
      mine: !!repo && own.has(repo.split("/")[1]!),
    };
  });
  const folders = new Map<string, Set<string>>();
  for (const { base, part } of read) {
    if (part && !part.startsWith("pull/")) folders.set(base, (folders.get(base) ?? new Set()).add(part));
  }
  return read.map(({ base, part, mine }) => {
    const apart = !!part && (!mine || (!part.startsWith("pull/") && folders.get(base)!.size > 1));
    return apart ? { key: `${base}|${part}`, part } : { key: base, part: "" };
  });
}
