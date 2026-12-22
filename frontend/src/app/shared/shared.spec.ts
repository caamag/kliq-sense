import { TestBed } from '@angular/core/testing';
import { I18n } from '../core/i18n';
import { BRAND_INTRO_HOLD, BrandIntro } from './brand-intro';
import { Icon } from './icon';
import { LanguageSwitcher } from './language-switcher';
import { Logo } from './logo';
import { ScaleInput } from './scale-input';
import { mount } from '../testing/mount';


describe('ScaleInput', () => {
  it('renders NPS 0–10 as numbers even when another icon is chosen', () => {
    const { el, cmp } = mount(ScaleInput, { min: 0, max: 10, icon: 'stars', kind: 'nps' });
    expect(cmp.mode()).toBe('numbers nps');
    expect(el.querySelectorAll('button[role=radio]').length).toBe(11);
    expect(el.textContent).toContain('Nada provável');
    expect(el.querySelector('.ends')?.textContent).toContain('Muito provável');
  });

  it('picks a value on click and marks stars up to it', () => {
    const { el, cmp, fixture } = mount(ScaleInput, { icon: 'stars' });
    const buttons = el.querySelectorAll<HTMLButtonElement>('button');
    expect(buttons[0].tabIndex).toBe(0);
    buttons[3].click();
    fixture.detectChanges();
    expect(cmp.value()).toBe(4);
    expect(el.querySelectorAll('.opt.on').length).toBe(4);
    expect(buttons[3].getAttribute('aria-checked')).toBe('true');
    expect(cmp.tabIndexFor(4)).toBe(0);
    expect(cmp.tabIndexFor(1)).toBe(-1);

    buttons[1].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(cmp.isOn(3)).toBe(false);
    el.querySelector('.scale')!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(cmp.hover()).toBeNull();
  });

  it('moves with arrow keys within the range', () => {
    const { el, cmp } = mount(ScaleInput, { icon: 'hearts', value: 5 });
    const buttons = el.querySelectorAll<HTMLButtonElement>('button');
    buttons[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(cmp.value()).toBe(5);
    buttons[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true }));
    expect(cmp.value()).toBe(4);
    expect(document.activeElement).toBe(buttons[3]);
    buttons[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    buttons[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(cmp.value()).toBe(4);
    buttons[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(cmp.value()).toBe(4);
  });

  it('draws faces from sad to happy and ignores clicks when read-only', () => {
    const { el, cmp } = mount(ScaleInput, { icon: 'emojis', readonly: true, value: 3, showLabels: false });
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.querySelectorAll('span.opt').length).toBe(5);
    expect(el.querySelector('.ends')).toBeNull();
    expect(cmp.mouth(1)).not.toBe(cmp.mouth(5));
    expect(cmp.isOn(1)).toBe(false);
    cmp.pick(1);
    expect(cmp.value()).toBe(3);
  });

  it('shows plain numbers for a 1–5 numeric scale', () => {
    const { el, cmp } = mount(ScaleInput, { icon: 'numbers' });
    expect(cmp.mode()).toBe('numbers');
    expect(el.textContent).toContain('Muito satisfeito');
  });
});

describe('Icon', () => {
  it('renders known paths and nothing for unknown names', () => {
    const { el, fixture } = mount(Icon, { name: 'check', size: 20 });
    expect(el.querySelector('svg')?.getAttribute('width')).toBe('20');
    expect(el.querySelector('path')).not.toBeNull();
    fixture.componentRef.setInput('name', 'nao-existe');
    fixture.detectChanges();
    expect(el.querySelector('path')).toBeNull();
  });
});

describe('LanguageSwitcher', () => {
  afterEach(() => localStorage.clear());

  it('changes the app language', () => {
    const { el, fixture } = mount(LanguageSwitcher, { tone: 'dark' });
    const i18n = TestBed.inject(I18n);
    expect(el.querySelector('.ls')?.classList).toContain('dark');
    el.querySelector<HTMLButtonElement>('button[title="Español"]')!.click();
    fixture.detectChanges();
    expect(i18n.lang()).toBe('es');
    expect(el.querySelector('button[title="Español"]')?.getAttribute('aria-checked')).toBe('true');
  });
});

describe('Logo', () => {
  it('switches colors by tone and can hide the symbol', () => {
    const { el, fixture, cmp } = mount(Logo, { suffix: 'sense' });
    expect(el.querySelector('text')?.textContent).toContain('sense');
    expect(cmp.pieces()[2].c).toBe('#195609');
    fixture.componentRef.setInput('tone', 'dark');
    fixture.componentRef.setInput('symbol', false);
    fixture.detectChanges();
    expect(cmp.pieces()[2].c).toBe('#4E9A3A');
    expect(el.querySelectorAll('line').length).toBe(0);
    expect(el.querySelector('text')?.getAttribute('x')).toBe('226');
  });
});

describe('BrandIntro', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('locks scrolling, reveals, then finishes and unlocks', () => {
    const { fixture, cmp } = mount(BrandIntro, { product: 'sense' });
    const reveal = vi.fn();
    const done = vi.fn();
    cmp.reveal.subscribe(reveal);
    cmp.done.subscribe(done);
    expect(document.body.classList).toContain('intro-lock');

    const wheel = new Event('wheel', { cancelable: true });
    window.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    const space = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    window.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    const letter = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    window.dispatchEvent(letter);
    expect(letter.defaultPrevented).toBe(false);

    vi.advanceTimersByTime(BRAND_INTRO_HOLD);
    expect(reveal).toHaveBeenCalled();
    expect(cmp.out()).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(done).toHaveBeenCalled();
    expect(document.body.classList).not.toContain('intro-lock');

    fixture.destroy(); // destravar de novo não faz nada
    expect(document.documentElement.classList).not.toContain('intro-lock');
  });

  it('unlocks when destroyed early', () => {
    const { fixture } = mount(BrandIntro);
    fixture.destroy();
    expect(document.body.classList).not.toContain('intro-lock');
    const wheel = new Event('wheel', { cancelable: true });
    window.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(false);
  });
});
