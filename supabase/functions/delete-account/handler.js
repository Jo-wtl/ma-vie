// Ce module s’exécute uniquement dans la fonction Supabase. Aucune clé dans le dépôt.
export async function deleteAccount(request,config,send=fetch){
  const {url,anon,admin,origin}=config;
  const headers={
    'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type',
    'Cache-Control':'no-store', 'Vary':'Origin'
  };
  const reply=(status)=>Response.json({deleted:status===200},{status,headers});
  if(request.headers.get('origin')!==origin)return reply(403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply(405);
  if(!url||!anon||!admin)return reply(503);
  const authorization=request.headers.get('authorization');
  if(!/^Bearer [^\s]+$/i.test(authorization||''))return reply(401);
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(415);
  const body=await request.json().catch(()=>null);
  if(!body||body.confirmation!=='DELETE_MY_ACCOUNT'||typeof body.password!=='string'||
      !body.password||Object.keys(body).length!==2)return reply(400);
  const auth=(path,options)=>send(url+'/auth/v1/'+path,{
    ...options,redirect:'error',signal:AbortSignal.timeout(8000)
  });
  try{
    // L'identité et l'adresse viennent exclusivement du serveur Auth.
    const current=await auth('user',{headers:{apikey:anon,authorization}});
    if(!current.ok)return reply(401);
    const user=await current.json();
    if(!user.id||!user.email||user.is_anonymous||user.factors?.some(f=>f.status==='verified'))return reply(403);
    const check=await auth('token?grant_type=password',{
      method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},
      body:JSON.stringify({email:user.email,password:body.password})
    });
    if(!check.ok)return reply(check.status===429?429:403);
    const proof=await check.json();
    if(!proof.access_token||proof.user?.id!==user.id)return reply(403);
    // Les quatre clés étrangères ON DELETE CASCADE assurent la suppression des lignes.
    const result=await auth('admin/users/'+encodeURIComponent(user.id),{
      method:'DELETE',headers:{apikey:admin,authorization:'Bearer '+admin}
    });
    if(!result.ok){
      await auth('logout?scope=local',{method:'POST',
        headers:{apikey:anon,authorization:'Bearer '+proof.access_token}}).catch(()=>{});
      return reply(502);
    }
    return reply(200);
  }catch{return reply(502)}
}
