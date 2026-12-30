import {executeToolDirect} from "./server.mjs";
const chunks=[];let size=0;
for await(const chunk of process.stdin){size+=chunk.length;if(size>256*1024)process.exit(1);chunks.push(chunk);}
try{
  const {name,args}=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  process.stdout.write(JSON.stringify(executeToolDirect(name,args)));
}catch{process.exitCode=1;}
