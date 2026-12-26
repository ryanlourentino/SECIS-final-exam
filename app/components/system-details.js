const { escapeText } = require('../report');
const { editionName } = require('../edition-report');

const performance = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function efficiency(row) {
  if (row.efficiency === null) return '<p>Efficiency unavailable</p>';
  const value = Number(row.efficiency);
  const indicator = Number(row.rmax_tflops) > Number(row.rpeak_tflops)
    ? '<small class="source-warning">Reported Rₘₐₓ exceeds Rₚₑₐₖ in this edition.</small>'
    : `<meter min="0" max="100" value="${value}" aria-label="Performance efficiency"></meter>`;
  return `<div class="efficiency"><span>Efficiency</span><strong>${value.toFixed(1)}%</strong>
    ${indicator}</div>`;
}

function group(title, fields, extra = '') {
  const items = fields.map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${escapeText(String(value))}</dd></div>`
  ).join('');
  return `<section><h3>${title}</h3><dl>${items}</dl>${extra}</section>`;
}

module.exports = function systemDetails(row, appearances, latest) {
  const options = appearances.map(entry =>
    `<option value="${entry.list_id}"${entry.list_id === row.list_id ? ' selected' : ''}>${editionName(entry)}</option>`
  ).join('');
  return `<section id="system-details" class="edition" aria-labelledby="details-title">
    <header>
      <h2 id="details-title">Supercomputer Details</h2>
      <form class="edition-picker" action="/ranking-history" method="get" hx-get="/ranking-history"
          hx-trigger="change" hx-target="#system-details" hx-swap="outerHTML" hx-push-url="true">
        <input type="hidden" name="system_id" value="${row.system_id}">
        <label for="details-edition">Edition</label>
        <select id="details-edition" name="list_id">${options}</select>
        <noscript><button>View</button></noscript>
      </form>
    </header>
    ${row.computer === latest.computer ? '' : `<p>Listed as ${escapeText(row.computer)}</p>`}
    <div class="spec-grid">
      ${group('System information', [
        ['Manufacturer', row.manufacturer], ['Total cores', row.total_cores.toLocaleString('en-US')],
        ['Segment', row.segment], ['Year appeared', row.year_appear]
      ])}
      ${group('Performance', [
        ['Rank', '#' + row.rank],
        ['Rₘₐₓ (TFlop/s)', performance.format(row.rmax_tflops)],
        ['Rₚₑₐₖ (TFlop/s)', performance.format(row.rpeak_tflops)]
      ], efficiency(row))}
      ${group('Location', [
        ['Site', row.site_name], ['Country', row.country_name],
        ['Region', row.region], ['Continent', row.continent]
      ])}
    </div>
  </section>`;
};
