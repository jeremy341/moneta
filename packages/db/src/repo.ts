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
