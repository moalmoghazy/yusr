/** The first letter of an association's own name, past «جمعية» / «مؤسسة» ("Association …"). */
export function partnerInitial(name: string): string {
  const words = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/);
  const own = words.find((word, index) => index > 0 || !/^(جمعية|مؤسسة|association|foundation)$/i.test(word)) ?? words[0] ?? '';
  return Array.from(own.replace(/^ال/, ''))[0] ?? '';
}
