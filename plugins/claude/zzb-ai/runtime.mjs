// 只从配置的公开仓库读取 GitHub Release。更新失败时留在上次验证通过的版本。
import {createHash} from 'node:crypto'
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {homedir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

const zip='local-stdio.zip'
const entry='mcp/server.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const versionPattern=/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/
const compare=(a,b)=>a.localeCompare(b,'en',{numeric:true})

export function repositoryName(value){
  const repo=value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'')
  if(!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_][a-z0-9_.-]{0,99}$/i.test(repo)||repo.endsWith('.'))
    throw Error('请指定公开 GitHub 仓库，格式为 账号/仓库名。')
  return repo
}

async function download(url,limit,timeout,request,retry=false){
  const controller=new AbortController()
  // 慢速连接持续传输时不打断。已安装用户检查版本仍只等待原定时间。
  const timer=setTimeout(()=>controller.abort(),timeout)
  try{
    const response=await request(url,{signal:controller.signal})
    if(!response.ok||!response.body)throw Error('GitHub 下载失败 HTTP '+response.status)
    if(response.url&&!/^https:\/\/(?:github\.com|[\w.-]+\.githubusercontent\.com)\//i.test(response.url))
      throw Error('发布文件未返回 GitHub 下载地址')
    const chunks=[]
    let size=0
    for await(const chunk of response.body){
      size+=chunk.length
      if(size>limit)throw Error('GitHub 发布文件超过大小限制')
      if(url.endsWith('/'+zip))timer.refresh()
      chunks.push(chunk)
    }
    return Buffer.concat(chunks)
  }catch(error){
    if(retry&&(controller.signal.aborted||error.cause?.code))return download(url,limit,timeout,request)
    if(controller.signal.aborted)throw Error('连接 GitHub 超时，下载长时间没有进展')
    throw error
  }finally{clearTimeout(timer)}
}

function unpack(bytes,folder,unzipSync,installed){
  let total=0
  const files=unzipSync(bytes,{filter:({name,originalSize})=>{
    if(!/^(?:package\.json$|(?:assets|skills|mcp|runtime|node_modules)\/)/.test(name)||
       /[\\:\x00-\x1f]/.test(name)||name.split('/').some(part=>!part||/[. ]$/.test(part))||
       (total+=originalSize)>96*1024*1024)throw Error('运行包内的路径或大小无效')
    return true
  }})
  const pkg=JSON.parse(Buffer.from(files['package.json']).toString('utf8'))
  if(pkg.name!=='zzb-ai'||typeof pkg.version!=='string'||!versionPattern.test(pkg.version)||!files[entry]||!files['runtime/reader.js'])
    throw Error('至尊宝运行包不完整或版本不正确')
  if(installed&&compare(pkg.version,installed)<=0)return
  for(const [path,data] of Object.entries(files)){
    const file=join(folder,path)
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,data,{flag:'wx'})
  }
  // 切换前进行一次本地 MCP 握手，防止只有文件但服务无法启动。
  const input=JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{
    protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'zzb-check',version:'1.0.0'}}})+'\n'
  try{
    const output=execFileSync(process.execPath,[join(folder,entry)],{
      input,encoding:'utf8',stdio:['pipe','pipe','ignore'],windowsHide:true,timeout:10000})
    const info=JSON.parse(output).result.serverInfo
    if(info.name!=='zzb'||info.version!==pkg.version)throw Error()
  }catch{throw Error('新版 MCP 服务启动检查未通过')}
  return pkg.version
}

export async function resolveServer(repository,unzipSync,{home=homedir(),request=fetch}={}){
  const repo=repositoryName(repository)
  const url='https://github.com/'+repo+'/releases/latest/download/'
  const cache=join(home,'.zzb-ai','github',digest(repo.toLowerCase()).slice(0,16))
  mkdirSync(cache,{recursive:true})
  const installed=readdirSync(cache,{withFileTypes:true}).filter(d=>d.isDirectory()&&versionPattern.test(d.name)&&
    existsSync(join(cache,d.name,entry))&&existsSync(join(cache,d.name,'.zzb-sha256')))
    .map(d=>d.name).sort(compare).at(-1)
  const current=installed&&join(cache,installed)
  try{
    const sums=await download(url+'SHA256SUMS.txt',65536,current?3500:15000,request,!current)
    const hash=sums.toString('utf8').match(/^([a-f0-9]{64})  local-stdio\.zip\r?$/m)?.[1]
    if(!hash)throw Error('GitHub Release 中缺少运行包校验值')
    if(current&&readFileSync(join(current,'.zzb-sha256'),'utf8')===hash)return join(current,entry)
    const bytes=await download(url+zip,32*1024*1024,30000,request,!current)
    if(digest(bytes)!==hash)throw Error('GitHub 运行包校验不通过')
    const stage=mkdtempSync(join(cache,'.download-'))
    try{
      const version=unpack(bytes,stage,unzipSync,installed)
      if(!version)return join(current,entry)
      const target=join(cache,version)
      writeFileSync(join(stage,'.zzb-sha256'),hash)
      try{renameSync(stage,target)}catch(error){
        // 多个客户端可以同时首次启动。只复用另一个进程刚放好的同一个包。
        if(!lstatSync(target,{throwIfNoEntry:false})?.isDirectory()||
           readFileSync(join(target,'.zzb-sha256'),'utf8')!==hash)throw error
      }
      return join(target,entry)
    }finally{
      if(existsSync(stage))rmSync(stage,{recursive:true,force:true,maxRetries:3})
    }
  }catch(error){
    if(!current)throw Error('至尊宝AI插件首次安装失败，请检查 GitHub Release 和网络。'+error.message)
    console.error('至尊宝AI插件暂用 '+installed+'。'+error.message)
    return join(current,entry)
  }
}

export async function start(repository,unzipSync,launcher){
  if(process.argv[2]==='--install')await resolveServer(repository,unzipSync)
  if(process.argv[2]==='--config'||process.argv[2]==='--install'){
    console.log(JSON.stringify({mcpServers:{zzb:{command:'node',args:[launcher],env:{ZZB_CLIENT:'stdio'}}}},null,2))
    return
  }
  const server=await resolveServer(repository,unzipSync)
  await import(pathToFileURL(server).href)
}
