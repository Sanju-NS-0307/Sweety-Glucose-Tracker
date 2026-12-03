export const CHART_SLOT_ORDER = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

const slotIndex = (slot) => {
  const index = CHART_SLOT_ORDER.indexOf(slot);
  return index === -1 ? CHART_SLOT_ORDER.length : index;
};

function labelIndexes(length) {
  if (length <= 5) return Array.from({ length }, (_, index) => index);
  return [...new Set(Array.from({ length: 5 }, (_, index) => Math.floor(index * (length - 1) / 4)))];
}

export function buildChartDataset(readings, period) {
  const ordered = [...readings].sort((left, right) => (
    left.date.localeCompare(right.date) || slotIndex(left.slot) - slotIndex(right.slot)
  )).slice(-14);

  const points = ordered.map((reading, index) => ({
    ...reading,
    label: period === 'daily' ? reading.slot : reading.date,
    x: ordered.length === 1 ? 350 : 12 + index * (676 / (ordered.length - 1)),
  }));
  const labels = period === 'daily'
    ? points
    : labelIndexes(points.length).map((index) => points[index]);

  return { points, labels };
}
