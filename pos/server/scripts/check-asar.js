import asar from '@electron/asar';

const archive = 'release/win-unpacked/resources/app.asar';
const files = asar.listPackage(archive);
const stockPath = files.find(file => file.endsWith('routes\\stock.js')).replace(/^\\/, '');
const stock = asar.extractFile(archive, stockPath).toString();

const read = (suffix) => {
  const found = files.find(file => file.endsWith(suffix));
  return found ? asar.extractFile(archive, found.replace(/^\\/, '')).toString() : '';
};

console.log('Packaged stock route has bulk-transfer:', stock.includes('/bulk-transfer'));
console.log('Packaged routes include branches:', files.some(file => file.endsWith('routes\\branches.js')));
console.log('Packaged routes include audit:', files.some(file => file.endsWith('routes\\audit.js')));
console.log('Packaged licence enforcement:', read('license.js').includes('requireLicense'));
console.log('Packaged business catalogues:', files.some(file => file.endsWith('catalogs.js')));
console.log('Packaged branch comparison:', read('reports.js').includes('branch-comparison'));
console.log('Packaged edition:', read('edition.json').replace(/\s+/g, ' ').trim());
console.log('Packaged shifts route:', files.some(file => file.endsWith('routes\\shifts.js')));
console.log('Packaged expenses route:', files.some(file => file.endsWith('routes\\expenses.js')));
