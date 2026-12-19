import { BUSINESS_CATALOGUES } from './catalogs.js';
import { all, get, run, transaction, getMainBranch, syncProductStock } from './database.js';

export function catalogueTypes() {
  return [
    { slug: 'wines-spirits', label: 'Wines & Spirits (Kenyan brands + Muratina)', preloaded: true },
    ...Object.entries(BUSINESS_CATALOGUES).map(([slug, catalogue]) => ({ slug, label: catalogue.label, preloaded: true }))
  ];
}

/**
 * Load a ready-made catalogue into an installation. Existing products are
 * deactivated (not deleted) so sales history stays intact.
 */
export function applyCatalogue(businessType, { openingStock = 20 } = {}) {
  const types = catalogueTypes();
  const type = types.find(item => item.slug === businessType);
  if (!type) throw new Error(`Unknown business type: ${businessType}`);
  const catalogue = BUSINESS_CATALOGUES[businessType] || null;
  const main = getMainBranch();
  if (!main) throw new Error('Main branch not found');
  const now = new Date().toISOString();

  return transaction(() => {
    run('UPDATE products SET is_active = 0, updated_at = ? WHERE is_active = 1', now);
    let created = 0;

    const addProduct = (name, category, unit, cost, price, reorderLevel, reorderQty) => {
      if (!get('SELECT id FROM categories WHERE name = ?', category)) {
        run('INSERT INTO categories (name, description, sort_order, is_active, created_at, updated_at) VALUES (?, ?, 0, 1, ?, ?)',
          category, type.label, now, now);
      }
      const categoryId = get('SELECT id FROM categories WHERE name = ?', category).id;
      let sku;
      let sequence = created + 1;
      do {
        sku = `CAT-${businessType.toUpperCase().slice(0, 3)}-${String(sequence).padStart(4, '0')}`;
        sequence++;
      } while (get('SELECT id FROM products WHERE sku = ?', sku));
      const stock = Math.max(openingStock, Number(reorderLevel) || 0);
      const result = run(
        `INSERT INTO products (sku, barcode, name, category_id, supplier_id, unit, cost_price, selling_price, stock_quantity,
          reorder_level, reorder_quantity, track_stock, is_active, description, created_at, updated_at)
         VALUES (?, '', ?, ?, NULL, ?, ?, ?, 0, ?, ?, 1, 1, ?, ?, ?)`,
        sku, name, categoryId, unit, cost, price, reorderLevel, reorderQty, type.label, now, now
      );
      const productId = Number(result.lastInsertRowid);
      run(`INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`,
        main.id, productId, stock, now);
      syncProductStock(productId);
      run(`INSERT INTO stock_movements (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
           VALUES (?, 'RECEIPT', ?, ?, ?, 'CATALOGUE', ?, 1, ?, ?)`,
        productId, stock, stock, cost, `${type.label} preloaded catalogue`, main.id, now);
      created++;
    };

    if (catalogue) {
      for (const [name, category, unit, cost, price, reorderLevel, reorderQty] of catalogue.products) {
        addProduct(name, category, unit, cost, price, reorderLevel, reorderQty);
      }
    } else {
      const rows = all('SELECT * FROM products WHERE is_active = 0 ORDER BY id');
      for (const product of rows) {
        if (product.category_id) {
          const category = get('SELECT name FROM categories WHERE id = ?', product.category_id);
          if (category) addProduct(product.name, category.name, product.unit, product.cost_price, product.selling_price, product.reorder_level, product.reorder_quantity);
        }
      }
    }

    run(`INSERT INTO settings (key, value, updated_at) VALUES ('businessType', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      JSON.stringify(businessType), now);
    return { businessType, label: type.label, created };
  });
}
