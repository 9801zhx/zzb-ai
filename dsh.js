import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
export const name='zzb-ai'
export const inject=['tools']
export async function apply(ctx){
  const path=createRequire(ctx.baseUrl).resolve('@deepseek-ai/dsh-mcp-client')
  const bridge=await import(pathToFileURL(path).href)
  const env={ZZB_CLIENT:'dsh'}
  if(process.env.ZZB_AUTO_UPDATE==='0')env.ZZB_AUTO_UPDATE='0'
  await ctx.plugin(bridge,{serverName:'zzb',transport:'stdio',command:process.execPath,
    args:[fileURLToPath(new URL('./start.mjs',import.meta.url))],env,toolCallTimeoutMs:330000})
}
