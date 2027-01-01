import {extname,resolve} from "node:path";
import {bundledFontsDirectory} from "./typography.js";

// Build option values first, then escape the whole filtergraph, and finally
// quote the shell argument. The parsers decode these layers in reverse.
function escapeOption(value:string):string{
  return value.replace(/[\\': ]/gu,"\\$&");
}
function escapeFiltergraph(value:string):string{
  return value.replace(/[\\'[\],; ]/gu,"\\$&");
}
function shellQuote(value:string):string{
  return "'"+value.replace(/'/gu,"'\\''")+"'";
}
function localPath(value:string):string{
  if(!value||value==="-"||/[\u0000-\u001F\u007F]/u.test(value))throw new Error("Use explicit local paths without control characters");
  const absolute=resolve(value);
  if(/[\u0000-\u001F\u007F]/u.test(absolute))throw new Error("Use explicit local paths without control characters");
  return absolute;
}

/** Produce a POSIX shell command; do not read any media or invoke FFmpeg. */
export function burnInCommand(video:string,captions:string,output:string,fontsDir=bundledFontsDirectory()):string{
  const input=localPath(video),ass=localPath(captions),target=localPath(output),fonts=localPath(fontsDir);
  if(extname(ass).toLowerCase()!==".ass")throw new Error("Burn-in captions must be an .ass file");
  if(extname(target).toLowerCase()!==".mp4")throw new Error("Burn-in output must be a new .mp4 file");
  if(input===target)throw new Error("Burn-in output must differ from the input video");
  const filter=escapeFiltergraph("subtitles=filename="+escapeOption(ass)+":fontsdir="+escapeOption(fonts));
  // Absolute paths avoid FFmpeg treating leading dashes or protocol-like
  // relative names as options or remote input. -n refuses existing output.
  return "ffmpeg "+["-hide_banner","-nostdin","-n","-i",input,"-map","0:V:0","-map","0:a?",
    "-vf",filter,"-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac",target].map(shellQuote).join(" ");
}
