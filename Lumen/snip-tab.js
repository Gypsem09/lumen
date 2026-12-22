async function pickCapturedRegion(){
 const capture=await chrome.runtime.sendMessage({type:'snip-preview-ready'})
 if(!capture)throw Error('This selection has expired. Open Select from screen in Lumen again.')
 const image=document.getElementById('capture')
 image.src=capture
 await image.decode()
 document.getElementById('status').hidden=true
 const scale=Math.min(innerWidth/image.naturalWidth,innerHeight/image.naturalHeight)
 const width=image.naturalWidth*scale,height=image.naturalHeight*scale
 const left=(innerWidth-width)/2,top=(innerHeight-height)/2
 const selection=await selectRegionOnTab(location.href)
 let region=null
 if(selection){
  const r=selection.region
  const x=Math.max(left,r.x),y=Math.max(top,r.y)
  const right=Math.min(left+width,r.x+r.width),bottom=Math.min(top+height,r.y+r.height)
  if(right>x&&bottom>y)region={x:(x-left)/width,y:(y-top)/height,width:(right-x)/width,height:(bottom-y)/height}
 }
 await chrome.runtime.sendMessage({type:'snip-preview-result',region})
}
pickCapturedRegion().catch(error=>{document.getElementById('status').textContent=error.message})
