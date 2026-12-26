let voiceSession=null
let voiceAbort=null

function setMicState(listening){
 const button=$('mic')
 if(!button)return
 button.setAttribute('aria-pressed',String(listening))
 button.title=listening?'Stop and send voice command':'Voice command'
 button.setAttribute('aria-label',listening?'Stop and send voice command':'Voice command')
}

function encodeWavBase64(chunks,sampleRate,peak=1){
 const samples=chunks.reduce((count,chunk)=>count+chunk.length,0)
 const buffer=new ArrayBuffer(44+samples*2)
 const view=new DataView(buffer)
 for(const [offset,value] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']]){
  for(let i=0;i<4;i++)view.setUint8(offset+i,value.charCodeAt(i))
 }
 for(const [offset,value] of [[4,buffer.byteLength-8],[16,16],[24,sampleRate],[28,sampleRate*2],[40,samples*2]])view.setUint32(offset,value,true)
 for(const [offset,value] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(offset,value,true)
 // Gently normalize quiet microphones so low-gain inputs remain clear to Gemini.
 const gain=peak>0.0001&&peak<0.35?Math.min(18,0.5/peak):1
 let offset=44
 for(const chunk of chunks)for(const sample of chunk){
  view.setInt16(offset,Math.max(-1,Math.min(1,sample*gain))*32767,true)
  offset+=2
 }
 const bytes=new Uint8Array(buffer)
 let binary=''
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(binary)
}

function cleanupVoiceSession(session){
 if(!session)return
 if(voiceSession===session)voiceSession=null
 setMicState(false)
 session.processor.port.onmessage=null
 session.processor.port.close()
 session.source.disconnect()
 session.processor.disconnect()
 session.stream.getTracks().forEach(track=>track.stop())
 session.context.close().catch(()=>{})
}

async function finishVoiceSession(submit){
 const session=voiceSession
 if(!session)return
 const {chunks,maxSample,context}=session
 const sampleRate=context.sampleRate
 cleanupVoiceSession(session)
 if(!submit){note('Voice command cancelled.');return}
 if(!chunks.length){note('No audio frames captured from microphone.');return}
 if(maxSample<0.0001){note('Microphone is muted or silent. Check your input device.');return}
 const wav=encodeWavBase64(chunks,sampleRate,maxSample)
 if(wav.length>1950000){note('Voice recording too long. Try a shorter command.');return}
 voiceAbort=new AbortController()
 $('stop').hidden=false
 $('send').hidden=true
 note('Transcribing voice command…')
 try{
  const model=await modelForRequest('voice command',{media:true,quickMatch:true})
  voiceAbort.signal.throwIfAborted()
  const result=await requestHost({
   type:'chat',
   model:model.id,
   audio:wav,
   prompt:'Transcribe the spoken voice command in the attached audio exactly as spoken. Return only the plain transcript text with no quotes, markdown, or extra commentary. If no intelligible speech is present, return an empty string.'
  },voiceAbort.signal)
  const transcript=(result.answer||'').trim().replace(/^["']|["']$/g,'').trim()
  if(!transcript){note('Could not hear a command. Try again.');return}
  $('ask').value=transcript
  note('')
  $('stop').hidden=true
  $('send').hidden=false
  voiceAbort=null
  $('ask').form.requestSubmit()
  return
 }catch(error){
  note(voiceAbort?.signal.aborted?'Stopped.':error.message)
 }finally{
  if(voiceAbort){
   voiceAbort=null
   $('stop').hidden=true
   $('send').hidden=false
  }
 }
}

async function startVoiceCommand(){
 if(voiceSession){await finishVoiceSession(true);return}
 if(controller||voiceAbort){note('Wait for the current request to finish.');return}
 if(switchingAccount){note('Finish Google sign-in before using voice commands.');return}
 menu(false)
 note('')
 let stream,context,session
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true})
  const track=stream.getAudioTracks()[0]
  if(!track||track.readyState!=='live')throw Error('Microphone stream unavailable.')
  context=new AudioContext({sampleRate:16000})
  await context.audioWorklet.addModule(chrome.runtime.getURL('tab-audio-worklet.js'))
  const source=context.createMediaStreamSource(new MediaStream([track]))
  const processor=new AudioWorkletNode(context,'lumen-tab-audio',{channelCount:1,channelCountMode:'explicit'})
  session={stream,context,source,processor,chunks:[],maxSample:0,noiseFloor:null,heardSpeech:false,silentChunks:0}
  voiceSession=session
  processor.port.onmessage=event=>{
   if(voiceSession!==session)return
   const chunk=event.data
   session.chunks.push(chunk)
   let energy=0
   for(let i=0;i<chunk.length;i++){
    const s=chunk[i]
    energy+=s*s
    const abs=Math.abs(s)
    if(abs>session.maxSample)session.maxSample=abs
   }
   const rms=Math.sqrt(energy/chunk.length)
   if(session.chunks.length<=2){
    session.noiseFloor=session.noiseFloor===null?rms:Math.min(session.noiseFloor,rms)
   }
   const floor=Math.min(0.02,Math.max(0.001,session.noiseFloor??0.002))
   if(rms>Math.max(0.0035,floor*2.5)){
    if(!session.heardSpeech){
     session.heardSpeech=true
     note('Listening… Hearing speech (click mic to send)')
    }
    session.silentChunks=0
   }else if(session.heardSpeech){
    session.silentChunks++
    if(session.silentChunks>=6){finishVoiceSession(true);return}
   }
   if(session.chunks.length>=160)finishVoiceSession(true)
  }
  track.onended=()=>{
   if(voiceSession===session)finishVoiceSession(session.heardSpeech)
  }
  source.connect(processor)
  // TabAudioProcessor leaves outputs zeroed, so connecting keeps the graph active silently.
  processor.connect(context.destination)
  await context.resume()
  setMicState(true)
  note(track.muted?'Microphone is muted in system settings.':'Listening… Speak your command or click mic to send.')
 }catch(error){
  if(session&&voiceSession===session)cleanupVoiceSession(session)
  else{
   stream?.getTracks().forEach(track=>track.stop())
   if(context&&context.state!=='closed')await context.close().catch(()=>{})
  }
  if(error?.name==='NotAllowedError'||error?.name==='PermissionDeniedError'){
   await chrome.tabs.create({url:chrome.runtime.getURL('mic-permission.html'),active:true})
   note('Allow microphone access in the new tab, then click the mic button again.')
   return
  }
  note(error?.message||'Could not access the microphone.')
 }
}

$('mic')?.addEventListener('click',startVoiceCommand)
$('stop')?.addEventListener('click',()=>{voiceAbort?.abort()})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&voiceSession)finishVoiceSession(false)
})
