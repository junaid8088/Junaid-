/**
 * Recommendation Engine
 * Scores each product against user requirements using weighted tag matching.
 */

// Weight per category — application match matters most
const WEIGHTS = {
  application: 40,
  substrates: 25,
  environments: 20,
  performance: 15,
};

/**
 * Score a single product against the given requirements.
 * Returns a score 0–100 and a list of matched reasons.
 */
function scoreProduct(product, requirements) {
  const matchReasons = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const [category, weight] of Object.entries(WEIGHTS)) {
    const required = requirements[category];
    if (!required || required.length === 0) continue;

    totalWeight += weight;

    const productTags = product[category] || [];
    const matched = required.filter(req =>
      productTags.some(tag => tag.toLowerCase() === req.toLowerCase())
    );

    if (matched.length > 0) {
      // Partial credit: proportion of required tags matched
      const ratio = matched.length / required.length;
      earnedWeight += weight * ratio;
      matchReasons.push(...matched.map(m => ({ category, tag: m })));
    }
  }

  if (totalWeight === 0) return { score: 0, matchReasons: [] };

  const score = Math.round((earnedWeight / totalWeight) * 100);
  return { score, matchReasons };
}

/**
 * Rank all products by relevance to the requirements.
 * Returns top N results with score > 0.
 */
function recommend(requirements, products, topN = 5) {
  const results = products
    .map(product => {
      const { score, matchReasons } = scoreProduct(product, requirements);
      return { product, score, matchReasons };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);

  return results;
}

module.exports = { recommend };
