const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

const chrome = process.env.VIDEO_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = spawn(chrome, [
  '--no-sandbox', '--headless', '--remote-debugging-pipe', '--user-data-dir='+path.join(__dirname,'chrome'),
  '--window-size=1650,820', '--allow-file-access-from-files', '--hide-scrollbars',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-first-run',
  '--disable-extensions', '--disable-background-networking', 'about:blank',
  '--enable-logging=stderr',
], {cwd: __dirname, stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true});
browser.on('error', e=>console.error('browser launch:',e.message));
browser.on('exit',(code,signal)=>console.error('browser exit:',code,signal));
browser.stderr.on('data', data=>console.error(data.toString().trim()));

async function main() {
  await delay(250);
  try {
    let id=0;
    let sessionId;
    let buffered='';
    const pending=new Map();
    browser.stdio[4].on('data', data => {
      buffered+=data.toString();
      let end;
      while ((end=buffered.indexOf('\0'))>=0) {
        const msg=JSON.parse(buffered.slice(0,end)), resolve=pending.get(msg.id);
        buffered=buffered.slice(end+1);
        if (resolve) { pending.delete(msg.id); resolve(msg); }
      }
    });
    const send=(method,params) => new Promise((resolve,reject) => {
      const next=++id;
      const timeout=setTimeout(()=>reject(new Error('No response from '+method)),12000);
      pending.set(next,msg=>{clearTimeout(timeout);resolve(msg);});
      browser.stdio[3].write(JSON.stringify({id:next,method,params,sessionId})+'\0');
    });
    const target=await send('Target.createTarget',{url:'about:blank'});
    sessionId=(await send('Target.attachToTarget',{targetId:target.result.targetId,flatten:true})).result.sessionId;
    const evaluate=async(expression) => {
      const response=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if (response.error) throw new Error(response.error.message);
      if (response.result.exceptionDetails) throw new Error(response.result.exceptionDetails.exception?.description || response.result.exceptionDetails.text);
      return response.result.result.value;
    };
    const {pathToFileURL}=require('node:url');
    await send('Page.navigate',{url:pathToFileURL(path.join(__dirname,'scene.html')).href});
    let state;
    for (let i=0;i<60 && !state;i++) {
      await delay(250);
      state=await evaluate('window.renderError || window.ready || false').catch(()=>false);
    }
    if (state!==true) throw new Error(String(state||'Scene load timed out'));
    const args=process.argv.slice(2);
    const full=args[0]==='all';
    const frames=full ? Array.from({length:474},(_,i)=>1149+i) : args.map(Number);
    const dir=path.join(__dirname,full?'motion':'preview');
    fs.mkdirSync(dir,{recursive:true});
    let completed=0;
    for (const frame of frames) {
      const file=path.join(dir,'f'+frame+'.png');
      if (!fs.existsSync(file)) fs.writeFileSync(file,Buffer.from(await evaluate('draw('+frame+')'),'base64'));
      if (++completed%30===0 || completed===frames.length) console.log(completed+'/'+frames.length);
    }
  } finally {
    browser.stdio[3].end();
  }
}
main().catch(e=>{console.error(e); process.exitCode=1;}).finally(()=>browser.kill());
