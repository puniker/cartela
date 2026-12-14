// Lo que decide una persona: aprobar, rechazar o responder. Una sola lectura de la terminal para todo.
import { createInterface } from 'node:readline/promises';

let terminal;
const reader = () => (terminal ??= createInterface({ input: process.stdin, output: process.stdout }));

export const interactive = () => Boolean(process.stdin.isTTY);
export function closeTerminal() { terminal?.close(); terminal = undefined; }

function needTerminal(what) {
  if (!interactive()) throw new Error(`Hace falta una persona para ${what}. Ejecuta el comando en una terminal o usa --yes`);
}

export async function askLine(question) {
  return (await reader().question(question)).trim();
}

/** Sí o no. Con `yes`, sí sin preguntar. */
export async function confirm(question, { yes = false } = {}) {
  if (yes) return true;
  needTerminal('confirmar');
  return /^s/i.test(await askLine(`${question} [s/N] `));
}

/**
 * Revisión de un documento: aprobar, pedir cambios (con el texto) o parar.
 * Con `yes`, aprueba sin preguntar.
 */
export async function review(question, { yes = false } = {}) {
  if (yes) return { action: 'approve' };
  needTerminal('revisar');
  for (;;) {
    const answer = await askLine(`${question}\n  [a] aprobar · [c] pedir cambios · [p] parar aquí > `);
    if (/^a/i.test(answer)) return { action: 'approve' };
    if (/^p/i.test(answer)) return { action: 'stop' };
    if (/^c/i.test(answer)) {
      const feedback = await askLine('  ¿Qué hay que cambiar? > ');
      if (feedback) return { action: 'changes', feedback };
    }
  }
}

/**
 * Las preguntas del clarifier. `answers` (de --answers) responde por id; lo que falte se pregunta.
 * En cada pregunta: Intro acepta la recomendación, un número elige una opción y cualquier otro texto es la respuesta.
 */
export async function answerQuestions(questions, { answers = {}, yes = false } = {}) {
  const result = [];
  for (const [index, question] of questions.entries()) {
    if (Object.hasOwn(answers, question.id)) { result.push({ ...question, answer: String(answers[question.id]) }); continue; }
    if (yes) { result.push({ ...question, answer: question.recommended || question.options[0] || 'Decide tú con la opción más simple' }); continue; }
    needTerminal('responder las preguntas del clarifier');
    console.log(`\n  ${index + 1}/${questions.length} · ${question.question}`);
    if (question.why) console.log(`     Por qué importa: ${question.why}`);
    question.options.forEach((option, n) => console.log(`     ${n + 1}) ${option}`));
    if (question.recommended) console.log(`     Recomendado: ${question.recommended}`);
    const raw = await askLine('     Tu respuesta (Intro = recomendado) > ');
    const chosen = /^\d+$/.test(raw) && question.options[Number(raw) - 1];
    result.push({ ...question, answer: chosen || raw || question.recommended || 'Decide tú con la opción más simple' });
  }
  return result;
}
