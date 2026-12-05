/** "Star Market" → "Star Market's", "Shaw's" → "Shaw's". */
export function possessive(name: string): string {
  return name.endsWith("'s") ? name : `${name}'s`;
}
