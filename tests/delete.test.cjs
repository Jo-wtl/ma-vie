const {test}=require('node:test');
const assert=require('node:assert/strict');
const config={origin:'https://example.org',url:'https://example.invalid',anon:'public-test',admin:'admin-test'};
async function execute({origin=config.origin,session=true,extra={},proof='alice',authorized=true,deleted=true}={}){
  const {deleteAccount}=await import('../supabase/functions/delete-account/handler.js');
  const req=new Request(config.url,{method:'POST',
    headers:{origin,'Content-Type':'application/json',...(session?{authorization:'Bearer test'}:{})},
    body:JSON.stringify({password:'fictif',confirmation:'DELETE_MY_ACCOUNT',...extra})});
  const calls=[];
  const res=await deleteAccount(req,config,async(url,options)=>{
    calls.push([url,options]);
    if(url.endsWith('/user'))return Response.json({id:'alice',email:'a@example.org'});
    if(url.includes('grant_type=password'))return Response.json({user:{id:proof},access_token:'temporary'},{status:authorized?200:400});
    return Response.json({},{status:deleted?200:500});
  });
  return {calls,res};
}
test('Fonction serveur sans suppression si origine, session, mot de passe ou identité non valide',async()=>{
  for(const options of [{origin:'https://other.invalid'},{session:false},{extra:{user_id:'bob'}},{proof:'bob'},{authorized:false}]){
    const {calls,res}=await execute(options);
    assert.ok(res.status>=400);
    assert.equal(calls.some(([,o])=>o.method==='DELETE'),false);
  }
});
test('Seul le compte vérifié est supprimé, réponse sans données privées',async()=>{
  const {calls,res}=await execute();
  assert.equal(calls[2][0],config.url+'/auth/v1/admin/users/alice');
  assert.equal(calls[2][1].method,'DELETE');
  assert.equal(calls[2][1].headers.apikey,config.admin);
  assert.deepEqual(await res.json(),{deleted:true});
  assert.equal((await execute({deleted:false})).res.status,502);
});
