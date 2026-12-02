// بيعمل نسخة السيرفر من فيزيا الكيرم: src/carromSim.js → server/pb_hooks/carromlib.js (نفس الكود بالظبط)
import fs from 'node:fs'
const src = fs.readFileSync(new URL('../src/carromSim.js', import.meta.url), 'utf8')
const names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1])
const out = '// ⚠️ متولّد من src/carromSim.js بـ tools/gen-carromlib.mjs — ماتعدّلش هنا\n' + src.replace(/^export /gm, '') + `\nmodule.exports = { ${names.join(', ')} }\n`
fs.writeFileSync(new URL('../server/pb_hooks/carromlib.js', import.meta.url), out)
console.log('carromlib.js', names.length, 'exports')
