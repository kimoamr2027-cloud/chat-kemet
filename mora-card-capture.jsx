import React from 'react'
import { createRoot } from 'react-dom/client'
import { MoraChatCard } from './src/components/MoraChatCard.jsx'
import './src/styles.css'
import data from './mora-ui-fixture.json'
document.documentElement.dataset.theme = 'dark'
createRoot(document.getElementById('root')).render(<main className="screen" style={{height:'auto',minHeight:'100dvh',gap:14,padding:16}}>
 <h1 style={{fontSize:20,margin:0}}>كارت تحدّي الغرفة</h1>
 <span>لقطة من نسخة الاختبار</span>
 <MoraChatCard room="kings" challenge={data.pending} me={data.me} canAccept showToast={()=>{}} onChange={()=>{}} />
 <MoraChatCard room="kings" challenge={data.end} me={data.me} canAccept showToast={()=>{}} onChange={()=>{}} />
</main>)
