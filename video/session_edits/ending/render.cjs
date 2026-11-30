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
browser.on('error',error=>console.error(error));

async function main(){
  let id=0, sessionId, buffered='';
  const pending=new Map();
  browser.stdio[4].on('data',data=>{
    buffered+=data.toString();
    let end;
    while((end=buffered.indexOf('\0'))>=0){
      const msg=JSON.parse(buffered.slice(0,end)), resolve=pending.get(msg.id);
      buffered=buffered.slice(end+1);
      if(resolve){pending.delete(msg.id); resolve(msg);}
    }
  });
  const send=(method,params)=>new Promise((resolve,reject)=>{
    const next=++id;
    const timeout=setTimeout(()=>reject(new Error('Timed out: '+method)),20000);
    pending.set(next,msg=>{
      clearTimeout(timeout);
      if(msg.error) reject(Error(msg.error.message));
      else resolve(msg.result);
    });
    browser.stdio[3].write(JSON.stringify({id:next,method,params,sessionId})+'\0');
  });
  const evaluate=async(expression)=>{
    const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
    return result.result.value;
  };
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  ({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true}));
  await send('Page.navigate',{url:pathToFileURL(path.join(__dirname,'scene.html')).href});
  let state;
  for(let i=0;i<70&&!state;i++){
    await delay(200);
    state=await evaluate('window.renderError || Boolean(window.demo)').catch(()=>false);
  }
  if(state!==true) throw new Error(String(state||'Scene load timed out'));
  const info=await evaluate('({total:demo.total,markers:demo.markers,stats:demo.stats,actions:demo.actions})');
  console.log(info);
  if(process.argv[2]!=='all'){
    for(const arg of process.argv.slice(2)){
      const frame=arg==='last'?info.total-12:arg==='second'?info.markers[1]+10:Number(arg);
      fs.writeFileSync(path.join(__dirname,'f'+frame+'.png'),Buffer.from(await evaluate('demo.draw('+frame+')'),'base64'));
    }
    return;
  }
  const ffmpeg=spawn('ffmpeg',[
    '-hide_banner','-loglevel','warning','-nostdin','-y','-f','image2pipe','-framerate','30','-c:v','png','-i','pipe:0',
    '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-profile:v','high',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-color_range','tv','-video_track_timescale','15360',
    '-movflags','+faststart',path.join(__dirname,'demo.mp4'),
  ],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  ffmpeg.stdin.on('error',e=>console.error(e.message));
  const finished=once(ffmpeg,'exit');
  try {
    for(let frame=0;frame<info.total;frame++){
      const png=Buffer.from(await evaluate('demo.draw('+frame+')'),'base64');
      if(!ffmpeg.stdin.write(png)) await once(ffmpeg.stdin,'drain');
      if((frame+1)%60===0 || frame+1===info.total) console.log((frame+1)+'/'+info.total);
    }
    ffmpeg.stdin.end();
    const [code]=await finished;
    if(code) throw Error('ffmpeg exited with '+code);
  } finally {
    if(!ffmpeg.stdin.writableEnded) ffmpeg.stdin.end();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>browser.kill());
