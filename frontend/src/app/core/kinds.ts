import { Category, Kind, Question, ScaleIcon } from './models';

/**
 * NPS × CSAT — como cada formulário é montado.
 *
 * NPS (Net Promoter Score): mede LEALDADE. Uma pergunta principal fixa, de 0 a 10:
 *   "Quanto você recomendaria … a um amigo?" — e normalmente uma pergunta aberta sobre o motivo.
 *   Promotores 9–10, neutros 7–8, detratores 0–6. NPS = % promotores − % detratores (−100 a +100).
 *
 * CSAT (Customer Satisfaction Score): mede SATISFAÇÃO com uma interação específica
 *   (atendimento, entrega, compra). Escala de 1 a 5 (estrelas, carinhas…), pode ter várias
 *   perguntas de escala sobre aspectos diferentes. CSAT = % de notas 4 e 5.
 */
export const KIND_INFO: Record<Kind, { name: string; long: string; measures: string; scale: string; formula: string; when: string }> = {
  nps: {
    name: 'NPS',
    long: 'Net Promoter Score',
    measures: 'Lealdade: o quanto o cliente recomendaria sua empresa.',
    scale: 'Pergunta principal de 0 a 10',
    formula: '% promotores (9–10) − % detratores (0–6)',
    when: 'Para medir a relação com a marca de tempos em tempos.',
  },
  csat: {
    name: 'CSAT',
    long: 'Customer Satisfaction Score',
    measures: 'Satisfação com um atendimento, compra ou entrega específicos.',
    scale: 'Perguntas de 1 a 5 com estrelas, carinhas ou corações',
    formula: '% de clientes satisfeitos (notas 4 e 5)',
    when: 'Logo depois de uma interação, enquanto a experiência está fresca.',
  },
};

export function defaultQuestions(kind: Kind): Question[] {
  if (kind === 'nps') {
    return [
      { type: 'scale', text: 'Em uma escala de 0 a 10, quanto você recomendaria nossa empresa a um amigo ou colega?', required: true, isPrimary: true },
      { type: 'text', text: 'Qual é o principal motivo da sua nota?', required: false, isPrimary: false },
    ];
  }
  return [
    { type: 'scale', text: 'De modo geral, quão satisfeito você ficou com o atendimento?', required: true, isPrimary: true },
    { type: 'text', text: 'O que podemos fazer para melhorar?', required: false, isPrimary: false },
  ];
}

export const SCALE_ICONS: { id: ScaleIcon; label: string }[] = [
  { id: 'stars', label: 'Estrelas' },
  { id: 'emojis', label: 'Carinhas' },
  { id: 'hearts', label: 'Corações' },
  { id: 'numbers', label: 'Números' },
];

/** Nomes das categorias em cada tipo de pesquisa */
export function categoryLabels(kind: Kind): Record<Category, string> {
  return kind === 'nps'
    ? { positive: 'Promotores', neutral: 'Neutros', negative: 'Detratores' }
    : { positive: 'Satisfeitos', neutral: 'Neutros', negative: 'Insatisfeitos' };
}

export function categoryOne(kind: Kind, c: Category | null): string {
  if (!c) return '—';
  const map = kind === 'nps'
    ? { positive: 'Promotor', neutral: 'Neutro', negative: 'Detrator' }
    : { positive: 'Satisfeito', neutral: 'Neutro', negative: 'Insatisfeito' };
  return map[c];
}

export const CATEGORY_CLASS: Record<Category, string> = { positive: 'pos', neutral: 'neu', negative: 'neg' };

/** Texto do valor da nota principal: NPS com sinal, CSAT com % */
export function formatScore(kind: Kind, score: number | null | undefined): string {
  if (score == null) return '—';
  if (kind === 'nps') return score > 0 ? `+${score}` : String(score);
  return `${score}%`;
}

export function scoreTone(kind: Kind, score: number | null | undefined): 'pos' | 'neu' | 'neg' | 'none' {
  if (score == null) return 'none';
  if (kind === 'nps') return score >= 50 ? 'pos' : score >= 0 ? 'neu' : 'neg';
  return score >= 80 ? 'pos' : score >= 60 ? 'neu' : 'neg';
}
