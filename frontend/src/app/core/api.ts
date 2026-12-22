import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Company, PublicSurvey,Question, Report, ScaleIcon, Source, Template, TemplateSummary, Kind } from './models';

export interface TemplateInput {
  kind?: Kind;
  title: string;
  description: string;
  thankYou: string;
  scaleIcon: ScaleIcon;
  isActive?: boolean;
  questions: Question[];
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  templates() {
    return firstValueFrom(this.http.get<TemplateSummary[]>('/api/templates'));
  }
  template(id: string) {
    return firstValueFrom(this.http.get<Template>(`/api/templates/${id}`));
  }
  createTemplate(body: TemplateInput) {
    return firstValueFrom(this.http.post<Template>('/api/templates', body));
  }
  updateTemplate(id: string, body: TemplateInput) {
    return firstValueFrom(this.http.put<Template>(`/api/templates/${id}`, body));
  }
  setActive(id: string, isActive: boolean) {
    return firstValueFrom(this.http.patch<Template>(`/api/templates/${id}/status`, { isActive }));
  }
  duplicate(id: string) {
    return firstValueFrom(this.http.post<Template>(`/api/templates/${id}/duplicate`, {}));
  }
  deleteTemplate(id: string) {
    return firstValueFrom(this.http.delete<void>(`/api/templates/${id}`));
  }
  report(id: string, params: { from: string; to: string; granularity?: string }) {
    const tzOffset = String(-new Date().getTimezoneOffset());
    return firstValueFrom(
      this.http.get<Report>(`/api/templates/${id}/report`, { params: { ...params, tzOffset } }),
    );
  }
  exportCsv(id: string) {
    return firstValueFrom(this.http.get(`/api/templates/${id}/responses.csv`, { responseType: 'blob' }));
  }

  company() {
    return firstValueFrom(this.http.get<Company>('/api/company'));
  }
  updateCompany(body: { name: string; description: string; logoUrl?: string }) {
    return firstValueFrom(this.http.put<Company>('/api/company', body));
  }
  uploadLogo(file: File) {
    const form = new FormData();
    form.append('file', file);
    return firstValueFrom(this.http.post<Company>('/api/company/logo', form));
  }
  deleteLogo() {
    return firstValueFrom(this.http.delete<Company>('/api/company/logo'));
  }

  survey(token: string) {
    return firstValueFrom(this.http.get<PublicSurvey>(`/api/public/surveys/${token}`));
  }
  submit(token: string, body: { name: string; email: string; source: Source; answers: Record<string, unknown> }) {
    return firstValueFrom(this.http.post<{ ok: boolean; thankYou: string }>(`/api/public/surveys/${token}/responses`, body));
  }
}
