const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
process.chdir(require('node:path').resolve(__dirname,'..'))

const context={
 File,Response,URL,AbortController,
 action(){},
 isImage:file=>/^image\/(?:png|jpeg)$/.test(file.type),
 localFile:file=>file.type.startsWith('text/'),
 $:()=>({}),
 fetch:null
}
vm.createContext(context)
vm.runInContext(fs.readFileSync('Lumen/drive.js','utf8'),context)
const liveSignal=new AbortController().signal
const retrieval=(id,key='')=>context.fetchDriveFile({id,resourceKey:key},'test-token',liveSignal)

async function testImport(){
 for(const [mime,content,ending,type] of [
 ['application/vnd.google-apps.document','document','.txt','text/plain'],
 ['application/vnd.google-apps.spreadsheet','a,b','.csv','text/csv'],
 ['application/vnd.google-apps.presentation','slide text','.txt','text/plain']
 ]){
 let step=0
 context.fetch=async(url,options)=>{
 assert.equal(options.headers.Authorization,'Bearer test-token')
 assert.equal(options.headers['X-Goog-Drive-Resource-Keys'],'file-1/key-1')
 assert(!url.includes('test-token'))
 if(step++===0)return Response.json({name:'Example',mimeType:mime,capabilities:{canDownload:true}})
 assert.match(url,/\/export\?mimeType=/)
 return new Response(content)
 }
 const file=await retrieval('file-1','key-1')
 assert.equal(file.name,'Example'+ending)
 assert.equal(file.type,type)
 assert.equal(await file.text(),content)
 }
 context.fetch=async url=>url.includes('alt=media')?new Response(new Uint8Array([1,2,3])):Response.json({name:'Image.png',mimeType:'image/png'})
 assert.equal((await retrieval('image')).size,3)
 context.fetch=async url=>url.includes('alt=media')?new Response('%PDF-1.7'):Response.json({name:'sample.pdf',mimeType:'application/pdf'})
 const pdf=await retrieval('pdf')
 assert.equal(pdf.type,'application/pdf')
 assert.equal(await pdf.text(),'%PDF-1.7')
 context.fetch=async()=>Response.json({name:'locked.txt',mimeType:'text/plain',capabilities:{canDownload:false}})
 await assert.rejects(retrieval('locked'),/disabled/)
 for(const [status,pattern] of [[401,/expired/],[403,/denied/],[404,/unavailable/]]){
 context.fetch=async()=>new Response(null,{status})
 await assert.rejects(retrieval('file'),pattern)
 }
 await assert.rejects(context.readDriveFile(new Response('abcdef'),{limit:3},liveSignal),/exceeds/)
 assert.throws(()=>context.validatePickerUrl('http://example.org/'),/HTTPS/)
 assert.throws(()=>context.validatePickerUrl('https://example.org/?token=test'),/query/)
}

function testHostedPicker(){
 let onMessage,onPicker,tokenInit,open=false
 const messages=[],builderCalls=[]
 const opener={postMessage:(data,origin)=>messages.push({data,origin})}
 const nodes={status:{},authorize:{},cancel:{},driveLocation:{value:'shared'},driveType:{value:'images'},driveLayout:{value:'grid'}}
 function Builder(){}
 for(const name of ['addView','setOAuthToken','setDeveloperKey','setAppId','setOrigin','setRelayUrl','setMaxItems','enableFeature','setTitle']){
 Builder.prototype[name]=function(value){builderCalls.push([name,value]);return this}
 }
 Builder.prototype.setCallback=function(callback){onPicker=callback;return this}
 Builder.prototype.build=()=>({setVisible:value=>open=value})
 const oauth2={
 initTokenClient:options=>{tokenInit=options;return {requestAccessToken(){}}},
 hasGrantedAllScopes:(response,scope)=>response.scope===scope
 }
 const google={accounts:{oauth2},picker:{
 DocsView:class{
 setIncludeFolders(value){assert.equal(value,false)}
 setSelectFolderEnabled(value){assert.equal(value,false)}
 setMimeTypes(value){assert(value.split(',').every(type=>type.startsWith('image/')))}
 setOwnedByMe(value){assert.equal(value,false)}
 setMode(value){assert.equal(value,'grid')}
 },PickerBuilder:Builder,ViewId:{DOCS:'docs'},DocsViewMode:{GRID:'grid',LIST:'list'},
 Action:{PICKED:'picked',CANCEL:'cancel',ERROR:'error'},Feature:{MULTISELECT_ENABLED:'multi'},
 Response:{ACTION:'action',DOCUMENTS:'docs'},Document:{ID:'id'}
 }}
 const window={opener,google,close(){},LUMEN_PICKER_CONFIG:{
 apiKey:'public-test-key',clientId:'client',projectNumber:'123',extensionOrigin:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
 },gapi:{load:(_,options)=>options.callback()},addEventListener:(name,callback)=>{onMessage=callback}}
 vm.runInNewContext(fs.readFileSync('LumenPicker/picker.js','utf8'),{window,google,gapi:window.gapi,URL,location:{origin:'https://picker.test',href:'https://picker.test/'},document:{getElementById:id=>nodes[id]}})
 assert.equal(messages[0].origin,'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
 const handshake={origin:'https://wrong.test',source:opener,data:{type:'lumen:picker:init',requestId:'request1',maxItems:3},ports:[{postMessage:data=>messages.push(data)}]}
 onMessage(handshake)
 assert.equal(nodes.authorize.disabled,true)
 onMessage({...handshake,origin:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',source:{}})
 assert.equal(nodes.authorize.disabled,true)
 onMessage({...handshake,origin:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'})
 assert.equal(nodes.authorize.disabled,false)
 nodes.authorize.onclick()
 assert.equal(tokenInit.scope,'https://www.googleapis.com/auth/drive.file')
 tokenInit.callback({error:'access_denied'})
 assert.equal(nodes.authorize.disabled,false)
 nodes.authorize.onclick()
 tokenInit.callback({access_token:'fake-token',expires_in:3600,scope:tokenInit.scope})
 assert(open)
 assert(builderCalls.some(([name,v])=>name==='setAppId'&&v==='123'))
 assert(builderCalls.some(([name,v])=>name==='setMaxItems'&&v===3))
 assert(builderCalls.some(([name,v])=>name==='enableFeature'&&v==='multi'))
 onPicker({action:'picked',docs:[{id:'one'},{id:'two',resourceKey:'key'}]})
 assert.equal(messages.at(-1).type,'picked')
 assert.equal(messages.at(-1).requestId,'request1')
 assert.equal(messages.at(-1).files.length,2)
 assert.equal(messages.at(-1).files[1].resourceKey,'key')
}
;(async()=>{await testImport();testHostedPicker();console.log('PASS Drive imports, exports, attachment limits, HTTP errors, consent rejection, opener validation and multiselect')})().catch(error=>{console.error(error);process.exitCode=1})

