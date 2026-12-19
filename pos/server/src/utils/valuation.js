import { all, get } from '../db/database.js';
import { money } from './http.js';

/**
 * Single source of truth for stock valuation.
 * Only active, stock-tracked products are valued. Negative stock counts as
 * zero so a data-entry error cannot create a negative asset value.
 * When branchId is supplied, the branch_stock table is used instead of the
 * aggregate product stock.
 */
export function getStockValuation(branchId = null) {
  const byBranch = branchId !== null && branchId !== undefined && branchId !== '';
  const source = byBranch ? 'branch_stock bs JOIN products p ON p.id = bs.product_id' : 'products p';
  const quantity = byBranch ? 'bs.quantity' : 'p.stock_quantity';
  const where = `WHERE p.is_active = 1 AND p.track_stock = 1${byBranch ? ' AND bs.branch_id = ?' : ''}`;
  const params = byBranch ? [branchId] : [];

  const row = get(
    `SELECT COUNT(DISTINCT p.id) AS products,
            COALESCE(SUM(CASE WHEN ${quantity} > 0 THEN ${quantity} ELSE 0 END), 0) AS units,
            COALESCE(SUM(CASE WHEN ${quantity} > 0 THEN ${quantity} * p.cost_price ELSE 0 END), 0) AS cost_value,
            COALESCE(SUM(CASE WHEN ${quantity} > 0 THEN ${quantity} * p.selling_price ELSE 0 END), 0) AS retail_value
     FROM ${source} ${where}`,
    ...params
  );

  const costValue = money(row.cost_value);
  const retailValue = money(row.retail_value);
  const potentialProfit = money(retailValue - costValue);

  const categoryRows = all(
    `SELECT COALESCE(c.name, 'Uncategorised') AS category,
            COALESCE(SUM(CASE WHEN ${quantity} > 0 THEN ${quantity} * p.cost_price ELSE 0 END), 0) AS cost_value,
            COALESCE(SUM(CASE WHEN ${quantity} > 0 THEN ${quantity} * p.selling_price ELSE 0 END), 0) AS retail_value
     FROM ${source}
     LEFT JOIN categories c ON c.id = p.category_id
     ${where}
     GROUP BY c.name
     HAVING (cost_value > 0 OR retail_value > 0)
     ORDER BY retail_value DESC`,
    ...params
  );

  return {
    products: row.products,
    units: row.units,
    costValue,
    retailValue,
    potentialProfit,
    markupPercent: costValue > 0 ? money(potentialProfit / costValue * 100) : 0,
    marginPercent: retailValue > 0 ? money(potentialProfit / retailValue * 100) : 0,
    byCategory: categoryRows.map(category => ({
      category: category.category,
      costValue: money(category.cost_value),
      retailValue: money(category.retail_value),
      potentialProfit: money(category.retail_value - category.cost_value)
    }))
  };
}
