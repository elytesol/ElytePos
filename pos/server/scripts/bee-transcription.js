import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Full transcription of us/1.jpeg and us/2.jpeg (Honey Bee Lounge stock sheets). */
const ROWS = [
  // Sheet 1 (1.jpeg)
  [1, '250ml Bond', 600, 2, '', '', ''],
  [2, '350ml Bond', 800, 2, '', '', ''],
  [3, '250ml Famous', 2000, '', '', '', ''],
  [4, '750ml Famous', 2500, '', '', '', ''],
  [5, '750ml Hampton', 2000, 2, '', '', ''],
  [6, 'Casabuena', 1200, '', '', '', ''],
  [7, 'Lemonade', 80, '', '', '', ''],
  [8, 'Delmonte', 350, 1, '', '', ''],
  [9, '250ml Chrome Gin', 300, '', '', '', 'Handwritten "3/2" in Opening — unclear, set 0'],
  [10, '750ml Chrome Gin', 950, 1, '', '', ''],
  [11, '250ml Chrome Vodka', 300, 3, '', '', ''],
  [12, '750ml Chrome Vodka', 950, 1, '', '', ''],
  [13, '250ml K.C Lemon', 350, '', 5, 5, ''],
  [14, '750ml K.C Lemon', 1100, '', 15, 5, 'Add/Total figures differ (15 vs 5) — verify'],
  [15, '250ml K.C Pineapple', 350, '', '', '', ''],
  [16, '750ml K.C Pineapple', 1100, 1, '', '', ''],
  [17, '250ml K.C Smooth', 350, 5, '', '', ''],
  [18, '350ml K.C Smooth', 600, 2, '', '', ''],
  [19, '750ml K.C Smooth', 1100, 13, '', '', ''],
  [20, '2520ml Blue Ice', 200, 39, '', '', 'Printed as "2520ml Blue Ice"'],
  [21, 'Guarana', 300, 3, '', '', ''],
  [22, 'Pineapple punch', 300, 9, '', '', ''],
  [23, '250ml Kibao', '', '', '', '', 'No price printed'],
  [24, '350ml Kibao', '', '', '', '', 'No price printed'],
  [25, '750ml Kibao', 1200, 1, '', '', ''],
  [26, 'Predator', 80, '', 12, 12, ''],
  [27, 'Soda', 80, '', '', '', ''],
  [28, '250ml Gilbeys', 650, 5, '', '', ''],
  [29, '350ml Gilbeys', 800, 3, '', '', ''],
  [30, '750ml Gilbeys', 1500, 1, '', '', ''],
  [31, 'Manyatta', 350, 4, '', '', ''],
  [32, 'Water Big', 100, 9, '', '', 'Corrected from 8 to 9'],
  [33, 'T.K', 250, 3, '', '', 'Corrected from 8 to 3'],
  [34, 'G.K', 270, 6, '', '', ''],
  [35, 'T.K Lite', 300, 3, '', '', ''],
  [36, 'T.K Cider', 300, 6, '', '', ''],
  [37, 'White cup', 250, 12, '', '', ''],
  [38, 'Pilsner', 250, 6, '', '', ''],
  [39, 'Balozi', 250, 8, '', '', ''],
  [40, '250ml Captain', 450, 1, '', '', ''],
  [41, '750ml Captain', 1200, 1, '', '', ''],
  [42, '250ml Captain Splash', 500, 3, '', '', ''],
  [43, '750ml Captain S', 1400, 1, '', '', ''],
  [44, '250ml Konyagi', 350, '', '', '', ''],
  [45, '500ml Konyagi', 750, '', '', '', ''],

  // Sheet 2 (2.jpeg)
  [46, '750ml Konyagi', 1000, '', '', '', ''],
  [47, '250ml Hunter', 450, 3, '', '', ''],
  [48, '350ml Hunter', 600, 2, '', '', ''],
  [49, '750ml Hunter', 1300, 2, '', '', ''],
  [50, '250ml County', 300, '', '', '', 'Handwritten "1/2" — unclear, set 0'],
  [51, '750ml County', 900, 1, '', '', ''],
  [52, '250ml All Seasons', 550, '', '', '', ''],
  [53, '750ml All Seasons', 1500, '', '', '', ''],
  [54, '250ml Dallas', 160, '', 20, '', 'Handwritten "12½" opening crossed, Add 20, Total 32½ — verify'],
  [55, '250ml People', 160, '', '', '', ''],
  [56, '250ml Smirnoff', 650, 1, '', '', ''],
  [57, '350ml Smirnoff', 800, 1, '', '', ''],
  [58, '750ml Smirnoff', 1600, 1, '', '', ''],
  [59, '250ml Viceroi', 650, 2, 2, 4, ''],
  [60, '350ml Viceroi', 800, '', 3, '', ''],
  [61, '750ml Viceroi', 1600, 1, '', '', ''],
  [62, '250ml Richort', 650, 2, '', '', ''],
  [63, '350ml Richort', 800, 2, '', '', ''],
  [64, '750ml Richort', 1600, 1, 1, '', ''],
  [65, 'Kane', 350, '', 4, 4, ''],
  [66, 'Muratina', '', '', '', '', 'No price printed; opening scribble unclear'],
  [67, 'VAT69 750ml', 2000, '', '', '', 'Opening crossed out'],
  [68, 'VAT69 375ml', 1100, 3, '', '', ''],
  [69, 'Black Ice Can', 300, '', '', '', ''],
  [70, 'Snapp Can', 300, '', '', '', ''],
  [71, 'Best 750ml', 1300, '', '', '', ''],
  [73, 'Cider Can', 300, '', '', '', ''],
  [74, 'Bond 7 750ml', 1600, 2, '', '', ''],
  [75, 'Manyatta', 350, 6, '', '', 'Duplicate of item 31; opening 6 added'],
  [76, 'Henkneh', 350, 2, '', '', ''],
  [78, 'Kibao', 350, '', '', '', ''],
  [79, 'Tusker can', 300, '', '', '', ''],
  [80, 'Guinness can', 300, '', '', '', ''],
  [81, 'Jameson', 3500, 1, '', '', ''],
  [82, 'Chrome Brandly', 300, 3, '', '', ''],
  [83, 'Manyatta Can', 350, '', '', '', ''],
  [84, 'Red label 350ml', '', 1, '', '', 'No price printed'],
  [85, 'Red label 750ml', '', '', '', '', 'No price printed'],
  [86, 'John Bar 750ml', 2500, '', 2, '', '']
];

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cell = value => {
  const text = value === undefined || value === null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const header = ['No', 'Item', 'Price_KES', 'Opening', 'Add', 'Total', 'Notes'];
const csv = '\uFEFF' + [header.join(','), ...ROWS.map(row => row.map(cell).join(','))].join('\r\n') + '\r\n';

for (const target of [
  path.join(rootDir, 'us', 'transcription-1-2.csv'),
  path.join(rootDir, 'docs', 'bee-honey-transcription.csv')
]) {
  fs.writeFileSync(target, csv);
  console.log('Wrote', target, `(${ROWS.length} rows)`);
}
