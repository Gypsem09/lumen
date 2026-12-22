class TabAudioProcessor extends AudioWorkletProcessor {
 constructor(){
 super()
 this.buffer=new Float32Array(4096)
 this.offset=0
 }
 process(inputs){
 const channel=inputs[0]?.[0]
 if(!channel)return true
 for(let start=0;start<channel.length;){
 const count=Math.min(channel.length-start,this.buffer.length-this.offset)
 this.buffer.set(channel.subarray(start,start+count),this.offset)
 this.offset+=count
 start+=count
 if(this.offset===this.buffer.length){
 this.port.postMessage(this.buffer,[this.buffer.buffer])
 this.buffer=new Float32Array(4096)
 this.offset=0
 }
 }
 return true
 }
}
registerProcessor('lumen-tab-audio',TabAudioProcessor)
