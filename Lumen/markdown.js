function appendInlineMarkdown(container,text){
 const marks=/(\x60[^\x60\n]+\x60|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g
 let offset=0
 for(const match of text.matchAll(marks)){
 container.append(text.slice(offset,match.index))
 const token=match[0]
 const width=token.startsWith('***')?3:token.startsWith('**')?2:1
 const element=document.createElement(token.startsWith('\x60')?'code':width>1?'strong':'em')
 if(width===3){
 const italic=document.createElement('em')
 italic.textContent=token.slice(width,-width)
 element.append(italic)
 }else element.textContent=token.slice(width,-width)
 container.append(element)
 offset=match.index+token.length
 }
 container.append(text.slice(offset))
}

function renderReply(article,text){
 article.classList.add('reply')
 let list=null,paragraph=null,code=null
 for(const line of text.split(/\r?\n/)){
 if(code){
 if(/^\s*\x60{3}\s*$/.test(line))code=null
 else code.append(line+'\n')
 continue
 }
 if(/^\s*\x60{3}/.test(line)){
 const pre=document.createElement('pre')
 code=document.createElement('code')
 pre.append(code);article.append(pre)
 list=paragraph=null
 continue
 }
 const item=line.match(/^\s*([-+*]|\d+\.)\s+(.+)$/)
 if(item){
 const tag=/^\d/.test(item[1])?'ol':'ul'
 if(list?.localName!==tag){
 list=document.createElement(tag)
 if(tag==='ol')list.start=parseInt(item[1],10)
 article.append(list)
 }
 const entry=document.createElement('li')
 appendInlineMarkdown(entry,item[2])
 list.append(entry)
 paragraph=null
 continue
 }
 list=null
 if(!line.trim()){paragraph=null;continue}
 if(!paragraph){
 paragraph=document.createElement('p')
 article.append(paragraph)
 }else paragraph.append('\n')
 appendInlineMarkdown(paragraph,line)
 }
}
