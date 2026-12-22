function selectRegionOnTab(expectedUrl){
 if(location.href!==expectedUrl)return null
 return new Promise(resolve=>{
 const viewport={width:innerWidth,height:innerHeight,x:scrollX,y:scrollY}
 const host=document.createElement('div')
 host.style.setProperty('all','initial','important')
 const shadow=host.attachShadow({mode:'closed'})
 const style=document.createElement('style')
 style.textContent=[
 'dialog{box-sizing:border-box;position:fixed;inset:0;margin:0;padding:0;border:0;max-width:none;max-height:none;width:100vw;height:100vh;overflow:hidden;background:transparent;cursor:crosshair;touch-action:none;color:#edf4ff;font:14px system-ui}',
 'dialog::backdrop{background:transparent}',
 '.dim,.selection{position:absolute;pointer-events:none}.dim{inset:0;background:#10162945}',
 '.selection{outline:2px solid #b3c9ff;box-shadow:0 0 0 170vmax #10162988;border-radius:4px}',
 '.bar{position:absolute;top:16px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);display:flex;align-items:center;gap:12px;padding:8px 10px 8px 14px;border-radius:12px;background:#222c43;box-shadow:0 5px 18px #0006;cursor:default}',
 'button{font:inherit;color:inherit;background:#3a496a;border:0;padding:7px 11px;border-radius:8px;cursor:pointer}'
 ].join('\n')
 const dialog=document.createElement('dialog')
 dialog.setAttribute('aria-label','Lumen area selection')
 const dim=document.createElement('div')
 dim.className='dim'
 const mark=document.createElement('div')
 mark.className='selection'
 mark.hidden=true
 const bar=document.createElement('div')
 bar.className='bar'
 const caption=document.createElement('span')
 caption.textContent='Lumen · Drag to select an area'
 const cancel=document.createElement('button')
 cancel.type='button';cancel.textContent='Cancel'
 bar.append(caption,cancel)
 dialog.append(dim,mark,bar)
 shadow.append(style,dialog)
 document.documentElement.append(host)
 let start,finished=false
 const timeout=setTimeout(()=>finish(null),60000)
 function finish(result){
 if(finished)return
 finished=true
 clearTimeout(timeout)
 window.removeEventListener('resize',onResize)
 host.remove()
 resolve(result)
 }
 function onResize(){finish(null)}
 window.addEventListener('resize',onResize)
 dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null)})
 cancel.addEventListener('click',event=>{if(event.isTrusted)finish(null)})
 dialog.addEventListener('wheel',event=>event.preventDefault(),{passive:false})
 function rectangle(event){
 const x=Math.min(viewport.width,Math.max(0,event.clientX))
 const y=Math.min(viewport.height,Math.max(0,event.clientY))
 return {x:Math.min(start.x,x),y:Math.min(start.y,y),width:Math.abs(start.x-x),height:Math.abs(start.y-y)}
 }
 dialog.addEventListener('pointerdown',event=>{
 if(!event.isTrusted||event.target!==dialog||event.button!==0||!event.isPrimary)return
 event.preventDefault();event.stopPropagation()
 start={x:event.clientX,y:event.clientY,id:event.pointerId}
 dialog.setPointerCapture(start.id)
 })
 dialog.addEventListener('pointermove',event=>{
 if(!event.isTrusted||start?.id!==event.pointerId)return
 event.stopPropagation()
 const region=rectangle(event)
 for(const [key,value] of Object.entries({left:region.x,top:region.y,width:region.width,height:region.height}))mark.style[key]=value+'px'
 dim.hidden=true;mark.hidden=false
 })
 dialog.addEventListener('pointerup',event=>{
 if(!event.isTrusted||start?.id!==event.pointerId)return
 event.stopPropagation()
 const region=rectangle(event)
 start=null
 if(region.width>=4&&region.height>=4)finish({region,viewport})
 else{mark.hidden=true;dim.hidden=false}
 })
 dialog.addEventListener('pointercancel',()=>{start=null;mark.hidden=true;dim.hidden=false})
 try{dialog.showModal()}catch{finish(null)}
 })
}

