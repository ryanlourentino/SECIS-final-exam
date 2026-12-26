const express = require('express');
const path = require('node:path');
const overview = require('./routes/overview');
const region = require('./routes/region');
const segment = require('./routes/segment');
const continent = require('./routes/continent');
const site = require('./routes/site');
const rank = require('./routes/rank');
const { history, search } = require('./routes/history');
const comparison = require('./routes/comparison');

const app = express();

app.get(['/', '/overview'], overview);
app.get('/rmax-by-region', region);
app.get('/systems-by-segment', segment);
app.get('/countries-by-continent', continent);
app.get('/systems-by-site', site);
app.get('/search-by-rank', rank);
app.get('/ranking-history', history);
app.get('/edition-comparison', comparison);
app.get('/ranking-history/search', search);
app.get('/htmx.min.js', (req, res) => {
  res.sendFile(require.resolve('htmx.org/dist/htmx.min.js'));
});
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(500).send('Could not load the report. Please try again.');
});

app.listen(3000, () => console.log('TOP500 Explorer listening on port 3000'));
