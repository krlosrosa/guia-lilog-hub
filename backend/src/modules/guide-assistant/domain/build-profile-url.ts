export function buildProfileUrl(input: {
  slug: string;
  hostname: string | null;
  publicBaseDomain: string;
}): string {
  const host = input.hostname?.trim() || `${input.slug}.${input.publicBaseDomain}`;
  return `https://${host}`;
}
