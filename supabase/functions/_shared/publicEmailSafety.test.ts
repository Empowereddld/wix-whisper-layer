import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { emailPersonText, recoveryLimits, claimPublicEmailLimits } from "./publicEmailSafety.ts";
import { getEmailTemplate } from "../send-waitlist-email/index.ts";
import { handler, recoverDashboard } from "../find-storypros-dashboard/index.ts";
import { issue, verify } from "../newsletter-confirm/index.ts";

Deno.test("email names preserve accents, combining marks and international scripts", () => {
  for (const name of ["Élodie O’Connor", "José", "李明", "عائشة", "Zoë", "Jose\u0301"]) assertEquals(emailPersonText(name),name);
});
Deno.test("email text bounds Unicode characters and strips header controls", () => {
  assertEquals(Array.from(emailPersonText("李".repeat(300))).length,255);
  assertEquals(emailPersonText("José\r\nBcc: victim\u202e"),"José  Bcc: victim");
});
Deno.test("referral and both reminder templates escape malicious names and retain legitimate text", () => {
  for (const template of ["referral_joined","verification_reminder_1","verification_reminder_2","dashboard_recovery"]) {
    const r=getEmailTemplate(template,{name:'Élodie <img src=x onerror=evil()>',first_name:'李明 <script>evil()</script>',referred_name:'José <img src=x>',verification_link:'https://www.empowereddld.com/storypros/verify?token=test',dashboard_link:'https://www.empowereddld.com/storypros/dashboard'});
    assert(!r.html.includes('<img src=x'));assert(!r.html.includes('<script>evil()'));
    assert(r.html.includes('Élodie') || r.html.includes('José'));assert(!/[\r\n]/.test(r.subject));
  }
});
Deno.test("signup and dashboard recovery use a shared three-per-day and fifteen-minute allowance",()=>{
  const l=recoveryLimits(new Request("https://example.invalid",{headers:{"cf-connecting-ip":"synthetic"}}),"OWNER@example.invalid");
  assertEquals(l[1],{bucket:"recovery-shared:email",id:"owner@example.invalid",max:3,windowMin:1440});
  assertEquals(l[2].max,1);assertEquals(l[2].windowMin,15);
});
Deno.test("limiter lookup failures fail closed",async()=>{
  assertEquals(await claimPublicEmailLimits({rpc:async()=>({data:true,error:{message:"failed"}})},[]),false);
});
Deno.test("recovery receipts do not wait for existing member lookup or sending",async()=>{
  let finish: (()=>void)|undefined;const pending=new Promise<void>(r=>{finish=r});const tasks:Promise<unknown>[]=[];
  const req=()=>new Request("https://example.invalid",{method:"POST",body:JSON.stringify({email:"synthetic@example.invalid"})});
  const a=handler(req(),p=>tasks.push(p),()=>pending);const b=handler(req(),p=>tasks.push(p),async()=>{});
  assertEquals(await a.json(),await b.json());finish?.();await Promise.all(tasks);
});
Deno.test("rate-limited recovery cannot query private members or send",async()=>{
  let reads=0,sends=0;const admin={rpc:async()=>({data:false,error:null}),from:()=>{reads++;throw Error("not expected");}};
  await recoverDashboard(new Request("https://example.invalid",{method:"POST",body:JSON.stringify({email:"synthetic@example.invalid"})}),admin,async()=>{sends++;return new Response("ok");});
  assertEquals(reads,0);assertEquals(sends,0);
});
Deno.test("newsletter confirmation cannot change the bound inbox, signature or expiry",async()=>{
  Deno.env.set("STORYPROS_DASHBOARD_SECRET",crypto.randomUUID());
  try {const token=await issue("owner@example.invalid");assertEquals(await verify(token),{email:"owner@example.invalid"});
    assert("error" in await verify(token+"x"));const parts=token.split('.');parts[2]='1000000000';assert("error" in await verify(parts.join('.')));
    parts[1]='dmljdGltQGV4YW1wbGUuaW52YWxpZA';assert("error" in await verify(parts.join('.')));
  } finally {Deno.env.delete("STORYPROS_DASHBOARD_SECRET");}
});
Deno.test("allowed recovery sends only a stored-inbox signed dashboard link to the intercepted transport",async()=>{
  Deno.env.set("STORYPROS_DASHBOARD_SECRET",crypto.randomUUID());
  try {
    const captured:Record<string,any>[]=[];
    const q:any={select:()=>q,eq:()=>q,is:()=>q,maybeSingle:async()=>({data:{id:"synthetic-member",name:"Élodie",email:"stored@example.invalid",referral_code:"SYNTHETIC"},error:null})};
    await recoverDashboard(new Request("https://example.invalid",{method:"POST",body:JSON.stringify({email:"stored@example.invalid",to:"victim@example.invalid"})}),
      {rpc:async()=>({data:true,error:null}),from:()=>q},async(_url,init)=>{captured.push(JSON.parse(String(init?.body)));return new Response("ok");});
    assertEquals(captured.length,1);assertEquals(captured[0].to,"stored@example.invalid");assertEquals(captured[0].data.name,"Élodie");
    assert(captured[0].data.dashboard_link.startsWith("https://www.empowereddld.com/storypros/dashboard?dt="));
  } finally {Deno.env.delete("STORYPROS_DASHBOARD_SECRET");}
});