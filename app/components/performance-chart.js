const { editionName } = require('../edition-report');
const exact = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

module.exports = function performanceChart(rows, selected) {
  const peak = Math.max(...rows.map(row => Number(row.performance)));
  const step = Math.max(1, Math.ceil(peak / 5e9));
  const ticks = Array.from({ length: 6 }, (_, i) =>
    `<span class="trend-tick" style="bottom:${i * 20}%">${i ? i * step + 'B' : '0'}</span>`
  ).join('');
  const points = [];
  const years = [];
  const dots = rows.map((row, i) => {
    const x = 100 * i / Math.max(rows.length - 1, 1);
    const y = 100 * row.performance / (step * 5e9);
    points.push(`${x},${100 - y}`);
    if (row.year !== rows[i - 1]?.year) {
      years.push(`<span style="left:${x}%">${row.year}</span>`);
    }
    const label = `${editionName(row)} · ${exact.format(row.performance)} TFlop/s`;
    const active = row.list_id === selected ? ' aria-current="true"' : '';
    const align = x < 40 ? 'left' : x > 60 ? 'right' : 'center';
    return `<a href="/overview?list_id=${row.list_id}" class="point ${align}"${active}
      style="left:${x}%;bottom:${y}%" aria-label="${label}"><span>${label}</span></a>`;
  }).join('');
  return `<div class="trend">
    ${ticks}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="wash" x2="0" y2="1">
        <stop stop-color="#226afa" stop-opacity=".3"/>
        <stop offset="1" stop-color="#226afa" stop-opacity=".03"/>
      </linearGradient></defs>
      <polygon points="0,100 ${points.join(' ')} 100,100" fill="url(#wash)"/>
      <polyline points="${points.join(' ')}" fill="none" stroke="#185fee" stroke-width="3"
        stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg>
    <div class="trend-years">${years.join('')}</div>${dots}
  </div>`;
};
