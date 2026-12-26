const { editionName } = require('../edition-report');

module.exports = function rankingChart(rows) {
  const ranks = rows.filter(row => row.rank !== null).map(row => row.rank);
  const best = Math.min(...ranks);
  const worst = Math.max(...ranks);
  const step = Math.max(1, Math.ceil((worst - best) / 4));
  const intervals = Math.max(2, Math.ceil((worst - best) / step));
  const top = Math.max(1, Math.min(best, 500 - intervals * step));
  const y = rank => `${10 + 76 * (rank - top) / (intervals * step)}%`;
  const x = i => `${rows.length === 1 ? 50 : 100 * i / (rows.length - 1)}%`;

  const grid = Array.from({ length: intervals + 1 }, (_, i) => {
    const rank = top + i * step;
    return `<line x1="0" x2="100%" y1="${y(rank)}" y2="${y(rank)}" stroke="#dce5f1"/>
      <text x="-10" y="${y(rank)}" dy="4" text-anchor="end">#${rank}</text>`;
  }).join('');

  const lines = [];
  const points = [];
  const labels = [];
  rows.forEach((row, i) => {
    const previous = rows[i - 1];
    if (!previous || previous.year !== row.year) {
      labels.push(`<text x="${x(i)}" y="100%" text-anchor="middle">${row.year}</text>`);
    }
    if (row.rank === null) return;
    if (previous && previous.rank !== null) {
      lines.push(`<line x1="${x(i - 1)}" y1="${y(previous.rank)}" x2="${x(i)}" y2="${y(row.rank)}"/>`);
    }
    const label = `${editionName(row)}, rank ${row.rank}`;
    points.push(`<circle cx="${x(i)}" cy="${y(row.rank)}" r="5"><title>${label}</title></circle>`);
  });

  return `<section class="edition history-chart">
    <h2>Ranking over Time</h2>
    <div class="plot"><svg role="img" aria-label="Ranking from ${editionName(rows[0])} to ${editionName(rows.at(-1))}. Exact ranks follow in the table.">
      ${grid}<g class="years">${labels.join('')}</g>
      <g stroke="#285fdb" stroke-width="3">${lines.join('')}</g>
      ${points.join('')}
    </svg></div>
  </section>`;
};
