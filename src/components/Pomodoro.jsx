import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Play,Pause,RotateCcw,SkipForward,Timer,X,ChevronDown,ChevronUp,BookOpen,CheckCircle2,Settings2,Target,Cloud,CloudOff} from 'lucide-react';
import {POMODORO_DURATIONS,createPomodoroState,normalizePomodoroState,getPomodoroRemainingMs,formatPomodoroTime,getDailyFocusMinutes,isPomodoroSession} from '../lib/pomodoro.js';

const LABELS={focus:'Foco',short:'Pausa curta',long:'Pausa longa'};
const STORAGE='banestes-pomodoro-v2-';
const HISTORY_LIMIT=100;
function readJson(key,fallback){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value??fallback;}catch{return fallback;}}
function readTimer(key){return normalizePomodoroState(readJson(key,null));}
function readHistory(key){const value=readJson(key,[]);return Array.isArray(value)?value:[];}
function getLocalDateKey(value){const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function getSessionSubject(row,subjects){try{const notes=JSON.parse(row.notes||'{}');if(notes.subjectName)return notes.subjectName;}catch{}return subjects.find(item=>item.id===row.subject_id)?.name||'Estudo geral';}

export default function Pomodoro({userId,subjects=[],supabase,sessions=[],initialGoalMinutes=120,onSessionSaved}){
 const stateKey=STORAGE+userId,historyKey=stateKey+'-history';
 const [timer,setTimer]=useState(()=>readTimer(stateKey));
 const [history,setHistory]=useState(()=>readHistory(historyKey));
 const [cloudSessions,setCloudSessions]=useState(sessions);
 const [subjectId,setSubjectId]=useState('');
 const [notice,setNotice]=useState('');
 const [open,setOpen]=useState(false),[details,setDetails]=useState(false);
 const [now,setNow]=useState(()=>Date.now());
 const [goal,setGoal]=useState(()=>[30,60,90,120,150,180,240,300,360].includes(Number(initialGoalMinutes))?Number(initialGoalMinutes):120);
 const [goalSaving,setGoalSaving]=useState(false),[syncError,setSyncError]=useState('');
 const completionLock=useRef(false);
 const subject=subjects.find(item=>item.id===subjectId);
 const remainingMs=getPomodoroRemainingMs(timer,now);
 const todayMinutes=getDailyFocusMinutes(cloudSessions,history,now);
 const todayKey=getLocalDateKey(now);
 const todayCloudCount=cloudSessions.filter(row=>isPomodoroSession(row)&&row.started_at&&getLocalDateKey(row.started_at)===todayKey).length;
 const todayLocalCount=history.filter(row=>!row.synced&&row.date&&getLocalDateKey(row.date)===todayKey).length;
 const todayCount=todayCloudCount+todayLocalCount;
 const progress=Math.max(0,Math.min(1,1-remainingMs/POMODORO_DURATIONS[timer.phase]));
 const circumference=2*Math.PI*42;
 const historyItems=useMemo(()=>{
  const cloud=cloudSessions.filter(isPomodoroSession).map(row=>({id:row.id,date:row.started_at,subject:getSessionSubject(row,subjects),minutes:Math.round((Number(row.duration_seconds)||0)/60),synced:true}));
  return [...history.filter(row=>!row.synced),...cloud].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5);
 },[history,cloudSessions,subjects]);

 useEffect(()=>{setCloudSessions(sessions);},[sessions]);
 useEffect(()=>{let active=true;if(!supabase||!userId)return;supabase.from('study_sessions').select('*').eq('user_id',userId).eq('session_type','study').order('started_at',{ascending:false}).limit(100).then(({data,error})=>{if(active&&!error&&Array.isArray(data))setCloudSessions(data.filter(isPomodoroSession));});return()=>{active=false;};},[supabase,userId]);
 useEffect(()=>{try{localStorage.setItem(stateKey,JSON.stringify(timer));}catch{}},[stateKey,timer]);
 useEffect(()=>{try{localStorage.setItem(historyKey,JSON.stringify(history.slice(0,HISTORY_LIMIT)));}catch{}},[historyKey,history]);
 useEffect(()=>{if(!timer.running)return;const id=setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(id);},[timer.running,timer.endsAt]);
 useEffect(()=>{
  if(!timer.running||remainingMs>0||completionLock.current)return;
  completionLock.current=true;
  const completedAt=new Date().toISOString();
  if(timer.phase==='focus'){
   const startedAt=timer.focusStartedAt||new Date(now-POMODORO_DURATIONS.focus).toISOString();
   const localId='local-'+Date.now();
   const entry={id:localId,date:completedAt,subject:subject?.name||'Estudo geral',minutes:25,synced:false};
   setHistory(previous=>[entry,...previous].slice(0,HISTORY_LIMIT));
   setNotice('Bloco de foco concluído. Faça uma pausa.');
   void persistFocusSession({id:localId,startedAt,endedAt:completedAt,subjectId:subject?.id||null,subjectName:subject?.name||'Estudo geral'});
  }else setNotice('Pausa concluída. Volte aos estudos.');
  const cycles=timer.phase==='focus'?timer.cycles+1:timer.cycles;
  const next=timer.phase==='focus'?(cycles%4===0?'long':'short'):'focus';
  setTimer({ ...createPomodoroState(),phase:next,remainingMs:POMODORO_DURATIONS[next],cycles });
 },[timer.running,remainingMs,timer.phase,timer.cycles,timer.focusStartedAt,now,subject?.id,subject?.name]);

 async function persistFocusSession({id,startedAt,endedAt,subjectId:chosenSubjectId,subjectName}){
  if(!supabase){setNotice('Bloco salvo neste dispositivo. Entre na conta para sincronizar.');return;}
  try{
   const {data,error}=await supabase.from('study_sessions').insert({
    user_id:userId,subject_id:chosenSubjectId,started_at:startedAt,ended_at:endedAt,
    duration_seconds:1500,session_type:'study',
    notes:JSON.stringify({source:'pomodoro',subjectName,focusMinutes:25})
   }).select('*').single();
   if(error)throw error;
   setHistory(previous=>previous.map(row=>row.id===id?{...row,synced:true}:row));
   setCloudSessions(previous=>[data,...previous.filter(row=>row.id!==data.id)].slice(0,100));
   setSyncError('');
   onSessionSaved?.(data);
  }catch(error){
   setSyncError(error?.message||'Falha ao sincronizar o bloco.');
   setNotice('Bloco concluído, mas a sincronização falhou. Ele continua salvo neste dispositivo.');
  }
 }

 function start(){
  completionLock.current=false;setNotice('');
  setNow(Date.now());
  setTimer(value=>({...value,running:true,endsAt:Date.now()+Math.max(0,value.remainingMs),focusStartedAt:value.phase==='focus'?(value.focusStartedAt||new Date().toISOString()):null}));
 }
 function pause(){
  const current=Date.now();
  setTimer(value=>({...value,running:false,remainingMs:getPomodoroRemainingMs(value,current),endsAt:null}));
  setNow(current);
 }
 function reset(){
  completionLock.current=false;setNotice('');
  setTimer(value=>({...value,running:false,remainingMs:POMODORO_DURATIONS[value.phase],endsAt:null,focusStartedAt:null}));
 }
 function skip(){
  completionLock.current=false;setNotice('');
  setTimer(value=>{
   const cycles=value.phase==='focus'?value.cycles+1:value.cycles;
   const next=value.phase==='focus'?(cycles%4===0?'long':'short'):'focus';
   return {...createPomodoroState(),phase:next,remainingMs:POMODORO_DURATIONS[next],cycles};
  });
 }
 function changePhase(phase){
  completionLock.current=false;setNotice('');
  setTimer(value=>({...createPomodoroState(),phase,remainingMs:POMODORO_DURATIONS[phase],cycles:value.cycles}));
 }
 async function changeGoal(value){
  const next=Number(value);if(![30,60,90,120,150,180,240,300,360].includes(next))return;
  setGoal(next);setGoalSaving(true);setSyncError('');
  try{
   if(!supabase)throw new Error('Conexão indisponível.');
   const {error}=await supabase.auth.updateUser({data:{daily_study_goal_minutes:next}});
   if(error)throw error;
  }catch(error){setSyncError(error?.message||'Não foi possível sincronizar a meta.');}
  finally{setGoalSaving(false);}
 }

 const goalProgress=Math.min(100,Math.round(todayMinutes/goal*100));
 return <div className="pomodoro-float-root">
  {!open?<button className="pomodoro-launcher" onClick={()=>setOpen(true)} aria-label="Abrir Pomodoro"><Timer size={21}/><span>{timer.running?formatPomodoroTime(remainingMs):'Pomodoro'}</span><i className={timer.running?'is-running':''}/></button>:
  <section className="pomodoro-float" aria-label="Widget Pomodoro">
   <header className="pomodoro-float-head"><div><span className="pomodoro-kicker">BANESTES APROVA</span><b><Timer size={15}/> Pomodoro</b></div><button onClick={()=>setOpen(false)} aria-label="Minimizar Pomodoro"><X size={18}/></button></header>
   <div className="pomodoro-float-tabs">{Object.entries(LABELS).map(([key,label])=><button key={key} className={timer.phase===key?'selected':''} onClick={()=>changePhase(key)}>{label}</button>)}</div>
   <div className="pomodoro-float-clock"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" className="pomodoro-float-track"/><circle cx="50" cy="50" r="42" className="pomodoro-float-progress" strokeDasharray={circumference} strokeDashoffset={circumference*(1-progress)}/></svg><div><strong>{formatPomodoroTime(remainingMs)}</strong><small>{LABELS[timer.phase]}</small></div></div>
   <div className="pomodoro-float-controls">{timer.running?<button className="primary" onClick={pause}><Pause size={16}/> Pausar</button>:<button className="primary" onClick={start}><Play size={16}/> {remainingMs===POMODORO_DURATIONS[timer.phase]?'Iniciar':'Continuar'}</button>}<button className="secondary" onClick={reset} title="Reiniciar"><RotateCcw size={16}/></button><button className="secondary" onClick={skip} title="Pular etapa"><SkipForward size={16}/></button></div>
   {notice&&<p className="pomodoro-float-notice" role="status">{notice}</p>}
   <button className="pomodoro-details-toggle" onClick={()=>setDetails(value=>!value)}><Settings2 size={14}/> Meta diária e acompanhamento {details?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>
   {details&&<div className="pomodoro-float-details">
    <label htmlFor="pomodoro-subject"><BookOpen size={14}/> Matéria estudada</label>
    <select id="pomodoro-subject" value={subjectId} onChange={event=>setSubjectId(event.target.value)}><option value="">Estudo geral</option>{subjects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>
    <div className="pomodoro-goal-head"><label htmlFor="pomodoro-goal"><Target size={14}/> Meta diária de foco</label><span>{todayMinutes}/{goal} min</span></div>
    <select id="pomodoro-goal" value={goal} onChange={event=>changeGoal(event.target.value)} disabled={goalSaving}>{[30,60,90,120,150,180,240,300,360].map(value=><option key={value} value={value}>{value>=60?Math.floor(value/60)+'h'+(value%60?' '+value%60+'min':''):value+' minutos'} por dia</option>)}</select>
    <div className="pomodoro-goal-track"><i style={{width:goalProgress+'%'}}/></div>
    <div className="pomodoro-float-today"><span><b>{todayMinutes} min</b> foco hoje</span><span><b>{todayCount}</b> blocos concluídos</span></div>
    <div className="pomodoro-sync-state">{syncError?<><CloudOff size={13}/> {syncError}</>:<><Cloud size={13}/> Meta e blocos sincronizados na conta</>}</div>
    <div className="pomodoro-float-history">{historyItems.map(item=><div key={item.id}><CheckCircle2 size={13}/><span>{item.subject}</span><small>{new Date(item.date).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small></div>)}{!historyItems.length&&<small>Nenhum bloco concluído ainda.</small>}</div>
   </div>}
   <footer className="pomodoro-float-foot"><span>{timer.cycles} blocos de foco concluídos</span><span>25 / 5 / 15 min</span></footer>
  </section>}
 </div>;
}
