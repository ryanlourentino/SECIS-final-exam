const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { sendReport, escapeText } = require('../report');

const continentsQuery = fs.readFileSync(path.join(__dirname, '../queries/continents.sql'), 'utf8');
const countriesQuery = fs.readFileSync(path.join(__dirname, '../queries/countries.sql'), 'utf8');
const report = {
  key: 'continent',
  title: 'Countries by Continent',
  description: 'Explore the countries represented in the TOP500 dataset across all editions.',
  path: '/countries-by-continent'
};

function continentPicker(names, selected) {
  const options = names.map(name =>
    `<option${name === selected ? ' selected' : ''}>${escapeText(name)}</option>`
  ).join('');

  return `<div class="edition-picker">
    <form action="${report.path}" method="get" hx-get="${report.path}" hx-trigger="change, submit">
      <label for="continent">Continent</label>
      <select id="continent" name="continent">
        ${names.includes(selected) ? '' : '<option disabled selected>Choose a continent</option>'}
        ${options}
      </select>
      <noscript><button type="submit">Apply</button></noscript>
    </form>
  </div>`;
}

function countryTable(selected, rows) {
  const body = rows.map((row, index) => `<tr>
    <td>${index + 1}</td>
    <th scope="row">${escapeText(row.country_name)}</th>
  </tr>`).join('');

  return `<section class="edition">
    <h2 id="country-list">${escapeText(selected)} <span>${rows.length} ${rows.length === 1 ? 'country' : 'countries'}</span></h2>
    <div class="scroll">
      <table class="countries" aria-labelledby="country-list">
        <thead><tr><th scope="col">No.</th><th scope="col">Country</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </section>`;
}

module.exports = async function continent(req, res) {
  const [rows] = await db.query(continentsQuery);
  const names = rows.map(row => row.continent);
  const selected = req.query.continent ?? (names.includes('Asia') ? 'Asia' : names[0]);
  let results;
  if (!names.length) {
    results = '<p>No continents available.</p>';
  } else if (!names.includes(selected)) {
    res.status(400);
    results = '<p role="alert">Choose a continent from the list.</p>';
  } else {
    const [countries] = await db.execute(countriesQuery, [selected]);
    results = countryTable(selected, countries);
  }
  sendReport(req, res, report, continentPicker(names, selected), results);
};
