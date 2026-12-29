// Compare the two external consumers against the storefront/Admin contract.
const fs = require('node:fs');
const {schemas} = require('../../assets/v3/appliances.js');
const [skill, edge, flag] = process.argv.slice(2);
if (!skill || !edge) throw Error('Usage: node sync-appliances.cjs appliance-schemas.json contract.mjs [--write]');
const expected = JSON.stringify(schemas, null, 2);
const source = fs.readFileSync(edge, 'utf8').replaceAll('\r\n','\n');
const block = /export const schemas=[\s\S]*?\n}\r?\n/;
if (!block.test(source)) throw Error('Missing Edge schemas');
// Only upgrade the known V1 guard. Never replace an unreviewed validation branch.
const previous = ` const main=home&&home.schema['Tổng quan'][0]
 const missing=home&&(!c.specifications['Tổng quan']?.[main]||`;
const guard = ` const main=home&&(code==='tu-lanh'?'Dung tích sử dụng':home.schema['Tổng quan'][0])
 const subtype=c.specifications['Tổng quan']?.['Loại sản phẩm']
 const metricKey={'Máy sấy':'Khối lượng sấy','Tủ đông':'Dung tích sử dụng'}[subtype]
 const incomplete=code==='do-gia-dung' && metricKey && !c.specifications['Tiện ích']?.[metricKey]
 const missing=home&&(incomplete||!c.specifications['Tổng quan']?.[main]||`;
const next = source.replace(block,'export const schemas='+expected+'\n').replace(previous,guard);
if (!next.includes(guard) || !next.includes("!Object.hasOwn(home.variants,c.specifications['Tổng quan'][main])")) {
  throw Error('Unexpected Edge validation contract; review manually');
}
if (flag === '--write') {
  fs.writeFileSync(skill,expected+'\n');
  fs.writeFileSync(edge,next);
} else if (expected !== JSON.stringify(JSON.parse(fs.readFileSync(skill,'utf8')),null,2) ||
  source.replaceAll('\r','') !== next.replaceAll('\r','')) throw Error('Schema mismatch');
