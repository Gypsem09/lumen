[CmdletBinding()]
param(
 [string]$BravePath = (Join-Path $env:ProgramFiles 'BraveSoftware/Brave-Browser/Application/brave.exe'),
 [switch]$TestNativeRegistration,
 [switch]$UseChromeRegistryFallback,
 [switch]$TestLivePicker
)
$ErrorActionPreference='Stop'
$id='abcdefghijklmnopabcdefghijklmnop'
$work=Join-Path $env:TEMP ('lumen-check-'+[guid]::NewGuid())
$manifest=& (Join-Path $PSScriptRoot 'Register-Bridge.ps1') -ExtensionId $id -OutputDirectory $work -BuildOnly
$env:LUMEN_SMOKE_MANIFEST=$manifest
$env:LUMEN_SMOKE_BRAVE=$BravePath
$env:LUMEN_SMOKE_EXTENSION=(Resolve-Path (Join-Path $PSScriptRoot '../Lumen')).Path
$env:LUMEN_SMOKE_FIXTURE=(Resolve-Path (Join-Path $PSScriptRoot '../LumenBridge/pdf-fixture.cjs')).Path
$env:LUMEN_SMOKE_REGISTER=[string][int]$TestNativeRegistration.IsPresent
$env:LUMEN_SMOKE_FALLBACK=[string][int]$UseChromeRegistryFallback.IsPresent
$env:LUMEN_SMOKE_LIVE_PICKER=[string][int]$TestLivePicker.IsPresent
try{
@'
const {spawn,spawnSync}=require('node:child_process')
const {existsSync,readFileSync,mkdtempSync,writeFileSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const manifest=JSON.parse(readFileSync(process.env.LUMEN_SMOKE_MANIFEST,'utf8'))
const body=Buffer.from(JSON.stringify({type:'test-only'}))
const header=Buffer.alloc(4);header.writeUInt32LE(body.length)
function host(origin){return spawnSync(manifest.path,[origin],{input:Buffer.concat([header,body]),timeout:5000,windowsHide:true}).stdout}
const reply=host(manifest.allowed_origins[0])
assert.equal(reply.readUInt32LE(),reply.length-4)
assert.equal(JSON.parse(reply.subarray(4)).error,'Unsupported request')
assert.equal(host('chrome-extension://pppppppppppppppppppppppppppppppp/').length,0)
console.log('PASS compiled helper framing and origin allowlist')
async function browser(){
 const exe=process.env.LUMEN_SMOKE_BRAVE
 assert(existsSync(exe),'Brave executable not found')
 const profile=mkdtempSync(join(tmpdir(),'lumen-release-brave-'))
 const extension=process.env.LUMEN_SMOKE_EXTENSION
 const brave=spawn(exe,['--headless=new','--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--disable-gpu','--user-data-dir='+profile,'--load-extension='+extension,'about:blank'],{windowsHide:true,stdio:'ignore'})
 try{
  const portFile=join(profile,'DevToolsActivePort')
  for(let i=0;i<48&&!existsSync(portFile);i++)await new Promise(r=>setTimeout(r,250))
  assert(existsSync(portFile),'Fresh Brave profile did not open a test port')
  const port=readFileSync(portFile,'utf8').split(/\s+/)[0]
  const base='http://127.0.0.1:'+port
  let worker
  for(let attempt=0;attempt<32&&!worker;attempt++){
   const targets=await (await fetch(base+'/json/list')).json()
   worker=targets.find(t=>t.type==='service_worker'&&/^chrome-extension:\/\/[a-p]{32}\/worker\.js$/.test(t.url))
   if(!worker)await new Promise(r=>setTimeout(r,250))
  }
  assert(worker,'Lumen service worker did not load in the fresh profile')
  const panel=new URL('/panel.html',worker.url).href
  const registries=['HKCU\\Software\\BraveSoftware\\Brave-Browser\\NativeMessagingHosts\\com.lumen.release_cli']
  if(process.env.LUMEN_SMOKE_FALLBACK==='1')registries.push('HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.lumen.release_cli')
  const registered=[]
  try{
  if(process.env.LUMEN_SMOKE_REGISTER==='1'){
   function reg(...args){return spawnSync('reg.exe',args,{windowsHide:true})}
   manifest.allowed_origins=[new URL('./',panel).href]
   writeFileSync(process.env.LUMEN_SMOKE_MANIFEST,JSON.stringify(manifest))
   for(const registry of registries){
    assert.notEqual(reg('query',registry).status,0,'Existing release native host registration will not be overwritten')
    assert.equal(reg('add',registry,'/ve','/t','REG_SZ','/d',process.env.LUMEN_SMOKE_MANIFEST,'/f').status,0)
    registered.push(registry)
   }
  }
  const page=await (await fetch(base+'/json/new?'+encodeURIComponent(panel),{method:'PUT'})).json()
  assert(page.webSocketDebuggerUrl)
  const ws=new WebSocket(page.webSocketDebuggerUrl)
  try{
   await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
   await new Promise(r=>setTimeout(r,1200))
   const result=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Panel did not respond')),5000)
    ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id===1){clearTimeout(timer);resolve(msg.result?.result?.value)}}
    ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'Boolean(document.getElementById("ask") && chrome.runtime.connectNative)',returnByValue:true}}))
   })
   assert.equal(result,true)
   console.log('PASS Lumen panel and native messaging API in fresh Brave profile')
   if(process.env.LUMEN_SMOKE_LIVE_PICKER==='1'){
    const connected=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Live Picker handshake timed out')),20000)
     ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id===4){clearTimeout(timer);resolve(msg.result?.result?.value)}}
     const expression=`(async()=>{
      startDrivePicker()
      try{
       for(let i=0;i<64&&driveOperation;i++){
        if(driveOperation.channel)return true
        await new Promise(resolve=>setTimeout(resolve,250))
       }
       return driveStatus.textContent||'No Picker channel established'
      }finally{closeDriveOperation()}
     })()`
     ws.send(JSON.stringify({id:4,method:'Runtime.evaluate',params:{expression,userGesture:true,returnByValue:true,awaitPromise:true}}))
    })
    assert.equal(connected,true,String(connected))
    console.log('PASS fresh Brave profile connected to the live default Picker without a configured URL')
   }
   if(registered.length){
    const echo=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Native host connection timed out')),7000)
     ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id===2){clearTimeout(timer);resolve(msg.result?.result?.value)}}
     const expression='new Promise(resolve=>{const port=chrome.runtime.connectNative("com.lumen.release_cli");port.onMessage.addListener(resolve);port.onDisconnect.addListener(()=>resolve({error:chrome.runtime.lastError?.message}));port.postMessage({type:"test-only"})})'
     ws.send(JSON.stringify({id:2,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}))
    })
    assert.equal(echo?.error,'Unsupported request')
    console.log('PASS fresh Brave profile reached the registered native helper')
   }
   const bytes=Array.from(new Uint8Array(await require(process.env.LUMEN_SMOKE_FIXTURE)('The sample answer is blue tulip.').arrayBuffer()))
   const listPages=async()=> (await (await fetch(base+'/json/list')).json()).filter(t=>t.type==='page').map(t=>t.id).sort()
   const originalPages=await listPages()
   const expression=`(async()=>{
    const originalFetch=window.fetch
    window.fetch=(url,options)=>{
     if(!String(url).startsWith('https://www.googleapis.com/drive/v3/files/test-pdf'))return originalFetch(url,options)
     return Promise.resolve(String(url).includes('alt=media')?new Response(new Uint8Array(${JSON.stringify(bytes)})):Response.json({name:'Fixture.pdf',mimeType:'application/pdf'}))
    }
    try{
     const operation={requestId:'mock',chat:activeChat,maxItems:1,controller:new AbortController()}
     driveOperation=operation
     await receiveDriveSelection(operation,{type:'picked',requestId:'mock',token:'fixture',expiresAt:Date.now()+60000,files:[{id:'test-pdf'}]})
     return {name:attachments[0]?.name,text:await attachments[0]?.text(),chip:document.getElementById('files').textContent,issue:driveStatus.textContent}
    }finally{window.fetch=originalFetch}
   })()`
   const pdf=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Drive PDF fixture timed out')),12000)
    ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id===3){clearTimeout(timer);if(msg.result?.exceptionDetails)reject(Error(msg.result.exceptionDetails.exception?.description||'PDF fixture evaluation failed'));else resolve(msg.result?.result?.value)}}
    ws.send(JSON.stringify({id:3,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}))
   })
   assert.equal(pdf?.name,'Fixture.pdf',pdf?.issue)
   assert.match(pdf.text,/Page 1\s+The sample answer is blue tulip/)
   assert.match(pdf.chip,/Fixture\.pdf/)
   assert.deepEqual(await listPages(),originalPages)
   console.log('PASS mocked Drive PDF selection attached extracted text in Brave without a viewer tab')
  }finally{ws.close()}
  }finally{
   for(const registry of registered)assert.equal(spawnSync('reg.exe',['delete',registry,'/f'],{windowsHide:true}).status,0,'Temporary release host registration cleanup failed')
  }
 }finally{brave.kill()}
}
browser().catch(error=>{console.error(error.message);process.exitCode=1})
'@ | node
 if ($LASTEXITCODE -ne 0) { throw "Release smoke test failed." }
} finally {
 Remove-Item Env:LUMEN_SMOKE_MANIFEST,Env:LUMEN_SMOKE_BRAVE,Env:LUMEN_SMOKE_EXTENSION,Env:LUMEN_SMOKE_FIXTURE,Env:LUMEN_SMOKE_REGISTER,Env:LUMEN_SMOKE_FALLBACK
}
