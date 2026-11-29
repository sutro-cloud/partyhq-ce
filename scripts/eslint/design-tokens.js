// The mechanical half of docs/design-guidelines.md, as one lint rule over the string literals in the web apps.
// Each check names the class or colour it refuses, the files allowed to use it, and what to use instead.
import path from 'node:path';

/** @typedef {{ id: string, test: (token: string, whole: string) => boolean, allow?: RegExp[], message: string }} ClassCheck */

const PALETTE =
  /^(bg|text|border|ring|outline|fill|stroke|from|via|to|shadow|accent|divide|decoration)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(\/\d+)?$/;
const PHYSICAL = /^(m[lr]|p[lr]|left|right|rounded-[lr]|rounded-[tb][lr]|border-[lr]|scroll-[mp][lr])-|^(text|float)-(left|right)$/;
const Z_ALLOWED = new Set(['z-10', 'z-20', 'z-30', 'z-40', 'z-50', 'z-[60]']);

/** @type {ClassCheck[]} */
const CLASS_CHECKS = [
  {
    id: 'palette',
    test: (base) => PALETTE.test(base),
    message:
      "'{{token}}' is Tailwind's palette scale. Use the theme's named colours (bg-paper, text-ink-soft, bg-leaf); see docs/design-system.md, \"Colour\".",
  },
  {
    id: 'physical',
    test: (base, whole) => PHYSICAL.test(base) && !(base === 'left-1/2' && whole.includes('-translate-x-1/2')),
    message:
      "'{{token}}' is a physical direction, which breaks right-to-left languages. Use the logical class (ms-, me-, ps-, pe-, start-, end-, text-start, rounded-s-).",
  },
  {
    id: 'z-index',
    test: (base) => /^z-(\d+|\[.+\]|auto)$/.test(base) && !Z_ALLOWED.has(base),
    message: '\'{{token}}\' is off the z-index scale (-z-10, z-10 to z-50, z-[60]); see docs/design-system.md, "Layers".',
  },
  {
    id: 'font-size',
    test: (base) => /^text-\[[\d.]+(rem|px)\]$/.test(base),
    message: '\'{{token}}\' is a one-off font size. Use a Tailwind size step on phones, or vmin on the TV; see docs/design-system.md, "Typography".',
  },
  {
    id: 'panel-radius',
    test: (base) => /^rounded-\[1\.(75|5)rem\]$/.test(base),
    allow: [/^apps\/web\/src\/ui\//],
    message: "'{{token}}' copies Panel's corner. Use <Panel> from apps/web/src/ui/Panel.tsx.",
  },
  {
    id: 'hard-shadow',
    test: (base) => /^shadow-\[0_\d+px_0_0_var\(--color-ink\)\]$/.test(base),
    allow: [/^apps\/web\/src\/ui\/(Button|PinPad)\.tsx$/],
    message: "'{{token}}' hand-writes a hard shadow. Use shadow-hard-sm, shadow-hard, or shadow-hard-lg.",
  },
  {
    id: 'soft-shadow',
    test: (base) => /^shadow-(sm|md|lg|xl|2xl)$/.test(base) || /^shadow-\[.*rgb/.test(base),
    allow: [/^apps\/web\/src\/stage\/PhotoDrift\.tsx$/, /^apps\/web\/src\/stage\/views\/Tour\.tsx$/],
    message: "'{{token}}' is a blurred shadow. The kit's look is the hard ink shadow: shadow-hard-sm, shadow-hard, or shadow-hard-lg.",
  },
  {
    id: 'outline-none',
    test: (base) => base === 'outline-none',
    message: "'outline-none' removes the keyboard focus ring. Keep the global :focus-visible outline.",
  },
];

const HEX = /#[0-9a-fA-F]{3,8}\b/;
const HEX_ALLOWED = [
  /^apps\/web\/src\/ui\/(looks\.ts|QrCode\.tsx)$/,
  /^apps\/web\/src\/lib\/color\.ts$/,
  /^apps\/web\/src\/stage\/scenes\//,
  /^apps\/web\/src\/stage\/useAutoScroll\.ts$/,
];

/** `md:hover:-ml-2` → `ml-2`. Classes behind rtl: or ltr: are direction-specific on purpose, so they are skipped. */
function baseClass(token) {
  const parts = token.split(':');
  if (parts.some((part) => part === 'rtl' || part === 'ltr')) return null;
  return (parts.at(-1) ?? '').replace(/^!/, '').replace(/^-/, '');
}

/** @type {import('eslint').Rule.RuleModule} */
const designTokens = {
  meta: {
    type: 'problem',
    docs: { description: 'Keep class names and colours on the design system (docs/design-guidelines.md).' },
    schema: [],
    messages: { off: '{{message}}' },
  },
  create(context) {
    const file = path.relative(context.cwd, context.filename).split(path.sep).join('/');
    const checks = CLASS_CHECKS.filter((check) => !check.allow?.some((allowed) => allowed.test(file)));
    const hexAllowed = HEX_ALLOWED.some((allowed) => allowed.test(file));

    const inspect = (node, text) => {
      if (!text) return;
      if (!hexAllowed) {
        const hex = HEX.exec(text);
        if (hex) {
          const message = `'${hex[0]}' is a raw colour. Use a theme token class, or a constant from apps/web/src/lib/color.ts; see docs/design-system.md, "Colour".`;
          context.report({ node, messageId: 'off', data: { message } });
        }
      }
      for (const token of text.split(/\s+/)) {
        const base = baseClass(token);
        if (!base) continue;
        const check = checks.find((candidate) => candidate.test(base, text));
        if (check) context.report({ node, messageId: 'off', data: { message: check.message.replace('{{token}}', token) } });
      }
    };

    return {
      Literal(node) {
        if (typeof node.value === 'string') inspect(node, node.value);
      },
      TemplateElement(node) {
        inspect(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};

export default { meta: { name: 'partyhq' }, rules: { 'design-tokens': designTokens } };
