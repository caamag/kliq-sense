import { BarChart, Gauge, LineChart, Pictogram, SplitBar } from './charts';
import { mount } from '../testing/mount';


const pts = (values: (number | null)[]) => values.map((v, i) => ({ label: `D${i}`, value: v, tip: `tip ${i}` }));

describe('LineChart', () => {
  it('draws one continuous line, skipping empty periods', () => {
    const { cmp, el } = mount(LineChart, { points: pts([-60, 20, null, 40, 50]), min: -100, max: 100 });
    expect(cmp.path().match(/M/g)?.length).toBe(1);
    expect(cmp.dots().length).toBe(4);
    expect(cmp.dots().at(-1)?.last).toBe(true);
    expect(el.querySelectorAll('.pt.last').length).toBe(1);
    expect(cmp.area()).toMatch(/Z$/);
    expect(cmp.domain()).toEqual([-100, 100]);
    expect(cmp.ticks()).toEqual([-100, -50, 0, 50, 100]);
    expect(el.querySelector('.grid.zero')).not.toBeNull();
    expect(cmp.xLabels().at(-1)?.label).toBe('D4');
  });

  it('fits the axis to the data and draws per-period dots', () => {
    const points = [
      { label: 'a', value: 40, raw: 40, tip: '' },
      { label: 'b', value: 45, raw: 50, tip: '' },
      { label: 'c', value: 44, raw: null, tip: '' },
    ];
    const { cmp, el } = mount(LineChart, { points, min: -100, max: 100 });
    const [lo, hi] = cmp.domain();
    expect(hi - lo).toBeGreaterThanOrEqual(50);
    expect(lo).toBeLessThanOrEqual(40);
    expect(hi).toBeGreaterThanOrEqual(50);
    expect(cmp.rawDots().length).toBe(2);
    expect(el.querySelectorAll('.raw').length).toBe(2);
    expect(el.querySelector('.grid.zero')).toBeNull();
  });

  it('keeps the full scale when there is no data and clamps to its edges', () => {
    expect(mount(LineChart, { points: pts([null, null]), min: 0, max: 100 }).cmp.domain()).toEqual([0, 100]);
    const { cmp } = mount(LineChart, { points: pts([99, 100]), min: 0, max: 100 });
    expect(cmp.domain()[1]).toBe(100);
    expect(cmp.domain()[1] - cmp.domain()[0]).toBeGreaterThanOrEqual(25);
  });

  it('shows a crosshair and tooltip on hover', () => {
    const { el, fixture } = mount(LineChart, { points: pts([10, 90, 50]), fmt: (v: number) => `${v}%` });
    const hits = el.querySelectorAll('rect');
    hits[2].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(el.querySelector('.cross')).not.toBeNull();
    expect(el.querySelector('.tip')?.textContent).toContain('tip 2');
    expect(el.querySelector('.tip')?.classList).toContain('flip');
    expect(el.querySelector('.yaxis')?.textContent).toContain('100%');
    el.querySelector('.wrap')!.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(el.querySelector('.tip')).toBeNull();
  });

  it('centers a single point and draws no area', () => {
    const { cmp } = mount(LineChart, { points: pts([30]), min: 0, max: 0 });
    expect(cmp.x(0)).toBe(cmp.W / 2);
    expect(cmp.area()).toBe('');
    expect(Number.isFinite(cmp.y(0))).toBe(true);
  });

  it('thins out x labels on long series', () => {
    const { cmp } = mount(LineChart, { points: pts(Array.from({ length: 30 }, (_, i) => i)) });
    expect(cmp.xLabels().length).toBeLessThanOrEqual(7);
  });
});

describe('BarChart', () => {
  it('scales bars to the max and shows a tooltip on hover', () => {
    const bars = [
      { label: 'a', value: 2, tip: 'dois', tone: 'pos' as const },
      { label: 'b', value: 4, tip: 'quatro' },
      { label: 'c', value: 0, tip: 'zero' },
    ];
    const { el, fixture } = mount(BarChart, { bars, showValues: true, height: 120 });
    const fills = el.querySelectorAll<HTMLElement>('.bar');
    expect(fills[0].style.height).toBe('50%');
    expect(fills[1].classList).toContain('main');
    expect(el.querySelectorAll('.val')[2].textContent).toBe('');
    el.querySelectorAll('.col')[1].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(el.querySelector('.tip')?.textContent).toBe('quatro');
    expect(fills[0].classList).toContain('dim');
    el.querySelector('.bars')!.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(el.querySelector('.tip')).toBeNull();
  });

  it('draws empty bars when everything is zero', () => {
    const { el } = mount(BarChart, { bars: [{ label: 'a', value: 0, tip: '' }] });
    expect(el.querySelector<HTMLElement>('.bar')!.style.height).toBe('0%');
  });
});

describe('SplitBar', () => {
  it('hides empty segments and labels only wide ones', () => {
    const segments = [
      { key: 'neg' as const, label: 'Detratores', count: 1, pct: 5 },
      { key: 'neu' as const, label: 'Neutros', count: 0, pct: 0 },
      { key: 'pos' as const, label: 'Promotores', count: 19, pct: 95 },
    ];
    const { el, cmp } = mount(SplitBar, { segments, dark: true });
    expect(el.querySelectorAll('.seg').length).toBe(2);
    expect(el.querySelectorAll('b').length).toBe(1);
    expect(el.querySelector('b')?.textContent).toBe('95%');
    expect(cmp.aria()).toBe('Detratores 5%, Neutros 0%, Promotores 95%');
    expect(el.querySelector('.split')?.classList).toContain('dark');
  });
});

describe('Pictogram', () => {
  it('always draws 10 people using the largest remainder', () => {
    const { cmp } = mount(Pictogram, { pos: 45.3, neu: 33.3, neg: 21.3 });
    const people = cmp.people();
    expect(people.length).toBe(10);
    expect(people.filter((p) => p === 'pos').length).toBe(5);
    expect(people.filter((p) => p === 'neu').length).toBe(3);
    expect(people.filter((p) => p === 'neg').length).toBe(2);
    expect(people[0]).toBe('pos');
  });

  it('draws empty people without answers', () => {
    const { cmp, el } = mount(Pictogram, {});
    expect(cmp.people()).toEqual(Array(10).fill('empty'));
    expect(el.querySelectorAll('svg.empty').length).toBe(10);
  });
});

describe('Gauge', () => {
  it('places the knob along the arc and clamps the value', () => {
    const { cmp, el, fixture } = mount(Gauge, { value: 0, min: -100, max: 100 });
    expect(cmp.frac()).toBe(0.5);
    expect(cmp.knob().x).toBeCloseTo(100);
    expect(el.querySelector('.knob')).not.toBeNull();
    fixture.componentRef.setInput('value', 500);
    expect(cmp.frac()).toBe(1);
    fixture.componentRef.setInput('value', null);
    fixture.detectChanges();
    expect(cmp.frac()).toBe(0);
    expect(el.querySelector('.knob')).toBeNull();
  });
});
