import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';

/** Cria o componente, aplica as entradas e roda a detecção de mudanças. */
export function mount<T>(cmp: Type<T>, inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(cmp);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, cmp: fixture.componentInstance };
}
