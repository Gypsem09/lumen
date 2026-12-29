let activeChat=null
let tabChats={}
let currentTabId=null
let panelWindowId=null
const chatPrefix='lumen.chat.'
const activeChatKey='lumen.activeChat'
const tabChatsKey='lumen.tabChats'

async function setTabChat(tabId,chatId){
 if(tabId==null)return
 if(chatId)tabChats[tabId]=chatId
 else delete tabChats[tabId]
 try{await chrome.storage.local.set({[tabChatsKey]:tabChats})}catch{}
}

function rebuildContext(){
 historyText=(activeChat?.messages||[]).map(({role,text})=>
 (role==='user'?'User: ':'Assistant: ')+text
 ).join('\n').slice(-24000)
}

async function saveTurn(question,userText,reply,tabId=currentTabId){
 const now=Date.now()
 if(!activeChat){
 activeChat={id:crypto.randomUUID(),title:question.replace(/\s+/g,' ').slice(0,80),updated:now,messages:[]}
 }
 activeChat.messages.push({role:'user',text:userText},{role:'assistant',text:reply})
 activeChat.updated=now
 rebuildContext()
 if(tabId!=null)tabChats[tabId]=activeChat.id
 await chrome.storage.local.set({
 [chatPrefix+activeChat.id]:activeChat,
 [activeChatKey]:activeChat.id,
 [tabChatsKey]:tabChats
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
 try{
  if(currentTabId!=null)await setTabChat(currentTabId,chat.id)
  await chrome.storage.local.set({[activeChatKey]:chat.id})
 }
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
 for(const [tid,cid] of Object.entries(tabChats))if(cid===chat.id)delete tabChats[tid]
 await chrome.storage.local.set({[tabChatsKey]:tabChats}).catch(()=>{})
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

async function syncTabChat(tabId){
 if(tabId==null||controller||voiceAbort||switchingAccount)return
 currentTabId=tabId
 const chatId=tabChats[tabId]
 if(!chatId){
  if(activeChat||$('log').querySelector('.userTurn, article.reply'))reset()
  return
 }
 if(activeChat?.id===chatId)return
 const key=chatPrefix+chatId
 const chat=(await chrome.storage.local.get(key))[key]
 if(currentTabId!==tabId||controller||voiceAbort)return
 if(chat)displayChat(chat)
 else{
  await setTabChat(tabId,null)
  if(activeChat||$('log').querySelector('.userTurn, article.reply'))reset()
 }
}

async function restoreChat(){
 const [[tab],saved]=await Promise.all([
  chrome.tabs.query({active:true,currentWindow:true}),
  chrome.storage.local.get([activeChatKey,tabChatsKey])
 ])
 panelWindowId=tab?.windowId??null
 currentTabId=tab?.id??null
 if(saved[tabChatsKey]&&typeof saved[tabChatsKey]==='object')tabChats=saved[tabChatsKey]
 const chatId=currentTabId!=null?tabChats[currentTabId]:null
 if(!chatId)return
 const key=chatPrefix+chatId
 const chat=(await chrome.storage.local.get(key))[key]
 if(chat&&!controller&&!activeChat&&!$('ask').value.trim())displayChat(chat)
}

chrome.tabs.onActivated.addListener(info=>{
 if(panelWindowId!==null&&info.windowId!==panelWindowId)return
 syncTabChat(info.tabId).catch(()=>{})
})
chrome.tabs.onRemoved.addListener(tabId=>{
 if(tabChats[tabId])setTabChat(tabId,null).catch(()=>{})
})

$('history').onclick=()=>{
 if(controller)return
 $('historyDialog').showModal()
 listChats()
}
$('closeHistory').onclick=()=>$('historyDialog').close()
restoreChat().catch(()=>note('Could not restore your last chat.'))
