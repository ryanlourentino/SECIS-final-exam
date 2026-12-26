const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { editionReport, editionName, escapeText } = require('../edition-report');
const performanceChart = require('../components/performance-chart');
const donutChart = require('../components/donut-chart');
const barChart = require('../components/bar-chart');

const sql = name => fs.readFileSync(path.join(__dirname, '../queries', name + '.sql'), 'utf8');
const summary = sql('overview-summary');
const segments = sql('segment');
const countries = sql('top-countries');
const manufacturers = sql('top-manufacturers');
const rankings = sql('rank');

const icons = {
  systems: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  countries: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
  sites: '<rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M15 6.5h.2m3 0h.2m-3.2 11h.2m3 0h.2"/>',
  performance: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>'
};

function metric(key, label, href, current, previous) {
  const performance = key === 'performance';
  const value = Number(current[key]);
  const display = performance ? (value / 1e9).toFixed(2) + 'B' : value;
  let change = '';
  if (previous && value !== Number(previous[key])) {
    const difference = value - previous[key];
    const magnitude = performance
      ? (100 * Math.abs(difference) / previous[key]).toFixed(1) + '%'
      : Math.abs(difference);
    const compare = `/edition-comparison?earlier_year=${previous.year}&amp;earlier_month=${previous.month}`
      + `&amp;later_year=${current.year}&amp;later_month=${current.month}`;
    change = `<a class="metric-change" href="${compare}" aria-label="Compare ${editionName(previous)} and ${editionName(current)}">
      <small class="${difference > 0 ? 'gain' : 'loss'}" title="Compared with ${editionName(previous)}">
      ${difference > 0 ? '↑' : '↓'} ${magnitude}</small></a>`;
  }
  return `<div class="metric">
    <svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>
    <div><a class="metric-link" href="${href}"><span>${label}</span></a><div class="metric-value"><strong>${display}</strong>${change}</div></div>
  </div>`;
}

function topSystems(rows, href) {
  const body = rows.map(row => `<tr>
    <th scope="row">${row.rank}</th>
    <td><a class="history-link" href="/ranking-history?system_id=${row.system_id}"
      title="${escapeText(row.computer)}">${escapeText(row.computer.split(',')[0])}</a></td>
    <td>${escapeText(row.country_name)}</td><td>${escapeText(row.manufacturer)}</td>
  </tr>`).join('');
  return `<section class="overview-panel top-systems">
    <h2 id="top-five">Top 5 Supercomputers <a href="${href}">View all →</a></h2>
    <div class="scroll"><table aria-labelledby="top-five">
      <thead><tr><th scope="col">Rank</th><th scope="col">Supercomputer</th>
        <th scope="col">Country</th><th scope="col">Manufacturer</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div>
  </section>`;
}

module.exports = editionReport({
  key: 'overview',
  title: 'Overview',
  path: '/overview',
  allowAll: false,
  pushUrl: true,
  async results(edition) {
    const id = edition.list_id;
    const [[timeline], [distribution], [places], [makers], [systems]] = await Promise.all([
      db.query(summary), db.execute(segments, [id]), db.execute(countries, [id]),
      db.execute(manufacturers, [id]), db.execute(rankings, [id, 1, 5])
    ]);
    const index = timeline.findIndex(row => row.list_id === id);
    if (index < 0) return '<p>No ranked systems in this edition.</p>';
    const current = timeline[index];
    const previous = timeline[index - 1];
    const all = `/search-by-rank?list_id=${id}&amp;min=1&amp;max=${current.systems}`;

    return `<div class="overview" hx-boost="true" hx-target="body" hx-swap="innerHTML show:top">
      <div class="metrics">
        ${metric('systems', 'Supercomputers', all, current, previous)}
        ${metric('countries', 'Countries', '/countries-by-continent', current, previous)}
        ${metric('sites', 'Sites', `/systems-by-site?list_id=${id}`, current, previous)}
        ${metric('performance', 'Total Rₘₐₓ (TFlop/s)', `/rmax-by-region?list_id=${id}`, current, previous)}
      </div>
      <div class="visuals">
        <section class="overview-panel">
          <h2>Performance over Time</h2>
          <div class="axis-name">Total Rₘₐₓ (TFlop/s)</div>
          ${performanceChart(timeline, id)}
        </section>
        <a class="overview-panel" href="/systems-by-segment?list_id=${id}">
          <h2>Systems by Segment</h2>
          ${donutChart(distribution, current.systems)}
        </a>
      </div>
      <div class="leaders">
        <section class="overview-panel"><h2>Top Countries</h2>${barChart(places, id)}</section>
        <section class="overview-panel makers"><h2>Top Manufacturers</h2>${barChart(makers)}</section>
      </div>
      ${topSystems(systems, all)}
    </div>`;
  }
});
