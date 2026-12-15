// La tarea que el host le da a cada rol. El "cómo" está en el agente y su skill; aquí va el "qué" de esta vez.
const json = (value) => JSON.stringify(value, null, 2);
const block = (title, body) => (body ? `${title}\n${body}\n` : '');
const NO_FILES = 'No escribas archivos: devuelves el documento en la salida estructurada y el host lo guarda.';
const BASH_RULES = 'Bash: el arnés solo permite comandos de una lista y deniega la línea entera si una parte no está en ella. Lanza el gate solo, tal cual: `sh harness/gate.sh 2>&1 | tail -40`, sin encadenarlo con ; ni meterlo entre paréntesis. Si te deniegan un comando, prueba con una forma más simple antes de bloquear.';
const OUTPUT = 'Termina devolviendo el resultado con la salida estructurada que se te pide (JSON con el esquema indicado).';

export function ideaPrompt({ text, features, feedback, previous }) {
  return [
    'Eres el rol «idea» del harness de Cartela. Sigue tu skill feature-idea (.claude/skills/feature-idea/SKILL.md).',
    `Idea de la persona:\n<<<\n${text}\n>>>`,
    `Features que ya existen en feature_list.json:\n${features.length ? features.map((f) => `- ${f.id} · ${f.title} (${f.status})`).join('\n') : '(ninguna)'}`,
    block('Tu propuesta anterior, que la persona ha revisado:', previous),
    block('La persona pide estos cambios:', feedback),
    'Propón UNA feature pequeña que se pueda implementar de una vez. Si la idea es más grande, propón la primera porción con valor y deja el resto en «Fuera de alcance».',
    'En feature: id (kebab-case, sin tildes, máximo 40 caracteres), area, title, user_visible_behavior, depends_on (solo ids de la lista anterior), ui (true si cambia algo visible en la web) y verification (criterios comprobables; incluye «sh harness/gate.sh termina en verde»). En idea_markdown, el documento idea.md completo.',
    NO_FILES, OUTPUT,
  ].filter(Boolean).join('\n\n');
}

export function clarifyPrompt({ feature, paths, specExists, feedback, maxQuestions }) {
  return [
    'Eres el rol «clarifier» del harness de Cartela. Sigue tu skill feature-clarify (.claude/skills/feature-clarify/SKILL.md).',
    `Feature: ${feature.id} · ${feature.title}`,
    `Entrada actual en feature_list.json:\n${json(feature)}`,
    `Idea: ${paths.idea}. Respuestas anteriores, si las hay: ${paths.clarifications}.`,
    specExists ? `Ya existe una spec en ${paths.spec}: compruébala contra el código actual y devuélvela completa y actualizada.` : '',
    block('La persona pide estos cambios en la spec:', feedback),
    `Lee la idea, CLAUDE.md y el código afectado. Si hay decisiones que no puedes tomar con seguridad, devuelve outcome "questions" con ${maxQuestions} preguntas como mucho, cada una con id, por qué importa, opciones y tu recomendación. Si no hay dudas relevantes, devuelve outcome "ready" con spec_markdown completo y verification (la lista de criterios comprobables actualizada).`,
    NO_FILES, OUTPUT,
  ].filter(Boolean).join('\n\n');
}

export function answersPrompt({ round, answers, last }) {
  return [
    `Respuestas de la persona (ronda ${round}):`,
    answers.map((q) => `- [${q.id}] ${q.question}\n  → ${q.answer}`).join('\n'),
    last
      ? 'Ya no hay más rondas: escribe la spec (outcome "ready"). Lo que siga abierto, decídelo tú con la opción más simple y anótalo en la sección «Decisiones».'
      : 'Con esto, escribe la spec (outcome "ready"). Solo si queda algo crítico que cambie el comportamiento, haz otra ronda corta de preguntas.',
    OUTPUT,
  ].join('\n\n');
}

export function specFeedbackPrompt({ feedback }) {
  return `La persona ha revisado la spec y pide estos cambios:\n${feedback}\n\nDevuelve la spec completa actualizada (outcome "ready"), o una ronda corta de preguntas si el cambio abre dudas.\n\n${OUTPUT}`;
}

export function designPrompt({ feature, paths, previousExists, feedback }) {
  return [
    'Eres el rol «designer» del harness de Cartela. Sigue tu skill feature-design (.claude/skills/feature-design/SKILL.md).',
    `Feature: ${feature.id} · ${feature.title}`,
    `Spec (manda sobre todo lo demás): ${paths.spec}. Idea: ${paths.idea}.`,
    'Sistema visual: design/sistema-visual.md y la sección «UI» de CLAUDE.md. Lee las pantallas y componentes existentes que vas a tocar.',
    previousExists ? `Tu diseño anterior está en ${paths.design}.` : '',
    block('La persona pide estos cambios en el diseño:', feedback),
    'Devuelve en design_markdown el documento design.md completo.',
    NO_FILES, OUTPUT,
  ].filter(Boolean).join('\n\n');
}

export function implementPrompt({ feature, paths, ui, branch, baseHead, repairBrief, humanFeedback, allowDeps }) {
  return [
    'Eres el rol «implementer» del harness de Cartela. Sigue tu skill feature-implement (.claude/skills/feature-implement/SKILL.md).',
    `Feature: ${feature.id} · ${feature.title}`,
    `Spec (obligatoria): ${paths.spec}`,
    ui ? `Diseño (obligatorio para la interfaz): ${paths.design}` : 'Diseño: no aplica, la feature no cambia la interfaz.',
    `Criterios de verificación:\n${json(feature.verification)}`,
    `Rama ${branch}, creada desde ${baseHead.slice(0, 10)}.`,
    block('Revisión humana: cambios pedidos sobre lo ya aceptado.', humanFeedback),
    block('Informe de correcciones del validator. Es tu lista de trabajo: resuélvelo punto por punto.', repairBrief),
    [
      'Reglas que el host comprueba con Git cuando termines (si incumples una, la ejecución se bloquea y no hay commit):',
      '- No toques docs/features/, .claude/, harness/, CLAUDE.md ni AGENTS.md.',
      '- No modifiques migraciones existentes; si hace falta una, crea la siguiente V<n>__nombre.sql.',
      allowDeps ? '- Puedes cambiar dependencias solo si la spec lo pide.' : '- No cambies package.json ni pnpm-lock.yaml.',
      '- No leas ni escribas ficheros .env.',
      `- En feature_list.json cambia solo status (a "passing"), evidence y notes de ${feature.id}.`,
      '- Declara en files todos los archivos que cambies, también feature_list.json.',
      '- Sin commit, push, merge, Docker ni Flyway: el commit es del host.',
    ].join('\n'),
    'Mientras trabajas, pasa solo los tests del paquete que tocas; antes de terminar, ejecuta sh harness/gate.sh completo y déjalo en verde.',
    BASH_RULES,
    OUTPUT,
  ].filter(Boolean).join('\n\n');
}

export function validatePrompt({ feature, paths, ui, baseHead, changed, implementerSummary }) {
  return [
    'Eres el rol «validator» del harness de Cartela. Sigue tu skill feature-validate (.claude/skills/feature-validate/SKILL.md).',
    `Feature: ${feature.id} · ${feature.title}`,
    `Spec: ${paths.spec}${ui ? ` · Diseño: ${paths.design}` : ''}`,
    `Criterios de verificación:\n${json(feature.verification)}`,
    `Archivos que difieren de la base (${baseHead.slice(0, 10)}):\n${changed.map((path) => `- ${path}`).join('\n') || '(ninguno)'}`,
    block('Resumen del implementer (no te fíes: compruébalo):', implementerSummary),
    'No modifiques ningún archivo. Ejecuta sh harness/gate.sh, recorre los criterios de aceptación uno a uno y revisa el diff (git diff ' + baseHead.slice(0, 10) + ') contra las reglas de CLAUDE.md' + (ui ? ' y contra el diseño' : '') + '.',
    BASH_RULES,
    'Devuelve verdict, evidence (comprobación → resultado real), files (lo que has revisado), testing (pasos para probarlo en local) y repair_brief (vacío si es accept).',
    OUTPUT,
  ].join('\n\n');
}

export const REMINDER = 'Tu respuesta final no trae el resultado estructurado. No repitas el trabajo ni cambies archivos: devuelve ahora solo el resultado con el esquema que se te pidió.';
