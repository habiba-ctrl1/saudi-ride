"use strict";exports.id=2477,exports.ids=[2477],exports.modules={11644:(a,b,c)=>{c.d(b,{$R:()=>f,D7:()=>i,K6:()=>j,Z$:()=>g,q6:()=>h});var d=c(77598);function e(){return process.env.NEXTAUTH_SECRET||""}function f(a,b){if(!e()||!a||!b)return!1;let c=Buffer.from((0,d.createHmac)("sha256",e()).update(`review:${a}`).digest("hex").slice(0,20)),f=Buffer.from(b);return c.length===f.length&&(0,d.timingSafeEqual)(c,f)}let g=process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL||"",h=()=>process.env.TRUSTPILOT_INVITE_EMAIL?.trim()||null;function i(a,b){let c=h()?.toLowerCase();return!c||!b.bcc.some(a=>a.toLowerCase()===c)||a.includes("application/json+trustpilot")?a:a+function(a){let b={...a.name?{recipientName:a.name}:{},recipientEmail:a.email,...a.ref?{referenceId:a.ref}:{}};return`<script type="application/json+trustpilot">
${JSON.stringify(b,null,2).replace(/</g,"\\u003c")}
</script>`}({email:b.to,name:b.name,ref:b.ref??b.subject.match(/TSA-\d{4}-\d{4,}/)?.[0]})}let j=process.env.NEXT_PUBLIC_TRUSTPILOT_URL||"https://www.trustpilot.com/evaluate/taxisaudiarabia.com"},13053:(a,b,c)=>{c.d(b,{U5:()=>f,l1:()=>e});let d=a=>String(a??"").replace(/\s+/g," ").trim();function e(a,...b){return[`[TSA] ${d(a)}`,...b.map(d).filter(Boolean)].join(" \xb7 ").slice(0,180)}function f(a,b,c){return[`[TSA copy] ${d(a)}`,d(b),d(c)].filter(Boolean).join(" \xb7 ").slice(0,180)}},24057:(a,b,c)=>{c.d(b,{F2:()=>x,K3:()=>p,Oj:()=>z,T2:()=>A,UQ:()=>u,_9:()=>w,_e:()=>r,bB:()=>o,g3:()=>v,hN:()=>q,iE:()=>l,lO:()=>s,nM:()=>m,rO:()=>t,tp:()=>n});var d=c(42620),e=c(13053);let f="#16A34A",g="#FACC15",h="#111827",i="#6B7280",j="#E5E7EB",k="#F9FAFB";function l(a,b,c,e={}){let k=e.docTitle?`<td align="right" valign="middle" style="padding:18px 24px 18px 0;">
         <div style="font-size:20px;font-weight:800;letter-spacing:2px;color:#ffffff;">${e.docTitle}</div>
         ${e.docTitleAr?`<div dir="rtl" style="font-size:12px;color:#EAFBE9;margin-top:2px;">${e.docTitleAr}</div>`:""}
         ${e.badge?`<div style="margin-top:8px;"><span style="display:inline-block;background:${g};color:#111111;font-size:11px;font-weight:700;padding:4px 10px;border-radius:5px;">${e.badge}</span></div>`:""}
       </td>`:"";return`
  <div style="background:#eef2ef;padding:24px 10px;font-family:'Segoe UI',Tahoma,Arial,Helvetica,sans-serif;color:${h};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid ${j};">
      <tr><td>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${f};">
          <tr>
            <td valign="middle" style="padding:16px 12px 16px 24px;" width="1">
              <img src="cid:tsa-logo" alt="TSA" width="78" height="53" style="display:block;border:0;height:auto;" />
            </td>
            <td valign="middle" style="padding:16px 12px 16px 0;">
              <div style="font-size:20px;font-weight:800;color:${g};letter-spacing:0.3px;line-height:1.15;">Taxi Saudi Arabia</div>
              <div style="font-size:10px;color:#EAFBE9;letter-spacing:1.4px;text-transform:uppercase;margin-top:4px;">Premium Chauffeur &amp; Transportation</div>
              <div style="font-size:11px;color:#D9F5D7;margin-top:4px;">www.taxisaudiarabia.com &nbsp;|&nbsp; Booking via WhatsApp</div>
            </td>
            ${k}
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:26px 24px 8px;">
        <h2 style="margin:0 0 14px;color:${h};font-size:20px;font-weight:700;">${a}</h2>
        ${b}
      </td></tr>
      <tr><td style="padding:8px 24px 22px;">
        <div style="border-top:1px solid ${j};padding-top:12px;font-size:11px;color:${i};line-height:1.7;">
          ${c}<br/>
          WhatsApp: <a href="${d.H.whatsappLink}" style="color:${f};text-decoration:none;font-weight:600;">${d.H.primaryPhoneDisplay}</a>
          &nbsp;|&nbsp; Email: <a href="${d.H.emailLink}" style="color:${f};text-decoration:none;">${d.H.email}</a><br/>
          <span dir="rtl" style="color:${i};">تاكسي السعودية — إدارة وتنظيم النقل الخاص</span>
        </div>
      </td></tr>
    </table>
  </div>`}function m(a,b){return`<tr>
    <td style="padding:4px 0;color:${i};width:130px;vertical-align:top;font-size:13px;">${a}</td>
    <td style="padding:4px 0;color:${h};font-size:13px;">${b}</td>
  </tr>`}function n(a){return`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${k};border:1px solid ${j};border-radius:10px;"><tr><td style="padding:12px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${a}</table></td></tr></table>`}function o(a,b,c){let d=(a,b,c)=>`<td valign="top" style="padding:10px 14px;${c?`border-left:1px solid ${j};`:""}">
      <div style="font-size:10px;color:${i};text-transform:uppercase;letter-spacing:0.4px;">${a}</div>
      <div style="font-size:13px;font-weight:600;color:${h};margin-top:3px;">${b}</div></td>`;return`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${j};border-radius:10px;margin-bottom:12px;"><tr>
    ${d("Service",a,!1)}${d("Dates",b,!0)}${d("Route",c,!0)}</tr></table>`}function p(a,b,c){return`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;"><tr><td style="background:${f};border-radius:10px;padding:14px 18px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-size:15px;font-weight:700;color:#ffffff;">${a}</td>
      <td align="right" style="font-size:17px;font-weight:800;color:${g};">${b}</td></tr></table>
    ${c?`<div style="font-size:11px;color:#D9F5D7;margin-top:4px;">${c}</div>`:""}
  </td></tr></table>`}function q(a,b){return`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFDF3;border:1px solid ${g};border-radius:10px;margin:12px 0;"><tr><td style="padding:12px 16px;">
    <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#B45309;margin-bottom:6px;">Payment</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${a}</table>
    ${b?`<div style="font-size:12px;color:#B45309;margin-top:8px;">${b}</div>`:""}</td></tr></table>`}function r(a){return`<div style="margin-top:14px;">
    <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${f};margin-bottom:6px;">Terms</div>
    <ul style="margin:0;padding-left:18px;font-size:12px;color:${i};line-height:1.8;">${a.map(a=>`<li>${a}</li>`).join("")}</ul></div>`}function s(a,b,c="green"){let d="green"===c?f:g;return`<a href="${b}" style="display:inline-block;background:${d};color:${"green"===c?"#ffffff":"#111111"};text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:8px;">${a}</a>`}function t(a){return`<p style="color:#374151;font-size:14px;line-height:1.7;margin:0 0 12px;">${a}</p>`}function u(a){return String(a??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function v(a){let b=`
    <p style="color:#49505a;font-size:14px;line-height:1.7;">
      Dear <strong>${u(a.customerName)}</strong>,<br/><br/>
      Thank you for choosing Taxi Saudi Arabia. We have received your ride request and our team
      is preparing your personalised price. We will contact you shortly on WhatsApp with your quote.
    </p>
    <div style="background:${f};border-radius:10px;padding:16px 20px;margin:18px 0;text-align:center;">
      <div style="color:#d9f5d7;font-size:11px;letter-spacing:1px;">YOUR QUOTE REFERENCE</div>
      <div style="color:${g};font-size:24px;font-weight:bold;letter-spacing:2px;margin-top:4px;">${u(a.quoteReference)}</div>
    </div>
    ${n(m("Pick-up",u(a.pickup))+m("Drop-off",u(a.dropoff))+m("Date",u(a.tripDate)+(a.tripTime?` at ${u(a.tripTime)}`:""))+(a.passengers?m("Passengers",u(a.passengers)):""))}
    <p style="color:#49505a;font-size:13px;line-height:1.7;margin-top:18px;">
      Need it faster? Message us on
      <a href="${d.H.whatsappLink}" style="color:${f};font-weight:bold;">WhatsApp</a>
      and mention your reference <strong>${u(a.quoteReference)}</strong>.
    </p>`;return{subject:`Your Quote Request ${a.quoteReference} — Taxi Saudi Arabia`,html:l("We received your request ✔",b,"You are receiving this email because you requested a quote at taxisaudiarabia.com.")}}function w(a){let b=`
    <p style="color:#49505a;font-size:14px;">A new chauffeur applied on the partner portal (status: <strong>pending</strong>):</p>
    ${n(m("Name",u(a.name))+m("Phone / WhatsApp",`<a href="https://wa.me/${u(a.phone).replace(/[^0-9]/g,"")}" style="color:${f};">${u(a.phone)}</a>`)+m("City",u(a.city))+m("Vehicle",`${u(a.vehicleType)}${a.vehicleDetails?" — "+u(a.vehicleDetails):""}`)+m("License #",`<code>${u(a.licenseNumber)}</code>`)+m("Iqama #",`<code>${u(a.iqamaNumber)}</code>`)+(a.experience?m("Experience",u(a.experience)):""))}
    <p style="color:#8a8577;font-size:12px;margin-top:16px;">Action: verify documents, then approve or reject in the admin panel.</p>`;return{subject:(0,e.l1)("Driver application",a.name,a.city),html:l("New Driver Application",b,"Internal notification — Taxi Saudi Arabia operations.")}}function x(a){let b=`${u(a.currency)} ${Number.isInteger(a.amountPaid)?a.amountPaid.toLocaleString("en-US"):a.amountPaid.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`,c=a.partial?.balance,e=null!=c?`${u(a.currency)} ${c.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`:null,g=u(a.tripDate)+(a.tripTime?` — ${u(a.tripTime.slice(0,5))}`:""),h=t(`Dear <strong>${u(a.customerName)}</strong>,`)+t(`Thank you for travelling with Taxi Saudi Arabia. Please find your receipt attached, ${a.partial?"confirming the part payment we received for your booking.":"confirming payment received for your completed trip."}`)+o("Private transfer",g,`${u(a.pickup)}<br/><span style="color:${f};">→</span> ${u(a.dropoff)}`)+n(m("Reference",`<strong style="color:${f};">${u(a.quoteReference)}</strong>`)+(a.driverName?m("Driver",u(a.driverName)+(a.driverPhone?` — ${u(a.driverPhone)}`:"")):"")+(a.vehicleLabel?m("Vehicle",u(a.vehicleLabel)+(a.vehiclePlate?` — ${u(a.vehiclePlate)}`:"")):""))+p(a.partial||a.running&&a.running.paymentNo>1?"Amount Received":"Amount Paid",b)+q(m("Method",u(a.paymentMethod))+m("Status",a.partial?"Part payment":"Received in full")+(a.running&&(a.partial||a.running.paymentNo>1)?(null!=a.running.total?m("Trip total",`${u(a.currency)} ${a.running.total.toLocaleString("en-US")}`):"")+m("Received to date",`${u(a.currency)} ${a.running.paidToDate.toLocaleString("en-US")}`):"")+(e?m("Balance remaining",`<strong>${e}</strong>`):""),a.partial?e?`Part payment received — a balance of ${e} remains payable.`:"Part payment received.":"Payment for this transfer has been received in full. No balance is due.")+t("We hope to welcome you again soon. Questions about this trip? Reach us on WhatsApp.")+`<p style="margin:14px 0 4px;">${s("Message us on WhatsApp",d.H.whatsappLink,"yellow")}</p>`+(a.reviewUrl?function(a,b,c){let d=a=>`<div style="margin:22px 0 4px;padding:16px;border:1px solid ${j};border-radius:10px;background:${k};text-align:center;color:#374151;font-size:13px;line-height:1.7;">${a}</div>`;return d(c?`<strong>Share your honest review</strong><br/>
    Trustpilot will email you a separate invitation for this trip. Please use the link in that email, so your review is marked as verified.<br/>
    If Trustpilot asks you to confirm your trip, you can send them this receipt (${u(a)}).<br/>
    <span dir="rtl">ستصلكم دعوة تقييم من Trustpilot عبر البريد الإلكتروني. يرجى استخدام الرابط الموجود فيها.</span><br/>
    <span style="font-size:12px;color:${i};">No invitation after 10 days? <a href="${b}" style="color:${f};">Write your review here</a>.</span>`:`<div style="margin-bottom:10px;">We would be grateful for an honest review of your trip.</div>${s("Leave a review on Trustpilot",b)}`)}(a.quoteReference,a.reviewUrl,!!a.trustpilotInvite):"");return{subject:`Your Receipt ${a.quoteReference} — Taxi Saudi Arabia`,html:l(a.partial?"Part payment received":"Thank you for riding with us",h,"You are receiving this email because you completed a trip booked at taxisaudiarabia.com.",{docTitle:"RECEIPT",docTitleAr:"إيصال دفع",badge:a.partial?"Part Payment Received":"Payment Received"})}}let y={quoted:{heading:"Your Quote is Ready \uD83D\uDCB0",intro:"Here's your price for the trip below. Reply on WhatsApp to confirm your booking."},confirmed:{heading:"Your Booking is Confirmed ✔",intro:"Your trip is confirmed. We'll assign your driver and share their details shortly before pickup."},assigned:{heading:"Your Driver is Assigned \uD83D\uDE97",intro:"Your driver has been assigned for this trip. Details below."}};function z(a){let b=y[a.status],c=`
    <p style="color:#49505a;font-size:14px;line-height:1.7;">
      Dear <strong>${u(a.customerName)}</strong>,<br/><br/>
      ${b.intro}
    </p>
    ${n(m("Reference",`<strong style="color:${f};">${u(a.quoteReference)}</strong>`)+m("Pick-up",u(a.pickup))+m("Drop-off",u(a.dropoff))+m("Date",u(a.tripDate)+(a.tripTime?` at ${u(a.tripTime)}`:""))+(null!=a.quotedPrice?m("Price",`<strong>${a.quotedPrice.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})} ${u(a.currency??"SAR")}</strong> — payable in cash to the driver`):"")+(a.driverName?m("Driver",u(a.driverName)+(a.driverPhone?` — ${u(a.driverPhone)}`:"")):"")+(a.vehicleLabel?m("Vehicle",u(a.vehicleLabel)):""))}
    <p style="color:#49505a;font-size:13px;line-height:1.7;margin-top:18px;">
      Questions? Reach us on <a href="${d.H.whatsappLink}" style="color:${f};font-weight:bold;">WhatsApp</a>.
    </p>`;return{subject:`${b.heading.replace(/[✔🚗💰]/g,"").trim()} — ${a.quoteReference} — Taxi Saudi Arabia`,html:l(b.heading,c,"You are receiving this email because you have a trip booked at taxisaudiarabia.com.")}}function A(a){return{subject:"We received your message — Taxi Saudi Arabia",html:l("Thank you for reaching out ✔",`
    <p style="color:#49505a;font-size:14px;line-height:1.7;">
      Dear <strong>${u(a.name)}</strong>,<br/><br/>
      Thank you for contacting Taxi Saudi Arabia. Your message has been received and a member of
      our team will reply shortly — usually within 15 minutes during business hours.
    </p>
    <p style="color:#49505a;font-size:13px;line-height:1.7;">
      For urgent bookings, message us directly on
      <a href="${d.H.whatsappLink}" style="color:${f};font-weight:bold;">WhatsApp ${d.H.primaryPhoneDisplay}</a>.
    </p>`,"You are receiving this email because you contacted taxisaudiarabia.com.")}}},42620:(a,b,c)=>{c.d(b,{H:()=>d,c:()=>e});let d={primaryPhoneDisplay:"+966 53 938 8072",primaryPhoneLink:"tel:+966539388072",secondaryPhoneDisplay:"+966 53 938 8072",secondaryPhoneLink:"tel:+966539388072",whatsappNumber:"966539388072",whatsappLink:"https://wa.me/966539388072",email:"infotaxisaudiarabia@gmail.com",emailLink:"mailto:infotaxisaudiarabia@gmail.com"},e={whatsappNumber:"966539388072",whatsappDisplay:"+966 53 938 8072",phoneDisplay:"+966 59 205 2681",phoneLink:"tel:+966592052681"}},52477:(a,b,c)=>{c.d(b,{Az:()=>I,HS:()=>P,KN:()=>O,LO:()=>H,OW:()=>M,Qx:()=>G,Ss:()=>F,YP:()=>C,ZM:()=>E,l_:()=>J,n1:()=>Q});var d=c(73024),e=c(76760),f=c.n(e),g=c(52731),h=c(30071),i=c.n(h),j=c(70373),k=c(79101),l=c(11644);function m(a){return String(a??"").replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[a])}let n=process.env.GMAIL_USER,o=process.env.GMAIL_APP_PASSWORD,p=process.env.SMTP_HOST,q=process.env.SMTP_USER,r=process.env.SMTP_PASS,s=Number(process.env.SMTP_PORT||465),t=p&&q&&r?g.createTransport({host:p,port:s,secure:465===s,auth:{user:q,pass:r}}):n&&o?g.createTransport({service:"gmail",auth:{user:n,pass:o}}):null,u=process.env.TWILIO_ACCOUNT_SID,v=process.env.TWILIO_AUTH_TOKEN,w=process.env.TWILIO_PHONE,x=u&&v?i()(u,v):null,y=process.env.ADMIN_EMAIL||"infotaxisaudiarabia@gmail.com",z=process.env.NEXT_PUBLIC_SITE_URL||"https://taxisaudiarabia.com",A=process.env.NEXT_PUBLIC_WHATSAPP_NUMBER||"+966539388072";function B(a){return a.startsWith("LXT-")?"RT-"+a.substring(4):a}async function C(a,b){try{if(!x||!w)return console.log(`📲 [SMS SIMULATION] To: ${a} | Message: "${b}"`),"simulated_sms_id";{let c=await x.messages.create({body:b,from:w,to:a});return console.log(`📲 [Twilio] SMS successfully sent to ${a}. Message ID: ${c.sid}`),c.sid}}catch(a){return console.error("❌ [Twilio] SMS dispatch failed:",a),null}}function D(a,b){let c=[...b??[]];if(a.includes("cid:tsa-logo")&&!c.some(a=>"tsa-logo"===a.cid))try{c.push({filename:"tsa-logo.png",content:(0,d.readFileSync)(f().join(process.cwd(),"lib/pdf/tsa-logo-green.png")),cid:"tsa-logo",contentType:"image/png"})}catch(a){console.error("inline logo not attached:",a instanceof Error?a.message:a)}return c}async function E(a,b,c,d){try{let e=d?.cc!==void 0?Array.isArray(d.cc)?d.cc:[d.cc]:a!==y?[y]:[],f=d?.bcc!==void 0?(Array.isArray(d.bcc)?d.bcc:[d.bcc]).filter(Boolean):[];if(!t)return console.log(`📧 [EMAIL SIMULATION] To: ${a}${e.length?` (cc: ${e.join(", ")})`:""}${f.length?` (bcc: ${f.join(", ")})`:""} | Subject: "${b}" | Length: ${c.length} chars`),"simulated_email_id";{let g=await t.sendMail({from:`Taxi Saudi Arabia <${process.env.EMAIL_FROM||"info@taxisaudiarabia.com"}>`,to:a,...e.length?{cc:e}:{},...f.length?{bcc:f}:{},...D(c,d?.attachments).length?{attachments:D(c,d?.attachments)}:{},subject:b,html:(0,l.D7)(c,{to:a,subject:b,bcc:f,...d?.invite})});return console.log(`📧 [Gmail] Email successfully sent to ${a}${e.length?` (cc: ${e.join(", ")})`:""}${f.length?` (bcc: ${f.join(", ")})`:""}. ID: ${g.messageId}`),g.messageId}}catch(e){let c=e instanceof Error?e.message:String(e);return console.error("❌ [Gmail] Email dispatch failed:",c),d?.failureContext&&await P({channel:d.failureContext.channel,target:a,bookingRef:d.failureContext.bookingRef??null,subject:b,error:c}),null}}function F(){let a=process.env.EMAIL_FROM||"info@taxisaudiarabia.com";return p&&q&&r?{mode:"smtp",host:`${p}:${s}`,user:q,from:a}:n&&o?{mode:"gmail",host:"smtp.gmail.com",user:n,from:a}:{mode:"none",host:null,user:null,from:a}}async function G(a,b,c,d){if(!t)return{ok:!1,error:"Email is not configured (GMAIL_USER / GMAIL_APP_PASSWORD missing)"};try{let e=(Array.isArray(d?.bcc)?d.bcc:d?.bcc?[d.bcc]:[]).filter(b=>b&&b.toLowerCase()!==a.toLowerCase()),f=await t.sendMail({from:`Taxi Saudi Arabia <${process.env.EMAIL_FROM||"info@taxisaudiarabia.com"}>`,to:a,...e.length?{bcc:e}:{},...D(c,d?.attachments).length?{attachments:D(c,d?.attachments)}:{},subject:b,html:(0,l.D7)(c,{to:a,subject:b,bcc:e,...d?.invite})});return{ok:!0,messageId:f.messageId}}catch(a){return{ok:!1,error:a instanceof Error?a.message:String(a)}}}async function H(a){let b=B(a.bookingRef),c=`Your Taxi Saudi Arabia Booking Confirmed — Ref: ${b}`,d=`${z}/track-booking?ref=${b}&phone=${encodeURIComponent(a.customerPhone)}`,e=`https://wa.me/${A.replace("+","")}?text=Hello,%20I%20have%20an%20inquiry%20regarding%20booking%20${b}`,f=`
    <div style="font-family: sans-serif; padding: 25px; color: #111; max-width: 600px; border: 1px solid #C9A84C; border-radius: 16px; background-color: #fafafa;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 24px; font-weight: bold; color: #C9A84C; letter-spacing: 1px;">TAXI SAUDI ARABIA</span>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #888; margin-top: 4px;">Chauffeur & Luxury Transfers</div>
      </div>
      
      <div style="background: #ffffff; border: 1px solid #eee; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 25px;">
        <p style="margin: 0 0 5px 0; color: #888; font-size: 12px; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px;">Booking Reference</p>
        <h1 style="margin: 0; color: #C9A84C; font-size: 32px; font-family: monospace; font-weight: 800; letter-spacing: 1px;">${b}</h1>
        <p style="margin: 10px 0 0 0; color: #2ecc71; font-weight: bold; font-size: 14px;">✔ REQUEST RECEIVED — we'll confirm your price on WhatsApp shortly</p>
      </div>

      <h3 style="color: #111; border-bottom: 2px solid #C9A84C; padding-bottom: 6px; margin-top: 0;">Trip Summary</h3>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666; width: 120px;">Pickup:</td>
          <td style="padding: 8px 0; color: #111;">${m(a.pickupLocation)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666;">Dropoff:</td>
          <td style="padding: 8px 0; color: #111;">${m(a.dropoffLocation)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666;">Date & Time:</td>
          <td style="padding: 8px 0; color: #111; font-weight: bold;">${new Date(a.pickupDateTime).toLocaleString()}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666;">Vehicle:</td>
          <td style="padding: 8px 0; color: #111;">${m(a.vehicle?.name||"Premium Fleet Vehicle")}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666;">Passengers:</td>
          <td style="padding: 8px 0; color: #111;">${a.passengers} Passenger(s)</td>
        </tr>
      </table>

      <div style="background: #FFF9E6; border: 1px solid #C9A84C; border-radius: 12px; padding: 15px; text-align: center; margin-bottom: 25px;">
        <span style="font-size: 13px; font-weight: bold; color: #A8862A; text-transform: uppercase;">Price Pending</span>
        <h2 style="margin: 5px 0 0 0; color: #111; font-size: 16px; font-weight: normal;">Our team will confirm your exact fare on WhatsApp shortly.</h2>
      </div>

      <div style="text-align: center; margin-bottom: 30px;">
        <a href="${d}" style="display: inline-block; background-color: #C9A84C; color: #0A0A0A; padding: 12px 30px; text-decoration: none; font-weight: bold; border-radius: 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; margin-right: 10px;">Track Live Status</a>
        <a href="${e}" style="display: inline-block; background-color: #25D366; color: #fff; padding: 12px 25px; text-decoration: none; font-weight: bold; border-radius: 8px; font-size: 14px;">WhatsApp Support</a>
      </div>

      <div style="background: #fff; border: 1px solid #eee; border-radius: 12px; padding: 15px; font-size: 12px; color: #666; line-height: 1.5;">
        <strong style="color: #c0392b; text-transform: uppercase; font-size: 11px; display: block; margin-bottom: 4px;">Cancellation Policy</strong>
        Bookings can be cancelled up to 24 hours prior to pick-up time. Cancellations inside the 24-hour window will incur standard dispatch fees. Contact concierge via WhatsApp for adjustments.
      </div>
    </div>
  `,g=await E(a.customerEmail,c,f,{failureContext:{channel:"customer_email",bookingRef:b}}),h=`Request received! Your Taxi Saudi Arabia transfer on ${new Date(a.pickupDateTime).toLocaleDateString()} at ${new Date(a.pickupDateTime).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}. We'll confirm your price on WhatsApp shortly.`;return{email:g,sms:await C(a.customerPhone,h)}}async function I(a){let b=B(a.bookingRef),c=`Your Driver is Ready — Taxi Saudi Arabia Ref: ${b}`,d=`tel:${encodeURIComponent(a.driverPhone??"")}`,e=`
    <div style="font-family: sans-serif; padding: 25px; color: #111; max-width: 600px; border: 1px solid #C9A84C; border-radius: 16px; background-color: #fafafa;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 24px; font-weight: bold; color: #C9A84C; letter-spacing: 1px;">TAXI SAUDI ARABIA</span>
      </div>

      <div style="background: #ffffff; border: 1px solid #eee; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 25px;">
        <div style="width: 64px; height: 64px; line-height: 64px; margin: 0 auto 12px; border-radius: 50%; border: 3px solid #C9A84C; background: #FFF9E6; color: #C9A84C; font-size: 24px; font-weight: 800;">${m((a.driverName||"D").trim().charAt(0).toUpperCase())}</div>
        <h2 style="margin: 0; color: #111;">${m(a.driverName)}</h2>
        <p style="margin: 4px 0 0 0; color: #C9A84C; font-weight: bold;">Professional Chauffeur assigned</p>
        <p style="margin: 10px 0 0 0; font-size: 14px; font-family: monospace; font-weight: bold; color: #666;">Phone: ${m(a.driverPhone)}</p>
      </div>

      <h3 style="color: #111; border-bottom: 2px solid #C9A84C; padding-bottom: 6px; margin-top: 0;">Vehicle Details</h3>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666; width: 120px;">Vehicle Class:</td>
          <td style="padding: 8px 0; color: #111; font-weight: bold;">${m(a.vehicle?.name||"Premium Luxury Vehicle")}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666;">Plate Number:</td>
          <td style="padding: 8px 0; color: #C9A84C; font-weight: bold; font-family: monospace; font-size: 16px;">${m(a.vehicle?.plateNumber||"Confirm with driver on arrival")}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; font-weight: bold; color: #666;">Capacity:</td>
          <td style="padding: 8px 0; color: #111;">Max ${a.vehicle?.capacity||4} Passengers & ${a.vehicle?.luggage||3} Bags</td>
        </tr>
      </table>

      <div style="background: #fff; border: 1px solid #eee; border-radius: 12px; padding: 15px; font-size: 13px; color: #555; line-height: 1.5; margin-bottom: 25px;">
        <strong style="color: #111; display: block; margin-bottom: 4px;">Pickup Instructions</strong>
        Your chauffeur will arrive at the scheduled pickup point exactly 15 minutes before departure and will contact you directly via phone or WhatsApp. He will carry a Taxi Saudi Arabia greeting sign with your name.
      </div>

      <div style="text-align: center;">
        <a href="${d}" style="display: inline-block; background-color: #C9A84C; color: #0A0A0A; padding: 12px 40px; text-decoration: none; font-weight: bold; border-radius: 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Call Chauffeur Now</a>
      </div>
    </div>
  `;await E(a.customerEmail,c,e);let f=`Your driver ${a.driverName} (${a.driverPhone}) will pick you up in a ${a.vehicle?.name||"Taxi Saudi Arabia"}. He'll call 30 mins before.`;await C(a.customerPhone,f)}async function J(a){let b=B(a.bookingRef),c=(0,k.$)({leadId:a.leadId??null,category:"Booking",kind:"Website booking",ref:b,name:a.customerName,phone:a.customerPhone,email:a.customerEmail,pickup:a.pickupLocation,dropoff:a.dropoffLocation,tripDate:a.tripDate,tripTime:a.tripTime,vehicle:a.vehicle?.name,passengers:a.passengers,message:a.notes});return{email:await E(y,c.subject,c.html,{failureContext:{channel:"admin_email",bookingRef:b}})}}let K=process.env.TRUSTPILOT_INVITE_EMAIL,L=process.env.NEXT_PUBLIC_TRUSTPILOT_URL||"https://www.trustpilot.com/evaluate/taxisaudiarabia.com";async function M(a){let b=`Thank you for riding with Taxi Saudi Arabia 🚗`,c=`
    <div style="font-family: Arial, sans-serif; color:#111827; max-width:520px;">
      <p>Dear ${m(a.customerName)},</p>

      <p>Thank you for choosing Taxi Saudi Arabia for your transfer from ${m(a.pickupLocation)} to ${m(a.dropoffLocation)}. We hope you had a comfortable and enjoyable ride${a.driverName?` with ${m(a.driverName)}`:""}.</p>

      <p>We'd really appreciate it if you could take a moment to share your experience — it helps us keep improving our service.</p>

      <div style="text-align:center; margin:28px 0;">
        <a href="${L}"
           style="background-color:#16A34A; color:#ffffff; text-decoration:none; padding:14px 28px; border-radius:6px; font-weight:bold; display:inline-block;">
          ⭐ Leave us a review on Trustpilot
        </a>
      </div>

      <p>Thank you again for travelling with us, and we look forward to welcoming you back in the future!</p>

      <p>Best regards,<br>Taxi Saudi Arabia</p>
    </div>
  `;return{email:await E(a.customerEmail,b,c,{bcc:K||void 0,invite:{name:a.customerName,ref:a.bookingRef}})}}async function N(a){let b=B(a.bookingRef),c=`Taxi Saudi Arabia: Booking ${b} received. We'll confirm shortly. Track: ${z}/track-booking`;await C(a.customerPhone,c)}async function O(a){let b=(0,k.$)({leadId:a.leadId??null,kind:"Website form",name:a.customerName,phone:a.customerPhone,email:a.customerEmail,pickup:a.origin,dropoff:a.destination,tripDate:a.tripDate,vehicle:a.vehicleType,passengers:a.passengers,luggage:a.luggage,extra:[["Trip type",a.tripType?.replace(/_/g," ")],["Return",a.returnDateTime],["Hours",a.hoursNeeded],["Flight",a.flightNumber]],message:a.notes});return{email:await E(y,b.subject,b.html,{failureContext:{channel:"lead_admin_email",bookingRef:a.id}})}}async function P(a){try{await j.z.notificationFailure.create({data:{channel:a.channel,target:a.target??null,bookingRef:a.bookingRef??null,subject:a.subject??null,error:a.error.slice(0,1e3)}})}catch(b){console.error("❌ Could not record notification failure:",b,a)}}async function Q(a){let b=B(a.bookingRef),c=!1,d=!1;if(a.customerEmail)try{let e=await H(a);c=!!e.email,d=!!e.sms,e.sms||await P({channel:"customer_sms",target:a.customerPhone,bookingRef:b,error:"sendSMS returned null (Twilio not configured?)"})}catch(c){await P({channel:"customer_email",target:a.customerEmail,bookingRef:b,error:String(c)})}else try{await N(a),d=!0}catch(c){await P({channel:"customer_sms",target:a.customerPhone,bookingRef:b,error:String(c)})}let e=!1;try{e=!!(await J(a)).email}catch(a){await P({channel:"admin_email",bookingRef:b,error:String(a)})}return{customerEmail:c,customerSms:d,adminEmail:e}}},79101:(a,b,c)=>{c.d(b,{$:()=>g});var d=c(13053),e=c(24057);let f="https://taxisaudiarabia.com/admin";function g(a,b=new Date(Date.now()+108e5).toISOString().slice(0,10)){let c=a.tripDate&&/^\d{4}-\d{2}-\d{2}/.test(a.tripDate)?a.tripDate.slice(0,10):null,h=c?Math.round((Date.parse(c)-Date.parse(b))/864e5):null,i=0===h?"TODAY":1===h?"TOMORROW":null!=h&&h>1&&h<=3?`in ${h} days`:null,j=a.tripTime||/T(\d{2}:\d{2})/.exec(a.tripDate??"")?.[1],k=j?` at ${j.slice(0,5)}`:"",l=c?new Date(`${c}T12:00:00Z`).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}):a.tripDate??null,m=(a.phone??"").replace(/\D/g,""),n=a.pickup||a.dropoff?`${a.pickup||"?"} → ${a.dropoff||"?"}`:null,o=(a,b)=>null==b||""===b?"":(0,e.nM)(a,(0,e.UQ)(b)),p=(a,b)=>`<a href="${a}" style="color:#0F7A37;font-weight:600;">${(0,e.UQ)(b)}</a>`,q=`
    ${i?`<p style="margin:0 0 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:10px 14px;color:#991B1B;font-size:14px;font-weight:700;">Hot lead: travels ${i}. Send the price now.</p>`:""}
    ${(0,e.tp)(o("Customer",a.name||"No name")+(n?(0,e.nM)("Trip",`<strong>${(0,e.UQ)(n)}</strong>`):"")+o("Date",l?`${l}${k}`:n?"Not given":null)+o("Car",a.vehicle)+o("Passengers",a.passengers)+o("Luggage",a.luggage)+(a.extra??[]).map(([a,b])=>o(a,b)).join("")+(a.phone?(0,e.nM)("Phone",p(`tel:+${m}`,a.phone)):"")+(a.email?(0,e.nM)("Email",p(`mailto:${encodeURIComponent(a.email).replace(/%40/g,"@")}`,a.email)):"")+o("Reference",a.ref))}
    ${a.message?`<div style="background:#F9FAFB;border-left:3px solid #16A34A;border-radius:6px;padding:12px 16px;margin-top:14px;color:#111827;font-size:13px;line-height:1.7;">${(0,e.UQ)(a.message).replace(/\n/g,"<br/>")}</div>`:""}
    ${a.leadId?'<div style="margin:18px 0 14px;">'+(0,e.lO)(a.phone?"Send price on WhatsApp":"Send price",`${f}/send/${a.leadId}`)+"&nbsp; "+(0,e.lO)("Open in CRM",`${f}/leads/${a.leadId}`,"yellow")+"</div>":'<div style="margin:18px 0 14px;">'+(m.length>=8?(0,e.lO)("Open WhatsApp chat",`https://wa.me/${m}`):"")+" "+(0,e.lO)("Open in CRM",`${f}/upcoming`,"yellow")+"</div>"}
    ${(0,e.rO)(a.leadId?"The first button opens this customer with the message ready. Pick the car, type the price, press send.":"This one is not in the CRM yet. It appears there when you open the Leads page.")}`;return{subject:(0,d.l1)(a.category??"Lead",i?`HOT ${i}`:null,a.name||a.kind,n,a.name?a.kind:null,a.ref),html:(0,e.iE)("Contact"===a.category?"New message":"Booking"===a.category?"New booking request":"New lead",q,"Internal notification — Taxi Saudi Arabia operations.")}}}};