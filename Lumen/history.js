let activeChat=null
const chatPrefix='lumen.chat.'
const activeChatKey='lumen.activeChat'

function rebuildContext(){
 historyText=(activeChat?.messages||[]).map(({role,text})=>
 (role==='user'?'User: ':'Assistant: ')+text
 ).join('\n').slice(-24000)
}

async function saveTurn(question,userText,reply){
 const now=Date.now()
 if(!activeChat){
 activeChat={id:crypto.randomUUID(),title:question.replace(/\s+/g,' ').slice(0,80),updated:now,messages:[]}
 }
 activeChat.messages.push({role:'user',text:userText},{role:'assistant',text:reply})
 activeChat.updated=now
 rebuildContext()
 await chrome.storage.local.set({
 [chatPrefix+activeChat.id]:activeChat,
 [activeChatKey]:activeChat.id
 })
}

function displayChat(chat){
 reset()
 activeChat=chat
 rebuildContext()
 for(const message of chat.messages)add(message.text,message.role==='user'?'user':'')
 $('log').lastElementChild?.scrollIntoView({block:'end'})
}

async function listChats(){
 const list=$('chatList')
 list.textContent='Loading chats…'
 try{
 const saved=await chrome.storage.local.get(null)
 const chats=Object.entries(saved).filter(([key])=>key.startsWith(chatPrefix))
 .map(([,chat])=>chat).sort((a,b)=>b.updated-a.updated)
 list.replaceChildren()
 if(!chats.length)list.textContent='No saved chats yet.'
 for(const chat of chats){
 const button=document.createElement('button')
 button.type='button'
 const title=document.createElement('span')
 title.textContent=chat.title
 const date=document.createElement('small')
 date.textContent=new Date(chat.updated).toLocaleString()
 button.append(title,date)
 button.onclick=async()=>{
 if(controller)return
 $('historyDialog').close()
 displayChat(chat)
 try{await chrome.storage.local.set({[activeChatKey]:chat.id})}
 catch{note('Opened the chat, but could not save it as the last open chat.')}
 }
 const row=document.createElement('div')
 row.className='savedChatRow'
 const remove=document.createElement('button')
 remove.type='button'
 remove.className='deleteChat'
 remove.textContent='Delete'
 remove.setAttribute('aria-label','Delete '+chat.title)
 remove.onclick=()=>deleteChat(chat,remove)
 row.append(button,remove)
 list.append(row)
 }
 }catch{list.textContent='Could not load saved chats.'}
}

async function deleteChat(chat,button){
 if(controller||!confirm('Delete “'+chat.title+'” from Lumen on this device?'))return
 button.disabled=true
 try{
 await chrome.storage.local.remove(chatPrefix+chat.id)
 await listChats()
 }catch{
 button.disabled=false
 $('chatListStatus').textContent='Could not delete this chat.'
 }
}

chrome.storage.onChanged.addListener((changes,area)=>{
 if(area!=='local')return
 if(activeChat&&changes[chatPrefix+activeChat.id]&&!changes[chatPrefix+activeChat.id].newValue){
 controller?.abort()
 reset()
 }
 if($('historyDialog').open&&Object.keys(changes).some(key=>key.startsWith(chatPrefix)))listChats()
})

async function restoreChat(){
 const saved=await chrome.storage.local.get(activeChatKey)
 if(!saved[activeChatKey])return
 const key=chatPrefix+saved[activeChatKey]
 const chat=(await chrome.storage.local.get(key))[key]
 if(chat&&!controller&&!activeChat&&!$('ask').value.trim())displayChat(chat)
}

$('history').onclick=()=>{
 if(controller)return
 $('historyDialog').showModal()
 listChats()
}
$('closeHistory').onclick=()=>$('historyDialog').close()
restoreChat().catch(()=>note('Could not restore your last chat.'))
