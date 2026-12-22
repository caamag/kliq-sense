export type Kind = 'nps' | 'csat';
export type QuestionType = 'scale' | 'text' | 'boolean';
export type ScaleIcon = 'numbers' | 'stars' | 'emojis' | 'hearts';
export type Category = 'positive' | 'neutral' | 'negative';
export type Source = 'link' | 'qr' | 'whatsapp' | 'email';

export interface User { id: string; name: string; email: string }
export interface Company {
  id: string;
  name: string;
  description?: string;
  /** Link externo ou rota do arquivo enviado (/api/public/companies/:id/logo) */
  logoUrl?: string | null;
  logoSource?: 'url' | 'file' | null;
}
export interface PublicCompany { name: string; description: string; logoUrl: string | null }
export interface Session { token: string; user: User; company: Company }

export interface Question {
  id?: string;
  position?: number;
  type: QuestionType;
  text: string;
  required: boolean;
  isPrimary: boolean;
  scaleMin?: number | null;
  scaleMax?: number | null;
}

export interface Template {
  id: string;
  kind: Kind;
  title: string;
  description: string;
  thankYou: string;
  scaleIcon: ScaleIcon;
  isActive: boolean;
  shareToken: string;
  createdAt: string;
  updatedAt: string;
  questions: Question[];
  responseCount?: number;
}

export interface TemplateSummary extends Omit<Template, 'questions'> {
  questionCount: number;
  stats: { responses: number; score: number | null; positivePct: number; negativePct: number; lastResponseAt: string | null };
}

export interface PublicSurvey {
  kind: Kind;
  title: string;
  description: string;
  thankYou: string;
  scaleIcon: ScaleIcon;
  isActive: boolean;
  company: PublicCompany;
  questions: (Question & { id: string })[];
}

export interface Summary {
  responses: number;
  score: number | null;
  average: number | null;
  positive: number;
  neutral: number;
  negative: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  previousScore: number | null;
  previousResponses: number;
  previousAverage: number | null;
}

export interface QuestionReport {
  id: string;
  text: string;
  type: QuestionType;
  isPrimary: boolean;
  answered: number;
  average?: number | null;
  scaleMin?: number;
  scaleMax?: number;
  distribution?: { value: number; count: number }[];
  yes?: number;
  no?: number;
  latest?: { text: string; name: string; score: number | null; category: Category | null; createdAt: string }[];
}

export interface Report {
  template: Omit<Template, 'questions'>;
  period: { from: string; to: string; granularity: 'day' | 'week' | 'month' };
  summary: Summary;
  evolution: { date: string; responses: number; score: number | null; average: number | null; cumulative: number | null }[];
  histogram: { value: number; count: number }[];
  sources: { source: Source; count: number }[];
  weekdays: { weekday: number; count: number }[];
  questions: QuestionReport[];
  recent: { id: string; name: string; email: string; score: number | null; category: Category | null; source: Source; createdAt: string }[];
}
