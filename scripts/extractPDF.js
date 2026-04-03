/**
 * Sika PDF Extraction Script
 * Usage: node scripts/extractPDF.js ./path/to/sika-brochure.pdf
 *
 * This script parses your Sika product brochure PDF and generates
 * data/products.json which powers the recommendation engine.
 *
 * After running, review data/products.json and enrich any missing fields.
 */

const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');

const OUTPUT_FILE = path.join(__dirname, '..', 'data', 'products.json');

// ─── Keyword maps for auto-tagging ────────────────────────────────────────────

const APPLICATION_KEYWORDS = {
  waterproofing: ['waterproof', 'water-proof', 'waterproofing', 'damp proof', 'dampproof'],
  bonding: ['bonding', 'bond', 'adhesive', 'glue', 'fix', 'fixing'],
  sealing: ['sealing', 'sealant', 'seal', 'joint seal', 'gap'],
  flooring: ['flooring', 'floor', 'screed', 'self-level', 'self level'],
  repair: ['repair', 'patch', 'crack', 'restoration', 'restore', 'fill'],
  grouting: ['grout', 'grouting', 'tile grout'],
  anchoring: ['anchor', 'anchoring', 'bolt', 'fixing bolt', 'chemical anchor'],
  injection: ['inject', 'injection', 'crack injection', 'resin injection'],
  protection: ['protect', 'protection', 'coating', 'anti-corrosion', 'corrosion'],
  curing: ['curing', 'cure', 'curing compound'],
};

const SUBSTRATE_KEYWORDS = {
  concrete: ['concrete', 'cement', 'cementitious'],
  metal: ['metal', 'steel', 'iron', 'aluminum', 'aluminium', 'stainless'],
  wood: ['wood', 'timber', 'plywood', 'particle board'],
  glass: ['glass', 'glazing'],
  masonry: ['masonry', 'brick', 'block', 'stone', 'render'],
  tile: ['tile', 'ceramic', 'porcelain'],
  plastic: ['plastic', 'pvc', 'polyethylene', 'polypropylene', 'abs'],
  gypsum: ['gypsum', 'plasterboard', 'drywall', 'plaster'],
  foam: ['foam', 'eps', 'polystyrene', 'insulation board'],
};

const ENVIRONMENT_KEYWORDS = {
  indoor: ['indoor', 'interior', 'internal'],
  outdoor: ['outdoor', 'exterior', 'external', 'exposed', 'uv resistant', 'weatherproof'],
  'wet area': ['wet area', 'wet room', 'bathroom', 'shower', 'pool', 'submerged', 'immersion'],
  'high traffic': ['high traffic', 'heavy duty', 'heavy-duty', 'traffic area', 'industrial'],
  'chemical exposure': ['chemical', 'acid', 'alkali', 'solvent', 'chemical resistant'],
  'high temperature': ['high temperature', 'heat resistant', 'fire resistant', 'thermal'],
  'below ground': ['below ground', 'underground', 'basement', 'buried', 'retaining wall'],
};

const PERFORMANCE_KEYWORDS = {
  flexibility: ['flexible', 'flexibility', 'elastic', 'movement joint', 'dynamic crack'],
  'high strength': ['high strength', 'high-strength', 'structural', 'load bearing'],
  'fast cure': ['fast cure', 'rapid', 'quick set', 'fast set', 'early strength'],
  'fire resistance': ['fire resistant', 'fire resistance', 'flame retardant', 'non-combustible'],
  'low shrinkage': ['low shrinkage', 'non-shrink', 'shrinkage compensation'],
  'chemical resistance': ['chemical resistance', 'chemical resistant', 'acid resistant'],
  'uv resistance': ['uv resistant', 'uv resistance', 'colour stable', 'color stable'],
  'non-toxic': ['non-toxic', 'food safe', 'potable water', 'drinking water', 'nsf'],
  thixotropic: ['thixotropic', 'non-sag', 'non sag', 'vertical application'],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function extractTags(text, keywordMap) {
  const lower = text.toLowerCase();
  return Object.keys(keywordMap).filter(tag =>
    keywordMap[tag].some(kw => lower.includes(kw))
  );
}

/**
 * Attempts to split raw PDF text into individual product sections.
 * Sika brochures typically have product names in a consistent pattern.
 * Adjust the regex below if your brochure uses a different format.
 */
function splitIntoProducts(rawText) {
  // Try to split on lines that look like product names:
  // e.g. "Sika® MonoTop-612 N" or "SikaBond®-T8" or "Sikaflex-221"
  const productHeaderRegex = /^(Sika[^\n]{3,60})$/gm;
  const sections = [];
  let lastIndex = 0;
  let lastTitle = null;
  let match;

  while ((match = productHeaderRegex.exec(rawText)) !== null) {
    if (lastTitle !== null) {
      sections.push({ name: lastTitle, text: rawText.slice(lastIndex, match.index).trim() });
    }
    lastTitle = match[1].trim();
    lastIndex = match.index + match[0].length;
  }

  if (lastTitle) {
    sections.push({ name: lastTitle, text: rawText.slice(lastIndex).trim() });
  }

  return sections;
}

function extractDescription(text) {
  // Take first 2-3 meaningful sentences as description
  const sentences = text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 20 && s.length < 300);
  return sentences.slice(0, 3).join(' ');
}

function buildProduct(section, index) {
  const fullText = `${section.name} ${section.text}`;
  return {
    id: `sika-${String(index + 1).padStart(3, '0')}`,
    name: section.name,
    description: extractDescription(section.text) || section.text.slice(0, 200),
    applications: extractTags(fullText, APPLICATION_KEYWORDS),
    substrates: extractTags(fullText, SUBSTRATE_KEYWORDS),
    environments: extractTags(fullText, ENVIRONMENT_KEYWORDS),
    performance: extractTags(fullText, PERFORMANCE_KEYWORDS),
    features: [],   // Enrich manually if needed
    rawText: section.text.slice(0, 500),  // Keep for debugging; remove later if desired
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const pdfPath = process.argv[2];

  if (!pdfPath) {
    console.error('Usage: node scripts/extractPDF.js ./path/to/sika-brochure.pdf');
    process.exit(1);
  }

  if (!fs.existsSync(pdfPath)) {
    console.error(`File not found: ${pdfPath}`);
    process.exit(1);
  }

  console.log(`Reading PDF: ${pdfPath}`);
  const dataBuffer = fs.readFileSync(pdfPath);
  const parsed = await pdfParse(dataBuffer);

  console.log(`Extracted ${parsed.numpages} pages, ${parsed.text.length} characters`);

  const sections = splitIntoProducts(parsed.text);
  console.log(`Found ${sections.length} potential product sections`);

  if (sections.length === 0) {
    console.warn('\nWarning: No product sections detected automatically.');
    console.warn('This may mean the PDF uses a different format.');
    console.warn('Please manually populate data/products.json using the template.');

    // Write raw text to a file for inspection
    const rawOut = path.join(__dirname, '..', 'data', 'raw-extracted.txt');
    fs.writeFileSync(rawOut, parsed.text);
    console.warn(`Raw text saved to: ${rawOut}`);
    process.exit(0);
  }

  const products = sections.map(buildProduct);

  // Ensure data dir exists
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(products, null, 2));

  console.log(`\nSuccess! Saved ${products.length} products to: ${OUTPUT_FILE}`);
  console.log('\nNext steps:');
  console.log('  1. Review data/products.json and fix any missing/incorrect tags');
  console.log('  2. Run: node server.js');
  console.log('  3. Open: http://localhost:3000');
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
