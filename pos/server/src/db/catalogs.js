/**
 * Ready-made product catalogues for each ElytePOS business type.
 * The Wines & Spirits catalogue (with Muratina and other Kenyan brands) lives in seed.js.
 * Product tuple: [name, category, unit, costPrice, sellingPrice, reorderLevel, reorderQuantity]
 */
import { BEE_HONEY_CATEGORIES, BEE_HONEY_PRODUCTS } from './bee-honey.js';

/** Real boutique photography bundled with the storefront (served at /store/images/*). */
export const BOUTIQUE_PRODUCT_IMAGES = {
  'Sunshine Co-ord Set': '/store/images/dress-blue.jpg',
  'Crimson Flow Gown': '/store/images/dress-floral.jpg',
  'Midnight Off-Shoulder Dress': '/store/images/dress-evening.jpg',
  'Crimson Leather Tote': '/store/images/handbag-tan.jpg',
  'Quilted Chain Shoulder Bag': '/store/images/handbag-black.jpg',
  'Sculpted Print Heels': '/store/images/shoes-heels.jpg',
  'Everyday Court Sneakers': '/store/images/sneakers.jpg',
  'Gold Layered Necklace': '/store/images/necklace.jpg',
  'Pearl Statement Necklace': '/store/images/jewellery.jpg',
  'Amber Bloom Eau de Parfum': '/store/images/perfume.jpg',
  'Noir Oud Parfum': '/store/images/perfume-2.jpg',
  'Black Leather Biker Jacket': '/store/images/jacket.jpg',
  'Silk Scarf & Belt Set': '/store/images/accessories.jpg',
  'TenWi Signature Look': '/store/images/model.jpg'
};

export const TENWI_STORE_CONTENT = {
  business_name: 'TenWi Boutique',
  tagline: 'Curated fashion, accessories and little luxuries — delivered to your door',
  about: `TenWi Boutique is a curated fashion boutique bringing together flattering dresses, everyday bags,
footwear, jewellery and signature fragrances in one convenient online shop. Every piece is chosen
for quality, fit and versatility, so your wardrobe feels effortless. Our storefront is linked live
to the boutique's stock, which means the pieces you see are the pieces available right now.`,
  theme: 'rose',
  slider_style: 'boutique',
  business_type: 'boutique',
  delivery_fee: 300
};

export const BUSINESS_CATALOGUES = {
  boutique: {
    label: 'Boutique / Fashion',
    categories: ['Dresses', 'Handbags', 'Shoes', 'Jewellery', 'Fragrances', 'Outerwear', 'Accessories'],
    products: [
      ['Sunshine Co-ord Set', 'Dresses', 'pcs', 2800, 4500, 4, 8],
      ['Crimson Flow Gown', 'Dresses', 'pcs', 3200, 5200, 4, 8],
      ['Midnight Off-Shoulder Dress', 'Dresses', 'pcs', 5600, 8900, 2, 6],
      ['Crimson Leather Tote', 'Handbags', 'pcs', 3000, 4800, 3, 6],
      ['Quilted Chain Shoulder Bag', 'Handbags', 'pcs', 3500, 5600, 3, 6],
      ['Sculpted Print Heels', 'Shoes', 'pair', 2400, 3900, 3, 6],
      ['Everyday Court Sneakers', 'Shoes', 'pair', 2600, 4200, 3, 6],
      ['Gold Layered Necklace', 'Jewellery', 'pcs', 1400, 2400, 5, 10],
      ['Pearl Statement Necklace', 'Jewellery', 'set', 1900, 3100, 4, 8],
      ['Amber Bloom Eau de Parfum', 'Fragrances', 'btl', 4200, 6500, 3, 6],
      ['Noir Oud Parfum', 'Fragrances', 'btl', 3700, 5800, 3, 6],
      ['Black Leather Biker Jacket', 'Outerwear', 'pcs', 3400, 5400, 3, 6],
      ['Silk Scarf & Belt Set', 'Accessories', 'set', 1300, 2100, 5, 10],
      ['TenWi Signature Look', 'Accessories', 'pcs', 4800, 7500, 2, 4]
    ]
  },
  'mini-supermarket': {
    label: 'Mini-Supermarket / Retail Shop',
    categories: ['Beverages', 'Groceries', 'Snacks', 'Household', 'Personal Care'],
    products: [
      ['Coca-Cola 500ml', 'Beverages', 'btl', 60, 120, 24, 48],
      ['Fanta Orange 500ml', 'Beverages', 'btl', 60, 120, 24, 48],
      ['Sprite 500ml', 'Beverages', 'btl', 60, 120, 18, 36],
      ['Minute Maid Mango 1L', 'Beverages', 'pack', 130, 220, 12, 24],
      ['Tropical Heat Juice 1L', 'Beverages', 'pack', 140, 230, 12, 24],
      ['Maize Flour 2kg', 'Groceries', 'pack', 120, 175, 20, 40],
      ['Wheat Flour 2kg', 'Groceries', 'pack', 130, 190, 15, 30],
      ['Rice Pishori 2kg', 'Groceries', 'pack', 230, 320, 12, 24],
      ['Sugar 1kg', 'Groceries', 'pack', 145, 200, 20, 40],
      ['Cooking Oil 1L', 'Groceries', 'btl', 320, 420, 12, 24],
      ['Salt 1kg', 'Groceries', 'pack', 25, 45, 15, 30],
      ['Unga porridge mix 1kg', 'Groceries', 'pack', 150, 220, 10, 20],
      ['Omo detergent 1kg', 'Household', 'pack', 260, 350, 10, 20],
      ['Bar soap 800g', 'Household', 'bar', 180, 250, 12, 24],
      ['Toilet paper 4-pack', 'Household', 'pack', 110, 180, 12, 24],
      ['Jik bleach 750ml', 'Household', 'btl', 120, 180, 8, 16],
      ['Colgate toothpaste 100ml', 'Personal Care', 'tube', 150, 230, 8, 16],
      ['Geisha soap bar', 'Personal Care', 'bar', 45, 80, 15, 30],
      ['Nivea lotion 200ml', 'Personal Care', 'btl', 320, 450, 6, 12],
      ['Tissue pack 10s', 'Personal Care', 'pack', 60, 100, 12, 24],
      ['Tropical Heat crisps 75g', 'Snacks', 'pack', 55, 100, 15, 30],
      ['Peanuts 200g', 'Snacks', 'pack', 120, 200, 10, 20],
      ['Digestive biscuits 200g', 'Snacks', 'pack', 80, 140, 10, 20],
      ['Chewing gum pack', 'Snacks', 'pack', 35, 70, 20, 40]
    ]
  },
  hardware: {
    label: 'Hardware Store',
    categories: ['Building Materials', 'Tools', 'Plumbing', 'Electrical', 'Paint', 'Fasteners'],
    products: [
      ['Cement 50kg', 'Building Materials', 'bag', 620, 720, 20, 40],
      ['Lime 25kg', 'Building Materials', 'bag', 350, 450, 10, 20],
      ['Sand bag 50kg', 'Building Materials', 'bag', 60, 120, 20, 40],
      ['Ballast 50kg', 'Building Materials', 'bag', 80, 150, 15, 30],
      ['Iron sheets 30g', 'Building Materials', 'pcs', 900, 1300, 10, 20],
      ['D8 reinforcement bar 12m', 'Building Materials', 'pcs', 900, 1200, 10, 20],
      ['Claw hammer', 'Tools', 'pcs', 300, 500, 5, 10],
      ['Screwdriver set', 'Tools', 'set', 350, 600, 5, 10],
      ['Tape measure 5m', 'Tools', 'pcs', 150, 280, 8, 16],
      ['Hacksaw', 'Tools', 'pcs', 250, 420, 5, 10],
      ['Wheelbarrow', 'Tools', 'pcs', 2500, 3500, 3, 6],
      ['Spade', 'Tools', 'pcs', 400, 650, 5, 10],
      ['PVC pipe 1/2 inch', 'Plumbing', 'pcs', 100, 180, 15, 30],
      ['Tap chrome', 'Plumbing', 'pcs', 350, 550, 8, 16],
      ['Elbow joint 1/2', 'Plumbing', 'pcs', 25, 50, 20, 40],
      ['Cistern valve', 'Plumbing', 'pcs', 500, 800, 5, 10],
      ['Light bulb 9W', 'Electrical', 'pcs', 150, 250, 12, 24],
      ['Extension socket 4-way', 'Electrical', 'pcs', 300, 500, 6, 12],
      ['Electrical tape', 'Electrical', 'roll', 30, 60, 20, 40],
      ['Switch socket 13A', 'Electrical', 'pcs', 120, 220, 10, 20],
      ['Wall paint 4L', 'Paint', 'tin', 1800, 2500, 4, 8],
      ['Brush 4 inch', 'Paint', 'pcs', 150, 250, 8, 16],
      ['Turpentine 1L', 'Paint', 'btl', 250, 380, 5, 10],
      ['Nails 2 inch 1kg', 'Fasteners', 'kg', 140, 220, 10, 20],
      ['Nails 4 inch 1kg', 'Fasteners', 'kg', 160, 250, 10, 20],
      ['Hinges pair', 'Fasteners', 'pair', 80, 150, 12, 24]
    ]
  },
  cosmetics: {
    label: 'Cosmetics & Beauty Supply',
    categories: ['Skin Care', 'Hair Care', 'Makeup', 'Fragrance', 'Nails', 'Tools'],
    products: [
      ['Nivea lotion 400ml', 'Skin Care', 'btl', 550, 800, 6, 12],
      ['Vaseline 100ml', 'Skin Care', 'btl', 150, 250, 10, 20],
      ['Sunscreen SPF50 100ml', 'Skin Care', 'btl', 800, 1200, 4, 8],
      ['Facial cleanser 150ml', 'Skin Care', 'btl', 600, 900, 5, 10],
      ['Aloe gel 120ml', 'Skin Care', 'btl', 250, 400, 8, 16],
      ['Shampoo 400ml', 'Hair Care', 'btl', 450, 700, 6, 12],
      ['Conditioner 400ml', 'Hair Care', 'btl', 450, 700, 6, 12],
      ['Dark & Lovely relaxer kit', 'Hair Care', 'kit', 700, 1100, 4, 8],
      ['Hair food 150ml', 'Hair Care', 'btl', 200, 350, 8, 16],
      ['Lipstick', 'Makeup', 'pcs', 250, 450, 10, 20],
      ['Foundation 30ml', 'Makeup', 'pcs', 700, 1100, 5, 10],
      ['Mascara', 'Makeup', 'pcs', 400, 650, 6, 12],
      ['Eye pencil', 'Makeup', 'pcs', 150, 280, 10, 20],
      ['Powder compact', 'Makeup', 'pcs', 500, 800, 5, 10],
      ['Perfume 50ml', 'Fragrance', 'btl', 1200, 2000, 4, 8],
      ['Body spray 150ml', 'Fragrance', 'can', 350, 550, 8, 16],
      ['Nail polish', 'Nails', 'pcs', 120, 220, 12, 24],
      ['Nail polish remover 100ml', 'Nails', 'btl', 150, 250, 8, 16],
      ['Fake nails set', 'Nails', 'set', 300, 500, 6, 12],
      ['Makeup brush set', 'Tools', 'set', 500, 800, 4, 8],
      ['Cotton wool 100g', 'Tools', 'pack', 100, 180, 10, 20],
      ['Mirror hand', 'Tools', 'pcs', 150, 280, 6, 12]
    ]
  },
  pharmacy: {
    label: 'Pharmacy / Chemist',
    categories: ['Pain & Fever', 'Antibiotics', 'Cough & Cold', 'Digestive', 'First Aid', 'Baby & Maternal', 'Supplements'],
    products: [
      ['Panadol 500mg 20s', 'Pain & Fever', 'pack', 120, 200, 10, 20],
      ['Brufen 400mg 20s', 'Pain & Fever', 'pack', 180, 300, 10, 20],
      ['Aspirin 300mg 20s', 'Pain & Fever', 'pack', 90, 160, 10, 20],
      ['Amoxil 500mg 21s', 'Antibiotics', 'pack', 350, 550, 8, 16],
      ['Flagyl 400mg 20s', 'Antibiotics', 'pack', 250, 400, 8, 16],
      ['Zinnat 500mg 10s', 'Antibiotics', 'pack', 900, 1400, 4, 8],
      ['Cough syrup 100ml', 'Cough & Cold', 'btl', 200, 350, 8, 16],
      ['Strepsils 24s', 'Cough & Cold', 'pack', 250, 400, 8, 16],
      ['Cetirizine 10s', 'Cough & Cold', 'pack', 80, 150, 10, 20],
      ['ORS sachet', 'Digestive', 'sachet', 30, 60, 20, 40],
      ['Buscopan 20s', 'Digestive', 'pack', 350, 550, 6, 12],
      ['Antacid 100ml', 'Digestive', 'btl', 180, 300, 8, 16],
      ['Bandage roll', 'First Aid', 'roll', 60, 120, 12, 24],
      ['Plasters box 100s', 'First Aid', 'box', 200, 350, 8, 16],
      ['Thermometer digital', 'First Aid', 'pcs', 600, 1000, 4, 8],
      ['Cotton wool 500g', 'First Aid', 'pack', 250, 400, 6, 12],
      ['Baby wipes 80s', 'Baby & Maternal', 'pack', 200, 350, 8, 16],
      ['Baby paracetamol syrup', 'Baby & Maternal', 'btl', 250, 400, 6, 12],
      ['Pampers 20s', 'Baby & Maternal', 'pack', 800, 1200, 4, 8],
      ['Vitamin C 1000mg 10s', 'Supplements', 'pack', 150, 280, 8, 16],
      ['Multivitamin 30s', 'Supplements', 'pack', 500, 800, 5, 10],
      ['Glucose 500g', 'Supplements', 'pack', 120, 200, 10, 20]
    ]
  },
  'phone-electronics': {
    label: 'Phone & Electronics Accessories',
    categories: ['Chargers & Cables', 'Cases & Protectors', 'Audio', 'Power', 'Phone Accessories', 'Electronics'],
    products: [
      ['USB-C cable 1m', 'Chargers & Cables', 'pcs', 150, 300, 15, 30],
      ['Micro USB cable 1m', 'Chargers & Cables', 'pcs', 100, 200, 15, 30],
      ['Lightning cable 1m', 'Chargers & Cables', 'pcs', 200, 400, 10, 20],
      ['Fast charger 20W', 'Chargers & Cables', 'pcs', 350, 700, 10, 20],
      ['Wall charger 2-port', 'Chargers & Cables', 'pcs', 400, 800, 8, 16],
      ['Car charger USB', 'Chargers & Cables', 'pcs', 200, 450, 8, 16],
      ['Phone case generic', 'Cases & Protectors', 'pcs', 80, 250, 15, 30],
      ['Tempered glass', 'Cases & Protectors', 'pcs', 60, 200, 20, 40],
      ['Screen protector privacy', 'Cases & Protectors', 'pcs', 150, 350, 10, 20],
      ['Earphones wired', 'Audio', 'pcs', 120, 300, 12, 24],
      ['Bluetooth earbuds', 'Audio', 'pcs', 800, 1500, 6, 12],
      ['Bluetooth speaker mini', 'Audio', 'pcs', 1200, 2200, 4, 8],
      ['Power bank 10000mAh', 'Power', 'pcs', 900, 1600, 6, 12],
      ['Power bank 20000mAh', 'Power', 'pcs', 1500, 2600, 4, 8],
      ['Memory card 32GB', 'Phone Accessories', 'pcs', 400, 700, 8, 16],
      ['Memory card 64GB', 'Phone Accessories', 'pcs', 700, 1200, 6, 12],
      ['Sim ejector + adapter kit', 'Phone Accessories', 'set', 80, 200, 10, 20],
      ['Selfie stick', 'Phone Accessories', 'pcs', 300, 600, 6, 12],
      ['Phone holder car', 'Phone Accessories', 'pcs', 200, 450, 8, 16],
      ['AA batteries 4-pack', 'Electronics', 'pack', 120, 250, 12, 24],
      ['Torch rechargeable', 'Electronics', 'pcs', 350, 650, 6, 12],
      ['Extension 4-way', 'Electronics', 'pcs', 400, 700, 5, 10]
    ]
  },
  'auto-spare-parts': {
    label: 'Auto Spare Parts',
    categories: ['Engine', 'Brakes', 'Filters', 'Electrical', 'Body & Interior', 'Lubricants', 'Tyres & Accessories'],
    products: [
      ['Engine oil 4L 15W40', 'Lubricants', 'btl', 1800, 2600, 6, 12],
      ['Gear box oil 1L', 'Lubricants', 'btl', 700, 1100, 6, 12],
      ['Brake fluid 500ml', 'Lubricants', 'btl', 350, 550, 8, 16],
      ['Coolant 1L', 'Lubricants', 'btl', 400, 650, 6, 12],
      ['Brake pads front set', 'Brakes', 'set', 1500, 2400, 4, 8],
      ['Brake pads rear set', 'Brakes', 'set', 1300, 2100, 4, 8],
      ['Brake disc pair', 'Brakes', 'pair', 3500, 5200, 2, 4],
      ['Clutch kit', 'Engine', 'kit', 6000, 8500, 2, 4],
      ['Timing belt', 'Engine', 'pcs', 1200, 2000, 4, 8],
      ['Water pump', 'Engine', 'pcs', 2500, 3800, 3, 6],
      ['Spark plugs set 4', 'Engine', 'set', 800, 1400, 6, 12],
      ['Radiator hose', 'Engine', 'pcs', 500, 900, 4, 8],
      ['Oil filter', 'Filters', 'pcs', 350, 600, 8, 16],
      ['Air filter', 'Filters', 'pcs', 450, 750, 8, 16],
      ['Fuel filter', 'Filters', 'pcs', 400, 700, 6, 12],
      ['Car battery 60Ah', 'Electrical', 'pcs', 7500, 10500, 2, 4],
      ['Headlight bulb H4', 'Electrical', 'pcs', 250, 450, 10, 20],
      ['Fuses pack', 'Electrical', 'pack', 100, 200, 10, 20],
      ['Wiper blades pair', 'Body & Interior', 'pair', 600, 1000, 5, 10],
      ['Side mirror', 'Body & Interior', 'pcs', 1500, 2500, 3, 6],
      ['Car seat covers set', 'Body & Interior', 'set', 2500, 4000, 3, 6],
      ['Floor mats set', 'Body & Interior', 'set', 1500, 2500, 3, 6],
      ['Tyre 185/65 R15', 'Tyres & Accessories', 'pcs', 5500, 7500, 4, 8],
      ['Tyre 195/65 R15', 'Tyres & Accessories', 'pcs', 6000, 8500, 4, 8],
      ['Wheel spanner', 'Tyres & Accessories', 'pcs', 500, 900, 4, 8],
      ['Jumper cables', 'Tyres & Accessories', 'pcs', 700, 1200, 4, 8]
    ]
  },
  'agro-vet': {
    label: 'Agro-Vet / Farm Supply',
    categories: ['Seeds & Fertilizer', 'Animal Feed', 'Veterinary', 'Crop Protection', 'Farm Tools', 'Poultry'],
    products: [
      ['DAP fertilizer 50kg', 'Seeds & Fertilizer', 'bag', 3500, 4300, 5, 10],
      ['CAN fertilizer 50kg', 'Seeds & Fertilizer', 'bag', 2800, 3500, 5, 10],
      ['Maize seed 1kg hybrid', 'Seeds & Fertilizer', 'pack', 500, 750, 10, 20],
      ['Bean seed 1kg', 'Seeds & Fertilizer', 'pack', 400, 600, 10, 20],
      ['Kale seed 50g', 'Seeds & Fertilizer', 'pack', 150, 280, 10, 20],
      ['Dairy meal 50kg', 'Animal Feed', 'bag', 2200, 2800, 8, 16],
      ['Poultry feed 50kg', 'Animal Feed', 'bag', 2500, 3100, 8, 16],
      ['Pig feed 50kg', 'Animal Feed', 'bag', 2400, 3000, 5, 10],
      ['Salt lick block', 'Animal Feed', 'pcs', 200, 350, 10, 20],
      ['Dewormer 100ml', 'Veterinary', 'btl', 500, 800, 8, 16],
      ['Tick spray 500ml', 'Veterinary', 'btl', 700, 1100, 6, 12],
      ['Antibiotic vet 100ml', 'Veterinary', 'btl', 800, 1300, 5, 10],
      ['Newcastle vaccine', 'Veterinary', 'dose', 150, 300, 10, 20],
      ['Multivitamin vet 100ml', 'Veterinary', 'btl', 400, 700, 8, 16],
      ['Pesticide 1L', 'Crop Protection', 'btl', 900, 1400, 5, 10],
      ['Fungicide 500ml', 'Crop Protection', 'btl', 700, 1100, 5, 10],
      ['Herbicide 1L', 'Crop Protection', 'btl', 800, 1200, 5, 10],
      ['Jembe (hoe)', 'Farm Tools', 'pcs', 500, 800, 5, 10],
      ['Panga (machete)', 'Farm Tools', 'pcs', 450, 700, 5, 10],
      ['Rake', 'Farm Tools', 'pcs', 350, 600, 4, 8],
      ['Watering can 10L', 'Farm Tools', 'pcs', 600, 950, 4, 8],
      ['Chick starter mash 10kg', 'Poultry', 'bag', 700, 1000, 6, 12],
      ['Egg tray 30', 'Poultry', 'pcs', 150, 250, 10, 20],
      ['Drinker 3L', 'Poultry', 'pcs', 250, 450, 6, 12]
    ]
  },
  'clothing-shoes': {
    label: 'Clothing & Shoes',
    categories: ['Men', 'Women', 'Kids', 'Shoes', 'Accessories'],
    products: [
      ['Men T-shirt cotton', 'Men', 'pcs', 350, 700, 6, 12],
      ['Men jeans', 'Men', 'pcs', 1200, 2200, 4, 8],
      ['Men shirt formal', 'Men', 'pcs', 900, 1700, 4, 8],
      ['Men jacket', 'Men', 'pcs', 2000, 3500, 3, 6],
      ['Men shorts', 'Men', 'pcs', 600, 1200, 4, 8],
      ['Women dress', 'Women', 'pcs', 1500, 2800, 4, 8],
      ['Women blouse', 'Women', 'pcs', 800, 1600, 5, 10],
      ['Women skirt', 'Women', 'pcs', 700, 1400, 4, 8],
      ['Women leggings', 'Women', 'pcs', 400, 800, 6, 12],
      ['Women handbag', 'Women', 'pcs', 1200, 2200, 3, 6],
      ['Kids T-shirt', 'Kids', 'pcs', 250, 500, 8, 16],
      ['Kids dress', 'Kids', 'pcs', 600, 1100, 5, 10],
      ['Kids shoes', 'Kids', 'pair', 700, 1300, 4, 8],
      ['Kids shorts', 'Kids', 'pcs', 350, 700, 6, 12],
      ['Sneakers men', 'Shoes', 'pair', 1500, 2700, 4, 8],
      ['Official shoes men', 'Shoes', 'pair', 1800, 3200, 3, 6],
      ['Ladies heels', 'Shoes', 'pair', 1400, 2500, 3, 6],
      ['Ladies sandals', 'Shoes', 'pair', 700, 1400, 5, 10],
      ['Rubber shoes', 'Shoes', 'pair', 400, 800, 6, 12],
      ['Cap', 'Accessories', 'pcs', 200, 450, 8, 16],
      ['Belt leather', 'Accessories', 'pcs', 350, 700, 6, 12],
      ['Sunglasses', 'Accessories', 'pcs', 300, 650, 6, 12],
      ['Socks pair', 'Accessories', 'pair', 80, 180, 12, 24],
      ['Scarf', 'Accessories', 'pcs', 250, 500, 8, 16]
    ]
  },
  'stationery-bookshop': {
    label: 'Stationery & Bookshop',
    categories: ['Exercise Books', 'Writing', 'Office', 'School Supplies', 'Art', 'Books'],
    products: [
      ['Exercise book 200 pages', 'Exercise Books', 'pcs', 40, 80, 30, 60],
      ['Exercise book 100 pages', 'Exercise Books', 'pcs', 25, 50, 30, 60],
      ['Counter book A4', 'Exercise Books', 'pcs', 120, 200, 10, 20],
      ['Graph book', 'Exercise Books', 'pcs', 50, 100, 15, 30],
      ['Biro blue', 'Writing', 'pcs', 10, 25, 40, 80],
      ['Biro black', 'Writing', 'pcs', 10, 25, 40, 80],
      ['Pencil HB', 'Writing', 'pcs', 8, 20, 40, 80],
      ['Marker permanent', 'Writing', 'pcs', 40, 80, 20, 40],
      ['Highlighter pack 4', 'Writing', 'pack', 150, 280, 10, 20],
      ['A4 paper ream', 'Office', 'ream', 450, 600, 10, 20],
      ['Stapler', 'Office', 'pcs', 200, 350, 8, 16],
      ['Staples box', 'Office', 'box', 30, 60, 20, 40],
      ['Paper clips 100', 'Office', 'pack', 20, 45, 20, 40],
      ['File folder', 'Office', 'pcs', 50, 100, 15, 30],
      ['Envelope A4 pack', 'Office', 'pack', 80, 150, 10, 20],
      ['Ruler 30cm', 'School Supplies', 'pcs', 15, 35, 20, 40],
      ['Eraser', 'School Supplies', 'pcs', 5, 15, 40, 80],
      ['Sharpener', 'School Supplies', 'pcs', 10, 25, 30, 60],
      ['Geometry set', 'School Supplies', 'set', 150, 280, 10, 20],
      ['Glue stick', 'School Supplies', 'pcs', 40, 80, 20, 40],
      ['Crayons 12', 'Art', 'pack', 60, 120, 15, 30],
      ['Watercolour set', 'Art', 'set', 150, 280, 10, 20],
      ['Drawing pad', 'Art', 'pcs', 80, 160, 10, 20],
      ['Atlas', 'Books', 'pcs', 350, 550, 5, 10],
      ['Dictionary', 'Books', 'pcs', 500, 800, 5, 10],
      ['Novel assorted', 'Books', 'pcs', 300, 550, 6, 12]
    ]
  },
  restaurant: {
    label: 'Restaurant / Kitchen',
    categories: [
      'Starters', 'Mains', 'Grills', 'Burgers & Sandwiches', 'Pizza',
      'Snacks', 'Soft Drinks', 'Juices & Smoothies', 'Coffee & Tea', 'Desserts'
    ],
    products: [
      // Starters
      ['Samosa 2pcs', 'Starters', 'pcs', 60, 150, 12, 24],
      ['Chicken Wings 6pcs', 'Starters', 'pcs', 220, 480, 10, 20],
      ['Spring Rolls 4pcs', 'Starters', 'pcs', 110, 260, 10, 20],
      ['Cassava Fries with Chilli Sauce', 'Starters', 'pcs', 90, 220, 10, 20],
      // Mains (see RESTAURANT_PORTIONS below for portion options)
      ['Ugali & Nyama Choma', 'Mains', 'plate', 380, 850, 10, 20],
      ['Pilau Rice & Beef', 'Mains', 'plate', 250, 550, 10, 20],
      ['Chicken Biriani', 'Mains', 'plate', 300, 680, 10, 20],
      ['Fish & Chips', 'Mains', 'plate', 320, 700, 8, 16],
      ['Chicken Curry & Rice', 'Mains', 'plate', 240, 520, 10, 20],
      ['Ugali & Sukuma Wiki', 'Mains', 'plate', 110, 260, 12, 24],
      // Grills
      ['Nyama Choma Beef', 'Grills', 'plate', 550, 1200, 8, 16],
      ['Grilled Chicken', 'Grills', 'plate', 380, 850, 8, 16],
      ['Grilled Pork Chops', 'Grills', 'plate', 340, 750, 8, 16],
      ['Mixed Grill Platter', 'Grills', 'plate', 900, 1900, 5, 10],
      // Burgers & Sandwiches
      ['Beef Burger', 'Burgers & Sandwiches', 'pcs', 180, 420, 10, 20],
      ['Chicken Burger', 'Burgers & Sandwiches', 'pcs', 170, 400, 10, 20],
      ['Club Sandwich', 'Burgers & Sandwiches', 'pcs', 160, 380, 10, 20],
      ['Grilled Chicken Sandwich', 'Burgers & Sandwiches', 'pcs', 140, 340, 10, 20],
      // Pizza
      ['Margherita Pizza', 'Pizza', 'pcs', 250, 600, 6, 12],
      ['Pepperoni Pizza', 'Pizza', 'pcs', 320, 750, 6, 12],
      ['Chicken Tikka Pizza', 'Pizza', 'pcs', 350, 820, 6, 12],
      // Snacks
      ['French Fries', 'Snacks', 'pack', 70, 180, 15, 30],
      ['Chicken Nuggets 6pcs', 'Snacks', 'pack', 140, 320, 10, 20],
      ['Mahamri 2pcs', 'Snacks', 'pcs', 40, 100, 15, 30],
      // Soft Drinks
      ['Coca-Cola 500ml', 'Soft Drinks', 'btl', 60, 130, 24, 48],
      ['Fanta Orange 500ml', 'Soft Drinks', 'btl', 60, 130, 24, 48],
      ['Sprite 500ml', 'Soft Drinks', 'btl', 60, 130, 24, 48],
      ['Bottled Water 500ml', 'Soft Drinks', 'btl', 30, 80, 30, 60],
      // Juices & Smoothies
      ['Fresh Mango Juice 300ml', 'Juices & Smoothies', 'glass', 90, 220, 12, 24],
      ['Passion Fruit Juice 300ml', 'Juices & Smoothies', 'glass', 100, 240, 12, 24],
      ['Avocado Smoothie 350ml', 'Juices & Smoothies', 'glass', 140, 320, 10, 20],
      // Coffee & Tea
      ['Kenyan Black Coffee', 'Coffee & Tea', 'cup', 40, 120, 20, 40],
      ['Cafe Latte', 'Coffee & Tea', 'cup', 80, 220, 15, 30],
      ['Masala Chai', 'Coffee & Tea', 'cup', 30, 100, 20, 40],
      // Desserts
      ['Chocolate Cake Slice', 'Desserts', 'pcs', 120, 280, 8, 16],
      ['Ice Cream Scoop', 'Desserts', 'pcs', 80, 200, 10, 20]
    ]
  },
  'general-other': {
    label: 'General / Other',
    categories: ['Everyday Essentials', 'Food & Drink', 'Cleaning', 'Electronics', 'Stationery', 'Miscellaneous'],
    products: [
      ['Bottled water 500ml', 'Food & Drink', 'btl', 35, 90, 24, 48],
      ['Soda 500ml', 'Food & Drink', 'btl', 60, 120, 24, 48],
      ['Bread loaf', 'Food & Drink', 'pcs', 50, 90, 10, 20],
      ['Milk 500ml', 'Food & Drink', 'pack', 55, 100, 12, 24],
      ['Sugar 1kg', 'Everyday Essentials', 'pack', 145, 200, 15, 30],
      ['Cooking oil 1L', 'Everyday Essentials', 'btl', 320, 420, 10, 20],
      ['Maize flour 2kg', 'Everyday Essentials', 'pack', 120, 175, 15, 30],
      ['Bar soap', 'Cleaning', 'bar', 45, 80, 15, 30],
      ['Washing powder 1kg', 'Cleaning', 'pack', 260, 350, 10, 20],
      ['Bleach 750ml', 'Cleaning', 'btl', 120, 180, 8, 16],
      ['USB cable', 'Electronics', 'pcs', 150, 300, 10, 20],
      ['Batteries AA pair', 'Electronics', 'pair', 60, 120, 15, 30],
      ['Light bulb', 'Electronics', 'pcs', 150, 250, 10, 20],
      ['Exercise book', 'Stationery', 'pcs', 25, 50, 20, 40],
      ['Biro', 'Stationery', 'pcs', 10, 25, 30, 60],
      ['A4 paper ream', 'Stationery', 'ream', 450, 600, 6, 12],
      ['Umbrella', 'Miscellaneous', 'pcs', 350, 600, 5, 10],
      ['Padlock', 'Miscellaneous', 'pcs', 150, 280, 6, 12],
      ['Rope 10m', 'Miscellaneous', 'pcs', 200, 350, 5, 10],
      ['Candle pack', 'Miscellaneous', 'pack', 80, 150, 10, 20]
    ]
  }
};

export const BUSINESS_TYPE_KEYS = ['wines-spirits', ...Object.keys(BUSINESS_CATALOGUES)];

BUSINESS_CATALOGUES['bee-honey'] = {
  label: 'Bee Honey',
  categories: BEE_HONEY_CATEGORIES,
  products: BEE_HONEY_PRODUCTS.map(([name, category, unit, price]) => [
    name, category, unit, Math.round(price * 0.6), price, 5, 10
  ])
};

/**
 * Recommended portion options for the 'restaurant' catalogue.
 * The catalogue sellingPrice is the base ("Full" / "Medium" / "Single") price;
 * price = portion.price ?? round2(sellingPrice * portion.multiplier).
 * Keyed by product name so the seed can set is_portioned = 1 and JSON.stringify(portions).
 */
export const RESTAURANT_PORTIONS = {
  'Ugali & Nyama Choma': [
    { name: 'Half', multiplier: 0.5 },
    { name: 'Full', multiplier: 1 }
  ],
  'Pilau Rice & Beef': [
    { name: 'Small', multiplier: 0.7 },
    { name: 'Medium', multiplier: 1 },
    { name: 'Large', multiplier: 1.4 }
  ],
  'Chicken Biriani': [
    { name: 'Half', multiplier: 0.5 },
    { name: 'Full', multiplier: 1 }
  ],
  'Fish & Chips': [
    { name: 'Single', multiplier: 1 },
    { name: 'Double', multiplier: 1.8 }
  ],
  'Nyama Choma Beef': [
    { name: 'Half', multiplier: 0.5 },
    { name: 'Full', multiplier: 1 }
  ],
  'Grilled Chicken': [
    { name: 'Half', multiplier: 0.5 },
    { name: 'Full', multiplier: 1 }
  ],
  'Grilled Pork Chops': [
    { name: 'Single', multiplier: 1 },
    { name: 'Double', multiplier: 1.8 }
  ],
  'Beef Burger': [
    { name: 'Single', multiplier: 1 },
    { name: 'Double', multiplier: 1.8 }
  ],
  'Margherita Pizza': [
    { name: 'Small', multiplier: 0.7 },
    { name: 'Medium', multiplier: 1 },
    { name: 'Large', multiplier: 1.4 }
  ],
  'Pepperoni Pizza': [
    { name: 'Small', multiplier: 0.7 },
    { name: 'Medium', multiplier: 1 },
    { name: 'Large', multiplier: 1.4 }
  ],
  'Chicken Tikka Pizza': [
    { name: 'Small', multiplier: 0.7 },
    { name: 'Medium', multiplier: 1 },
    { name: 'Large', multiplier: 1.4 }
  ],
  'French Fries': [
    { name: 'Small', multiplier: 0.7 },
    { name: 'Medium', multiplier: 1 },
    { name: 'Large', multiplier: 1.4 }
  ]
};
