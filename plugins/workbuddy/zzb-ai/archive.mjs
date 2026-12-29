// 两种分发渠道共用的下载限制、解包检查和原子安装。调用方指定来源和校验值。
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

export const zip='local-stdio.zip'
export const entry='mcp/server.js'
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
export const versionPattern=/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/
export const compare=(a,b)=>a.localeCompare(b,'en',{numeric:true})

export async function download(url,limit,timeout,request,{github=false,retry=false}={}){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),timeout)
  const source=github?'GitHub':'TOS'
  try{
    const response=await request(url,{signal:controller.signal,redirect:github?'follow':'error'})
    if(!response.ok||!response.body)throw Error(source+' 下载失败 HTTP '+response.status)
    if(response.url&&(github?!/^https:\/\/(?:github\.com|[\w.-]+\.githubusercontent\.com)\//i.test(response.url):response.url!==url))
      throw Error(source+' 下载地址不一致')
    const chunks=[]
    let size=0
    for await(const chunk of response.body){
      size+=chunk.length
      if(size>limit)throw Error(source+' 发布文件超过大小限制')
      if(limit>65536)timer.refresh()
      chunks.push(chunk)
    }
    return Buffer.concat(chunks)
  }catch(error){
    if(retry&&(controller.signal.aborted||error.cause?.code))return download(url,limit,timeout,request,{github})
    if(controller.signal.aborted)throw Error('连接 '+source+' 超时，下载长时间没有进展')
    throw error
  }finally{clearTimeout(timer)}
}

export function unpackFiles(bytes,unzipSync,accept){
  let total=0,count=0
  return unzipSync(bytes,{filter:({name,originalSize})=>{
    if(!accept(name)||/[\\:\x00-\x1f]/.test(name)||name.split('/').some(part=>!part||/[. ]$/.test(part))||
       ++count>16000||!Number.isSafeInteger(originalSize)||originalSize<0||
       (total+=originalSize)>96*1024*1024)throw Error('运行包内的路径或大小无效')
    return true
  }})
}

export function extractFiles(files,folder){
  for(const [path,data] of Object.entries(files)){
    const file=join(folder,path)
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,data,{flag:'wx'})
  }
}

// 探测进程不能递归检查更新，不连接浏览器，也不向主进程的 MCP 输出流写日志。
export function probe(folder,version,checkTools=false){
  const init={jsonrpc:'2.0',id:1,method:'initialize',params:{
    protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'zzb-check',version:'1.0.0'}}}
  const messages=[init]
  if(checkTools)messages.push({jsonrpc:'2.0',method:'notifications/initialized'},{jsonrpc:'2.0',id:2,method:'tools/list',params:{}})
  const input=messages.map(msg=>JSON.stringify(msg)+'\n').join('')
  try{
    const output=execFileSync(process.execPath,[join(folder,entry)],{cwd:folder,
      env:{...process.env,ZZB_AUTO_UPDATE:'0',ZZB_CDP:''},input,encoding:'utf8',
      stdio:['pipe','pipe','ignore'],windowsHide:true,timeout:12000})
    const replies=output.trim().split(/\r?\n/).map(line=>JSON.parse(line))
    const info=replies[0].result.serverInfo
    if(info.name!=='zzb'||info.version!==version)throw Error()
    if(checkTools){
      const tools=replies.find(row=>row.id===2).result.tools.map(tool=>tool.name)
      if(!['zzb_status','zzb_collect','zzb_find_page'].every(name=>tools.includes(name)))throw Error()
      return tools
    }
  }catch{throw Error('新版 MCP 服务启动检查未通过')}
}

export function unpackRuntime(bytes,hash,unzipSync,expected){
  if(digest(bytes)!==hash)throw Error('运行包校验不通过')
  const files=unpackFiles(bytes,unzipSync,name=>/^(?:package\.json$|(?:assets|skills|mcp|runtime|node_modules)\/)/.test(name))
  const pkg=JSON.parse(Buffer.from(files['package.json']).toString('utf8'))
  if(pkg.name!=='zzb-ai'||typeof pkg.version!=='string'||!versionPattern.test(pkg.version)||!files[entry]||!files['runtime/reader.js'])
    throw Error('至尊宝运行包不完整或版本不正确')
  if(expected&&(pkg.version!==expected||!files['mcp/service.js']||!files['runtime/features.json']))
    throw Error('运行包与更新清单不一致')
  return {files,pkg}
}

export function installArchive({bytes,hash,cache,unzipSync,installed,expected,marker='.zzb-sha256'}){
  const {files,pkg}=unpackRuntime(bytes,hash,unzipSync,expected)
  if(installed&&compare(pkg.version,installed)<=0)return join(cache,installed,entry)
  const stage=mkdtempSync(join(cache,'.download-'))
  try{
    extractFiles(files,stage)
    probe(stage,pkg.version,!!expected)
    const target=join(cache,pkg.version)
    writeFileSync(join(stage,marker),hash,{flag:'wx'})
    try{renameSync(stage,target)}catch(error){
      // 多实例同时完成时只接受内容相同的已验收目录。
      if(!lstatSync(target,{throwIfNoEntry:false})?.isDirectory()||
         readFileSync(join(target,marker),'utf8')!==hash)throw error
    }
    return join(target,entry)
  }finally{
    if(existsSync(stage))rmSync(stage,{recursive:true,force:true,maxRetries:3})
  }
}
