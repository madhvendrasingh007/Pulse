// FILE NAME : workouts.tsx
"use client";
import { useEffect, useState } from "react";
import type { CSSProperties, Dispatch, SetStateAction } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { ArrowRight, Check, ChevronDown, Dumbbell, Pencil, Plus, X, Trash2, Archive, RotateCcw, FileDown, Wrench, MoreVertical, ImageOff } from "lucide-react";

import { createLocalId, dayNames, weekKeys, localDay } from "@/lib/pulse/shared";
import type { WeeklyExercise, WorkoutHistoryEntry, WorkoutCompletionEntry, WorkoutWeekArchiveEntry } from "@/lib/pulse/shared";
import { Empty } from "@/components/ui/empty-state";

const MUSCLE_GROUPS=["General","Chest","Upper chest","Mid-back","Lats","Shoulders","Front delts","Side delts","Rear delts","Upper back","Traps","Arms","Biceps","Brachialis","Forearms","Triceps","Quads","Hamstrings","Glutes","Calves","Abs","Core","Lower back","Hip flexors","Cardio","Mobility","Full body","Push","Pull"];
const WORKOUT_TEMPLATE_SOURCE="pulse-empty-workouts-v5";
const WORKOUT_CUSTOM_SOURCE="pulse-user-workouts-v1";
type WorkoutAlternative={id:string;focus:string;name:string;sets:number;reps:string};
const ALTERNATIVES:WorkoutAlternative[]=[
  {id:"alt-chest-pushup",focus:"Chest",name:"Incline push-up",sets:3,reps:"8–15"},{id:"alt-chest-floor",focus:"Chest",name:"Dumbbell floor press",sets:3,reps:"8–12"},{id:"alt-chest-band",focus:"Chest",name:"Resistance-band chest press",sets:3,reps:"10–15"},
  {id:"alt-back-row",focus:"Back",name:"Resistance-band row",sets:3,reps:"10–15"},{id:"alt-back-dumbbell",focus:"Back",name:"Dumbbell row",sets:3,reps:"8–12"},{id:"alt-back-pullapart",focus:"Back",name:"Band pull-apart",sets:3,reps:"12–20"},
  {id:"alt-shoulder-press",focus:"Shoulders",name:"Seated dumbbell press",sets:3,reps:"8–12"},{id:"alt-shoulder-lateral",focus:"Shoulders",name:"Lateral raise",sets:3,reps:"12–15"},{id:"alt-shoulder-pike",focus:"Shoulders",name:"Pike push-up",sets:3,reps:"6–12"},
  {id:"alt-legs-squat",focus:"Legs",name:"Goblet squat",sets:3,reps:"8–12"},{id:"alt-legs-lunge",focus:"Legs",name:"Reverse lunge",sets:3,reps:"8–12 / side"},{id:"alt-legs-bridge",focus:"Legs",name:"Glute bridge",sets:3,reps:"12–20"},
  {id:"alt-core-deadbug",focus:"Core",name:"Dead bug",sets:3,reps:"8–12 / side"},{id:"alt-core-plank",focus:"Core",name:"Plank",sets:3,reps:"30–60 sec"},{id:"alt-cardio-walk",focus:"Cardio",name:"Brisk walk",sets:1,reps:"15–30 min"},
];
const emptyWeeklyPlan=():Record<string,WeeklyExercise[]>=>({mon:[],tue:[],wed:[],thu:[],fri:[],sat:[],sun:[]});
const wkHue=(s:string)=>[...s].reduce((a,c)=>a+c.charCodeAt(0)*7,0)%360;
const wkChip=(s:string)=>({"--c":`hsl(${wkHue(s)} 70% 62%)`}) as CSSProperties;
const wkIsImg=(u:string)=>/\.(gif|png|jpe?g|webp)(\?.*)?$/i.test(u);
const wkIsVideo=(u:string)=>/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(u);
const wkRows=(x:WeeklyExercise)=>Array.from({length:Math.max(x.sets,x.actualSets.length)},(_,i)=>x.actualSets[i]??{reps:"",weight:""} as {reps:string;weight:string;done?:boolean});
const mondayKey=(key:string)=>{const d=new Date(`${key}T12:00:00`);d.setDate(d.getDate()-((d.getDay()+6)%7));return localDay(d)};
const shiftDate=(key:string,days:number)=>{const d=new Date(`${key}T12:00:00`);d.setDate(d.getDate()+days);return localDay(d)};

const RING_R=42;
const RING_C=2*Math.PI*RING_R;

export function WeeklyWorkoutPlanner({addRequest,plans,plansReady,setPlans,history,setHistory,completions,weekHistory,setWeekHistory,onComplete,onProgress,date,setDate,readOnly=false}:{addRequest:number;plans:Record<string,WeeklyExercise[]>;plansReady:boolean;setPlans:Dispatch<SetStateAction<Record<string,WeeklyExercise[]>>>;history:WorkoutHistoryEntry[];setHistory:Dispatch<SetStateAction<WorkoutHistoryEntry[]>>;completions:WorkoutCompletionEntry[];weekHistory:WorkoutWeekArchiveEntry[];setWeekHistory:Dispatch<SetStateAction<WorkoutWeekArchiveEntry[]>>;onComplete:(exercise:WeeklyExercise,date:string)=>void;onProgress:(exercise:WeeklyExercise,date:string,completed?:boolean)=>void;date:string;setDate:(date:string)=>void;readOnly?:boolean}){
  const todayKey=weekKeys[new Date().getDay()];
  const workoutDays=["mon","tue","wed","thu","fri","sat","sun"] as const;
  const [day,setDay]=useState<string>(todayKey);
  const [dialog,setDialog]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [customMode,setCustomMode]=useState(false);
  const empty={name:"",sets:3,reps:"8–12",rest:"",notes:"",mediaUrl:"",focus:"Chest",secondary:""};
  const [draft,setDraft]=useState(empty);
  const [hiddenDemo,setHiddenDemo]=useState<Record<string,boolean>>({});
  const [zoom,setZoom]=useState<{url:string;name:string}|null>(null);
  const [menuId,setMenuId]=useState<string|null>(null);
  const [selectedWeek,setSelectedWeek]=useState("");
  const [focusReady,setFocusReady]=useState(false);
  const [focusByDate,setFocusByDate]=useState<Record<string,{bodyPart:string;expected:string[]}>>({});
  const [expectedDraft,setExpectedDraft]=useState("");
  const [alternatives,setAlternatives]=useState<WorkoutAlternative[]>(ALTERNATIVES);
  const [alternativesReady,setAlternativesReady]=useState(false);
  const [alternativeDraft,setAlternativeDraft]=useState({focus:"Chest",name:"",sets:"3",reps:"8–12"});
  const [editingAlternative,setEditingAlternative]=useState<string|null>(null);
  useEffect(()=>{const load=()=>{try{setFocusByDate(JSON.parse(localStorage.getItem("pulse-workout-focus")??"{}"))}catch{setFocusByDate({})}setFocusReady(true)};load();window.addEventListener("pulse-cloud-hydrated",load);return()=>window.removeEventListener("pulse-cloud-hydrated",load)},[]);
  useEffect(()=>{if(focusReady){localStorage.setItem("pulse-workout-focus",JSON.stringify(focusByDate));window.dispatchEvent(new Event("pulse-local-write"))}},[focusByDate,focusReady]);
  useEffect(()=>{const load=()=>{try{const stored=localStorage.getItem("pulse-workout-alternatives");setAlternatives(stored?JSON.parse(stored) as WorkoutAlternative[]:ALTERNATIVES)}catch{setAlternatives(ALTERNATIVES)}setAlternativesReady(true)};load();window.addEventListener("pulse-cloud-hydrated",load);return()=>window.removeEventListener("pulse-cloud-hydrated",load)},[]);
  useEffect(()=>{if(alternativesReady){localStorage.setItem("pulse-workout-alternatives",JSON.stringify(alternatives));window.dispatchEvent(new Event("pulse-local-write"))}},[alternatives,alternativesReady]);
  const focusForDate=focusByDate[date]??{bodyPart:"",expected:[]};
  const updateFocus=(patch:Partial<{bodyPart:string;expected:string[]}>)=>setFocusByDate(current=>({...current,[date]:{...(current[date]??{bodyPart:"",expected:[]}),...patch}}));
  const saveAlternative=()=>{const name=alternativeDraft.name.trim();if(readOnly||!name)return;const next:WorkoutAlternative={id:editingAlternative??createLocalId(),focus:alternativeDraft.focus.trim()||"General",name,sets:Math.max(1,Math.min(20,Number(alternativeDraft.sets)||1)),reps:alternativeDraft.reps.trim()||"8–12"};setAlternatives(all=>editingAlternative?all.map(item=>item.id===editingAlternative?next:item):[...all,next]);setAlternativeDraft({focus:"Chest",name:"",sets:"3",reps:"8–12"});setEditingAlternative(null)};
  const editAlternative=(item:WorkoutAlternative)=>{setEditingAlternative(item.id);setAlternativeDraft({focus:item.focus,name:item.name,sets:String(item.sets),reps:item.reps})};
  const plannedItems=plans[day]??[];
  const items=plannedItems.map(item=>{const log=completions.find(entry=>entry.workoutId===item.id&&entry.date===date);return log?{...item,sets:log.sets,reps:log.reps,rest:log.rest,actualSets:log.actualSets??item.actualSets,completedDates:log.completed?[...new Set([...(item.completedDates??[]),date])]:(item.completedDates??[]).filter(completedDate=>completedDate!==date)}:item});
  const dayIndex=weekKeys.indexOf(day as typeof weekKeys[number]);
  const today=localDay();
  const isToday=date===today&&day===weekKeys[new Date(`${date}T12:00:00`).getDay()];
  const selectedDate=date;
  useEffect(()=>{const dateKey=weekKeys[new Date(`${date}T12:00:00`).getDay()];if(day!==dateKey)setDay(dateKey)},[date]);
  useEffect(()=>{document.querySelector<HTMLElement>(".wk-tab.selected")?.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"})},[day]);
  useEffect(()=>{setMenuId(null)},[day,date]);
  useEffect(()=>{if(!menuId)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenuId(null)};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[menuId]);
  const selectWorkoutDay=(nextDay:string)=>{const currentIndex=new Date(`${date}T12:00:00`).getDay();const nextIndex=weekKeys.indexOf(nextDay as typeof weekKeys[number]);setDay(nextDay);setDate(shiftDate(date,nextIndex-currentIndex))};
  const openNew=()=>{if(readOnly)return;setEditing(null);setDraft(empty);setCustomMode(false);setDialog(true)};
  useEffect(()=>{if(addRequest>0&&!readOnly)openNew()},[addRequest,readOnly]);
  const openEdit=(item:WeeklyExercise)=>{if(readOnly)return;const focus=item.focus??"General";setEditing(item.id);setDraft({name:item.name,sets:item.sets,reps:item.reps,rest:item.rest??"",notes:item.notes??"",mediaUrl:item.mediaUrl,focus,secondary:item.secondaryMuscles??""});setCustomMode(!MUSCLE_GROUPS.includes(focus));setDialog(true)};
  const save=()=>{
    if(readOnly||!draft.name.trim())return;
    const old=items.find(x=>x.id===editing);
    const sets=Math.max(1,Math.min(20,Number(draft.sets)||1));
    const actualSets=[...(old?.actualSets??[])];
    while(actualSets.length<sets)actualSets.push({reps:"",weight:""});
    const entry:WeeklyExercise={id:editing??createLocalId(),name:draft.name.trim(),sets,reps:draft.reps.trim()||"8–12",rest:draft.rest.trim(),notes:draft.notes.trim(),mediaUrl:draft.mediaUrl.trim(),focus:draft.focus.trim()||"General",secondaryMuscles:draft.secondary.trim(),actualSets,completedDates:old?.completedDates??[]};
    localStorage.setItem("pulse-workout-template",WORKOUT_CUSTOM_SOURCE);
    setPlans(all=>({...all,[day]:editing?(all[day]??[]).map(x=>x.id===editing?entry:x):[...(all[day]??[]),entry]}));
    setDialog(false);
  };
  const patch=(id:string,fn:(x:WeeklyExercise)=>WeeklyExercise)=>{if(readOnly)return;setPlans(all=>({...all,[day]:(all[day]??[]).map(x=>x.id===id?fn(x):x)}))};
  const updateSet=(item:WeeklyExercise,i:number,change:Partial<{reps:string;weight:string;done:boolean}>)=>{if(readOnly)return;const list=wkRows(item);list[i]={...list[i],...change};const updated={...item,actualSets:list};patch(item.id,()=>updated);onProgress(updated,selectedDate)};
  const addSet=(item:WeeklyExercise)=>{if(readOnly)return;const list=wkRows(item);const last=list[list.length-1];const updated={...item,actualSets:[...list,{reps:last?.reps??"",weight:last?.weight??"",done:false}]};patch(item.id,()=>updated);onProgress(updated,selectedDate)};
  const removeSet=(item:WeeklyExercise,i:number)=>{if(readOnly)return;const updated={...item,actualSets:wkRows(item).filter((_,idx)=>idx!==i)};patch(item.id,()=>updated);onProgress(updated,selectedDate)};
  const remove=(id:string)=>{if(readOnly)return;setPlans(all=>({...all,[day]:(all[day]??[]).filter(x=>x.id!==id)}))};
  const toggleComplete=(item:WeeklyExercise)=>{if(readOnly)return;const wasDone=item.completedDates?.includes(selectedDate)??completions.some(entry=>entry.workoutId===item.id&&entry.date===selectedDate&&entry.completed);const actualSets=wkRows(item).map(set=>({...set,done:!wasDone}));const updated={...item,actualSets,completedDates:wasDone?item.completedDates?.filter(d=>d!==selectedDate):[...(item.completedDates??[]),selectedDate]};if(!wasDone)onComplete({...updated,actualSets},selectedDate);else onProgress({...updated,actualSets},selectedDate,false);patch(item.id,()=>updated)};

  const allRows=items.flatMap(wkRows);
  const setsDone=allRows.filter(s=>s.done).length;
  const volume=allRows.filter(s=>s.done).reduce((a,s)=>a+(Number(s.reps)||0)*(Number(s.weight)||0),0);
  const focusList=[...new Set(items.map(i=>i.focus??"General"))];
  const exercisesDone=items.filter(x=>x.completedDates?.includes(selectedDate)||completions.some(entry=>entry.workoutId===x.id&&entry.date===selectedDate&&entry.completed)).length;
  const pct=allRows.length?Math.round(setsDone/allRows.length*100):0;
  const hasPlan=Object.values(plans).some(dayItems=>dayItems.length>0);
  const saveSnapshot=(label?:string,snapshotDate=selectedDate,uniquePlanVersion=false,planOverride?:Record<string,WeeklyExercise[]>)=>{
    const plan=JSON.parse(JSON.stringify(planOverride??plans)) as Record<string,WeeklyExercise[]>;
    if(readOnly||!Object.values(plan).some(dayItems=>dayItems.length))return;
    const savedAt=new Date().toISOString();
    const suggested=`Workout plan · ${new Date(`${snapshotDate}T12:00:00`).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}`;
    const snapshotItems=plan[day]??[];
    const dayLogs:WorkoutCompletionEntry[]=snapshotItems.map(exercise=>{
      const previous=completions.find(entry=>entry.workoutId===exercise.id&&entry.date===snapshotDate);
      const completed=exercise.completedDates?.includes(snapshotDate)??previous?.completed??false;
      return{id:previous?.id??createLocalId(),workoutId:exercise.id,date:snapshotDate,name:exercise.name,focus:exercise.focus??"General",sets:exercise.sets,reps:exercise.reps,rest:exercise.rest,actualSets:exercise.actualSets.map(set=>({...set})),completed,recordedAt:savedAt};
    });
    const planEntry:WorkoutHistoryEntry={id:uniquePlanVersion?`workout-plan-archive-${savedAt}`:`workout-plan-${snapshotDate}`,savedAt,label:label?.trim()||suggested,plan};
    setHistory(all=>[planEntry,...all.filter(entry=>entry.id!==planEntry.id)]);
    const startDate=mondayKey(snapshotDate),endDate=shiftDate(startDate,6);
    setWeekHistory(all=>{
      const existing=all.find(entry=>entry.startDate===startDate);
      const weekLogs=[...(existing?.completions??completions.filter(entry=>entry.date>=startDate&&entry.date<=endDate)).filter(entry=>entry.date!==snapshotDate),...dayLogs];
      const archive:WorkoutWeekArchiveEntry={id:existing?.id??`week-${startDate}`,startDate,endDate,savedAt,plan,completions:weekLogs};
      return[archive,...all.filter(entry=>entry.startDate!==startDate)].sort((a,b)=>b.startDate.localeCompare(a.startDate));
    });
    for(const entry of dayLogs){const exercise=snapshotItems.find(item=>item.id===entry.workoutId);if(exercise)onProgress(exercise,snapshotDate,entry.completed)}
  };
  const addAlternative=(row:WorkoutAlternative)=>{if(readOnly)return;const entry:WeeklyExercise={id:createLocalId(),name:row.name,sets:row.sets,reps:row.reps,rest:"",notes:"Alternative exercise",mediaUrl:"",focus:row.focus,secondaryMuscles:"",actualSets:Array.from({length:row.sets},()=>({reps:"",weight:""})),completedDates:[]};const next={...plans,[day]:[...(plans[day]??[]),entry]};localStorage.setItem("pulse-workout-template",WORKOUT_CUSTOM_SOURCE);setPlans(next);saveSnapshot(`Alternative added · ${date}`,date,false,next)};
  const deleteAlternative=(id:string)=>{if(readOnly)return;setAlternatives(all=>all.filter(item=>item.id!==id));if(editingAlternative===id){setEditingAlternative(null);setAlternativeDraft({focus:"Chest",name:"",sets:"3",reps:"8–12"})}};
  useEffect(()=>{if(readOnly||!plansReady)return;const current=mondayKey(today);const active=localStorage.getItem("pulse-active-workout-week");if(!active){localStorage.setItem("pulse-active-workout-week",current);return}if(active>=current)return;const archiveEntries:WorkoutWeekArchiveEntry[]=[];for(let start=active;start<current;start=shiftDate(start,7)){const end=shiftDate(start,6);archiveEntries.push({id:`week-${start}`,startDate:start,endDate:end,savedAt:new Date().toISOString(),plan:JSON.parse(JSON.stringify(plans)) as Record<string,WeeklyExercise[]>,completions:completions.filter(entry=>entry.date>=start&&entry.date<=end)})}setWeekHistory(existing=>[...archiveEntries.filter(entry=>!existing.some(saved=>saved.startDate===entry.startDate)),...existing].sort((a,b)=>b.startDate.localeCompare(a.startDate)));setPlans(existing=>Object.fromEntries(Object.entries(existing).map(([key,items])=>[key,items.map(item=>({...item,actualSets:item.actualSets.map(set=>({reps:"",weight:"",done:false}))}))])));localStorage.setItem("pulse-active-workout-week",current);window.dispatchEvent(new Event("pulse-local-write"))},[plansReady,today,readOnly]);
  const resetPlan=()=>{if(!hasPlan){setPlans({});return;}if(!window.confirm("Save this workout plan to History, then reset the weekly plan?"))return;saveSnapshot("Weekly plan archived before reset · "+new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}));setPlans({});};
  const thisWeekStart=mondayKey(today);const thisWeekEnd=shiftDate(thisWeekStart,6);const chosenArchive=weekHistory.find(entry=>entry.id===selectedWeek);const reportStart=chosenArchive?.startDate??thisWeekStart;const reportEnd=chosenArchive?.endDate??thisWeekEnd;const reportPlan=chosenArchive?.plan??plans;const reportLogs=chosenArchive?.completions??completions.filter(entry=>entry.date>=reportStart&&entry.date<=reportEnd);
  const downloadWeekPdf=()=>{document.title=`Pulse-workout-${reportStart}`;window.print();window.setTimeout(()=>{document.title="PULSE"},1000)};

  return <div className="wk">
    {/* ===== Week picker + plan tools ===== */}
    <section className="wk-panel wk-week">
      <div className="wk-week-head">
        <div><h3>Weekly plan</h3><p>{hasPlan?"Your exercises are saved to your private store and sync across devices.":"Your plan is empty. Add an exercise to get started."}</p></div>
        <div className="wk-week-tools"><label className="wk-date-picker">Workout date<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><span className="wk-tag">{Object.values(plans).reduce((sum,list)=>sum+list.length,0)} saved {Object.values(plans).reduce((sum,list)=>sum+list.length,0)===1?"exercise":"exercises"}</span></div>
      </div>
      <div className="wk-tabs" role="tablist">{workoutDays.map(key=>{const i=weekKeys.indexOf(key);const list=plans[key]??[];const first=list[0]?.focus;return <button key={key} role="tab" aria-selected={day===key} aria-label={dayNames[i]} className={`wk-tab ${day===key?"selected":""} ${key===todayKey?"is-today":""}`} onClick={()=>selectWorkoutDay(key)}><span className="wk-tab-name">{dayNames[i].slice(0,3)}</span><b>{list.length||"0"}</b><span className="wk-tab-sub">{list.length?"exercises":"empty"}</span>{first?<i style={wkChip(first)}/>:<i className="empty"/>}</button>})}</div>

      <details className="wk-tools">
        <summary><Wrench size={15}/><span>Plan tools</span><small>{weekHistory.length} archived {weekHistory.length===1?"week":"weeks"}</small><ChevronDown className="wk-chevron" size={16}/></summary>
        <div className="wk-tools-body">
          <div className="wk-tools-row">
            <div className="wk-tools-copy"><b>Plan tools</b><small>Reset archives this week first. Use Save to snapshot above to keep today in History.</small></div>
            <div className="wk-tools-actions">
                            <button type="button" className="wk-btn is-danger" onClick={resetPlan}><RotateCcw size={14}/> Reset plan</button>
            </div>
          </div>
          <div className="wk-tools-row wk-history">
            <label>Past or current week<select value={selectedWeek} onChange={event=>setSelectedWeek(event.target.value)}><option value="">Current week · {thisWeekStart} to {thisWeekEnd}</option>{weekHistory.map(entry=><option value={entry.id} key={entry.id}>{entry.startDate} – {entry.endDate}</option>)}</select></label>
            <button type="button" className="wk-btn" onClick={downloadWeekPdf}><FileDown size={14}/> Download week PDF</button>
            <small>The print dialog opens. Choose “Save as PDF” to download a file.</small>
          </div>
        </div>
      </details>
    </section>

    {/* ===== Print report (unchanged) ===== */}
    <section className="wk-print-report" aria-hidden="true"><h1>PULSE · Workout week</h1><p>{reportStart} to {reportEnd}{chosenArchive?" · Archived":" · Current week"}</p>{hasPlan?null:<p>No saved exercises in this plan.</p>}{["mon","tue","wed","thu","fri","sat","sun"].map(key=>{const dayEntries=reportPlan[key]??[];if(!dayEntries.length)return null;const weekday=weekKeys.indexOf(key as typeof weekKeys[number]);return <section key={key}><h2>{dayNames[weekday]}</h2>{dayEntries.map(item=>{const logs=reportLogs.filter(entry=>entry.workoutId===item.id&&entry.date>=reportStart&&entry.date<=reportEnd);return <article key={item.id}><b>{item.name}</b><span>{item.focus??"General"} · {item.sets>0?`${item.sets} sets × `:""}{item.reps}{item.rest?` · Rest ${item.rest}`:""}</span>{item.notes&&<small>{item.notes}</small>}{logs.length?logs.map(log=><div key={log.id}>{log.date} · {log.completed?"Completed":"In progress"} · {(log.actualSets??[]).map((set,i)=>`Set ${i+1}: ${set.reps||"—"} reps × ${set.weight||"—"} kg${set.done?" ✓":""}`).join("; ")}</div>):<small>Not logged this week</small>}</article>})}</section>})}</section>

    <section className="wk-panel wk-focus-plan" aria-labelledby="wk-focus-title">
      <div className="wk-focus-head"><div><span className="wk-focus-kicker">TODAY’S TRAINING TARGET</span><h3 id="wk-focus-title">What are you training?</h3><p>Set your body focus and list the exercises you expect to complete.</p></div><label className="wk-focus-field"><span>Today&apos;s Plan</span><input value={focusForDate.bodyPart} onChange={event=>updateFocus({bodyPart:event.target.value})} placeholder="e.g. Back and biceps" disabled={readOnly}/></label></div>
      <div className="wk-expected-wrap">
        <div className="wk-section-label"><b>Expected exercises</b><small>{focusForDate.expected.length} planned</small></div>
        <div className="wk-expected-table" role="table" aria-label="Expected exercises">
          <div className="wk-expected-row wk-expected-head" role="row"><span role="columnheader">#</span><span role="columnheader">Exercise to complete</span><span role="columnheader">Status</span><span role="columnheader">Action</span></div>
          {focusForDate.expected.map((name,index)=><div className="wk-expected-row" role="row" key={`${index}-${name}`}>
            <span role="cell">{String(index+1).padStart(2,"0")}</span><span role="cell" className="wk-expected-name">{name}</span><span role="cell"><span className="wk-expect-tag">Planned</span></span>
            <span role="cell">{!readOnly&&<button type="button" className="wk-expected-remove" aria-label={`Remove ${name} from expected exercises`} onClick={()=>updateFocus({expected:focusForDate.expected.filter((_,i)=>i!==index)})}><X size={15}/></button>}</span>
          </div>)}
          {focusForDate.expected.length===0&&<p className="wk-expected-empty">Add the movements you want to get through today.</p>}
        </div>
        {!readOnly&&<form className="wk-expected-add" onSubmit={event=>{event.preventDefault();const name=expectedDraft.trim();if(name){updateFocus({expected:[...focusForDate.expected,name]});setExpectedDraft("")}}}>
          <input value={expectedDraft} onChange={event=>setExpectedDraft(event.target.value)} placeholder="Add an expected exercise…" aria-label="Expected exercise name"/>
          <button type="submit" className="wk-btn" disabled={!expectedDraft.trim()}><Plus size={15}/> Add to list</button>
        </form>}
      </div>
    </section>

    {/* ===== Selected day ===== */}
    <section className="wk-panel wk-day">
      <div className="wk-hero">
        <div className="wk-ring" role="img" aria-label={`${pct}% of sets done`}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="wk-ring-track" cx="50" cy="50" r={RING_R}/><circle className="wk-ring-fill" cx="50" cy="50" r={RING_R} strokeDasharray={RING_C} strokeDashoffset={RING_C*(1-pct/100)}/></svg>
          <span className="wk-ring-label"><b>{pct}</b><small>%</small></span>
        </div>
        <div className="wk-day-title">
          <div className="wk-day-line">{isToday&&<span className="wk-today">Today</span>}</div>
          <h2>{dayNames[dayIndex]}</h2>
          <div className="wk-tags">{focusList.length?focusList.map(f=><span className="wk-chip" style={wkChip(f)} key={f}>{f}</span>):<span className="wk-chip muted">No muscle focus yet</span>}</div>
        </div>
        <div className="wk-day-actions"><button className="wk-btn is-primary" onClick={openNew}><Plus size={16}/> Add exercise</button></div>
      </div>

      {items.length>0&&<div className="wk-stats"><div><small>Exercises</small><b>{items.length}</b></div><div><small>Sets done</small><b>{setsDone}<span>/{allRows.length}</span></b></div><div><small>Volume</small><b>{Math.round(volume).toLocaleString()}<span> kg</span></b></div><div><small>Completed · {selectedDate}</small><b>{exercisesDone}<span>/{items.length}</span></b></div></div>}

      {items.length===0?<Empty message={`No saved exercises for ${dayNames[dayIndex]}. Add one if you want to build a new plan.`} icon={Dumbbell}/>:<div className="wk-list" key={day}>{items.map((item,index)=>{
        const rows=wkRows(item);const done=rows.filter(s=>s.done).length;const focus=item.focus??"General";const isDone=item.completedDates?.includes(selectedDate)||completions.some(entry=>entry.workoutId===item.id&&entry.date===selectedDate&&entry.completed);const hasImg=wkIsImg(item.mediaUrl);const demoHidden=hiddenDemo[item.id]??true;const demoOpen=!!item.mediaUrl&&!demoHidden;const hasExtra=rows.length>item.sets;const menuOpen=menuId===item.id;
        const cardStyle={"--i":index} as CSSProperties;
        return <article className={`wk-card ${isDone?"is-done":""} ${demoOpen?"demo-open":""} ${menuOpen?"menu-open":""}`} style={cardStyle} key={item.id}>
          <header className="wk-card-head">
            <span className="wk-num">{isDone?<Check size={16} strokeWidth={3}/>:index+1}</span>
            <div className="wk-title">
              <h4>{item.name}</h4>
              <div className="wk-meta"><span className="wk-chip" style={wkChip(focus)}>{focus}</span><span className="wk-target">{item.sets>0?<><b>{item.sets}</b> × </>:null}<b>{item.reps}</b>{item.sets===0?"":" reps"}{item.rest&&item.rest!=="—"&&<> · rest <b>{item.rest}</b></>}</span></div>
              {item.secondaryMuscles&&<small className="wk-secondary">Also works: {item.secondaryMuscles}</small>}
              {item.notes&&<small className="wk-exercise-note">{item.notes}</small>}
            </div>
            {!readOnly&&<div className="wk-menu-wrap">
              <button type="button" className="wk-icon" aria-label={`More actions for ${item.name}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={()=>setMenuId(menuOpen?null:item.id)}><MoreVertical size={18}/></button>
              {menuOpen&&<>
                <button type="button" className="wk-menu-scrim" aria-label="Close menu" tabIndex={-1} onClick={()=>setMenuId(null)}/>
                <div className="wk-menu" role="menu">
                  <button type="button" role="menuitem" onClick={()=>{setMenuId(null);openEdit(item)}}><Pencil size={15}/> Edit exercise</button>
                  {item.mediaUrl&&<button type="button" role="menuitem" onClick={()=>{setMenuId(null);patch(item.id,current=>({...current,mediaUrl:""}))}}><ImageOff size={15}/> Remove demo</button>}
                  <button type="button" role="menuitem" className="danger" onClick={()=>{setMenuId(null);remove(item.id)}}><Trash2 size={15}/> Remove exercise</button>
                </div>
              </>}
            </div>}
          </header>

          <div className="wk-progress">
            {rows.length>0&&<><div className="wk-bar"><i style={{transform:`scaleX(${Math.min(1,done/Math.max(1,rows.length))})`}}/></div><small>{done}/{rows.length} sets</small></>}
            {item.mediaUrl&&<button type="button" className={`wk-demo-toggle ${demoOpen?"is-open":""}`} aria-expanded={demoOpen} aria-controls={`wk-demo-${item.id}`} onClick={()=>setHiddenDemo(s=>({...s,[item.id]:!demoHidden}))}>{demoOpen?"Hide demo":"Demo"} <ChevronDown size={14}/></button>}
          </div>

          {demoOpen&&<div className="wk-demo-block" id={`wk-demo-${item.id}`}>{hasImg?<button type="button" className="wk-demo" onClick={()=>setZoom({url:item.mediaUrl,name:item.name})} aria-label={`Enlarge ${item.name} demo`}><img src={item.mediaUrl} alt={`${item.name} demo`} loading="eager" decoding="async"/><span>Tap to enlarge</span></button>:wkIsVideo(item.mediaUrl)?<video className="wk-video" src={item.mediaUrl} controls playsInline preload="metadata" aria-label={`${item.name} exercise demo`}/>:<a href={item.mediaUrl} target="_blank" rel="noreferrer" className="wk-guide-link"><ArrowRight size={15}/> Open exercise guide</a>}</div>}

          <div className={`wk-sets ${hasExtra?"has-extra":""}`}>
            <div className="wk-set-head"><span>Set</span><span>Reps</span><span>Kg</span><span>Done</span></div>
            {rows.map((s,i)=>{const extra=i>=item.sets;return <div className={`wk-set ${s.done?"is-done":""} ${extra?"is-extra":""}`} key={i}>
              <span className="wk-set-n" title={extra?"Extra set":undefined}>{i+1}</span>
              <input aria-label={`${item.name} set ${i+1} reps`} inputMode="numeric" type="number" min="0" placeholder={item.reps} value={s.reps} onChange={e=>updateSet(item,i,{reps:e.target.value})}/>
              <input aria-label={`${item.name} set ${i+1} weight`} inputMode="decimal" type="number" min="0" step="0.5" placeholder="0" value={s.weight} onChange={e=>updateSet(item,i,{weight:e.target.value})}/>
              <div className="wk-set-end"><button type="button" aria-pressed={!!s.done} aria-label={`Mark set ${i+1} done`} className={`wk-check ${s.done?"is-checked":""}`} onClick={()=>updateSet(item,i,{done:!s.done})}><Check size={14} strokeWidth={3}/></button></div>
              {extra&&<button type="button" className="wk-icon danger sm" aria-label={`Remove set ${i+1}`} onClick={()=>removeSet(item,i)}><X size={14}/></button>}
            </div>})}
          </div>

          {!readOnly&&<footer className="wk-card-foot"><button type="button" className="wk-btn" onClick={()=>addSet(item)}><Plus size={14}/> Add set</button><button type="button" className={`wk-btn workout-completion ${isDone?"is-complete":""}`} onClick={()=>toggleComplete(item)}>{isDone?<><Check size={14}/> Done · undo</>:"Mark complete"}</button></footer>}
        </article>})}</div>}

    </section>

    <section className="wk-panel wk-alternatives" aria-labelledby="wk-alternatives-title">
      <div className="wk-alternatives-head"><div><span className="wk-focus-kicker">FLEXIBLE OPTIONS</span><h3 id="wk-alternatives-title">Alternative exercises</h3><p>Manage your options, then tap + to add one to today’s plan and History.</p></div><span className="wk-alt-count">{alternatives.length} options</span></div>
      {!readOnly&&<form className="wk-alt-editor" onSubmit={event=>{event.preventDefault();saveAlternative()}}>
        <label>Focus<input value={alternativeDraft.focus} onChange={event=>setAlternativeDraft({...alternativeDraft,focus:event.target.value})} placeholder="Chest"/></label>
        <label>Exercise<input value={alternativeDraft.name} onChange={event=>setAlternativeDraft({...alternativeDraft,name:event.target.value})} placeholder="Exercise name"/></label>
        <label>Sets<input type="number" min="1" max="20" value={alternativeDraft.sets} onChange={event=>setAlternativeDraft({...alternativeDraft,sets:event.target.value})}/></label>
        <label>Reps / time<input value={alternativeDraft.reps} onChange={event=>setAlternativeDraft({...alternativeDraft,reps:event.target.value})} placeholder="8–12"/></label>
        <button type="submit" className="wk-btn is-primary" disabled={!alternativeDraft.name.trim()}>{editingAlternative?<Check size={15}/>:<Plus size={15}/>} {editingAlternative?"Save option":"Add option"}</button>
        {editingAlternative&&<button type="button" className="wk-btn" onClick={()=>{setEditingAlternative(null);setAlternativeDraft({focus:"Chest",name:"",sets:"3",reps:"8–12"})}}>Cancel</button>}
      </form>}
      <div className="wk-alternative-table" role="table" aria-label="Alternative exercises">
        <div className="wk-alternative-row wk-alternative-labels" role="row"><span role="columnheader">Focus</span><span role="columnheader">Exercise</span><span role="columnheader">Target</span><span role="columnheader">Actions</span></div>
        {alternatives.map(row=><div className="wk-alternative-row" role="row" key={row.id}>
          <span role="cell"><span className="wk-chip" style={wkChip(row.focus)}>{row.focus}</span></span><b role="cell">{row.name}</b><span role="cell" className="wk-alt-target">{row.sets} × {row.reps}</span>
          <span role="cell" className="wk-alt-actions"><button type="button" className="wk-alt-add" aria-label={`Add ${row.name} to today's plan and save History`} disabled={readOnly} onClick={()=>addAlternative(row)}><Plus size={17}/></button>{!readOnly&&<><button type="button" className="wk-alt-action" aria-label={`Edit ${row.name}`} onClick={()=>editAlternative(row)}><Pencil size={15}/></button><button type="button" className="wk-alt-action danger" aria-label={`Remove ${row.name}`} onClick={()=>deleteAlternative(row.id)}><Trash2 size={15}/></button></>}</span>
        </div>)}
        {alternatives.length===0&&<p className="wk-expected-empty">No alternatives yet. Add one above to build your list.</p>}
      </div>
    </section>
    <p className="wk-note">Planned sets are a target — add as many extra sets as you actually do. Everything saves in this browser and syncs to your private store.</p>

    <AnimatePresence>{zoom&&<><motion.button className="scrim" aria-label="Close preview" onClick={()=>setZoom(null)} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}/><motion.div className="wk-lightbox" initial={{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:.98}}><div className="wk-lightbox-bar"><b>{zoom.name}</b><button className="icon-btn" aria-label="Close" onClick={()=>setZoom(null)}><X size={18}/></button></div><img src={zoom.url} alt={`${zoom.name} demo`}/></motion.div></>}</AnimatePresence>

    <AnimatePresence>{dialog&&<><motion.button className="scrim" aria-label="Close workout editor" onClick={()=>setDialog(false)} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}/><motion.section className="food-dialog wk-dialog" role="dialog" aria-modal="true" aria-labelledby="weekly-exercise-title" initial={{opacity:0,scale:.97,y:8}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:.98}}>
      <div className="dialog-head"><div><span className="eyebrow">{dayNames[dayIndex].toUpperCase()} · WEEKLY TEMPLATE</span><h2 id="weekly-exercise-title">{editing?"Edit exercise":"Add an exercise"}</h2><p>You can always do extra sets while logging.</p></div><button className="icon-btn" aria-label="Close" onClick={()=>setDialog(false)}><X size={18}/></button></div>
      <label className="field-label">Exercise name<input autoFocus value={draft.name} placeholder="e.g. Dumbbell chest press" onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
      <label className="field-label">Secondary muscles <span className="optional-label">optional</span><input value={draft.secondary} placeholder="e.g. Front delts, triceps" onChange={e=>setDraft({...draft,secondary:e.target.value})}/></label>
      <div className="field-label">Muscle group<div className="wk-chip-picker" role="radiogroup" aria-label="Muscle group">{MUSCLE_GROUPS.map(g=><button type="button" role="radio" aria-checked={!customMode&&draft.focus===g} key={g} style={wkChip(g)} className={`wk-chip pick ${!customMode&&draft.focus===g?"selected":""}`} onClick={()=>{setCustomMode(false);setDraft({...draft,focus:g})}}>{g}</button>)}<button type="button" role="radio" aria-checked={customMode} className={`wk-chip pick custom ${customMode?"selected":""}`} onClick={()=>{setCustomMode(true);if(MUSCLE_GROUPS.includes(draft.focus))setDraft({...draft,focus:""})}}>Custom…</button></div>{customMode&&<input className="wk-custom-input" value={draft.focus} placeholder="e.g. Shoulder + Chest" onChange={e=>setDraft({...draft,focus:e.target.value})}/>}</div>
      <div className="nutrition-inputs wk-target-inputs"><label className="field-label">Planned sets<input type="number" min="1" max="20" value={draft.sets} onChange={e=>setDraft({...draft,sets:Math.max(1,Number(e.target.value))})}/></label><label className="field-label">Target reps / time<input value={draft.reps} onChange={e=>setDraft({...draft,reps:e.target.value})}/></label><label className="field-label">Rest between sets<input value={draft.rest} placeholder="e.g. 90 sec" onChange={e=>setDraft({...draft,rest:e.target.value})}/></label></div><label className="field-label">Exercise notes <span className="optional-label">optional</span><textarea rows={2} value={draft.notes} placeholder="Warm-up, interval structure, or cue" onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
      <label className="field-label">Demo GIF / image / video URL <span className="optional-label">optional</span><input type="url" value={draft.mediaUrl} placeholder="https://…" onChange={e=>setDraft({...draft,mediaUrl:e.target.value})}/></label>
      {wkIsImg(draft.mediaUrl)&&<div className="wk-demo static"><img src={draft.mediaUrl} alt="Demo preview"/></div>}
      <div className="dialog-actions"><button className="secondary-btn" onClick={()=>setDialog(false)}>Cancel</button><button className="primary-btn" disabled={!draft.name.trim()} onClick={save}>Save exercise <ArrowRight size={15}/></button></div>
    </motion.section></>}</AnimatePresence>
  </div>;
}
