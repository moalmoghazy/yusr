/**
 * Tailwind utilities for the control-hub pages that the prototype shares with apps/admin (src/hub) and for
 * @yusr/ui: no preflight, so the prototype's own base styles stay as they are.
 */
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '../..');

export async function tailwindCss() {
  const input = [
    '@layer theme, base, utilities;',
    "@import 'tailwindcss/theme.css' layer(theme);",
    "@import 'tailwindcss/utilities.css' layer(utilities);",
    `@import '${join(repo, 'packages/theme/dist/tailwind.css')}';`,
    `@source '${join(root, 'src/hub')}';`,
    `@source '${join(repo, 'packages/ui/src')}';`,
    `@source '${join(repo, 'apps/admin/src/app/(hub)')}';`,
    `@source '${join(repo, 'apps/admin/src/components')}';`,
    // Tailwind's preflight, only inside the shared hub pages (the rest of the prototype keeps its own base).
    `@layer base {
      :where(.hub-page) *, :where(.hub-page) ::before, :where(.hub-page) ::after { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0; }
      :where(.hub-page) :is(button, input, select, textarea) { font: inherit; color: inherit; background-color: transparent; border-radius: 0; }
      :where(.hub-page) :is(h1, h2, h3, h4) { font-size: inherit; font-weight: inherit; }
      :where(.hub-page) :is(ol, ul) { list-style: none; }
      :where(.hub-page) a { color: inherit; text-decoration: inherit; }
      :where(.hub-page) :is(img, svg, video) { display: block; vertical-align: middle; }
      :where(.hub-page) :is(img, video) { max-width: 100%; height: auto; }
      :where(.hub-page) button { cursor: pointer; }
    }`,
  ].join('\n');
  const compiler = await compile(input, { base: root, onDependency: () => {} });
  const scanner = new Scanner({ sources: compiler.sources.map((source) => ({ base: source.base, pattern: source.pattern, negated: source.negated })) });
  return compiler.build(scanner.scan());
}
