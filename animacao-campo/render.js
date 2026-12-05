const { chromium } = require('playwright');
const { spawn } = require('child_process');
(async()=>{
  const [a,b,out]=[+process.argv[2],+process.argv[3],process.argv[4]];
  const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await br.newPage({viewport:{width:1920,height:1080}});
  p.on('pageerror',e=>console.log('PAGEERR',e.message));
  await p.goto('http://localhost:8765/index.html?w=1920');
  await p.waitForFunction('window.ready===true',null,{timeout:120000});
  const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-r','30',out]);
  const t0=Date.now();
  for(let i=a;i<b;i++){
    const d=await p.evaluate(t=>{window.renderAt(t);return window.frameJPEG(.94)},i/30);
    const buf=Buffer.from(d.split(',')[1],'base64');
    if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r));
    if((i-a)%100===0) console.log(out,i,'/',b,((Date.now()-t0)/1000).toFixed(0)+'s');
  }
  ff.stdin.end(); await new Promise(r=>ff.on('close',r)); await br.close(); console.log('DONE',out);
})();
