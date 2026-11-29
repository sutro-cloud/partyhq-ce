/**
 * Fails when the app has text a person reads that is not in the translation catalogs (src/i18n/messages): words
 * written straight into JSX, user-facing attributes such as aria-label or placeholder, and the title or body of a
 * dialog. Text that is not language (a brand, an emoji, a code) can stay with an `i18n-ignore` comment on its line or
 * the line above. Run: node scripts/check-labels.ts
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '../src');
const SKIP = [path.join(ROOT, 'i18n', 'messages')];
const ATTRIBUTES = new Set([
  'aria-label',
  'aria-description',
  'title',
  'placeholder',
  'alt',
  'label',
  'hint',
  'confirm',
  'body',
  'caption',
  'description',
  'emptyText',
  'helper',
]);
const PROPERTIES = new Set(['title', 'body', 'confirm', 'label', 'hint', 'caption', 'placeholder', 'description', 'message', 'helper']);
const WORDS = /\p{L}{2,}/u;

function files(dir: string): string[] {
  if (SKIP.some((skip) => dir.startsWith(skip))) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

type Finding = { file: string; line: number; text: string };
const findings: Finding[] = [];

for (const file of files(ROOT)) {
  const source = readFileSync(file, 'utf8');
  const lines = source.split('\n');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const ignored = (line: number) => /i18n-ignore/.test(lines[line] ?? '') || /i18n-ignore/.test(lines[line - 1] ?? '');
  const report = (node: ts.Node, text: string) => {
    const line = tree.getLineAndCharacterOfPosition(node.getStart()).line;
    if (WORDS.test(text) && !ignored(line))
      findings.push({ file: path.relative(path.resolve(ROOT, '..'), file), line: line + 1, text: text.trim().slice(0, 80) });
  };
  const literal = (node: ts.Node | undefined): string | null =>
    node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      ? node.text
      : node && ts.isTemplateExpression(node)
        ? node.head.text + node.templateSpans.map((s) => s.literal.text).join(' ')
        : null;
  /** The text an expression can show: itself, or either branch of a ternary, `&&`, `||`, or `??`. */
  const shown = (node: ts.Expression | undefined): string[] => {
    if (!node) return [];
    if (ts.isParenthesizedExpression(node)) return shown(node.expression);
    if (ts.isConditionalExpression(node)) return [...shown(node.whenTrue), ...shown(node.whenFalse)];
    if (
      ts.isBinaryExpression(node) &&
      [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)
    ) {
      return [...(node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? [] : shown(node.left)), ...shown(node.right)];
    }
    const text = literal(node);
    return text === null ? [] : [text];
  };

  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) report(node, node.text);
    else if (ts.isJsxExpression(node) && node.parent && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      for (const text of shown(node.expression)) report(node, text);
    } else if (ts.isJsxAttribute(node) && ATTRIBUTES.has(node.name.getText())) {
      const value = node.initializer;
      const texts = value && ts.isStringLiteral(value) ? [value.text] : value && ts.isJsxExpression(value) ? shown(value.expression) : [];
      for (const text of texts) report(node, text);
    } else if (ts.isPropertyAssignment(node) && PROPERTIES.has(node.name.getText())) {
      for (const text of shown(node.initializer)) report(node, text);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
}

if (findings.length) {
  for (const { file, line, text } of findings) console.log(`${file}:${line}  ${text}`);
  console.log(
    `\n${findings.length} piece(s) of text outside the catalogs. Move them to src/i18n/messages (see docs/i18n.md), or mark text that is not language with i18n-ignore.`,
  );
  process.exit(1);
}
console.log('Every label is in the catalogs.');
