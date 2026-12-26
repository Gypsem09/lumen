const statusEl=document.getElementById('micStatus')
const button=document.getElementById('grantMic')

async function requestMic(){
 statusEl.textContent='Click Allow in the browser prompt to enable voice commands…'
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true})
  stream.getTracks().forEach(track=>track.stop())
  statusEl.textContent='Microphone enabled. You can close this tab and click the mic button in Lumen.'
  button.hidden=true
 }catch(error){
  statusEl.textContent=error?.name==='NotAllowedError'
   ?'Microphone permission was blocked. Allow microphone access in your browser site settings, then try again.'
   :(error?.message||'Could not access the microphone.')
 }
}

button.addEventListener('click',requestMic)
requestMic()
