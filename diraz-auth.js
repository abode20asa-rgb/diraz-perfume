(function(){
const TK='diraz_token', $=id=>document.getElementById(id);
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const me=()=>{try{return JSON.parse(get('diraz_customer'))||{}}catch(e){return{}}};
const logged=()=>!!(get(TK)&&me().phone);
const shop=!!$('customerPopup');
const css=document.createElement('style');
css.textContent=`.dza{display:flex;gap:8px;align-items:center}
.dza button,#dzm button{font:inherit;font-weight:700;border-radius:30px;padding:8px 16px;cursor:pointer;border:1.5px solid #fff;background:transparent;color:#fff;white-space:nowrap}
.dza .new,#dzm .new{background:#b4214f;box-shadow:0 0 12px #fff9}
#dzm{position:fixed;inset:0;z-index:100000;background:#0008;display:flex;align-items:center;justify-content:center;padding:16px}
#dzm>div{background:#e07a9a;color:#fff;border-radius:20px;padding:22px;width:min(340px,100%);display:grid;gap:10px;text-align:center}
#dzm input,.dzp input{font:inherit;width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:0;margin:4px 0;color:#333;background:#fff}
.dzp button{font:inherit;background:none;border:0;color:#fff;cursor:pointer;text-decoration:underline}
@media(max-width:600px){.dza button{padding:6px 8px;font-size:.72rem}}`;
document.head.appendChild(css);

const field=(id,ph)=>`<div class="dzp"><input type="password" id="${id}" placeholder="${ph}" autocomplete="off"><button type="button" onclick="var i=this.previousElementSibling;i.type=i.type=='password'?'text':'password'">👁 إظهار / إخفاء</button></div>`;
const close=()=>$('dzm')&&$('dzm').remove();
function modal(title,body,ok,fn){
  close(); const m=document.createElement('div'); m.id='dzm'; m.dir='rtl';
  m.innerHTML=`<div><h3>${title}</h3>${body}<div id="dze" role="alert"></div><button class="new" id="dzok">${ok}</button><button id="dzx">إغلاق</button></div>`;
  document.body.appendChild(m); $('dzx').onclick=close;
  $('dzok').onclick=async()=>{ try{await fn()}catch(e){$('dze').textContent='صار خطأ بالاتصال، جرّب مرة ثانية'} };
}
const go=a=>{ if(!shop){location.href='perfumes.html?auth='+a;return;} ({login,signup,set:setPass})[a](); };

function login(){
  $('customerPopup').style.display='none';
  modal('تسجيل الدخول','<input id="dzph" inputmode="numeric" placeholder="رقم الهاتف 07...">'+field('dzpw','كلمة السر'),'دخول',async()=>{
    const phone=$('dzph').value.replace(/\D/g,'');
    const r=await DirazCloud.rpc('dz_login',{p_phone:phone,p_password:$('dzpw').value});
    if(!r){$('dze').textContent='الرقم أو كلمة السر غلط (بعد 5 محاولات ينقفل ربع ساعة)';return;}
    localStorage.setItem('diraz_customer',JSON.stringify({...r.data,phone}));
    localStorage.setItem(TK,r.token); location.href='perfumes.html';
  });
}
function setPass(done){
  modal('ضيف كلمة سر لحسابك',field('dzpw','كلمة السر (6 خانات أو أكثر)'),'حفظ',async()=>{
    const c=me(), pw=$('dzpw').value;
    if(pw.length<6){$('dze').textContent='لازم 6 خانات على الأقل';return;}
    const t=await DirazCloud.rpc('dz_register',{p_phone:c.phone,p_password:pw,p_data:c});
    if(!t){$('dze').textContent='هذا الرقم إله كلمة سر، سجّل دخول';return;}
    localStorage.setItem(TK,t); close(); draw(); if(typeof done=='function')done();
  });
}
function logout(){
  const out=()=>{['diraz_customer','diraz_synced_phone',TK].forEach(k=>localStorage.removeItem(k));location.href='perfumes.html';};
  if(logged()) return out();
  setPass(out); $('dze').textContent='أنت ما مسوي باسورد، سوّي واحد وبعدين نطلعك';
}
function signup(){ window.editCustomer(); }

function draw(){
  document.querySelectorAll('.customer-btn,.dza,.dzi').forEach(e=>e.remove());
  if(me().phone){
    const menu=$('hdrMenu'); if(!menu)return;
    [['👤','بياناتي',()=>window.editCustomer()],['🚪','تسجيل خروج',logout]].forEach(([i,t,f])=>{
      const b=document.createElement('button'); b.type='button'; b.className='rev-btn dzi';
      b.innerHTML=`<span class="mi-ico">${i}</span><span class="mi-txt">${t}</span>`; b.onclick=f; menu.appendChild(b);
    });
    return;
  }
  const box=document.createElement('div'); box.className='dza';
  box.innerHTML='<button class="new">إنشاء حساب</button><button>تسجيل دخول</button>';
  box.children[0].onclick=()=>go('signup'); box.children[1].onclick=()=>go('login');
  const h=document.querySelector('.header-actions')||document.querySelector('.header-spacer'); if(h)h.prepend(box);
}

if(shop){
  const row=document.createElement('div');
  row.innerHTML=field('dznew','كلمة السر');
  $('popPrivacyRow').before(row);
  const edit=window.editCustomer, save=window.saveCustomer;
  window.editCustomer=async function(a){
    await edit(a);
    $('popPhone').readOnly=logged();
    $('dznew').value='';
    $('dznew').placeholder=logged()?'•••••••• (اكتب هنا إذا تريد تغيرها)':'كلمة السر (6 خانات أو أكثر)';
  };
  window.saveCustomer=async function(){
    const pw=$('dznew').value, was=logged();
    if((!was||pw) && pw.length<6){const e=$('popError');e.textContent='❗ كلمة السر 6 خانات على الأقل';e.style.display='block';return;}
    const phone=$('popPhone').value.replace(/\D/g,'');
    await save();
    const c=me(); if($('customerPopup').style.display!=='none'||c.phone!==phone)return;
    try{
      if(was) await DirazCloud.rpc('dz_update',{p_phone:phone,p_token:get(TK),p_data:c,p_password:pw||null});
      else{ const t=await DirazCloud.rpc('dz_register',{p_phone:phone,p_password:pw,p_data:c}); if(t)localStorage.setItem(TK,t); }
    }catch(e){ alert('انحفظت بياناتك بس كلمة السر ما انحفظت، جرّب مرة ثانية'); }
    draw();
  };
}
draw();
const want=new URLSearchParams(location.search).get('auth');
if(shop&&(want=='login'||want=='signup'||want=='set')) go(want);
else if(me().phone&&!get(TK)) go_prompt();
function go_prompt(){ if(shop) setPass(); else modal('ضيف كلمة سر لحسابك','<p>حتى تحمي حسابك</p>','إضافة',async()=>go('set')); }
})();
