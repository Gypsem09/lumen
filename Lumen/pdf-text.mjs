import {getDocument, GlobalWorkerOptions} from './vendor/pdfjs/pdf.mjs'

GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.mjs',import.meta.url).href

async function renderFirstPage(page,signal){
 const original=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(1.5,720/Math.max(original.width,original.height))})
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.ceil(viewport.width))
 canvas.height=Math.max(1,Math.ceil(viewport.height))
 const render=page.render({canvas,viewport,background:'#fff'})
 const cancel=()=>render.cancel()
 signal.addEventListener('abort',cancel,{once:true})
 try{
  await render.promise
  signal.throwIfAborted()
  return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 }finally{
  signal.removeEventListener('abort',cancel)
  canvas.width=0
  canvas.height=0
 }
}

export async function extractPdfText(file,signal,withPreview=false){
 const data=new Uint8Array(await file.arrayBuffer())
 signal.throwIfAborted()
 const task=getDocument({
  data,isEvalSupported:false,useWasm:false,enableXfa:false,disableFontFace:true,
  cMapUrl:new URL('./vendor/pdfjs/cmaps/',import.meta.url).href,cMapPacked:true,
  standardFontDataUrl:new URL('./vendor/pdfjs/standard_fonts/',import.meta.url).href
 })
 const abort=()=>task.destroy().catch(()=>{})
 signal.addEventListener('abort',abort,{once:true})
 try{
  const pdf=await task.promise
  const parts=[]
  let preview=null
  const encoder=new TextEncoder()
  let bytes=0
  let truncated=pdf.numPages>200
  for(let number=1;number<=Math.min(pdf.numPages,200);number++){
   signal.throwIfAborted()
   const page=await pdf.getPage(number)
   const {items}=await page.getTextContent()
   if(number===1&&withPreview){
    try{preview=await renderFirstPage(page,signal)}
    catch{signal.throwIfAborted()}
   }
   const text=items.map(item=>item.str===undefined?'':item.str+(item.hasEOL?'\n':' ')).join('').trim()
   page.cleanup()
   if(!text)continue
   const part='Page '+number+'\n'+text
   const size=encoder.encode(part).length+2
   if(bytes+size>430000){truncated=true;break}
   parts.push(part)
   bytes+=size
  }
  if(!parts.length)throw Error(file.name+': no readable text was extracted. A scanned PDF needs OCR first.')
  if(truncated)parts.push('[Extraction limit reached. Later PDF content was omitted.]')
  const text=parts.join('\n\n')
  return withPreview?{text,preview}:text
 }catch(error){
  signal.throwIfAborted()
  if(error.name==='PasswordException')throw Error(file.name+': password-protected PDFs are unsupported.')
  if(error.name==='InvalidPDFException')throw Error(file.name+': the file is not a readable PDF.')
  throw error
 }finally{
  signal.removeEventListener('abort',abort)
  await task.destroy().catch(()=>{})
 }
}
