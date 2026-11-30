import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";
const email="person@example.invalid";
function db() {
 return {auth:{getUser:async()=>({data:{user:{id:"u",email,email_confirmed_at:"now"}}})},from(table:string){
  const q:any={select:()=>q,eq:()=>q,gte:()=>q,maybeSingle:async()=>({data:{first_name:"Person"}}),limit:async()=>({data:[],error:null}),insert:()=>q,then:(r:any)=>r({count:0,data:[],error:null})};return q;
 }};
}
Deno.test("anonymous footer requests never call mailing provider",async()=>{
 const calls:string[]=[];
 const response=await handler(new Request("https://example.invalid",{method:"POST",body:JSON.stringify({source:"footer",email})}),db(),async(input)=>{calls.push(String(input));return new Response('{}');});
 assertEquals(response.status,200);assertEquals(calls.length,1);assertEquals(calls.some(s=>s.includes('api.emailoctopus.com')),false);assertEquals(calls[0].includes('newsletter-confirm'),true);
});
Deno.test("existing contact update omits status so unsubscribe is preserved",async()=>{
 Deno.env.set('EMAILOCTOPUS_API_KEY',crypto.randomUUID());Deno.env.set('EMAILOCTOPUS_LIST_ID','test');Deno.env.set('SUPABASE_SERVICE_ROLE_KEY',crypto.randomUUID());
 const calls:any[]=[];
 const response=await handler(new Request('https://example.invalid',{method:'POST',headers:{Authorization:'Bearer synthetic'},body:JSON.stringify({source:'hub'})}),db(),async(_url,options)=>{calls.push(options);return calls.length===1?new Response('{}',{status:409}):new Response('{}');});
 assertEquals(response.status,200);assertEquals(calls.length,2);assertEquals(calls[1].method,'PUT');assertEquals('status' in JSON.parse(calls[1].body),false);
 Deno.env.delete('EMAILOCTOPUS_API_KEY');Deno.env.delete('EMAILOCTOPUS_LIST_ID');Deno.env.delete('SUPABASE_SERVICE_ROLE_KEY');
});
