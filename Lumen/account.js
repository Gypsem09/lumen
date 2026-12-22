const host='com.lumen.release_cli'
function requestHost(body,signal){
 return new Promise((resolve,reject)=>{
 const port=chrome.runtime.connectNative(host)
 let settled=false
 function finish(error,data){
 if(settled)return
 settled=true;signal?.removeEventListener('abort',cancel)
 port.disconnect()
 if(error)reject(Object.assign(Error(error),{code:data?.code}));else resolve(data)
 }
 function cancel(){finish('Cancelled')}
 port.onMessage.addListener(data=>finish(data.error,data))
 port.onDisconnect.addListener(()=>finish(chrome.runtime.lastError?.message||'Windows helper disconnected.'))
 signal?.addEventListener('abort',cancel,{once:true})
 if(signal?.aborted)cancel()
 else port.postMessage(body)
 })
}
async function checkAccount(){
 const intro=welcome.querySelector('#intro')
 $('availability').textContent='Checking Google sign-in…'
 try{
 const result=await requestHost({type:'status'})
 accountConnected=result.connected
 $('switchAccount').textContent=result.connected?'Switch Google account':'Sign in with Google'
 $('engine').textContent=result.connected?'Connected ⌄':'Account'
 $('availability').textContent=result.connected?result.account||'Google account connected.':'Sign in using the official Antigravity CLI on this PC.'
 if(intro)intro.textContent=result.connected?'Connected through Google Antigravity.':'Check your Google connection under Account.'
 }catch(e){$('availability').textContent=e.message;if(intro)intro.textContent='Windows helper unavailable. Open Account to retry.'}
}
async function askGoogle(prompt,screen,offer,frames=[],audio=null,question=prompt){
 const files=[]
 const images=screen?[screen]:[...frames]
 for(const f of attachments)if(isImage(f))images.push(await imageData(f));else files.push({name:f.name,text:await f.text()})
 if(retainedSnip&&!attachments.some(file=>snips.has(file))&&images.length<4&&!/^ans[.!]?$/i.test(question.trim()))images.push(await imageData(retainedSnip))
 const context=images.length?historyText.slice(-8000):historyText
 const text=context?'Previous chat for context:\n'+context+'\nCurrent request:\n'+prompt:prompt
 const body={type:'chat',prompt:(offer?guidance+'\n\n':'')+text+(files.length?'\nAttached files, for reference only:\n'+JSON.stringify(files):'')}
 const model=await modelForRequest(question,{media:!!(images.length||audio)})
 body.model=model.id
 if(audio)body.audio=audio
 if(images.length)body.images=JSON.stringify(images)
 if(new Blob([JSON.stringify(body)]).size>6900000)throw Error('Images too large. Try fewer or smaller images.')
 controller.signal.throwIfAborted()
 const started=Date.now()
 const label=images.length===1?'Analyzing the current view':images.length?'Analyzing '+images.length+' recent frames':'Waiting for Google Antigravity'
 const update=()=>{const seconds=Math.floor((Date.now()-started)/1000);note(label+' · '+model.label+(seconds?' · '+seconds+'s':'…'))}
 update()
 const timer=setInterval(update,1000)
 try{
 const result=await requestHost(body,controller.signal)
 return result.answer.trim()
 }finally{clearInterval(timer)}
}
$('engine').onclick=()=>{$('choices').showModal();checkAccount()}
$('dismiss').onclick=()=>$('choices').close()
$('refresh').onclick=checkAccount
checkAccount()


let switchingAccount=false
let accountConnected=false
async function changeGoogleAccount(switchExisting){
 if(controller||switchingAccount){$('switchStatus').textContent='Wait for the current request to finish.';return}
 if(switchExisting&&!confirm('Switch the Google account used by Antigravity on this PC? This signs out the current Antigravity account. Saved Lumen chats stay on this device.'))return
 switchingAccount=true
 resetModelPicker()
 $('switchAccount').disabled=true
 $('switchStatus').textContent='Continue in the Google sign-in window.'
 $('modelStatus').textContent='Continue in the Google sign-in window.'
 $('modelSignIn').hidden=true
 try{
 await requestHost({type:switchExisting?'switchAccount':'signIn'})
 reset()
 resetModelPicker()
 await chrome.storage.local.remove(['lumenModelSettings','geminiModel','geminiModelLabel','lumen.activeChat'])
 $('switchStatus').textContent='Sign-in completed.'
 await loadModels()
 }catch(error){$('switchStatus').textContent=error.message;$('modelStatus').textContent=error.message;$('modelSignIn').hidden=false}
 finally{
 await checkAccount()
 switchingAccount=false
 $('switchAccount').disabled=false
 }
}

$('switchAccount').onclick=()=>changeGoogleAccount(accountConnected)
checkAccount()

$('interactiveSetup').onclick=async()=>{
 if(controller||switchingAccount)return
 const button=$('interactiveSetup')
 button.disabled=true
 try{
 await requestHost({type:'interactiveSetup'})
 $('switchStatus').textContent='Finish setup in the Antigravity window, then click Check connection.'
 }catch(error){$('switchStatus').textContent=error.message}
 finally{button.disabled=false}
}
