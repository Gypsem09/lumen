const officialDrivePickerUrl='https://startling-belekoy-20ce8d.netlify.app/'
const workspaceExports=Object.freeze({
 'application/vnd.google-apps.document':{mime:'text/plain',extension:'.txt'},
 'application/vnd.google-apps.spreadsheet':{mime:'text/csv',extension:'.csv'},
 'application/vnd.google-apps.presentation':{mime:'text/plain',extension:'.txt'}
})

function driveFileFormat(metadata){
 const native=workspaceExports[metadata.mimeType]
 if(native)return {name:metadata.name+native.extension,mime:native.mime,export:true,limit:450000}
 const file={name:metadata.name,type:metadata.mimeType||''}
 if(file.type==='application/pdf')return {name:file.name,mime:file.type,limit:12000000}
 if(isImage(file))return {name:file.name,mime:file.type,limit:12000000}
 if(localFile(file))return {name:file.name,mime:file.type||'text/plain',limit:450000}
 throw Error('Unsupported file type. Lumen accepts PDFs, images, text, Docs, Sheets, and Slides.')
}

async function readDriveFile(response,format,signal){
 if(Number(response.headers.get('content-length'))>format.limit)throw Error('File exceeds the attachment size limit.')
 const reader=response.body?.getReader()
 if(!reader)throw Error('Drive returned no file data.')
 const chunks=[]
 let length=0
 try{
 while(true){
 signal.throwIfAborted()
 const {value,done}=await reader.read()
 if(done)break
 length+=value.byteLength
 if(length>format.limit)throw Error('File exceeds the attachment size limit.')
 chunks.push(value)
 }
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 if(!length)throw Error('File is empty.')
 return new File(chunks,format.name,{type:format.mime})
}

async function fetchDriveFile(selection,token,signal){
 const {id,resourceKey}=selection
 if(typeof id!=='string'||!/^[\w-]{1,200}$/.test(id))throw Error('Invalid Drive file ID.')
 const headers={Authorization:'Bearer '+token}
 if(typeof resourceKey==='string'&&/^[\w-]{1,200}$/.test(resourceKey))headers['X-Goog-Drive-Resource-Keys']=id+'/'+resourceKey
 const base='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)
 async function get(url){
 const response=await fetch(url,{headers,signal,redirect:'error'})
 if(response.status===401)throw Object.assign(Error('Drive authorization expired. Reopen the Picker to authorize again.'),{code:'EXPIRED'})
 if(response.status===403)throw Error('Google denied access or download permission for this file.')
 if(response.status===404)throw Error('The selected file is unavailable to this Google account.')
 if(!response.ok)throw Error('Drive request failed ('+response.status+').')
 return response
 }
 const meta=await (await get(base+'?fields=name,mimeType,size,capabilities(canDownload)&supportsAllDrives=true')).json()
 if(typeof meta.name!=='string'||!meta.name)throw Error('Drive returned no file name.')
 if(meta.capabilities?.canDownload===false)throw Error('The owner disabled downloading this file.')
 const format=driveFileFormat(meta)
 if(!format.export&&Number(meta.size)>format.limit)throw Error('File exceeds the attachment size limit.')
 const url=format.export?base+'/export?mimeType='+encodeURIComponent(format.mime):base+'?alt=media&supportsAllDrives=true'
 return readDriveFile(await get(url),format,signal)
}

function validatePickerUrl(value){
 const url=new URL(value)
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Enter the deployed Picker HTTPS URL without a query or fragment.')
 return url
}

let driveOperation=null
const driveDialog=$('driveDialog')
const driveStatus=$('driveStatus')

function closeDriveOperation(){
 const operation=driveOperation
 driveOperation=null
 if(!operation)return
 clearTimeout(operation.timeout)
 clearInterval(operation.watch)
 window.removeEventListener('message',operation.onReady)
 operation.channel?.close()
 operation.popup?.close()
 operation.controller.abort()
}
function finishDrive(operation,message){
 if(driveOperation!==operation)return
 closeDriveOperation()
 $('driveLaunch').disabled=false
 driveStatus.textContent=message
}
function startDrivePicker(){
 if(controller||driveOperation)return
 let url
 try{url=validatePickerUrl($('drivePickerUrl').value.trim()||officialDrivePickerUrl)}
 catch(error){driveStatus.textContent=error.message;return}
 const maxItems=10-attachments.length
 if(maxItems<1){driveStatus.textContent='Remove an attachment before adding more files.';return}
 const operation={
 requestId:crypto.randomUUID(),controller:new AbortController(),chat:activeChat,
 popup:null,channel:null,selectionReceived:false,maxItems
 }
 driveOperation=operation
 operation.onReady=event=>{
 if(driveOperation!==operation||operation.channel||event.origin!==url.origin||event.source!==operation.popup||event.data?.type!=='lumen:picker:ready')return
 const channel=new MessageChannel()
 operation.channel=channel.port1
 channel.port1.onmessage=message=>{receiveDriveSelection(operation,message.data).catch(error=>finishDrive(operation,error.message))}
 operation.popup.postMessage({type:'lumen:picker:init',requestId:operation.requestId,maxItems},url.origin,[channel.port2])
 }
 window.addEventListener('message',operation.onReady)
 try{operation.popup=window.open(url.href,'_blank','popup,width=860,height=680')}
 catch(error){finishDrive(operation,error.message);return}
 if(!operation.popup){finishDrive(operation,'Brave blocked the Picker pop-up. Allow pop-ups and try again.');return}
 $('driveLaunch').disabled=true
 driveStatus.textContent='Choose files in the Google Picker window…'
 chrome.storage.local.set({drivePickerUrl:url.href}).catch(()=>{})
 operation.timeout=setTimeout(()=>finishDrive(operation,'Drive Picker timed out. Open it again.'),5*60*1000)
 operation.watch=setInterval(()=>{
 if(operation.popup.closed&&!operation.selectionReceived){
 clearInterval(operation.watch)
 // Allow an already-posted selection to arrive before treating the close as cancellation.
 setTimeout(()=>{if(!operation.selectionReceived)finishDrive(operation,'Drive Picker closed.')},500)
 }
 },400)
}
async function receiveDriveSelection(operation,data){
 if(driveOperation!==operation||operation.selectionReceived||data?.requestId!==operation.requestId)return
 if(data.type==='cancel'){finishDrive(operation,'Drive selection cancelled.');return}
 if(data.type!=='picked')return
 operation.selectionReceived=true
 operation.channel?.postMessage({type:'received',requestId:operation.requestId})
 clearInterval(operation.watch)
 if(typeof data.token!=='string'||!data.token||data.token.length>4096||!Number.isFinite(data.expiresAt)||data.expiresAt<=Date.now()){
 finishDrive(operation,'Drive authorization expired. Open the Picker again.')
 return
 }
 if(!Array.isArray(data.files)||!data.files.length||data.files.length>operation.maxItems){
 finishDrive(operation,'The Picker supplied an invalid selection.')
 return
 }
 driveStatus.textContent='Retrieving selected files…'
 const accepted=[],issues=[],ids=new Set()
 for(const file of data.files){
 if(!file||ids.has(file.id))continue
 ids.add(file.id)
 try{
 let attachment=await fetchDriveFile(file,data.token,operation.controller.signal)
 if(attachment.type==='application/pdf'){
  driveStatus.textContent='Reading '+attachment.name+'…'
  const {extractPdfText}=await import('./pdf-text.mjs')
  const {text,preview}=await extractPdfText(attachment,operation.controller.signal,true)
  attachment=new File([text],attachment.name,{type:'text/plain'})
  drivePreviews.set(attachment,{blob:preview,label:'PDF first page'})
 }else if(isImage(attachment)){
  drivePreviews.set(attachment,{blob:attachment,label:'Image preview'})
 }
 const error=attachmentError([...attachments,...accepted,attachment])
 if(error)issues.push(attachment.name+': '+error)
 else accepted.push(attachment)
 }catch(error){
 if(operation.controller.signal.aborted)return
 issues.push(error.message)
 if(error.code==='EXPIRED')break
 }
 }
 if(driveOperation!==operation)return
 if(activeChat!==operation.chat||controller){finishDrive(operation,'The conversation changed. Select the files again.');return}
 if(accepted.length){
 finishDrive(operation,'')
 driveDialog.close()
 queueFiles(accepted)
 if(issues.length)note('Attached '+accepted.length+' file(s). '+issues.join(' '))
 }else finishDrive(operation,issues.join(' ')||'No files were attached.')
}
action('drive',async()=>{
 const saved=await chrome.storage.local.get('drivePickerUrl')
 $('drivePickerUrl').value=saved.drivePickerUrl||officialDrivePickerUrl
 $('drivePickerConfig').open=false
 driveStatus.textContent=''
 driveDialog.showModal()
})
$('driveLaunch').onclick=startDrivePicker
$('driveClose').onclick=()=>driveDialog.close()
driveDialog.onclose=()=>{closeDriveOperation();$('driveLaunch').disabled=false}
