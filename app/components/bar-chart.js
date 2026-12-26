const { escapeText } = require('../report');

module.exports = function barChart(rows, listId) {
  const maximum = Number(rows[0].systems);
  return rows.map(row => {
    const label = escapeText(row.label);
    const bar = `<span>${label}</span>
      <span class="bar-track"><i style="width:${100 * row.systems / maximum}%"></i></span>
      <strong>${row.systems}</strong>`;
    if (row.country_id) {
      return `<a class="bar-row" href="/systems-by-site?list_id=${listId}&amp;country_id=${row.country_id}">${bar}</a>`;
    }
    return `<div class="bar-row">${bar}</div>`;
  }).join('');
};
