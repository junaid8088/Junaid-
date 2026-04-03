const express = require('express');
const cors = require('cors');
const path = require('path');
const { loadProducts, reloadProducts } = require('./src/products');
const { recommend } = require('./src/recommender');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── POST /api/recommend ──────────────────────────────────────────────────────
// Body: { application: string, substrates: string[], environments: string[], performance: string[] }
// Returns: [{ product, score, matchReasons }]

app.post('/api/recommend', (req, res) => {
  const { application, substrates = [], environments = [], performance = [] } = req.body;

  if (!application && substrates.length === 0 && environments.length === 0 && performance.length === 0) {
    return res.status(400).json({ error: 'Please provide at least one requirement.' });
  }

  const requirements = {
    application: application ? [application] : [],
    substrates,
    environments,
    performance,
  };

  const products = loadProducts();
  if (products.length === 0) {
    return res.status(503).json({
      error: 'Product database is empty. Please run the PDF extraction script first.',
    });
  }

  const results = recommend(requirements, products);

  if (results.length === 0) {
    return res.json({ results: [], message: 'No products matched your requirements. Try broadening your search.' });
  }

  res.json({ results });
});

// ─── GET /api/options ─────────────────────────────────────────────────────────
// Returns all available filter options derived from the product database

app.get('/api/options', (req, res) => {
  const products = loadProducts();

  const collect = (field) => [
    ...new Set(products.flatMap(p => p[field] || []))
  ].sort();

  res.json({
    applications: collect('applications'),
    substrates: collect('substrates'),
    environments: collect('environments'),
    performance: collect('performance'),
  });
});

// ─── POST /api/reload ─────────────────────────────────────────────────────────
// Reload products.json without restarting the server (useful after extraction)

app.post('/api/reload', (req, res) => {
  const products = reloadProducts();
  res.json({ message: `Reloaded ${products.length} products.` });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Sika Recommender running at http://localhost:${PORT}`);
  console.log(`Products loaded: ${loadProducts().length}`);
});
