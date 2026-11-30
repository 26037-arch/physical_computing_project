const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {pathToFileURL}=require('node:url');
const chrome = process.env.VIDEO_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=spawn(chrome,[
  '--headless','--no-sandbox','--remote-debugging-pipe','--user-data-dir='+path.join(__dirname,'chrome'),
  '--window-size=1920,1080','--allow-file-access-from-files','--hide-scrollbars',
  '--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-first-run',
  '--disable-background-networking','--log-file='+path.join(__dirname,'chrome.log'),'about:blank',
],{cwd: __dirname, stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true});
browser.on('error',e=>console.error(e));

async function main(){
  let id=0,sessionId,buffered='';
  const pending=new Map();
  browser.stdio[4].on('data',data=>{
    buffered+=data.toString();
    let i;
    while((i=buffered.indexOf('\0'))>=0){
      const m=JSON.parse(buffered.slice(0,i)),done=pending.get(m.id);
      buffered=buffered.slice(i+1);
      if(done){pending.delete(m.id);done(m);}
    }
  });
  function send(method,params){
    return new Promise((resolve,reject)=>{
      const next=++id,timeout=setTimeout(()=>reject(Error('Browser timed out on '+method)),17000);
      pending.set(next,m=>{clearTimeout(timeout);if(m.error) reject(Error(m.error.message));else resolve(m.result);});
      browser.stdio[3].write(JSON.stringify({id:next,sessionId,method,params})+'\0');
    });
  }
  async function evaluate(expression){
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  }
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  ({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true}));
  await send('Page.navigate',{url:pathToFileURL(path.join(__dirname,'scene.html')).href});
  let ready;
  for(let i=0;i<70&&!ready;i++){
    await delay(200);
    ready=await evaluate('window.renderError || Boolean(window.demo)').catch(()=>false);
  }
  if(ready!==true) throw Error(String(ready||'Scene did not load'));
  const info=await evaluate('({length:demo.length,sequence:demo.sequence,done:demo.done})');
  console.log(info);
  const render=async frame=>Buffer.from(await evaluate('demo.draw('+frame+')'),'base64');
  if(process.argv[2]!=='all'){
    for(const frame of process.argv.slice(2).map(Number))
      fs.writeFileSync(path.join(__dirname,'f'+frame+'.png'),await render(frame));
    return;
  }
  const encoder=spawn('ffmpeg',[
    '-hide_banner','-loglevel','warning','-nostdin','-y','-f','image2pipe','-framerate','30','-c:v','png','-i','pipe:0',
    '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-profile:v','high',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-color_range','tv',
    '-video_track_timescale','15360','-movflags','+faststart',path.join(__dirname,'demo.mp4'),
  ],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  encoder.stdin.on('error',e=>console.error(e.message));
  const done=once(encoder,'exit');
  try{
    let held;
    for(let i=0;i<info.length;i++){
      // First and last frames hold their pose, so reuse the last image.
      const png=i<=info.done?await render(i):held;
      if(i===info.done) held=png;
      if(!encoder.stdin.write(png)) await once(encoder.stdin,'drain');
      if((i+1)%60===0||i+1===info.length) console.log((i+1)+'/'+info.length);
    }
    encoder.stdin.end();
    const [code]=await done;
    if(code!==0) throw Error('Encoder failed: '+code);
  }finally{
    if(!encoder.stdin.writableEnded) encoder.stdin.end();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>browser.kill());
