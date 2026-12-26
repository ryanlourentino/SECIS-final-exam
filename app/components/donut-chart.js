const { escapeText } = require('../report');

const colors = ['#175ded', '#00ab9d', '#834beb', '#f29941', '#9295ef', '#b9c7da', '#bc588c'];
const labels = ['Research', 'Industry', 'Academic', 'Government', 'Vendor', 'Others'];

module.exports = function donutChart(rows, total) {
  let offset = 0;
  const slices = [];
  const legend = rows.map((row, i) => {
    const label = escapeText(row.segment);
    const index = labels.indexOf(row.segment);
    const color = colors[(index < 0 ? i : index) % colors.length];
    const share = 100 * row.systems / total;
    slices.push(`<circle cx="50" cy="50" r="38" fill="none" stroke="${color}" stroke-width="22"
      pathLength="100" stroke-dasharray="${share} 100" stroke-dashoffset="-${offset}">
      <title>${label} · ${share.toFixed(1)}%</title></circle>`);
    offset += share;
    return `<li><i style="background:${color}"></i>${label}<strong>${row.systems}</strong></li>`;
  }).join('');
  return `<div class="distribution">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g transform="rotate(-90 50 50)">${slices.join('')}</g>
      <text x="50" y="51" text-anchor="middle" dominant-baseline="middle">${total}</text>
    </svg>
    <ul>${legend}</ul>
  </div>`;
};
