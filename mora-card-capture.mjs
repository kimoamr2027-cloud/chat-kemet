import { chromium } from 'playwright'
const browser = await chromium.launch({headless:true})
try {
 const page = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2})
 await page.goto('http://127.0.0.1:18147/mora-card-capture.html')
 await page.getByText('باقي على القبول').waitFor()
 await page.getByText('Alice كسب الجولة').waitFor()
 await page.getByRole('button',{name:'اقبل التحدّي'}).click()
 await page.getByRole('button',{name:'أكد اللعب بـ',exact:false}).waitFor()
 await page.getByRole('button',{name:'رجوع',exact:true}).click()
 await page.screenshot({path:'mora-chat-mobile.png',fullPage:true})
} finally {await browser.close()}
