// Salida por terminal. Sin dependencias: colores ANSI solo si la salida es una terminal.
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, text) => (tty ? `\x1b[${code}m${text}\x1b[0m` : text);
const roleColor = { idea: 35, clarifier: 34, designer: 36, implementer: 33, validator: 32, host: 90, human: 37 };

export const clip = (value, length = 160) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
};

export const say = (text = '') => console.log(text);
export const warn = (text) => console.log(paint(33, `⚠ ${text}`));
export const fail = (text) => console.error(paint(31, `✕ ${text}`));

export function step(role, text, level = 'info') {
  const label = paint(roleColor[role] ?? 37, role.padEnd(11));
  console.log(`  ${label} ${level === 'warn' ? paint(33, text) : text}`);
}

export function printDocument(title, markdown) {
  const rule = paint(90, '─'.repeat(Math.min(process.stdout.columns ?? 80, 100)));
  console.log(`\n${rule}\n${paint(1, title)}\n${rule}\n${markdown.trim()}\n${rule}`);
}
