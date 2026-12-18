'use strict';
const fs = require('node:fs');
const { suggest } = require('../lib/local-ai.cjs');
async function main() {
  const [model, file] = process.argv.slice(2);
  if (!file || !model || !/\.(jpe?g|png|webp)$/i.test(file))
    throw Error('Usage: npm run suggest -- MODEL LOCAL_IMAGE');
  const st = fs.lstatSync(file);
  if (!st.isFile() || st.size > 12000000) throw Error('Choose one regular image file up to 12 MB.');
  const result = await suggest({ model, bytes: fs.readFileSync(file) });
  console.log(JSON.stringify(result, null, 2));
}
main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
