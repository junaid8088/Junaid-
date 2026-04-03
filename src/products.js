const fs = require('fs');
const path = require('path');

const PRODUCTS_FILE = path.join(__dirname, '..', 'data', 'products.json');

let _cache = null;

function loadProducts() {
  if (_cache) return _cache;

  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.warn('Warning: data/products.json not found. Run the extraction script first:');
    console.warn('  node scripts/extractPDF.js ./your-sika-brochure.pdf');
    return [];
  }

  try {
    _cache = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
    console.log(`Loaded ${_cache.length} products from database`);
    return _cache;
  } catch (err) {
    console.error('Failed to parse products.json:', err.message);
    return [];
  }
}

function reloadProducts() {
  _cache = null;
  return loadProducts();
}

module.exports = { loadProducts, reloadProducts };
