/* Відбиток файлу коду: перші 16 знаків SHA-256. Так само рахує його
   браузер (sumOf у sw.js): bump.js записує, check-live.js і sw.js звіряють. */

'use strict';
var crypto = require('crypto');

module.exports = function (content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
};
