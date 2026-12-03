// بيعمل نسخة السيرفر من ملف مشترك: node tools/gen-sharedlib.mjs src/x.js server/pb_hooks/xlib.js
import fs from 'node:fs'
const [src, dst] = process.argv.slice(2)
const code = fs.readFileSync(src, 'utf8')
const names = [...code.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1])
fs.writeFileSync(dst, `// ⚠️ متولّد من ${src} بـ tools/gen-sharedlib.mjs — ماتعدّلش هنا\n` + code.replace(/^export /gm, '') + `\nmodule.exports = { ${names.join(', ')} }\n`)
console.log(dst, names.length, 'exports')
