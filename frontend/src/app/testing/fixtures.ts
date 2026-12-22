import { PublicSurvey, Report, Session, Template, TemplateSummary } from '../core/models';

/** Dados de exemplo usados pelos testes. */

export const SESSION: Session = {
  token: 'tok-123',
  user: { id: 'u1', name: 'Ana Souza', email: 'ana@empresa.com' },
  company: { id: 'c1', name: 'Café Aurora', description: '', logoUrl: null, logoSource: null },
};

export function template(overrides: Partial<Template> = {}): Template {
  return {
    id: 't1',
    kind: 'nps',
    title: 'Experiência na loja',
    description: 'Leva 1 minuto.',
    thankYou: 'Obrigado!',
    scaleIcon: 'stars',
    isActive: true,
    shareToken: 'abc123',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    responseCount: 0,
    questions: [
      { id: 'q1', type: 'scale', text: 'Recomendaria?', required: true, isPrimary: true, scaleMin: 0, scaleMax: 10 },
      { id: 'q2', type: 'boolean', text: 'Voltaria?', required: true, isPrimary: false },
      { id: 'q3', type: 'text', text: 'Comentário', required: false, isPrimary: false },
    ],
    ...overrides,
  };
}

export function summary(overrides: Partial<TemplateSummary> = {}): TemplateSummary {
  const { questions: _q, ...base } = template();
  return {
    ...base,
    questionCount: 3,
    stats: { responses: 10, score: 40, positivePct: 60, negativePct: 20, lastResponseAt: '2026-12-20T10:00:00Z' },
    ...overrides,
  };
}

export function survey(overrides: Partial<PublicSurvey> = {}): PublicSurvey {
  return {
    kind: 'csat',
    title: 'Atendimento do delivery',
    description: 'Conte como foi.',
    thankYou: 'Valeu!',
    scaleIcon: 'stars',
    isActive: true,
    company: { name: 'Café Aurora', description: 'Cafeteria artesanal', logoUrl: null },
    questions: [
      { id: 'q1', type: 'scale', text: 'Satisfação?', required: true, isPrimary: true, scaleMin: 1, scaleMax: 5 },
      { id: 'q2', type: 'boolean', text: 'Chegou completo?', required: true, isPrimary: false },
      { id: 'q3', type: 'text', text: 'Comentário', required: false, isPrimary: false },
    ],
    ...overrides,
  };
}

export function report(overrides: Partial<Report> = {}): Report {
  const { questions: _q, ...tpl } = template();
  return {
    template: tpl,
    period: { from: '2026-11-23', to: '2026-12-22', granularity: 'day' },
    summary: {
      responses: 10, score: 30, average: 8.1, positive: 5, neutral: 3, negative: 2,
      positivePct: 50, neutralPct: 30, negativePct: 20, previousScore: 10, previousResponses: 8, previousAverage: 7.5,
    },
    evolution: [
      { date: '2026-12-20', responses: 4, score: 50, average: 8.5, cumulative: 50 },
      { date: '2026-12-21', responses: 0, score: null, average: null, cumulative: 50 },
      { date: '2026-12-22', responses: 6, score: 17, average: 7.8, cumulative: 30 },
    ],
    histogram: Array.from({ length: 11 }, (_, v) => ({ value: v, count: v >= 9 ? 2 : v === 0 ? 1 : 0 })),
    sources: [
      { source: 'link', count: 4 }, { source: 'qr', count: 3 }, { source: 'whatsapp', count: 2 }, { source: 'email', count: 1 },
    ],
    weekdays: Array.from({ length: 7 }, (_, d) => ({ weekday: d, count: d })),
    questions: [
      { id: 'q1', text: 'Recomendaria?', type: 'scale', isPrimary: true, answered: 10, average: 8.1, scaleMin: 0, scaleMax: 10,
        distribution: Array.from({ length: 11 }, (_, v) => ({ value: v, count: v === 10 ? 5 : 0 })) },
      { id: 'q2', text: 'Voltaria?', type: 'boolean', isPrimary: false, answered: 10, yes: 7, no: 3 },
      { id: 'q3', text: 'Comentário', type: 'text', isPrimary: false, answered: 3, latest: [
        { text: 'Ótimo', name: 'Bia', score: 10, category: 'positive', createdAt: '2026-12-22T10:00:00Z' },
        { text: 'Demorou', name: 'Caio', score: 3, category: 'negative', createdAt: '2026-12-21T10:00:00Z' },
        { text: 'Ok', name: 'Duda', score: 8, category: 'neutral', createdAt: '2026-12-20T10:00:00Z' },
      ] },
    ],
    recent: [
      { id: 'r1', name: 'Bia', email: 'bia@x.com', score: 10, category: 'positive', source: 'qr', createdAt: '2026-12-22T10:00:00Z' },
      { id: 'r2', name: 'Caio', email: 'caio@x.com', score: null, category: null, source: 'link', createdAt: '2026-12-21T10:00:00Z' },
    ],
    ...overrides,
  };
}
