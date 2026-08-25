import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const cfg = window.SPACE2_SUPABASE || {};
const configured = Boolean(cfg.url && cfg.publishableKey);
const client = configured ? createClient(cfg.url, cfg.publishableKey) : null;
const DOC_ID = 'space2-protocol-20260825';
const allowedInstitutions = ['잼잼-김정은','세브란스','충남대','계명대','국제성모','유타대','델러웨어대'];
let session = null;
let profile = null;
let comments = [];
let draft = null;
let realtime = null;

const $ = id => document.getElementById(id);
const lang = () => document.documentElement.lang === 'en' ? 'en' : 'ko';
const t = (ko,en) => lang() === 'ko' ? ko : en;
const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const formatTime = iso => new Intl.DateTimeFormat(lang()==='ko'?'ko-KR':'en-US',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(iso));

function setStatus(message) { $('reviewLoginStatus').textContent = message; }
function refreshAuthUI() {
  $('reviewLoginButton').hidden = Boolean(session);
  $('reviewLogoutButton').hidden = !session;
  if (!configured) setStatus(t('공동 댓글 서버 연결 전','Shared comment server not configured'));
  else if (!session) setStatus(t('초대 이메일로 로그인하면 공동 댓글을 볼 수 있습니다.','Sign in with an invited email to view shared comments.'));
  else if (profile) setStatus(`${profile.institution} · ${profile.display_name}`);
  else setStatus(t('첫 댓글에서 소속과 이름을 설정합니다.','Set affiliation and name in your first comment.'));
}

function openAuth() {
  if (!configured) return alert(t('Supabase 프로젝트 연결 후 사용할 수 있습니다. README의 배포 절차를 확인하세요.','Connect a Supabase project first. See the deployment README.'));
  setAuthState('idle');
  $('authModal').classList.add('open');
  setTimeout(() => $('authEmail').focus(), 0);
}
function setAuthState(mode,message='') {
  const submit=$('authSubmit'),cancel=$('authCancel'),email=$('authEmail'),status=$('authError');
  status.className='auth-message'+(mode==='success'?' success':mode==='error'?' error':'');
  status.textContent=message;
  email.disabled=mode==='sending'||mode==='success';
  submit.disabled=mode==='sending'||mode==='success';
  submit.innerHTML=mode==='sending'?`<span class="button-spinner" aria-hidden="true"></span>${t('전송 중…','Sending…')}`:mode==='success'?`✓ ${t('전송 완료','Sent')}`:t('로그인 링크 받기','Send sign-in link');
  cancel.textContent=mode==='success'?t('닫기','Close'):t('취소','Cancel');
}
function closeAuth() { $('authModal').classList.remove('open'); $('authForm').reset(); setAuthState('idle'); }
function closeMemo() { $('memoModal').classList.remove('open'); $('memoForm').reset(); $('memoError').textContent=''; draft=null; }

async function loadProfile() {
  if (!session) { profile=null; return; }
  const {data,error} = await client.from('reviewer_profiles').select('institution,display_name').eq('user_id',session.user.id).maybeSingle();
  if (error) throw error;
  profile=data;
}
async function loadComments() {
  if (!session) { comments=[]; renderComments(); return; }
  const {data,error}=await client.from('protocol_comments').select('*').eq('document_id',DOC_ID).order('created_at',{ascending:true});
  if (error) throw error;
  comments=data||[];
  renderComments();
}

function commentCard(item, isReply=false) {
  const own=session?.user?.id===item.user_id;
  const changed=item.updated_at && Math.abs(new Date(item.updated_at)-new Date(item.created_at))>1000;
  return `<article class="word-comment${isReply?' reply-card':''}" data-id="${item.id}"><header><strong>${escapeHtml(item.institution)} · ${escapeHtml(item.display_name)}</strong><span class="memo-time">${t('최초','Created')} ${formatTime(item.created_at)}${changed?` · ${t('수정','Modified')} ${formatTime(item.updated_at)}`:''}</span></header><p>${escapeHtml(item.body)}</p><div class="memo-actions"><button data-action="reply">${t('답글','Reply')}</button>${own?`<button data-action="edit">${t('수정','Edit')}</button><button data-action="delete">${t('삭제','Delete')}</button>`:''}</div></article>`;
}
function renderComments() {
  document.querySelectorAll('.heading-comments').forEach(node=>node.innerHTML='');
  const roots=comments.filter(c=>!c.parent_id);
  for (const root of roots) {
    const thread=document.querySelector(`.heading-comments[data-for-anchor="${CSS.escape(root.anchor)}"]`);
    if (!thread) continue;
    thread.insertAdjacentHTML('beforeend',commentCard(root));
    comments.filter(c=>c.parent_id===root.id).forEach(reply=>thread.insertAdjacentHTML('beforeend',commentCard(reply,true)));
  }
  document.querySelectorAll('.word-comment button').forEach(button=>button.onclick=()=>commentAction(button.closest('.word-comment').dataset.id,button.dataset.action));
}

function openMemo(detail, edit=null, parent=null) {
  if (!session) return openAuth();
  draft={...detail,edit,parent};
  $('memoTitle').textContent=edit?t('검토 댓글 수정','Edit review comment'):parent?t('답글 작성','Write reply'):t('검토 댓글 작성','Write review comment');
  $('memoContext').textContent=`${t('댓글 위치: ','Comment on: ')}“${detail.quote}”`;
  $('memoInstitution').value=profile?.institution||edit?.institution||'';
  $('memoDisplayName').value=profile?.display_name||edit?.display_name||'';
  $('memoInstitution').disabled=Boolean(profile);
  $('memoDisplayName').disabled=Boolean(profile);
  $('memoText').value=edit?.body||'';
  $('memoModal').classList.add('open');
  setTimeout(()=>$('memoText').focus(),0);
}
async function commentAction(id,action) {
  const item=comments.find(c=>c.id===id); if(!item)return;
  if(action==='reply') return openMemo({anchor:item.anchor,sectionId:item.section_id,quote:item.quote},null,item);
  if(action==='edit') return openMemo({anchor:item.anchor,sectionId:item.section_id,quote:item.quote},item,null);
  if(action==='delete' && confirm(t('이 댓글과 연결된 답글을 삭제할까요?','Delete this comment and its replies?'))) {
    const {error}=await client.from('protocol_comments').delete().eq('id',id); if(error)alert(error.message); else await loadComments();
  }
}

$('reviewLoginButton').onclick=openAuth;
$('reviewLogoutButton').onclick=async()=>{await client?.auth.signOut();};
$('authCancel').onclick=closeAuth;
$('memoCancel').onclick=closeMemo;
$('authModal').onclick=e=>{if(e.target===$('authModal'))closeAuth()};
$('memoModal').onclick=e=>{if(e.target===$('memoModal'))closeMemo()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAuth();closeMemo()}});
document.addEventListener('space2:comment-request',e=>openMemo(e.detail));
document.addEventListener('space2:anchors-ready',renderComments);

$('authForm').onsubmit=async e=>{
  e.preventDefault(); setAuthState('sending');
  const email=$('authEmail').value.trim();
  const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.href.split('#')[0]}});
  if(error) setAuthState('error',error.message);
  else setAuthState('success',t('로그인 링크를 보냈습니다. 이메일에서 링크를 열어 로그인하세요. 이 창은 닫기 버튼으로 종료할 수 있습니다.','Sign-in link sent. Open the link in your email to sign in. You may close this window when ready.'));
};

$('memoForm').onsubmit=async e=>{
  e.preventDefault(); $('memoError').textContent='';
  try {
    const institution=$('memoInstitution').value;
    const displayName=$('memoDisplayName').value.trim();
    const body=$('memoText').value.trim();
    if(!allowedInstitutions.includes(institution)||!displayName||!body)return;
    if(!profile){
      const {error}=await client.from('reviewer_profiles').upsert({user_id:session.user.id,institution,display_name:displayName});
      if(error)throw error; await loadProfile(); refreshAuthUI();
    }
    if(draft.edit){
      const {error}=await client.from('protocol_comments').update({body}).eq('id',draft.edit.id); if(error)throw error;
    } else {
      const payload={document_id:DOC_ID,anchor:draft.anchor,section_id:draft.sectionId,quote:draft.quote,language:lang(),parent_id:draft.parent?.id||null,user_id:session.user.id,institution:profile.institution,display_name:profile.display_name,body};
      const {error}=await client.from('protocol_comments').insert(payload); if(error)throw error;
    }
    closeMemo(); await loadComments();
  } catch(error){$('memoError').textContent=error.message||String(error)}
};

async function start() {
  refreshAuthUI();
  if(!client){renderComments();return;}
  const {data}=await client.auth.getSession(); session=data.session;
  try {await loadProfile(); await loadComments();} catch(error){setStatus(error.message)}
  refreshAuthUI();
  client.auth.onAuthStateChange(async(_event,next)=>{session=next;try{await loadProfile();await loadComments()}catch(error){setStatus(error.message)}refreshAuthUI()});
  realtime=client.channel('space2-comments').on('postgres_changes',{event:'*',schema:'public',table:'protocol_comments',filter:`document_id=eq.${DOC_ID}`},loadComments).subscribe();
}
start();
