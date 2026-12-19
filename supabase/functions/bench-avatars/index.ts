import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin=createClient(url,key,{auth:{persistSession:false}});
const bucket='bench-avatars';
const allowed=['https://kevinjcopeland.com','https://www.kevinjcopeland.com'];
Deno.serve(async(req)=>{
 const origin=req.headers.get('origin')||'';
  const headers={'Access-Control-Allow-Origin':allowed.includes(origin)?origin:allowed[0],'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-bench-task-session',
  'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
   const out=(data:unknown,status=200)=>Response.json(data,{status,headers});
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
     try{
      const session=req.headers.get('x-bench-task-session')||'';
       if(!session)return out({error:'Sign in again to use profile pictures'},401);
        const scoped=createClient(url,key,{global:{headers:{'x-bench-task-session':session}},auth:{persistSession:false}});
         const {data:me,error:authError}=await scoped.rpc('bench_avatar_identity');
          if(authError||!me)return out({error:'Your session expired. Sign in again.'},401);
           if(req.method==='POST'){
            if(Number(req.headers.get('content-length')||0)>2097152)return out({error:'Image must be under 2 MB'},413);
             const bytes=new Uint8Array(await req.arrayBuffer());
              if(bytes.length>2097152||bytes.length<12)return out({error:'Invalid image size'},400);
               const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
                const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
                 const webp=new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
                  if(!jpg&&!png&&!webp)return out({error:'Choose a JPEG, PNG or WebP image'},400);
                   const ext=jpg?'jpg':png?'png':'webp',type=jpg?'image/jpeg':png?'image/png':'image/webp';
                    const path='members/'+me+'/'+crypto.randomUUID()+'.'+ext;
                     const {error:up}=await admin.storage.from(bucket).upload(path,bytes,{contentType:type,cacheControl:'0'});
                      if(up)throw up;
                       const {data:old}=await admin.from('bench_member_avatars').select('path').eq('member_id',me).maybeSingle();
                        const {error:save}=await admin.from('bench_member_avatars').upsert({member_id:me,path,updated_at:new Date().toISOString()});
                         if(save){await admin.storage.from(bucket).remove([path]);throw save;}
                          if(old?.path?.startsWith('members/'))await admin.storage.from(bucket).remove([old.path]);
                           }else if(req.method!=='GET')return out({error:'Method not allowed'},405);
                            const {data:members,error:memberError}=await admin.from('bench_members').select('id,name').order('name');
                             const {data:avatars,error:avatarError}=await admin.from('bench_member_avatars').select('member_id,path');
                              if(memberError||avatarError)throw memberError||avatarError;
                               const paths=[...new Set(avatars!.map(a=>a.path))];
 let signed:Record<string,string>={};
 for(let attempt=0;attempt<4;attempt++){
  const missing=paths.filter(path=>!signed[path]);if(!missing.length)break;
  const {data,error}=await admin.storage.from(bucket).createSignedUrls(missing,600);
  if(data)for(const item of data){if(item.path&&item.signedUrl&&!item.error)signed[item.path]=item.signedUrl;}
  if(attempt<3&&missing.some(path=>!signed[path]))await new Promise(resolve=>setTimeout(resolve,250*2**attempt));
 }
 if(paths.some(path=>!signed[path]))throw Error('Avatar signing temporarily unavailable');
 const rows=members!.map(m=>{const a=avatars!.find(a=>a.member_id===m.id);return {name:m.name,image:a?signed[a.path]:null,mine:m.id===me};});
                                return out({members:rows});
                                 }catch(_){return out({error:'Profile pictures could not connect. Try again.'},500);}
                                 });
