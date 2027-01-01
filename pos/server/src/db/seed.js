import bcrypt from 'bcryptjs';
import { DEFAULT_ROLES, DEFAULT_SETTINGS } from '../config/constants.js';
import { BUSINESS_CATALOGUES, RESTAURANT_PORTIONS, BOUTIQUE_PRODUCT_IMAGES, TENWI_STORE_CONTENT } from './catalogs.js';
import { getEdition } from '../config/edition.js';
import { BEE_HONEY_OPENING_STOCK } from './bee-honey-opening.js';

const CATEGORIES = [
  ['Beer', 'Lagers and pale beers', 1],
  ['Stout', 'Dark stouts and porters', 2],
  ['Cider & RTD', 'Ready-to-drink ciders and mixes', 3],
  ['Vodka', 'Vodka spirits', 4],
  ['Gin', 'London dry and flavoured gins', 5],
  ['Whisky', 'Whisky and bourbon', 6],
  ['Rum', 'Dark, gold and spiced rums', 7],
  ['Brandy & Cognac', 'Brandies and cognacs', 8],
  ['Tequila', 'Tequila and mezcal', 9],
  ['Red Wine', 'Red table wines', 10],
  ['White Wine', 'White table wines', 11],
  ['Rosé & Sparkling', 'Rose and sparkling wines', 12],
  ['Traditional Brews', 'Kenyan traditional alcoholic brews', 13],
  ['Soft Drinks', 'Sodas and mixers', 14],
  ['Water', 'Bottled water', 15],
  ['Energy Drinks', 'Energy drinks', 16],
  ['Bar Snacks', 'Food and snacks served at the bar', 17]
];

const SUPPLIERS = [
  ['East African Breweries Ltd (EABL)', 'Sales Desk', '0800 597 000', 'sales@eabl.com', 'Nairobi, Kenya', 'Tusker, Pilsner, Castle, Lion, White Cap, Guinness'],
  ['Kenya Breweries Ltd', 'Orders', '020 327 6000', 'orders@kbl.co.ke', 'Nairobi, Kenya', 'Beer distributor'],
  ['Keroche Breweries Ltd', 'Customer Care', '0722 201 000', 'info@kerochebrewery.com', 'Naivasha, Kenya', 'Summit, Salzburg, Vienna and local spirits'],
  ['Diageo Kenya', 'Trade Marketing', '0800 720 000', 'info@diageo.com', 'Nairobi, Kenya', 'Smirnoff, Gilbey’s, Jameson, Captain Morgan, Johnnie Walker'],
  ['Pernod Ricard Kenya', 'Key Accounts', '020 367 1000', 'info@pernod-ricard.com', 'Nairobi, Kenya', 'Absolut, Chivas, Glenfiddich, Martell, Jacob’s Creek'],
  ['Bacardi Kenya', 'Distributor', '020 444 1000', 'info@bacardi.com', 'Nairobi, Kenya', 'Bacardi, Grey Goose, Cîroc, Patrón'],
  ['Nairobi Wine Traders', 'Joseph Mwangi', '0722 456 789', 'sales@nairobiwinetraders.co.ke', 'Industrial Area, Nairobi', 'South African and Chilean wines'],
  ['City Market Wholesalers', 'Mercy Wanjiku', '0711 222 333', 'orders@citymarket.co.ke', 'City Market, Nairobi', 'General drinks and snacks wholesaler'],
  ['Muratina Farmers Cooperative', 'Peter Kariuki', '0725 111 222', 'info@muratinacoop.co.ke', 'Murang’a, Kenya', 'Fresh muratina and traditional brews'],
  ['Highland Water Supplies', 'Orders', '0733 900 100', 'sales@highlandwater.co.ke', 'Nairobi, Kenya', 'Bottled water'],
  ['Delta distributors', 'Anthony Ochieng', '0790 456 123', 'delta.distributors@gmail.com', 'Mombasa Road, Nairobi', 'Soft drinks, energy drinks and snacks']
];

// [name, category, unit, costPrice, sellingPrice, reorderLevel, reorderQty, supplierIndex]
const PRODUCTS = [
  // Beer
  ['Tusker Lager 500ml', 'Beer', 'btl', 130, 250, 24, 48, 0],
  ['Tusker Lite 500ml', 'Beer', 'btl', 130, 250, 24, 48, 0],
  ['Tusker Malt 500ml', 'Beer', 'btl', 150, 280, 18, 36, 0],
  ['Pilsner Lager 500ml', 'Beer', 'btl', 125, 240, 24, 48, 0],
  ['Pilsner Ice 500ml', 'Beer', 'btl', 130, 250, 18, 36, 0],
  ['Castle Lite 500ml', 'Beer', 'btl', 125, 240, 24, 48, 0],
  ['Castle Free 500ml', 'Beer', 'btl', 125, 240, 12, 36, 0],
  ['Lion Beer 500ml', 'Beer', 'btl', 110, 220, 24, 48, 0],
  ['Lion Lemon 500ml', 'Beer', 'btl', 110, 220, 12, 36, 0],
  ['White Cap 500ml', 'Beer', 'btl', 110, 220, 24, 48, 0],
  ['White Cap Lite 500ml', 'Beer', 'btl', 110, 220, 12, 36, 0],
  ['Mosi Lager 500ml', 'Beer', 'btl', 110, 220, 18, 36, 0],
  ['Summit Lager 500ml', 'Beer', 'btl', 105, 210, 18, 36, 2],
  ['Summit Malt 500ml', 'Beer', 'btl', 115, 220, 12, 24, 2],
  ['Balimi Lager 500ml', 'Beer', 'btl', 100, 200, 12, 24, 2],
  ['Nairobi Lager 500ml', 'Beer', 'btl', 100, 200, 12, 24, 2],
  ['Kibo Lager 500ml', 'Beer', 'btl', 100, 200, 12, 24, 2],
  ['Safari Lager 500ml', 'Beer', 'btl', 100, 200, 12, 24, 2],
  ['Salzburg Lager 500ml', 'Beer', 'btl', 105, 210, 12, 24, 2],

  // Stout
  ['Castle Milk Stout 500ml', 'Stout', 'btl', 145, 270, 18, 36, 0],
  ['Lion Stout 500ml', 'Stout', 'btl', 130, 250, 18, 36, 0],
  ['Guinness Foreign Extra 500ml', 'Stout', 'btl', 180, 330, 12, 24, 0],

  // Cider & RTD
  ['Somersby Apple Cider 330ml', 'Cider & RTD', 'btl', 120, 240, 12, 24, 7],
  ['Somersby Pear Cider 330ml', 'Cider & RTD', 'btl', 120, 240, 12, 24, 7],
  ['Strongbow Apple Cider 330ml', 'Cider & RTD', 'btl', 130, 250, 12, 24, 7],
  ['Rekorderlig Cider 500ml', 'Cider & RTD', 'btl', 180, 320, 8, 24, 7],
  ['Smirnoff Ice 275ml', 'Cider & RTD', 'btl', 120, 230, 12, 24, 3],
  ['Bacardi Breezer 275ml', 'Cider & RTD', 'btl', 130, 240, 12, 24, 5],
  ['Savanna Dry Cider 330ml', 'Cider & RTD', 'btl', 120, 230, 12, 24, 7],
  ['Hunters Dry 330ml', 'Cider & RTD', 'btl', 120, 230, 12, 24, 7],
  ['Redds Apple Cider 330ml', 'Cider & RTD', 'btl', 120, 230, 12, 24, 7],

  // Vodka
  ['Smirnoff Vodka 750ml', 'Vodka', 'btl', 950, 1600, 6, 12, 3],
  ['Smirnoff Vodka 375ml', 'Vodka', 'btl', 500, 850, 8, 12, 3],
  ['Absolut Vodka 750ml', 'Vodka', 'btl', 1600, 2700, 4, 8, 4],
  ['Belvedere Vodka 750ml', 'Vodka', 'btl', 2000, 3400, 3, 6, 4],
  ['Cîroc Vodka 750ml', 'Vodka', 'btl', 2200, 3800, 3, 6, 5],
  ['Grey Goose Vodka 750ml', 'Vodka', 'btl', 2200, 3800, 3, 6, 5],
  ['Gilbey’s Vodka 750ml', 'Vodka', 'btl', 700, 1200, 6, 12, 3],

  // Gin
  ['Gilbey’s London Dry Gin 750ml', 'Gin', 'btl', 800, 1400, 6, 12, 3],
  ['Gordon’s London Dry Gin 750ml', 'Gin', 'btl', 900, 1500, 6, 12, 3],
  ['Tanqueray London Dry Gin 750ml', 'Gin', 'btl', 1700, 2900, 4, 8, 4],
  ['Bombay Sapphire Gin 750ml', 'Gin', 'btl', 1700, 2900, 4, 8, 4],
  ['Hendrick’s Gin 750ml', 'Gin', 'btl', 2200, 3600, 3, 6, 4],

  // Whisky
  ['Jameson Irish Whiskey 750ml', 'Whisky', 'btl', 1800, 3000, 4, 8, 3],
  ['Johnnie Walker Red Label 750ml', 'Whisky', 'btl', 1700, 2900, 4, 8, 3],
  ['Johnnie Walker Black Label 750ml', 'Whisky', 'btl', 2900, 4800, 3, 6, 3],
  ['Jack Daniel’s Old No.7 750ml', 'Whisky', 'btl', 2600, 4300, 3, 6, 5],
  ['Glenfiddich 12 Year Old 750ml', 'Whisky', 'btl', 3600, 6000, 2, 6, 4],
  ['The Macallan 12 Year Old 750ml', 'Whisky', 'btl', 4800, 8000, 2, 4, 4],
  ['Chivas Regal 12 Year Old 750ml', 'Whisky', 'btl', 3000, 5000, 3, 6, 4],
  ['Jägermeister 750ml', 'Whisky', 'btl', 2000, 3400, 3, 6, 4],

  // Rum
  ['Captain Morgan Spiced Rum 750ml', 'Rum', 'btl', 1500, 2500, 4, 8, 3],
  ['Bacardi Superior Rum 750ml', 'Rum', 'btl', 1500, 2500, 4, 8, 5],
  ['Bacardi Gold Rum 750ml', 'Rum', 'btl', 1600, 2700, 4, 8, 5],
  ['Mount Gay Eclipse Rum 750ml', 'Rum', 'btl', 1900, 3200, 3, 6, 5],
  ['Diplomático Reserva Rum 750ml', 'Rum', 'btl', 2800, 4600, 2, 6, 5],

  // Brandy & Cognac
  ['Hennessy VS 750ml', 'Brandy & Cognac', 'btl', 3200, 5400, 3, 6, 4],
  ['Hennessy VSOP 750ml', 'Brandy & Cognac', 'btl', 4800, 8000, 2, 4, 4],
  ['Martell VSOP 750ml', 'Brandy & Cognac', 'btl', 4000, 6800, 2, 4, 4],
  ['Rémy Martin VSOP 750ml', 'Brandy & Cognac', 'btl', 4200, 7000, 2, 4, 4],
  ['Courvoisier VSOP 750ml', 'Brandy & Cognac', 'btl', 3800, 6400, 2, 4, 4],
  ['Kenya Cane Cane Spirit 750ml', 'Brandy & Cognac', 'btl', 900, 1500, 8, 12, 3],
  ['Kenya Cane Orange 750ml', 'Brandy & Cognac', 'btl', 950, 1600, 6, 12, 3],

  // Tequila
  ['Jose Cuervo Especial Silver 750ml', 'Tequila', 'btl', 1800, 3000, 3, 6, 5],
  ['Jose Cuervo Especial Gold 750ml', 'Tequila', 'btl', 1800, 3000, 3, 6, 5],
  ['Patrón Silver Tequila 750ml', 'Tequila', 'btl', 4200, 7000, 2, 4, 5],
  ['Don Julio Blanco Tequila 750ml', 'Tequila', 'btl', 4500, 7500, 2, 4, 5],
  ['Olmeca Altos Tequila 750ml', 'Tequila', 'btl', 2400, 4000, 3, 6, 5],

  // Red Wine
  ['Casillero del Diablo Cabernet 750ml', 'Red Wine', 'btl', 1100, 1900, 6, 12, 6],
  ['First Cape Cabernet Sauvignon 750ml', 'Red Wine', 'btl', 700, 1200, 8, 12, 6],
  ['Four Cousins Red 750ml', 'Red Wine', 'btl', 750, 1300, 8, 12, 6],
  ['Nederburg Cabernet Sauvignon 750ml', 'Red Wine', 'btl', 900, 1500, 6, 12, 6],
  ['Drostdy-Hof Pinotage 750ml', 'Red Wine', 'btl', 950, 1600, 6, 12, 6],
  ['KWV Cabernet Sauvignon 750ml', 'Red Wine', 'btl', 800, 1400, 6, 12, 6],

  // White Wine
  ['Casillero del Diablo Sauvignon Blanc 750ml', 'White Wine', 'btl', 1100, 1900, 6, 12, 6],
  ['First Cape Chenin Blanc 750ml', 'White Wine', 'btl', 700, 1200, 8, 12, 6],
  ['Four Cousins White 750ml', 'White Wine', 'btl', 750, 1300, 8, 12, 6],
  ['Nederburg Sauvignon Blanc 750ml', 'White Wine', 'btl', 900, 1500, 6, 12, 6],
  ['Obikwa Sauvignon Blanc 750ml', 'White Wine', 'btl', 650, 1100, 8, 12, 6],

  // Rose & Sparkling
  ['Casillero del Diablo Rosé 750ml', 'Rosé & Sparkling', 'btl', 1100, 1900, 6, 12, 6],
  ['Four Cousins Rosé 750ml', 'Rosé & Sparkling', 'btl', 750, 1300, 8, 12, 6],
  ['G.H. Mumm Brut Champagne 750ml', 'Rosé & Sparkling', 'btl', 4500, 7500, 2, 6, 6],
  ['Moët & Chandon Brut 750ml', 'Rosé & Sparkling', 'btl', 6000, 10000, 2, 4, 6],

  // Traditional brews
  ['Muratina (Fresh, 1 Litre)', 'Traditional Brews', 'litre', 150, 400, 10, 20, 8],
  ['Muratina (Gourd, 5 Litres)', 'Traditional Brews', 'gourd', 600, 1600, 4, 10, 8],
  ['Busaa (Traditional Brew, 1 L)', 'Traditional Brews', 'litre', 120, 300, 8, 16, 8],
  ['Chang’a (Local Spirit, 375ml)', 'Traditional Brews', 'btl', 300, 700, 6, 12, 8],
  ['Kachasu (Local Spirit, 500ml)', 'Traditional Brews', 'btl', 350, 800, 6, 12, 8],

  // Soft drinks
  ['Coca-Cola 500ml', 'Soft Drinks', 'btl', 60, 120, 24, 48, 10],
  ['Coca-Cola Zero 500ml', 'Soft Drinks', 'btl', 60, 120, 18, 36, 10],
  ['Fanta Orange 500ml', 'Soft Drinks', 'btl', 60, 120, 24, 48, 10],
  ['Sprite 500ml', 'Soft Drinks', 'btl', 60, 120, 18, 36, 10],
  ['Stoney Ginger Beer 500ml', 'Soft Drinks', 'btl', 70, 130, 18, 36, 10],
  ['Solo Lemon 500ml', 'Soft Drinks', 'btl', 60, 120, 18, 36, 10],
  ['Orijin Original 500ml', 'Soft Drinks', 'btl', 80, 150, 12, 24, 10],

  // Water
  ['Highland Spring Water 500ml', 'Water', 'btl', 35, 90, 24, 48, 9],
  ['National Water 500ml', 'Water', 'btl', 30, 80, 24, 48, 9],

  // Energy drinks
  ['Red Bull 250ml', 'Energy Drinks', 'can', 150, 280, 12, 24, 10],
  ['Rockstar Energy 500ml', 'Energy Drinks', 'can', 140, 260, 12, 24, 10],
  ['Power Play Energy 500ml', 'Energy Drinks', 'can', 100, 200, 12, 24, 10],

  // Snacks
  ['Roasted Peanuts 200g', 'Bar Snacks', 'pack', 120, 250, 10, 20, 7],
  ['Plain Chips 150g', 'Bar Snacks', 'pack', 100, 220, 10, 20, 7],
  ['Beef Skewer (Mchomo)', 'Bar Snacks', 'pcs', 250, 500, 8, 16, 7],
  ['Chapati', 'Bar Snacks', 'pcs', 80, 180, 8, 16, 7],
  ['Mandazi', 'Bar Snacks', 'pcs', 50, 120, 8, 16, 7]
];

export function seedDatabase({ run, get, all, now }) {
  if (get('SELECT COUNT(*) AS c FROM roles')?.c > 0) return false;
  const edition = getEdition();
  const isBeeHoney = edition.edition === 'bee-honey';

  const insertRole = 'INSERT INTO roles (name, description, permissions, is_system, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)';
  for (const role of DEFAULT_ROLES) {
    run(insertRole, role.name, role.description, JSON.stringify(role.permissions), role.is_system, now, now);
  }

  const roleIds = Object.fromEntries(all('SELECT id, name FROM roles').map(r => [r.name, r.id]));
  const mainBranch = get('SELECT id FROM branches WHERE is_main = 1');
  const insertUser = 'INSERT INTO users (username, full_name, email, phone, password_hash, role_id, branch_id, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)';
  const users = edition.accounts
    ? edition.accounts.map(([username, fullName, email, phone, password, role]) => [username, fullName, email, phone, bcrypt.hashSync(password, 10), role])
    : edition.singleAdminOnly
    ? [[edition.adminUsername, 'Administrator', 'admin@beehoney.co.ke', '0729161741', bcrypt.hashSync(edition.adminPassword, 10), 'superuser']]
    : [
        ['admin', 'Super User', 'admin@elytepos.local', '0700000000', bcrypt.hashSync('admin123', 10), 'superuser'],
        ['administrator', 'Branch Administrator', 'administrator@elytepos.local', '0700000004', bcrypt.hashSync('administrator123', 10), 'administrator'],
        ['manager', 'Bar Manager', 'manager@elytepos.local', '0700000001', bcrypt.hashSync('manager123', 10), 'manager'],
        ['cashier', 'Head Cashier', 'cashier@elytepos.local', '0700000002', bcrypt.hashSync('cashier123', 10), 'cashier'],
        ['stockkeeper', 'Stock Keeper', 'stock@elytepos.local', '0700000003', bcrypt.hashSync('stock123', 10), 'stockkeeper']
      ];
  for (const [username, fullName, email, phone, passwordHash, role] of users) {
    run(insertUser, username, fullName, email, phone, passwordHash, roleIds[role], mainBranch?.id ?? null, now, now);
  }

  const businessType = isBeeHoney ? 'bee-honey' : (process.env.ELYTEPOS_BUSINESS_TYPE || edition.businessType || 'wines-spirits');
  const catalogue = BUSINESS_CATALOGUES[businessType] || null;
  const categoryList = catalogue
    ? catalogue.categories.map((name, index) => [name, `${catalogue.label} catalogue`, index + 1])
    : CATEGORIES;

  const insertCategory = 'INSERT INTO categories (name, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)';
  for (const [name, description, sortOrder] of categoryList) {
    run(insertCategory, name, description, sortOrder, now, now);
  }

  const insertSupplier = 'INSERT INTO suppliers (name, contact_person, phone, email, address, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
  if (!catalogue) {
    for (const s of SUPPLIERS) {
      run(insertSupplier, s[0], s[1], s[2], s[3], s[4], s[5], now, now);
    }
  } else if (!isBeeHoney) {
    run(insertSupplier, 'Local Supplier', '', '', '', '', `General supplier for ${catalogue.label}`, now, now);
  }

  const categoryIds = Object.fromEntries(all('SELECT id, name FROM categories').map(c => [c.name, c.id]));
  const supplierIds = all('SELECT id FROM suppliers ORDER BY id').map(s => s.id);

  const insertProduct = `INSERT INTO products
    (sku, barcode, name, category_id, supplier_id, unit, cost_price, selling_price, stock_quantity,
     reorder_level, reorder_quantity, track_stock, is_active, description, image_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, '', ?, ?, ?)`;
  const insertMovement = `INSERT INTO stock_movements
    (product_id, type, quantity, balance_after, unit_cost, reference, note, user_id, branch_id, created_at)
    VALUES (?, 'RECEIPT', ?, ?, ?, 'OPENING STOCK', 'Initial stock on system setup', 1, ?, ?)`;
  const insertBranchStock = `INSERT INTO branch_stock (branch_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(branch_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`;

  const productList = catalogue
    ? catalogue.products.map(p => [...p, null])
    : PRODUCTS;

  productList.forEach((p, index) => {
    const [name, category, unit, cost, price, reorderLevel, reorderQty, supplierIndex] = p;
    const isSpirit = ['Vodka', 'Gin', 'Whisky', 'Rum', 'Brandy & Cognac', 'Tequila', 'Rosé & Sparkling'].includes(category);
    const zeroStock = edition.openingStockZero || ['1', 'true', 'yes'].includes(String(process.env.ELYTEPOS_ZERO_STOCK || '').toLowerCase());
    const stock = zeroStock ? 0 : (isBeeHoney
      ? (BEE_HONEY_OPENING_STOCK[name] || 0)
      : (isSpirit ? 6 + (index % 4) * 3 : 24 + (index % 7) * 12));
    const sku = `ELY-${String(index + 1).padStart(5, '0')}`;
    const supplierId = supplierIndex === null ? (supplierIds[0] ?? null) : (supplierIds[supplierIndex] ?? null);
    const imageUrl = BOUTIQUE_PRODUCT_IMAGES[name] || '';
    const result = run(insertProduct, sku, '', name, categoryIds[category], supplierId, unit,
      cost, price, stock, reorderLevel, reorderQty, imageUrl, now, now);
    const productId = Number(result.lastInsertRowid);
    if (mainBranch) run(insertBranchStock, mainBranch.id, productId, stock, now);
    run(insertMovement, productId, stock, stock, cost, mainBranch?.id ?? null, now);
  });

  if (businessType === 'restaurant') {
    for (const [name, portions] of Object.entries(RESTAURANT_PORTIONS)) {
      run('UPDATE products SET is_portioned = 1, portions = ? WHERE name = ?',
        JSON.stringify(portions), name);
    }
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const finalValue = key === 'businessName' ? edition.businessName
      : key === 'requireShift' ? Boolean(edition.requireShift || isBeeHoney) : value;
    run('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', key, JSON.stringify(finalValue), now);
  }
  run('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', 'businessType', JSON.stringify(businessType), now);
  run(`INSERT INTO settings (key, value, updated_at) VALUES ('requireShift', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    JSON.stringify(Boolean(edition.requireShift || isBeeHoney)), now);

  const storeDefaults = businessType === 'boutique' ? TENWI_STORE_CONTENT : {
    business_name: edition.businessName,
    tagline: 'Freshly prepared, delivered to your door',
    about: 'Order online from our live menu and track every step of your delivery.',
    theme: 'emerald',
    slider_style: 'classic',
    delivery_fee: 0
  };
  run(`INSERT INTO store_settings (id, business_name, tagline, about, address, phone, email, theme, slider_style, business_type, whatsapp_number, delivery_fee, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
    storeDefaults.business_name, storeDefaults.tagline, storeDefaults.about,
    DEFAULT_SETTINGS.address, DEFAULT_SETTINGS.phone, DEFAULT_SETTINGS.email,
    storeDefaults.theme, storeDefaults.slider_style, businessType,
    DEFAULT_SETTINGS.phone, storeDefaults.delivery_fee, now);

  run('INSERT INTO audit_log (user_id, username, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    1, 'admin', 'SYSTEM', 'SETUP', 'database', 'Initial seed data loaded', now);

  return true;
}
