let retainedSnip=null
const snips=new WeakSet()

let snipBusy=false
let pendingSnip=null

async function captureSnipTab(tab){
 const [before]=await chrome.tabs.query({active:true,windowId:tab.windowId})
 if(before?.id!==tab.id||before.url!==tab.url)throw Error('The active tab changed. Try selecting again.')
 const capture=await chrome.tabs.captureVisibleTab(tab.windowId,{format:'png'}).catch(()=>null)
 if(!capture)return null
 const [after]=await chrome.tabs.query({active:true,windowId:tab.windowId})
 if(after?.id!==tab.id||after.url!==tab.url)throw Error('The active tab changed during capture.')
 return capture
}

async function openSnipPreview(tab,chat){
 const capture=await captureSnipTab(tab)
 if(controller||activeChat!==chat)return
 if(!capture){
  pendingSnip={id:tab.id,windowId:tab.windowId,chat}
  note('Click the Lumen toolbar icon on this tab to open the snip preview.')
  return
 }
 const region=await selectOnCapturedTab(tab,capture)
 if(!region){note('Selection cancelled.');return}
 if(controller||activeChat!==chat)return
 const image=new Image()
 image.src=capture
 await image.decode()
 const file=await cropSnip(image,region)
 if(!controller&&activeChat===chat){queueFiles([file]);note('')}
}

async function selectOnCapturedTab(source,capture){
 const url=chrome.runtime.getURL('snip-tab.html')+'#'+crypto.randomUUID()
 let preview,finish,timeout
 const selection=new Promise(resolve=>{finish=resolve})
 function receive(message,sender,respond){
  if(sender.id!==chrome.runtime.id||sender.url!==url||sender.tab?.windowId!==source.windowId)return
  if(message.type==='snip-preview-ready')respond(capture)
  if(message.type==='snip-preview-result'){
   const r=message.region
   if(!r||(['x','y','width','height'].every(key=>Number.isFinite(r[key])&&r[key]>=0&&r[key]<=1)&&
      r.width>0&&r.height>0&&r.x+r.width<=1.000001&&r.y+r.height<=1.000001))finish(r||null)
  }
 }
 function removed(id){if(id===preview?.id||id===source.id)finish(null)}
 chrome.runtime.onMessage.addListener(receive)
 chrome.tabs.onRemoved.addListener(removed)
 try{
  preview=await chrome.tabs.create({windowId:source.windowId,index:source.index+1,url,active:true})
  timeout=setTimeout(()=>finish(null),65000)
  return await selection
 }finally{
  clearTimeout(timeout)
  chrome.runtime.onMessage.removeListener(receive)
  chrome.tabs.onRemoved.removeListener(removed)
  if(preview){
   const current=await chrome.tabs.get(preview.id).catch(()=>null)
   if(current?.url===url||current?.pendingUrl===url){
    if(current.active)await chrome.tabs.update(source.id,{active:true}).catch(()=>{})
    await chrome.tabs.remove(preview.id).catch(()=>{})
   }
  }
 }
}

async function cropSnip(image,region){
 const width=Math.max(1,Math.round(region.width*image.naturalWidth))
 const height=Math.max(1,Math.round(region.height*image.naturalHeight))
 const scale=Math.min(1,1920/Math.max(width,height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale))
 canvas.getContext('2d').drawImage(image,region.x*image.naturalWidth,region.y*image.naturalHeight,width,height,0,0,canvas.width,canvas.height)
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92))
 if(!blob)throw Error('Could not create the snip. Try again.')
 const file=new File([blob],'Screen snip '+new Date().toISOString().slice(11,23).replaceAll(':','-')+'.jpg',{type:'image/jpeg'})
 snips.add(file)
 return file
}

async function openSnip(previewOnly=false){
 if(snipBusy)return
 snipBusy=true
 pendingSnip=null
 const chat=activeChat
 try{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
 if(!tab?.id)throw Error('No active tab is available to capture.')
 if(previewOnly===true||!tab.url||/^(?:brave|chrome|chrome-untrusted|about):/i.test(tab.url)){
  await openSnipPreview(tab,chat)
  return
 }
 note('Drag over the webpage to attach an area.')
 const result=await chrome.scripting.executeScript({
 target:{tabId:tab.id},func:selectRegionOnTab,args:[tab.url]
 }).catch(()=>null)
 if(!result){
 await openSnipPreview(tab,chat)
 return
 }
 const selection=result[0]?.result
 if(!selection||activeChat!==chat||controller){note('Selection cancelled.');return}
 const {viewport,region}=selection
 await pause(100)
 const [state]=await chrome.scripting.executeScript({
 target:{tabId:tab.id,documentIds:[result[0].documentId]},
 func:()=>({width:innerWidth,height:innerHeight,x:scrollX,y:scrollY})
 })
 if(Object.keys(viewport).some(key=>state?.result?.[key]!==viewport[key]))throw Error('The webpage moved or resized. Select the area again.')
 const image=new Image()
 const capture=await captureSnipTab(tab)
 if(!capture){
  pendingSnip={id:tab.id,windowId:tab.windowId,chat}
  note('Click the Lumen toolbar icon on this tab to open the snip preview.')
  return
 }
 image.src=capture
 await image.decode()
 const file=await cropSnip(image,{x:region.x/viewport.width,y:region.y/viewport.height,width:region.width/viewport.width,height:region.height/viewport.height})
 if(!controller&&activeChat===chat)queueFiles([file])
 }finally{snipBusy=false}
}
action('snip',openSnip)
chrome.runtime.onMessage.addListener((message,sender)=>{
 if(sender.id!==chrome.runtime.id||sender.tab||message.type!=='snip-toolbar-grant')return
 if(!pendingSnip||activeChat!==pendingSnip.chat||controller||
    message.tabId!==pendingSnip.id||message.windowId!==pendingSnip.windowId)return
 openSnip(true).catch(error=>note(error.message))
})
