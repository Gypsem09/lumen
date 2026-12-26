const modelLevels=['low','medium','high','xhigh']
const levelLabels={low:'Low',medium:'Medium',high:'High',xhigh:'Extra high'}
const modelDescriptions={
 helium:'Everyday questions and quick help',
 hydrogen:'Coding and technical work',
 neon:'Deeper analysis',
 carbon:'Complex code and demanding work'
}
function modelVariant(model){
 const suffix=model.id.match(/-(low|medium|high|xhigh)$/)
 const family=suffix?model.id.slice(0,-suffix[0].length):model.id
 return {...model,family,level:suffix?.[1]||'',familyLabel:model.label.replace(/\s*\((?:Low|Medium|High|XHigh|Extra High)\)\s*$/i,'')}
}
function routeModel(models,settings,question,{media=false,quickMatch=false}={}){
 if(!models.length)throw Error('No Gemini models are available. Open the model picker to check your connection.')
 const variants=models.map(modelVariant)
 const familyIds=[...new Set(variants.map(model=>model.family))]
 const code=/\b(?:code|debug|refactor|implement|stack trace|algorithm|programming|javascript|python|typescript|sql|api|regex)\b/i.test(question)
 const complex=/\b(?:derive|prove|in depth|deep dive|trade.offs|step.by.step|compare|analy[sz]e|reasoning|complex|architecture|why)\b/i.test(question)||question.length>450
 const preferences=quickMatch?['helium','hydrogen','neon','carbon']:code?['carbon','hydrogen','neon','helium']:complex?['neon','carbon','hydrogen','helium']:['helium','hydrogen','neon','carbon']
 const family=settings.family||preferences.map(name=>familyIds.find(id=>id.endsWith('-'+name))).find(Boolean)||familyIds[0]
 const choices=variants.filter(model=>model.family===family)
 if(!choices.length)throw Error('The selected model is unavailable. Choose another model or Auto.')
 const defaultLevel=quickMatch?'low':settings.family?'high':code||complex?'high':media?'medium':'low'
 const level=settings.level||defaultLevel
 const exact=choices.find(model=>model.level===level)
 if(exact)return exact
 if(settings.family&&settings.level&&choices.some(model=>model.level))throw Error('That thinking level is unavailable for the selected model.')
 const order=[...modelLevels].sort((a,b)=>Math.abs(modelLevels.indexOf(a)-modelLevels.indexOf(level))-Math.abs(modelLevels.indexOf(b)-modelLevels.indexOf(level)))
 return order.map(next=>choices.find(model=>model.level===next)).find(Boolean)||choices[0]
}

let modelChoices=[]
let modelSettings={family:'',level:''}
let modelLoad=null
let modelCatalogGeneration=0
const modelPicker=$('modelPicker')
const modelSettingsReady=chrome.storage.local.get(['lumenModelSettings','geminiModel','geminiModelLabel']).then(saved=>{
 if(saved.lumenModelSettings)modelSettings=saved.lumenModelSettings
 else if(saved.geminiModel){
 const legacy=modelVariant({id:saved.geminiModel,label:saved.geminiModelLabel||saved.geminiModel})
 modelSettings={family:legacy.family,level:legacy.level,label:legacy.familyLabel}
 }
 paintModels()
})
modelSettingsReady.catch(error=>{$('modelStatus').textContent=error.message})

async function saveModelSettings(settings){
 await chrome.storage.local.set({lumenModelSettings:settings})
 modelSettings=settings
 paintModels()
}

function paintModels(){
 const variants=modelChoices.map(modelVariant)
 const distinct=new Map(variants.map(model=>[model.family,{id:model.family,label:model.familyLabel}]))

 const active=distinct.get(modelSettings.family)
 $('modelLabel').textContent=active?.label||(modelSettings.family?'Unavailable model':'Auto')
 const rows=$('modelRows')
 rows.replaceChildren()
 for(const model of [{id:'',label:'Auto'},...distinct.values()]){
 const current=model.id===modelSettings.family
 const row=document.createElement('button')
 row.type='button'
 row.className='modelRow'
 row.setAttribute('aria-pressed',String(current))
 const icon=document.createElement('span')
 icon.className='modelIcon'
 icon.textContent=model.id?'✦':'✧'
 icon.setAttribute('aria-hidden','true')
 const content=document.createElement('span')
 const name=document.createElement('span')
 name.textContent=model.label
 const detail=document.createElement('small')
 const role=model.id.split('-').at(-1)
 detail.textContent=model.id?(modelDescriptions[role]||'Gemini · Google Antigravity'):'Chooses a model based on your question'
 content.append(name,detail)
 row.append(icon,content)
 if(current){
 const badge=document.createElement('span')
 badge.className='modelBadge'
 badge.textContent='Current'
 row.append(badge)
 }
 row.onclick=async()=>{
 const levels=variants.filter(variant=>!model.id||variant.family===model.id)
 const level=levels.some(variant=>variant.level===modelSettings.level)?modelSettings.level:''
 try{await saveModelSettings({family:model.id,label:model.label,level});closeModels(true)}
 catch(error){$('modelStatus').textContent=error.message}
 }
 rows.append(row)
 }
 const select=$('thinkingLevel')
 const available=new Set(variants.filter(model=>!modelSettings.family||model.family===modelSettings.family).map(model=>model.level))
 select.replaceChildren(new Option('Auto',''),...modelLevels.filter(level=>available.has(level)||level===modelSettings.level).map(level=>new Option(levelLabels[level],level)))
 select.value=modelSettings.level
 select.disabled=!modelLevels.some(level=>available.has(level))
}

function loadModels(){
 if(modelLoad)return modelLoad
 const generation=modelCatalogGeneration
 modelChoices=[]
 paintModels()
 $('modelStatus').textContent='Loading available models…'
 $('modelSignIn').hidden=true
 modelLoad=requestHost({type:'models'}).then(response=>{
 if(generation!==modelCatalogGeneration)return
 modelChoices=response.models
 $('modelStatus').textContent=modelSettings.family&&!modelChoices.some(model=>modelVariant(model).family===modelSettings.family)?'Your previous model is unavailable. Choose another model or Auto.':''
 paintModels()
 }).catch(error=>{
 if(generation!==modelCatalogGeneration)return
 modelChoices=[]
 $('modelStatus').textContent=error.message
 $('modelSignIn').hidden=error.code!=='AUTH_REQUIRED'
 paintModels()
 throw error
 }).finally(()=>{if(generation===modelCatalogGeneration)modelLoad=null})
 return modelLoad
}

async function modelForRequest(question,options){
 await modelSettingsReady
 if(modelLoad)await modelLoad
 else if(!modelChoices.length)await loadModels()
 const model=routeModel(modelChoices,modelSettings,question,options)
 $('lastModel').textContent='Last request: '+model.label
 return model
}

function resetModelPicker(){
 modelCatalogGeneration++
 modelLoad=null
 modelChoices=[]
 modelSettings={family:'',level:''}
 $('lastModel').textContent=''
 paintModels()
}

$('thinkingLevel').onchange=async event=>{
 try{await saveModelSettings({...modelSettings,level:event.target.value})}
 catch(error){$('modelStatus').textContent=error.message;paintModels()}
}
$('modelSignIn').onclick=()=>changeGoogleAccount(false)

function closeModels(restoreFocus=false){
 $('modelMenu').hidden=true
 modelPicker.setAttribute('aria-expanded','false')
 if(restoreFocus)modelPicker.focus()
}

modelPicker.onclick=()=>{
 if(!$('modelMenu').hidden){closeModels();return}
 $('modelMenu').hidden=false
 modelPicker.setAttribute('aria-expanded','true')
 paintModels()
 loadModels().catch(()=>{})
}
document.addEventListener('click',event=>{
 if(!event.target.closest('#modelControl'))closeModels()
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!$('modelMenu').hidden)closeModels(true)
})
