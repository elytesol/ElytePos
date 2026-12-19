import asar from '@electron/asar';

const archive = 'release/win-unpacked/resources/app.asar';
const files = asar.listPackage(archive);
const stockPath = files.find(file => file.endsWith('routes\\stock.js')).replace(/^\\/, '');
const stock = asar.extractFile(archive, stockPath).toString();

console.log('Packaged stock route has bulk-transfer:', stock.includes('/bulk-transfer'));
console.log('Packaged routes include branches:', files.some(file => file.endsWith('routes\\branches.js')));
console.log('Packaged routes include audit:', files.some(file => file.endsWith('routes\\audit.js')));
