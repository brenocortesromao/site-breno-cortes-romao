/**
 * Nomes dos "arquivos" da pasta das Perguntas frequentes: um por pergunta,
 * gerado da própria pergunta (slug no idioma da página) e com extensões
 * alternadas. Ex.: "Você cria identidade visual e logo?" → identidade-visual.pdf
 */

const EXTENSIONS = ["txt", "pdf", "ai", "html", "js"] as const;

/** Palavras que não entram no nome (artigos, preposições, verbos de apoio). */
const STOP = new Set([
  // pt
  "o", "a", "os", "as", "e", "de", "do", "da", "dos", "das", "um", "uma", "que", "com", "sem", "para", "por",
  "em", "no", "na", "nos", "nas", "ou", "so", "se", "voce", "ter", "esta", "faz", "cria", "como",
  // en
  "the", "an", "and", "or", "of", "to", "is", "it", "do", "you", "your", "in", "for", "with", "like", "what",
  "how", "does", "are", "i", "be", "from", "as", "just", "take", "on", "create", "make", "about", "where",
]);

/** Até quantas palavras o nome guarda. */
const MAX_WORDS = 2;

export function faqSlug(question: string) {
  const words = question
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w && !STOP.has(w));
  return words.slice(0, MAX_WORDS).join("-") || "pergunta";
}

export type FaqFile = { name: string; ext: string };

export function faqFiles(questions: string[]): FaqFile[] {
  return questions.map((q, i) => ({ name: faqSlug(q), ext: EXTENSIONS[i % EXTENSIONS.length] }));
}
