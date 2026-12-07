// Only server-verified assistant text is passed here, never arbitrary client text.
export async function sendSpeech(res,text,{key,model='gpt-4o-mini-tts'}={}){
 if(!key||typeof text!=='string'||!text.trim()||text.length>4000)return false;
 try{
  const response=await fetch('https://api.openai.com/v1/audio/speech',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({model,voice:'coral',input:text,instructions:'Speak Korean naturally, gently and clearly, at a comfortable conversational pace.',response_format:'mp3'}),signal:AbortSignal.timeout(30000)});
  if(!response.ok)return false;
  const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length||bytes.length>8_000_000)return false;
  res.writeHead(200,{'content-type':'audio/mpeg','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(bytes);return true;
 }catch{return false;}
}
