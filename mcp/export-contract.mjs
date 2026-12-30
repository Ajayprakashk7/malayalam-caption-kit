import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
const client=new Client({name:"mck-contract-export",version:"1.0.0"});
const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("./server.mjs",import.meta.url))]});
try{
  await client.connect(transport);
  const response=await client.listTools();
  const contract={schema_version:1,server:"malayalam-caption-kit-mcp",adapterVersion:"0.2.0",transport:"stdio",tools:response.tools.map(({name,title,description,inputSchema,annotations})=>({name,title,description,inputSchema,annotations})).sort((a,b)=>a.name.localeCompare(b.name))};
  const output=process.argv[2];
  if(!output)process.stdout.write(JSON.stringify(contract,null,2)+"\n");
  else await writeFile(output,JSON.stringify(contract,null,2)+"\n",{flag:"wx"});
}finally{await client.close();}
