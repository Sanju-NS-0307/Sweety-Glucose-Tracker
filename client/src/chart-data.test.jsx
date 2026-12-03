import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TrendChart } from './App.jsx';
import { buildChartDataset } from './chart-data.js';

const reading = (date, slot, value) => ({ date, slot, value });

describe('reading chart data', () => {
  it('pairs Morning (fasting) and After breakfast values with their slot labels', () => {
    const dataset = buildChartDataset([
      reading('2026-12-03', 'After breakfast', 105),
      reading('2026-12-03', 'Morning (fasting)', 100),
    ], 'daily');

    expect(dataset.points.map(({ label, value }) => [label, value])).toEqual([
      ['Morning (fasting)', 100],
      ['After breakfast', 105],
    ]);
    const { container } = render(<TrendChart dataset={dataset} />);
    expect([...container.querySelectorAll('circle title')].map((title) => title.textContent)).toEqual([
      'Morning (fasting): 100 mg/dL',
      'After breakfast: 105 mg/dL',
    ]);
  });

  it('orders all four daily slots according to the assignment', () => {
    const dataset = buildChartDataset([
      reading('2026-12-03', 'After dinner', 140),
      reading('2026-12-03', 'After lunch', 130),
      reading('2026-12-03', 'After breakfast', 120),
      reading('2026-12-03', 'Morning (fasting)', 110),
    ], 'daily');

    expect(dataset.points.map(({ label }) => label)).toEqual([
      'Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner',
    ]);
    expect(dataset.labels).toEqual(dataset.points);
  });

  it('orders multi-date readings chronologically, then by daily slot', () => {
    const dataset = buildChartDataset([
      reading('2026-12-02', 'After dinner', 145),
      reading('2026-12-01', 'After dinner', 125),
      reading('2026-12-02', 'Morning (fasting)', 115),
      reading('2026-12-01', 'Morning (fasting)', 95),
    ], 'month-to-date');

    expect(dataset.points.map(({ date, slot }) => `${date} ${slot}`)).toEqual([
      '2026-12-01 Morning (fasting)',
      '2026-12-01 After dinner',
      '2026-12-02 Morning (fasting)',
      '2026-12-02 After dinner',
    ]);
    expect(dataset.labels.map(({ label }) => label)).toEqual([
      '2026-12-01', '2026-12-01', '2026-12-02', '2026-12-02',
    ]);
  });

  it('selects labels from the same chronological point subset for long reports', () => {
    const readings = Array.from({ length: 16 }, (_, index) => reading(
      `2026-11-${String(index + 1).padStart(2, '0')}`,
      'Morning (fasting)',
      80 + index,
    ));
    const dataset = buildChartDataset([...readings].reverse(), 'previous-month');

    expect(dataset.points).toHaveLength(14);
    expect(dataset.points.map(({ date }) => date)).toEqual(readings.slice(2).map(({ date }) => date));
    expect(dataset.labels).toHaveLength(5);
    expect(dataset.labels.every((label) => dataset.points.includes(label))).toBe(true);
    expect(dataset.labels.map(({ label, value }) => [label, value])).toEqual([
      ['2026-11-03', 82],
      ['2026-11-06', 85],
      ['2026-11-09', 88],
      ['2026-11-12', 91],
      ['2026-11-16', 95],
    ]);
  });

  it('renders empty and single-reading charts safely', () => {
    const empty = render(<TrendChart dataset={buildChartDataset([], 'daily')} />);
    expect(empty.container.querySelector('.chart-empty')).toBeInTheDocument();
    expect(empty.container.querySelector('svg.chart-svg')).not.toBeInTheDocument();

    const single = render(<TrendChart dataset={buildChartDataset([
      reading('2026-12-03', 'Morning (fasting)', 100),
    ], 'daily')} />);
    expect(single.container.querySelectorAll('circle')).toHaveLength(1);
    expect(single.container.querySelector('circle')).toHaveAttribute('cx', '350');
    expect(single.container.querySelector('title')).toHaveTextContent('Morning (fasting): 100 mg/dL');
  });
});
