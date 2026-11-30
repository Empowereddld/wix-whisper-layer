import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as goals } from "../get-goal-templates/index.ts";
import { handler as guide } from "../get-admin-guide/index.ts";
import { subscriptionTarget } from "../emailoctopus-subscribe/handler.ts";
import { verifiedNewsletterConsent } from "./verifiedConsent.ts";
import { issueProgramConfirmation, verifyProgramConfirmation } from "./programConfirmation.ts";
function db(options: {user?: boolean;admin?: boolean;purchase?: string;consent?: any[];error?: boolean} = {}) {
 return {
  auth: { getUser: async () => ({data: {user: options.user === false ? null : {id:"buyer",email:"buyer@example.invalid",email_confirmed_at:"now"}}}),admin:{getUserById:async()=>({data:{user:{email:"buyer@example.invalid",email_confirmed_at:"now"}}})}},
  rpc: async () => ({data: options.admin === true,error:options.error}),
  from(table:string) {
   const filters: Record<string,unknown>={};
   const q:any={select:()=>q,eq:(key:string,value:unknown)=>{filters[key]=value;return q;},is:()=>q,
    maybeSingle:async()=>({data: table==="resources"?{is_published:true}:table==="profiles"?{first_name:"Buyer"}:null}),
    limit:async()=>({data: table==="purchases" && options.purchase==="active" && filters.user_id==="buyer" && filters.access_status==="active"?[{id:"purchase"}]:[],error:null}),
    then:(resolve:any)=>resolve({data:table==="newsletter_consents"?options.consent??[]:[],error:null})}; return q;
  }
 };
}
const request = () => new Request("https://example.invalid",{method:"POST",headers:{Authorization:"Bearer synthetic"},body:"{}"});
Deno.test("anonymous visitors cannot fetch paid templates",async()=>assertEquals((await goals(request(),db({user:false}))).status,401));
Deno.test("non-buyer receives exactly four templates, not fifty",async()=>{
 const r=await goals(request(),db());const body=await r.json();assertEquals(body.goals.length,50);assertEquals(body.goals.filter((g:any)=>g.tpl).length,4);assertEquals(body.goals[4].fields,[]);
});
Deno.test("buyer retains all fifty original templates",async()=>{
 const body=await (await goals(request(),db({purchase:"active"}))).json();assertEquals(body.goals.filter((g:any)=>g.tpl).length,50);assertEquals(body.hasPurchased,true);
});
Deno.test("suspended entitlement receives only preview templates",async()=>{
 const body=await (await goals(request(),db({purchase:"suspended"}))).json();assertEquals(body.goals.filter((g:any)=>g.tpl).length,4);
});
Deno.test("role errors fail closed",async()=>assertEquals((await goals(request(),db({error:true}))).status,500));
Deno.test("ordinary member cannot retrieve internal guide",async()=>assertEquals((await guide(request(),db())).status,403));
Deno.test("verified administrator retains guide",async()=>{
 const r=await guide(request(),db({admin:true}));assertEquals(r.status,200);assert((await r.json()).html.length>10000);assertEquals(r.headers.get("cache-control"),"private, no-store");
});
Deno.test("recent public form submission is not subscription consent",async()=>{
 for(const source of ["footer","workshop","educational-app"])assertEquals((await subscriptionTarget(db(),{source,email:"victim@example.invalid"},false,"")).kind,"confirm");
 for(const source of ["contact","lead"])assertEquals((await subscriptionTarget(db(),{source,email:"victim@example.invalid"},false,"")).kind,"skip");
});
Deno.test("signed-in sync uses only account email, never supplied victim",async()=>{
 const r=await subscriptionTarget(db(),{source:"hub",email:"victim@example.invalid"},false,"synthetic");assert(r.kind==="subscribe");assertEquals(r.email,"buyer@example.invalid");assertEquals(r.tags,["resource-hub"]);
});
Deno.test("unverified public yes record cannot authorize newsletter",async()=>assertEquals(await verifiedNewsletterConsent(db({consent:[{source:"footer",user_id:null,waitlist_id:null}]}),"buyer@example.invalid"),false));
Deno.test("verified ownership plus yes permits newsletter",async()=>assertEquals(await verifiedNewsletterConsent(db({consent:[{source:"resource-library",user_id:"buyer"}]}),"buyer@example.invalid"),true));
Deno.test("confirmed newsletter permits subscription and old opt-ins remain valid",async()=>{
 const r=await subscriptionTarget(db({consent:[{source:"footer-newsletter-confirmed"}]}),{email:"buyer@example.invalid",tags:["newsletter"]},true,"");assertEquals(r.kind,"subscribe");
});
Deno.test("trusted caller cannot turn unverified yes into newsletter subscription",async()=>assertEquals((await subscriptionTarget(db(),{email:"buyer@example.invalid",tags:["newsletter"]},true,"")).kind,"confirm"));
Deno.test("program confirmation cannot change address, source or signature",async()=>{
 Deno.env.set("STORYPROS_DASHBOARD_SECRET",crypto.randomUUID());
 const t=await issueProgramConfirmation("buyer@example.invalid","workshop");assertEquals(await verifyProgramConfirmation(t),{email:"buyer@example.invalid",source:"workshop"});assertEquals(await verifyProgramConfirmation(t.replace("workshop","educational-app")),null);assertEquals(await verifyProgramConfirmation(t+"x"),null);
 Deno.env.delete("STORYPROS_DASHBOARD_SECRET");
});
Deno.test("a member cannot forge confirmed-footer source for a different inbox",async()=>{
 assertEquals(await verifiedNewsletterConsent(db({consent:[{source:"footer-newsletter-confirmed",user_id:"buyer"}]}),"victim@example.invalid"),false);
});
Deno.test("a member cannot attach another waitlist identity to their own consent row",async()=>{
 assertEquals(await verifiedNewsletterConsent(db({consent:[{source:"story-pros-waitlist",user_id:"buyer",waitlist_id:"victim"}]}),"victim@example.invalid"),false);
});
