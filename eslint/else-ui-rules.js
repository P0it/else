/**
 * else/ui governance ESLint plugin.
 * Rule `no-raw-visual-values`: feature/pattern/layout code must use semantic tokens
 * (Tailwind utilities generated from src/design/tokens.ts) instead of raw visual values.
 *
 * Checked: className / class attributes, cn()/clsx()/cva()/twMerge() arguments, and JSX `style` objects.
 * Not checked: ordinary strings (labels, titles) — hex text there is content, not styling.
 */

const PALETTE =
   'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white';

// Utilities whose arbitrary value is a visual (color/type/radius/shadow) decision.
const VISUAL_ARBITRARY = new RegExp(
   String.raw`(?:^|[\s:!])(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|shadow|inset-shadow|drop-shadow|rounded(?:-[a-z]+)?|font|leading|tracking|outline|fill|stroke|from|via|to|decoration|caret|accent|placeholder|divide)-\[(?!var\(--)[^\]]+\]`,
   'g'
);
// Arbitrary CSS properties: [color:red], [font-size:13px]
const ARBITRARY_PROPERTY = /(?:^|[\s:!])\[(?:color|background(?:-color)?|border-color|box-shadow|font-size|border-radius|fill|stroke)\s*:(?!\s*var\(--)[^\]]+\]/g;
const RAW_PALETTE = new RegExp(String.raw`(?:^|[\s:!])(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow)-(?:${PALETTE})(?:-\d{2,3})?(?:\/\d+)?(?=$|\s)`, 'g');
const RAW_COLOR_FN = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\(/;
const HEX = /#[0-9a-fA-F]{3,8}\b/;

const CLASS_FNS = new Set(['cn', 'clsx', 'cva', 'twMerge', 'cx', 'classNames']);
const STYLE_KEYS = new Set([
   'color',
   'background',
   'backgroundColor',
   'borderColor',
   'borderTopColor',
   'borderBottomColor',
   'outlineColor',
   'boxShadow',
   'textShadow',
   'fontSize',
   'lineHeight',
   'borderRadius',
   'fill',
   'stroke',
   'caretColor',
]);
const TOKEN_REF = /^var\(--[\w-]+\)$/;

function classProblems(text) {
   const found = [];
   for (const re of [VISUAL_ARBITRARY, ARBITRARY_PROPERTY, RAW_PALETTE]) {
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) found.push(m[0].trim());
   }
   if (!found.length && (HEX.test(text) || RAW_COLOR_FN.test(text))) found.push('raw color');
   return found;
}

/** Collect string literal / template quasi nodes reachable from an expression. */
function collectStrings(node, out) {
   if (!node) return;
   switch (node.type) {
      case 'Literal':
         if (typeof node.value === 'string') out.push({ node, text: node.value });
         break;
      case 'TemplateLiteral':
         for (const q of node.quasis) out.push({ node: q, text: q.value.cooked ?? q.value.raw });
         for (const e of node.expressions) collectStrings(e, out);
         break;
      case 'JSXExpressionContainer':
         collectStrings(node.expression, out);
         break;
      case 'LogicalExpression':
      case 'BinaryExpression':
         collectStrings(node.left, out);
         collectStrings(node.right, out);
         break;
      case 'ConditionalExpression':
         collectStrings(node.consequent, out);
         collectStrings(node.alternate, out);
         break;
      case 'ArrayExpression':
         for (const el of node.elements) collectStrings(el, out);
         break;
      case 'ObjectExpression':
         for (const p of node.properties) {
            if (p.type !== 'Property') continue;
            // cva variants: values are class strings; clsx objects: keys are class strings
            collectStrings(p.value, out);
            if (p.key.type === 'Literal') collectStrings(p.key, out);
         }
         break;
      case 'CallExpression':
         if (node.callee.type === 'Identifier' && CLASS_FNS.has(node.callee.name)) {
            for (const a of node.arguments) collectStrings(a, out);
         }
         break;
      default:
         break;
   }
}

function isTokenRef(valueNode) {
   if (valueNode.type === 'Literal') return typeof valueNode.value === 'string' && TOKEN_REF.test(valueNode.value.trim());
   if (valueNode.type === 'TemplateLiteral') {
      const head = valueNode.quasis[0]?.value.cooked ?? '';
      const tail = valueNode.quasis[valueNode.quasis.length - 1]?.value.cooked ?? '';
      return head.startsWith('var(--') && tail.endsWith(')');
   }
   return false;
}

const noRawVisualValues = {
   meta: {
      type: 'problem',
      docs: { description: 'Disallow raw colors, arbitrary visual Tailwind values and inline visual styles outside the design system' },
      schema: [],
      messages: {
         klass: 'else/ui: "{{found}}" is a raw visual value. Use a semantic token utility (see src/design/tokens.ts / typography.css).',
         style: 'else/ui: inline style "{{key}}" must reference a token via var(--token), not a raw value.',
      },
   },
   create(context) {
      const reportStrings = (strings) => {
         for (const { node, text } of strings) {
            for (const found of classProblems(text)) context.report({ node, messageId: 'klass', data: { found } });
         }
      };
      return {
         JSXAttribute(node) {
            const name = node.name && node.name.name;
            if ((name === 'className' || name === 'class') && node.value) {
               const out = [];
               collectStrings(node.value, out);
               reportStrings(out);
            }
            if (name === 'style' && node.value && node.value.type === 'JSXExpressionContainer') {
               const obj = node.value.expression;
               if (obj.type !== 'ObjectExpression') return;
               for (const p of obj.properties) {
                  if (p.type !== 'Property') continue;
                  const key = p.key.type === 'Identifier' ? p.key.name : p.key.value;
                  if (!STYLE_KEYS.has(key)) continue;
                  if (!isTokenRef(p.value)) context.report({ node: p, messageId: 'style', data: { key } });
               }
            }
         },
         CallExpression(node) {
            // cn()/cva() outside JSX attributes (e.g. variant maps)
            if (node.callee.type !== 'Identifier' || !CLASS_FNS.has(node.callee.name)) return;
            const parent = node.parent;
            if (parent && (parent.type === 'JSXExpressionContainer' || parent.type === 'CallExpression')) return; // handled via attribute / outer call
            const out = [];
            for (const a of node.arguments) collectStrings(a, out);
            reportStrings(out);
         },
      };
   },
};

export default {
   meta: { name: 'else-ui' },
   rules: { 'no-raw-visual-values': noRawVisualValues },
};
