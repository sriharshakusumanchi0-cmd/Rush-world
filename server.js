const http=require('http'),fs=require('fs'),os=require('os'),path=require('path');
const QR=require('qrcode'),{Server}=require('socket.io');
const PORT=process.env.PORT||3000;
const ip=Object.values(os.networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal)
 .sort((a,b)=>b.address.startsWith('192.168')-a.address.startsWith('192.168'))[0]?.address||'localhost';
const base=process.env.PUBLIC_URL||`http://${ip}:${PORT}`;
const pages={'/':'index.html','/controller':'controller.html'};
const srv=http.createServer((q,r)=>{const f=pages[q.url.split('?')[0]];
 if(!f){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'public',f)).pipe(r)});
const io=new Server(srv),rooms={};
io.on('connection',s=>{
 s.on('host',async()=>{if(s.room)return;let c;do c=String(1000+Math.random()*9000|0);while(rooms[c]);
  rooms[c]={host:s.id};s.room=c;const url=`${base}/controller?room=${c}`;
  s.emit('room',{code:c,url,qr:await QR.toDataURL(url,{width:360,margin:1})})});
 s.on('join',(c,ack)=>{const r=rooms[c];if(typeof ack!=='function')return;
  if(!r)return ack('Room not found. Check the code on the laptop.');
  if(r.pad&&r.pad!==s.id)return ack('Another phone is already connected.');
  r.pad=s.id;s.pad=c;io.to(r.host).emit('pad',true);ack()});
 s.on('input',d=>rooms[s.pad]&&io.to(rooms[s.pad].host).emit('input',d));
 s.on('pause',()=>rooms[s.pad]&&io.to(rooms[s.pad].host).emit('pause'));
 s.on('disconnect',()=>{const r=rooms[s.pad];if(r){delete r.pad;io.to(r.host).emit('pad',false)}
  if(rooms[s.room]){io.to(rooms[s.room].pad||'-').emit('gone');delete rooms[s.room]}});
});
srv.listen(PORT,()=>console.log(`Laptop: http://localhost:${PORT}\nPhone:  ${base}/controller`));
