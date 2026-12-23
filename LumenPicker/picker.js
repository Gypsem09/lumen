const config=window.LUMEN_PICKER_CONFIG
const allowedOrigins=new Set([config.extensionOrigin,config.releaseExtensionOrigin].filter(origin=>/^chrome-extension:\/\/[a-p]{32}$/.test(origin||'')))
const scope='https://www.googleapis.com/auth/drive.file'
const status=document.getElementById('status')
const authorize=document.getElementById('authorize')
let channel,requestId,maxItems=10,pickerReady=false,finished=false

function updateReady(){
 if(finished)return
 authorize.disabled=!(channel&&pickerReady&&window.google?.accounts?.oauth2)
 if(!authorize.disabled)status.textContent='Ready to connect.'
}
function send(type,detail={}){
 if(finished)return
 finished=true
 authorize.disabled=true
 channel?.postMessage({type,requestId,...detail})
}
function fail(message){
 status.textContent=message
 authorize.disabled=false
}

window.addEventListener('message',event=>{
 if(channel||!allowedOrigins.has(event.origin)||event.source!==window.opener)return
 if(event.data?.type!=='lumen:picker:init'||typeof event.data.requestId!=='string'||!event.ports[0])return
 channel=event.ports[0]
 channel.onmessage=message=>{
 if(message.data?.type==="received"&&message.data.requestId===requestId)window.close()
 }
 requestId=event.data.requestId
 maxItems=Math.max(1,Math.min(10,Number(event.data.maxItems)||10))
 updateReady()
})

const fileTypes={
 images:'image/png,image/jpeg,image/webp,image/gif,image/bmp',
 text:'text/plain,text/csv,text/markdown,text/html,text/xml,application/json,application/xml',
 pdf:'application/pdf',
 docs:'application/vnd.google-apps.document',
 sheets:'application/vnd.google-apps.spreadsheet',
 slides:'application/vnd.google-apps.presentation'
}
function showPicker(token,expiresAt,filters){
 const view=new google.picker.DocsView(google.picker.ViewId.DOCS)
 view.setIncludeFolders(filters.location==='all'||filters.location==='mine')
 view.setSelectFolderEnabled(false)
 view.setMimeTypes(Object.hasOwn(fileTypes,filters.type)?fileTypes[filters.type]:Object.values(fileTypes).join(','))
 view.setMode(filters.layout==='grid'?google.picker.DocsViewMode.GRID:google.picker.DocsViewMode.LIST)
 if(filters.location==='mine')view.setOwnedByMe(true)
 if(filters.location==='shared')view.setOwnedByMe(false)
 if(filters.location==='starred')view.setStarred(true)
 const picker=new google.picker.PickerBuilder()
 .addView(view)
 .setOAuthToken(token)
 .setDeveloperKey(config.apiKey)
 .setAppId(config.projectNumber)
 .setOrigin(location.origin)

 .setMaxItems(maxItems)
 .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
 .setTitle('Select files for Lumen')
 .setCallback(data=>{
 const action=data[google.picker.Response.ACTION]
 if(action===google.picker.Action.CANCEL){send('cancel');window.close();return}
 if(action===google.picker.Action.ERROR){fail('Google Picker could not load. Check the API key and Google Cloud setup.');return}
 if(action!==google.picker.Action.PICKED)return
 const documents=data[google.picker.Response.DOCUMENTS]||[]
 const files=documents.map(doc=>({id:doc[google.picker.Document.ID],resourceKey:doc.resourceKey||''}))
 send('picked',{files,token,expiresAt})
 status.textContent='Sending your selection to Lumen…'
 })
 .build()
 status.textContent="Waiting for your file selection…"
 picker.setVisible(true)
}

authorize.onclick=()=>{
 const filters={
 location:document.getElementById('driveLocation').value,
 type:document.getElementById('driveType').value,
 layout:document.getElementById('driveLayout').value
 }
 authorize.disabled=true
 status.textContent='Waiting for Google authorization…'
 try{
 const client=google.accounts.oauth2.initTokenClient({
 client_id:config.clientId,scope,include_granted_scopes:false,
 callback:response=>{
 if(response.error||!response.access_token||!google.accounts.oauth2.hasGrantedAllScopes(response,scope)){
 fail(response.error==='access_denied'?'Drive access was declined. Try again when ready.':'Google did not grant file access. Check the OAuth client and consent settings.')
 return
 }
 const seconds=Number(response.expires_in)
 if(!Number.isFinite(seconds)||seconds<=0){fail('Google returned an expired session. Try again.');return}
 try{showPicker(response.access_token,Date.now()+seconds*1000,filters)}
 catch{fail('Could not open Google Picker. Check the Picker API and key restrictions.')}
 },
 error_callback:error=>fail(error.type==='popup_closed'?'Google authorization was cancelled.':'Google authorization could not open. Allow pop-ups and retry.')
 })
 client.requestAccessToken({prompt:'select_account'})
 }catch{fail('Google authorization could not start. Verify the OAuth client configuration.')}
}
document.getElementById('cancel').onclick=()=>{send('cancel');window.close()}

if(!window.opener){
 status.textContent='Open this picker from Add from Google Drive in Lumen.'
}else if(!window.gapi||!window.google?.accounts?.oauth2){
 status.textContent='Google’s scripts could not load. Check your network and reload.'
}else{
 for(const origin of allowedOrigins)window.opener.postMessage({type:'lumen:picker:ready'},origin)
 gapi.load('picker',{
 callback:()=>{pickerReady=true;updateReady()},
 onerror:()=>{status.textContent='Google Picker failed to load. Reload to retry.'},
 timeout:15000,ontimeout:()=>{status.textContent='Google Picker timed out. Reload to retry.'}
 })
}


