import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { all, get, run, audit, ROOT } from '../db/database.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth, requirePermission('products.write'));

const UPLOADS_DIR = path.join(ROOT, 'data', 'uploads', 'products');
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 100;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: MAX_FILES + 1, fields: 10 }
}).fields([
  { name: 'photos', maxCount: MAX_FILES },
  { name: 'mapping', maxCount: 1 }
]);

function handleUpload(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('Each photo must be 5 MB or smaller', 400, 'VALIDATION'));
      }
      if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(new AppError(`Upload at most ${MAX_FILES} photos and one CSV mapping file`, 400, 'VALIDATION'));
      }
    }
    return next(new AppError(error?.message || 'Unable to read uploaded files', 400, 'UPLOAD'));
  });
}

function imageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buffer.toString('ascii', 0, 6) === 'GIF87a' || buffer.toString('ascii', 0, 6) === 'GIF89a') return 'gif';
  return null;
}

function parseCSV(text) {
  const input = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += char;
      continue;
    }
    if (char === '"') { quoted = true; continue; }
    if (char === ',') { row.push(field.trim()); field = ''; continue; }
    if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      continue;
    }
    field += char;
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

const HEADER_ALIASES = {
  sku: 'sku', code: 'sku', productcode: 'sku',
  productid: 'product_id', id: 'product_id',
  productname: 'name', name: 'name', product: 'name', item: 'name',
  imagefile: 'image_file', filename: 'image_file', file: 'image_file', photo: 'image_file', image: 'image_file'
};

function parseMapping(text) {
  const grid = parseCSV(text);
  if (grid.length < 2) return { map: new Map(), error: 'CSV mapping needs a header and at least one row' };
  const header = grid[0].map((cell) => HEADER_ALIASES[cell.toLowerCase().replace(/[\s_-]/g, '')] || '');
  const idx = (name) => header.indexOf(name);
  const skuCol = idx('sku');
  const idCol = idx('product_id');
  const nameCol = idx('name');
  const fileCol = idx('image_file');
  if (fileCol < 0 || (skuCol < 0 && nameCol < 0 && idCol < 0)) {
    return { map: new Map(), error: 'CSV must include image_file and at least one of sku, product_name or product_id' };
  }
  const map = new Map();
  for (const cells of grid.slice(1)) {
    const imageFile = String(cells[fileCol] || '').trim().replace(/\\/g, '/').split('/').pop();
    if (!imageFile) continue;
    map.set(imageFile.toLowerCase(), {
      sku: skuCol >= 0 ? String(cells[skuCol] || '').trim() : '',
      name: nameCol >= 0 ? String(cells[nameCol] || '').trim() : '',
      productId: idCol >= 0 ? String(cells[idCol] || '').trim() : ''
    });
  }
  return { map, error: '' };
}

function normalise(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function buildProductIndex() {
  const products = all('SELECT id, sku, name, image_url, is_active FROM products ORDER BY id');
  return {
    products,
    bySku: new Map(products.filter((p) => p.sku).map((p) => [normalise(p.sku), p])),
    byName: new Map(products.filter((p) => p.name).map((p) => [normalise(p.name), p])),
    byId: new Map(products.map((p) => [String(p.id), p]))
  };
}

function findProduct(index, hint, originalName) {
  if (hint?.productId && index.byId.has(hint.productId)) {
    return { product: index.byId.get(hint.productId), method: 'product_id' };
  }
  if (hint?.sku) {
    const p = index.bySku.get(normalise(hint.sku));
    if (p) return { product: p, method: 'sku' };
  }
  if (hint?.name) {
    const p = index.byName.get(normalise(hint.name));
    if (p) return { product: p, method: 'product_name' };
  }
  // Auto-match filename stem against SKU, then product name
  const stem = originalName.replace(/\.[^.]+$/, '');
  const cleanStem = normalise(stem);
  const bySku = index.bySku.get(cleanStem);
  if (bySku) return { product: bySku, method: 'filename_sku' };
  const byName = index.byName.get(cleanStem);
  if (byName) return { product: byName, method: 'filename_name' };
  return { product: null, method: '' };
}

const TEMPLATE = [
  'sku,product_name,image_file',
  'ELY-00001,Crimson Flow Gown,ELY-00001.jpg',
  'ELY-00002,Midnight Off-Shoulder Dress,midnight-dress.png'
].join('\r\n') + '\r\n';

router.get('/template', (_req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="elytepos-product-images-template.csv"');
  res.send(TEMPLATE);
});

router.post('/bulk', handleUpload, asyncHandler(async (req, res) => {
  const photos = req.files?.photos || [];
  if (!photos.length) throw new AppError('Choose at least one product photo', 400, 'VALIDATION');

  const dryRun = ['1', 'true', 'yes'].includes(String(req.body?.dry_run || '').toLowerCase());
  const overwrite = ['1', 'true', 'yes'].includes(String(req.body?.overwrite || '').toLowerCase());
  const mappingFile = req.files?.mapping?.[0];
  const csvText = mappingFile ? mappingFile.buffer.toString('utf8') : String(req.body?.mapping_csv || '');
  let mapping = new Map();
  if (csvText.trim()) {
    const parsed = parseMapping(csvText);
    if (parsed.error) throw new AppError(parsed.error, 400, 'VALIDATION');
    mapping = parsed.map;
  }

  const index = buildProductIndex();
  const uploadDir = UPLOADS_DIR;
  if (!dryRun) fs.mkdirSync(uploadDir, { recursive: true });

  const results = [];
  const summary = {
    total: photos.length,
    matched: 0,
    applied: 0,
    skipped_existing: 0,
    unmatched: 0,
    invalid: 0,
    dry_run: dryRun
  };

  for (const file of photos) {
    const originalName = path.basename(file.originalname || 'image').replace(/[^\w.\- ()]/g, '_');
    const ext = imageType(file.buffer);
    if (!ext) {
      summary.invalid++;
      results.push({ file: originalName, status: 'invalid', reason: 'Only JPG, PNG, WebP and GIF images are allowed' });
      continue;
    }
    const hint = mapping.get(originalName.toLowerCase()) || mapping.get(originalName.replace(/\.[^.]+$/, '').toLowerCase()) || null;
    const { product, method } = findProduct(index, hint, originalName);
    if (!product) {
      summary.unmatched++;
      results.push({ file: originalName, status: 'unmatched', reason: 'No product matched this filename or CSV row' });
      continue;
    }
    if (product.image_url && !overwrite) {
      summary.skipped_existing++;
      results.push({
        file: originalName, status: 'skipped_existing', reason: 'Product already has a photo',
        product_id: product.id, product_name: product.name, sku: product.sku, match_method: method,
        current_url: product.image_url
      });
      continue;
    }
    const stem = originalName.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80) || 'product';
    const hash = crypto.createHash('sha1').update(file.buffer).digest('hex').slice(0, 8);
    const safeName = `${stem}-${hash}.${ext}`;
    const url = `/uploads/products/${safeName}`;
    if (!dryRun) {
      const target = path.join(uploadDir, safeName);
      if (!target.startsWith(path.resolve(uploadDir) + path.sep)) {
        throw new AppError('Invalid upload path', 400, 'VALIDATION');
      }
      fs.writeFileSync(target, file.buffer);
      run('UPDATE products SET image_url = ?, updated_at = ? WHERE id = ?', url, new Date().toISOString(), product.id);
      audit(req.user, 'UPLOAD', 'products', product.id, `Bulk photo ${originalName} -> ${url}`);
      product.image_url = url;
      summary.applied++;
    }
    summary.matched++;
    results.push({
      file: originalName, status: dryRun ? 'matched' : 'applied',
      product_id: product.id, product_name: product.name, sku: product.sku,
      match_method: method, image_url: url
    });
  }

  res.json({
    success: true,
    summary,
    results,
    message: dryRun
      ? `${summary.matched} matched, ${summary.unmatched} unmatched, ${summary.skipped_existing} already have photos.`
      : `${summary.applied} product photos saved, ${summary.unmatched} unmatched, ${summary.invalid} invalid.`
  });
}));

export default router;
