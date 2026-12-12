// CLI: проверяет целостность данных игры (npm run check). Код возврата 1, если найдены ошибки.
import { fileURLToPath } from 'node:url';
import { checkData } from './lib/check-data.mjs';

const errs = checkData(fileURLToPath(new URL('..', import.meta.url)));
for (const e of errs) console.log(e);
console.log(errs.length ? `Найдено ошибок: ${errs.length}` : 'Данные в порядке');
process.exit(errs.length ? 1 : 0);
