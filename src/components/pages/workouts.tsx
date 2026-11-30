// FILE NAME : workouts.tsx
"use client";
import { useEffect, useState } from "react";
import type { CSSProperties, Dispatch, SetStateAction } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { ArrowRight, Check, ChevronDown, Dumbbell, ImagePlus, Pencil, Plus, X, Trash2, Archive, RotateCcw, FileDown, Wrench } from "lucide-react";

import { createLocalId, dayNames, weekKeys, localDay } from "@/lib/pulse/shared";
import type { WeeklyExercise, WorkoutHistoryEntry, WorkoutCompletionEntry, WorkoutWeekArchiveEntry } from "@/lib/pulse/shared";
import { Empty } from "@/components/ui/empty-state";

const MUSCLE_GROUPS=["General","Chest","Upper chest","Mid-back","Lats","Shoulders","Front delts","Side delts","Rear delts","Upper back","Traps","Arms","Biceps","Brachialis","Forearms","Triceps","Quads","Hamstrings","Glutes","Calves","Abs","Core","Lower back","Hip flexors","Cardio","Mobility","Full body","Push","Pull"];
type PlannedMove={session:string;name:string;sets:number;reps:string;rest:string;focus:string;secondary:string;notes?:string};
const WORKOUT_SESSIONS:Record<string,string>={mon:"Upper A · Chest emphasis",tue:"Lower A · Quad emphasis",wed:"Cardio + Mobility",thu:"Upper B · Back/shoulder emphasis",fri:"Lower B · Posterior chain + core",sat:"Cardio + Conditioning",sun:"Recovery / Easy walking"};
const WORKOUT_TEMPLATE_SOURCE="fat-loss-80kg-12-week-v2";
const MAPPED_EXERCISES:Record<string,PlannedMove[]>={
  mon:[
    {session:"Upper A",name:"Flat dumbbell bench press",sets:3,reps:"8–10",rest:"120 sec",focus:"Chest",secondary:"Triceps, front delts"},
    {session:"Upper A",name:"Incline machine chest press",sets:3,reps:"10–12",rest:"90 sec",focus:"Upper chest",secondary:"Triceps, front delts"},
    {session:"Upper A",name:"Lat pulldown",sets:3,reps:"8–12",rest:"90 sec",focus:"Lats",secondary:"Biceps, upper back"},
    {session:"Upper A",name:"Seated cable row",sets:3,reps:"10–12",rest:"90 sec",focus:"Mid-back",secondary:"Lats, biceps"},
    {session:"Upper A",name:"Dumbbell lateral raise",sets:3,reps:"12–15",rest:"60 sec",focus:"Side delts",secondary:""},
    {session:"Upper A",name:"Rope tricep pushdown",sets:2,reps:"10–15",rest:"60 sec",focus:"Triceps",secondary:""},
    {session:"Upper A",name:"Dumbbell bicep curl",sets:2,reps:"10–12",rest:"60 sec",focus:"Biceps",secondary:"Forearms"},
  ],
  tue:[
    {session:"Lower A",name:"Barbell squat",sets:3,reps:"6–10",rest:"120 sec",focus:"Quads",secondary:"Glutes, core"},
    {session:"Lower A",name:"Leg press",sets:3,reps:"10–12",rest:"90 sec",focus:"Quads",secondary:"Glutes"},
    {session:"Lower A",name:"Romanian deadlift",sets:3,reps:"8–10",rest:"120 sec",focus:"Hamstrings",secondary:"Glutes, lower back"},
    {session:"Lower A",name:"Seated leg curl",sets:3,reps:"10–12",rest:"75 sec",focus:"Hamstrings",secondary:"Calves"},
    {session:"Lower A",name:"Leg extension",sets:2,reps:"12–15",rest:"60 sec",focus:"Quads",secondary:""},
    {session:"Lower A",name:"Standing calf raise",sets:3,reps:"12–15",rest:"60 sec",focus:"Calves",secondary:""},
    {session:"Lower A",name:"Plank",sets:3,reps:"30–45 sec",rest:"45 sec",focus:"Core",secondary:""},
  ],
  wed:[
    {session:"Cardio + Mobility",name:"Incline treadmill walk",sets:0,reps:"20–35 min (by week)",rest:"—",focus:"Cardio",secondary:"Glutes, hamstrings, calves",notes:"Moderate, conversational pace. Follow the 12-week incline progression in the Program guide."},
    {session:"Cardio + Mobility",name:"Easy cycling (optional)",sets:0,reps:"Up to 10 min",rest:"—",focus:"Cardio",secondary:"Quads, glutes",notes:"Easy recovery pace; optional."},
    {session:"Cardio + Mobility",name:"Mobility",sets:0,reps:"10 min",rest:"—",focus:"Mobility",secondary:"Hips, ankles, thoracic spine, shoulders",notes:"Move comfortably through the hips, ankles, thoracic spine and shoulders."},
  ],
  thu:[
    {session:"Upper B",name:"Assisted pull-ups",sets:3,reps:"8–10",rest:"90 sec",focus:"Lats",secondary:"Biceps, upper back"},
    {session:"Upper B",name:"Chest-supported row",sets:3,reps:"8–12",rest:"90 sec",focus:"Mid-back",secondary:"Lats, rear delts, biceps"},
    {session:"Upper B",name:"Machine shoulder press",sets:3,reps:"8–12",rest:"90 sec",focus:"Shoulders",secondary:"Triceps"},
    {session:"Upper B",name:"Reverse pec deck",sets:3,reps:"12–15",rest:"60 sec",focus:"Rear delts",secondary:"Upper back"},
    {session:"Upper B",name:"Cable lateral raise",sets:2,reps:"12–15",rest:"60 sec",focus:"Side delts",secondary:""},
    {session:"Upper B",name:"Hammer curl",sets:3,reps:"10–12",rest:"60 sec",focus:"Brachialis",secondary:"Forearms, biceps"},
    {session:"Upper B",name:"Overhead cable tricep extension",sets:2,reps:"10–15",rest:"60 sec",focus:"Triceps",secondary:""},
  ],
  fri:[
    {session:"Lower B",name:"Hack squat",sets:3,reps:"8–12",rest:"120 sec",focus:"Quads",secondary:"Glutes"},
    {session:"Lower B",name:"Hip thrust",sets:3,reps:"8–12",rest:"90 sec",focus:"Glutes",secondary:"Hamstrings"},
    {session:"Lower B",name:"Lying leg curl",sets:3,reps:"10–15",rest:"75 sec",focus:"Hamstrings",secondary:"Calves"},
    {session:"Lower B",name:"Walking lunges",sets:2,reps:"10 each leg",rest:"90 sec",focus:"Quads",secondary:"Glutes"},
    {session:"Lower B",name:"Seated calf raise",sets:3,reps:"12–15",rest:"60 sec",focus:"Calves",secondary:""},
    {session:"Lower B",name:"Cable crunch",sets:3,reps:"12–15",rest:"60 sec",focus:"Abs",secondary:""},
    {session:"Lower B",name:"Hanging knee raise",sets:2,reps:"10–15",rest:"60 sec",focus:"Core",secondary:""},
  ],
  sat:[
    {session:"Cardio + Conditioning",name:"Incline treadmill",sets:0,reps:"25–30 min",rest:"—",focus:"Cardio",secondary:"Glutes, hamstrings, calves",notes:"Steady, moderate pace. Follow the 12-week incline progression in the Program guide."},
    {session:"Cardio + Conditioning",name:"Stationary cycling",sets:0,reps:"15–20 min",rest:"—",focus:"Cardio",secondary:"Quads, glutes, calves",notes:"Moderate resistance; elliptical may be used as a low-impact alternative."},
    {session:"Cardio + Conditioning",name:"Cool-down walk",sets:0,reps:"5 min",rest:"—",focus:"Cardio",secondary:"Legs",notes:"Easy pace."},
  ],
};
const TREADMILL_PROGRESSION=[{period:"Weeks 1–2",incline:"5–7%",speed:"3.5–4.2 km/h",duration:"20 min"},{period:"Weeks 3–4",incline:"7–9%",speed:"3.8–4.5 km/h",duration:"25 min"},{period:"Weeks 5–8",incline:"8–10%",speed:"3.8–4.5 km/h",duration:"30 min"},{period:"Weeks 9–12",incline:"8–12%",speed:"4.0–4.8 km/h",duration:"30–35 min"}];
const MUSCLE_VOLUME=Object.entries(MAPPED_EXERCISES).flatMap(([day,moves])=>moves.filter(move=>move.sets>0).map(move=>({day,move}))).reduce<Record<string,{muscle:string;sets:number;days:string[]}>>((all,{day,move})=>{const row=all[move.focus]??(all[move.focus]={muscle:move.focus,sets:0,days:[]});row.sets+=move.sets;if(!row.days.includes(day))row.days.push(day);return all;},{});
const TRAINING_RULES=["Warm up with 5–10 minutes of easy cardio and 1–2 lighter ramp-up sets before the first major lift.","Finish most working sets with about 1–3 good repetitions still possible (reps in reserve).","When every set reaches the top of its rep range with sound technique, increase the load slightly.","Use listed rest periods as a guide; rest longer when needed to maintain performance.","If performance, sleep or motivation deteriorates, reduce training volume and consider a lighter week.","Stop any exercise that causes sharp or unusual pain; choose a comfortable alternative or seek professional advice.","Build toward 8,000–10,000 daily steps, increasing gradually from your current average."];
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
  const [selectedWeek,setSelectedWeek]=useState("");
  const plannedItems=plans[day]??[];
  const items=plannedItems.map(item=>{const log=completions.find(entry=>entry.workoutId===item.id&&entry.date===date);return log?{...item,sets:log.sets,reps:log.reps,rest:log.rest,actualSets:log.actualSets??item.actualSets,completedDates:log.completed?[...new Set([...(item.completedDates??[]),date])]:(item.completedDates??[]).filter(completedDate=>completedDate!==date)}:item});
  const dayIndex=weekKeys.indexOf(day as typeof weekKeys[number]);
  const today=localDay();
  const isToday=date===today&&day===weekKeys[new Date(`${date}T12:00:00`).getDay()];
  const selectedDate=date;
  useEffect(()=>{const dateKey=weekKeys[new Date(`${date}T12:00:00`).getDay()];if(day!==dateKey)setDay(dateKey)},[date]);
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
    setPlans(all=>({...all,[day]:editing?(all[day]??[]).map(x=>x.id===editing?entry:x):[...(all[day]??[]),entry]}));
    setDialog(false);
  };
  const patch=(id:string,fn:(x:WeeklyExercise)=>WeeklyExercise)=>{if(readOnly)return;setPlans(all=>({...all,[day]:(all[day]??[]).map(x=>x.id===id?fn(x):x)}))};
  const updateSet=(item:WeeklyExercise,i:number,change:Partial<{reps:string;weight:string;done:boolean}>)=>{if(readOnly)return;const list=wkRows(item);list[i]={...list[i],...change};const updated={...item,actualSets:list};patch(item.id,()=>updated);onProgress(updated,selectedDate)};
  const addSet=(item:WeeklyExercise)=>{if(readOnly)return;const list=wkRows(item);const last=list[list.length-1];const updated={...item,actualSets:[...list,{reps:last?.reps??"",weight:last?.weight??"",done:false}]};patch(item.id,()=>updated);onProgress(updated,selectedDate)};
  const removeSet=(item:WeeklyExercise,i:number)=>{if(readOnly)return;const updated={...item,actualSets:wkRows(item).filter((_,idx)=>idx!==i)};patch(item.id,()=>updated);onProgress(updated,selectedDate)};
  const remove=(id:string)=>{if(readOnly)return;setPlans(all=>({...all,[day]:(all[day]??[]).filter(x=>x.id!==id)}))};
  const mappedForDay=MAPPED_EXERCISES[day]??[];
  const missingMapped=mappedForDay.filter(suggestion=>!items.some(item=>item.name.trim().toLowerCase()===suggestion.name.toLowerCase()));
  const addMappedDay=()=>{if(readOnly||!missingMapped.length)return;const mapped:WeeklyExercise[]=missingMapped.map(suggestion=>({id:createLocalId(),name:suggestion.name,sets:suggestion.sets,reps:suggestion.reps,rest:suggestion.rest,notes:suggestion.notes,mediaUrl:"",focus:suggestion.focus,secondaryMuscles:suggestion.secondary,actualSets:Array.from({length:suggestion.sets},()=>({reps:"",weight:""})),completedDates:[]}));setPlans(all=>({...all,[day]:[...(all[day]??[]),...mapped]}))};
  const toggleComplete=(item:WeeklyExercise)=>{if(readOnly)return;const wasDone=item.completedDates?.includes(selectedDate)??completions.some(entry=>entry.workoutId===item.id&&entry.date===selectedDate&&entry.completed);const actualSets=wkRows(item).map(set=>({...set,done:!wasDone}));const updated={...item,actualSets,completedDates:wasDone?item.completedDates?.filter(d=>d!==selectedDate):[...(item.completedDates??[]),selectedDate]};if(!wasDone)onComplete({...updated,actualSets},selectedDate);else onProgress({...updated,actualSets},selectedDate,false);patch(item.id,()=>updated)};

  const allRows=items.flatMap(wkRows);
  const setsDone=allRows.filter(s=>s.done).length;
  const volume=allRows.filter(s=>s.done).reduce((a,s)=>a+(Number(s.reps)||0)*(Number(s.weight)||0),0);
  const focusList=[...new Set(items.map(i=>i.focus??"General"))];
  const exercisesDone=items.filter(x=>x.completedDates?.includes(selectedDate)||completions.some(entry=>entry.workoutId===x.id&&entry.date===selectedDate&&entry.completed)).length;
  const pct=allRows.length?Math.round(setsDone/allRows.length*100):0;
  const hasPlan=Object.values(plans).some(dayItems=>dayItems.length>0);
  const buildProgramPlan=(previousPlans:Record<string,WeeklyExercise[]>=plans)=>{
    const previousExercises=Object.values(previousPlans).flat();
    return Object.fromEntries(Object.entries(MAPPED_EXERCISES).map(([key,moves])=>[key,moves.map(move=>{
      const previous=previousExercises.find(item=>item.name.trim().toLocaleLowerCase()===move.name.trim().toLocaleLowerCase());
      return{id:previous?.id??`pdf-${key}-${move.name.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}`,name:move.name,sets:move.sets,reps:move.reps,rest:move.rest,notes:move.notes,mediaUrl:previous?.mediaUrl??"",focus:move.focus,secondaryMuscles:move.secondary,actualSets:previous?.actualSets?.map(set=>({...set}))??Array.from({length:move.sets},()=>({reps:"",weight:""})),completedDates:previous?.completedDates??[]};
    })])) as Record<string,WeeklyExercise[]>;
  };
  const saveSnapshot=(label?:string,snapshotDate=selectedDate,uniquePlanVersion=false)=>{
    if(readOnly||!hasPlan)return;
    const savedAt=new Date().toISOString();
    const suggested=`Workout plan · ${new Date(`${snapshotDate}T12:00:00`).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}`;
    const plan=JSON.parse(JSON.stringify(plans)) as Record<string,WeeklyExercise[]>;
    const dayLogs:WorkoutCompletionEntry[]=items.map(exercise=>{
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
    for(const entry of dayLogs){const exercise=items.find(item=>item.id===entry.workoutId);if(exercise)onProgress(exercise,snapshotDate,entry.completed)}
  };
  useEffect(()=>{if(readOnly||!plansReady)return;if(localStorage.getItem("pulse-workout-template")===WORKOUT_TEMPLATE_SOURCE)return;if(hasPlan)saveSnapshot("Previous workout plan archived before applying the 80 kg fat-loss plan · "+new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}),selectedDate,true);const nextPlan=buildProgramPlan(plans);setPlans(nextPlan);localStorage.setItem("pulse-weekly-workouts",JSON.stringify(nextPlan));localStorage.setItem("pulse-workout-template",WORKOUT_TEMPLATE_SOURCE);window.dispatchEvent(new Event("pulse-local-write"))},[plansReady,readOnly]);
  useEffect(()=>{if(readOnly||!plansReady||localStorage.getItem("pulse-workout-template")!==WORKOUT_TEMPLATE_SOURCE)return;const current=mondayKey(today);const active=localStorage.getItem("pulse-active-workout-week");if(!active){localStorage.setItem("pulse-active-workout-week",current);return}if(active>=current)return;const archiveEntries:WorkoutWeekArchiveEntry[]=[];for(let start=active;start<current;start=shiftDate(start,7)){const end=shiftDate(start,6);archiveEntries.push({id:`week-${start}`,startDate:start,endDate:end,savedAt:new Date().toISOString(),plan:JSON.parse(JSON.stringify(plans)) as Record<string,WeeklyExercise[]>,completions:completions.filter(entry=>entry.date>=start&&entry.date<=end)})}setWeekHistory(existing=>[...archiveEntries.filter(entry=>!existing.some(saved=>saved.startDate===entry.startDate)),...existing].sort((a,b)=>b.startDate.localeCompare(a.startDate)));setPlans(existing=>Object.fromEntries(Object.entries(existing).map(([key,items])=>[key,items.map(item=>({...item,actualSets:item.actualSets.map(set=>({reps:"",weight:"",done:false}))}))])));localStorage.setItem("pulse-active-workout-week",current);window.dispatchEvent(new Event("pulse-local-write"))},[plansReady,today,readOnly]);
  const savePlan=()=>{if(readOnly)return;const label=window.prompt("Name this workout snapshot (optional):","");if(label===null)return;saveSnapshot(label,selectedDate)};
  const resetPlan=()=>{if(!hasPlan){setPlans({});return;}if(!window.confirm("Save this workout plan to History, then reset the weekly plan?"))return;saveSnapshot("Weekly plan archived before reset · "+new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}));setPlans({});};
  const applyWorkbookPlan=()=>{if(hasPlan&&!window.confirm("Save your current plan to History and replace it with the 80 kg fat-loss workout plan?"))return;if(hasPlan)saveSnapshot("Plan archived before reapplying the 80 kg fat-loss plan · "+new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}),selectedDate,true);setPlans(buildProgramPlan());localStorage.setItem("pulse-workout-template",WORKOUT_TEMPLATE_SOURCE);window.dispatchEvent(new Event("pulse-local-write"))};
  const thisWeekStart=mondayKey(today);const thisWeekEnd=shiftDate(thisWeekStart,6);const chosenArchive=weekHistory.find(entry=>entry.id===selectedWeek);const reportStart=chosenArchive?.startDate??thisWeekStart;const reportEnd=chosenArchive?.endDate??thisWeekEnd;const reportPlan=chosenArchive?.plan??plans;const reportLogs=chosenArchive?.completions??completions.filter(entry=>entry.date>=reportStart&&entry.date<=reportEnd);
  const downloadWeekPdf=()=>{document.title=`Pulse-workout-${reportStart}`;window.print();window.setTimeout(()=>{document.title="PULSE"},1000)};

  return <div className="wk">
    {/* ===== Week picker + plan tools ===== */}
    <section className="wk-panel wk-week">
      <div className="wk-week-head">
        <div><h3>Weekly split</h3><p>Pick a day to review the session or log your sets.</p></div>
        <div className="wk-week-tools"><label className="wk-date-picker">Workout date<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><span className="wk-tag">4 strength days · 2 cardio days</span></div>
      </div>
      <div className="wk-tabs" role="tablist">{workoutDays.map(key=>{const i=weekKeys.indexOf(key);const list=plans[key]??[];const first=list[0]?.focus;return <button key={key} role="tab" aria-selected={day===key} aria-label={dayNames[i]} className={`wk-tab ${day===key?"selected":""} ${key===todayKey?"is-today":""}`} onClick={()=>selectWorkoutDay(key)}><span className="wk-tab-name">{dayNames[i].slice(0,3)}</span><b>{list.length?list.length:"–"}</b><span className="wk-tab-sub">{list.length?"exercises":"Rest"}</span>{first?<i style={wkChip(first)}/>:<i className="empty"/>}</button>})}</div>

      <details className="wk-tools">
        <summary><Wrench size={15}/><span>Plan tools</span><small>{history.length} saved {history.length===1?"snapshot":"snapshots"}</small><ChevronDown className="wk-chevron" size={16}/></summary>
        <div className="wk-tools-body">
          <div className="wk-tools-row">
            <div className="wk-tools-copy"><b>Plan versions</b><small>Save a version before making a new weekly plan.</small></div>
            <div className="wk-tools-actions">
              <button type="button" className="wk-btn" onClick={applyWorkbookPlan}><RotateCcw size={14}/> Apply 80 kg plan</button>
              <button type="button" className="wk-btn" onClick={savePlan} disabled={!hasPlan}><Archive size={14}/> Save to history</button>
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
    <section className="wk-print-report" aria-hidden="true"><h1>PULSE · Workout week</h1><p>{reportStart} to {reportEnd}{chosenArchive?" · Archived":" · Current week"}</p><p>Weekly target: 4 strength days · 2 cardio days · Sunday recovery.</p>{["mon","tue","wed","thu","fri","sat","sun"].map(key=>{const dayEntries=reportPlan[key]??[];if(!dayEntries.length)return null;const weekday=weekKeys.indexOf(key as typeof weekKeys[number]);return <section key={key}><h2>{dayNames[weekday]} · {WORKOUT_SESSIONS[key]}</h2>{dayEntries.map(item=>{const logs=reportLogs.filter(entry=>entry.workoutId===item.id&&entry.date>=reportStart&&entry.date<=reportEnd);return <article key={item.id}><b>{item.name}</b><span>{item.focus??"General"} · {item.sets>0?`${item.sets} sets × `:""}{item.reps}{item.rest?` · Rest ${item.rest}`:""}</span>{item.notes&&<small>{item.notes}</small>}{logs.length?logs.map(log=><div key={log.id}>{log.date} · {log.completed?"Completed":"In progress"} · {(log.actualSets??[]).map((set,i)=>`Set ${i+1}: ${set.reps||"—"} reps × ${set.weight||"—"} kg${set.done?" ✓":""}`).join("; ")}</div>):<small>Not logged this week</small>}</article>})}</section>})}</section>

    {/* ===== Selected day ===== */}
    <section className="wk-panel wk-day">
      <div className="wk-hero">
        <div className="wk-ring" role="img" aria-label={`${pct}% of sets done`}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="wk-ring-track" cx="50" cy="50" r={RING_R}/><circle className="wk-ring-fill" cx="50" cy="50" r={RING_R} strokeDasharray={RING_C} strokeDashoffset={RING_C*(1-pct/100)}/></svg>
          <span className="wk-ring-label"><b>{pct}</b><small>%</small></span>
        </div>
        <div className="wk-day-title">
          <div className="wk-day-line">{isToday&&<span className="wk-today">Today</span>}<span className="wk-session-pill">{WORKOUT_SESSIONS[day]}</span></div>
          <h2>{dayNames[dayIndex]}</h2>
          <div className="wk-tags">{focusList.length?focusList.map(f=><span className="wk-chip" style={wkChip(f)} key={f}>{f}</span>):<span className="wk-chip muted">No muscle focus yet</span>}</div>
        </div>
        <div className="wk-day-actions">{mappedForDay.length>0&&<button className="wk-btn wk-map-add" title="Adds mapped exercises that are not already in this day plan" onClick={addMappedDay} disabled={!missingMapped.length}><Plus size={14}/>{missingMapped.length?`Add ${mappedForDay[0].session} map (${missingMapped.length})`:"Map added"}</button>}<button className="wk-btn is-primary" onClick={openNew}><Plus size={16}/> Add exercise</button></div>
      </div>

      {items.length>0&&<div className="wk-stats"><div><small>Exercises</small><b>{items.length}</b></div><div><small>Sets done</small><b>{setsDone}<span>/{allRows.length}</span></b></div><div><small>Volume</small><b>{Math.round(volume).toLocaleString()}<span> kg</span></b></div><div><small>Completed · {selectedDate}</small><b>{exercisesDone}<span>/{items.length}</span></b></div></div>}

      {items.length===0?<Empty message={`${day==="sun"?"Recovery day · optional easy long walk. Keep up your daily steps.":`Add exercises for ${dayNames[dayIndex]}. They stay in your weekly template.`}`} icon={Dumbbell}/>:<div className="wk-list" key={day}>{items.map((item,index)=>{
        const rows=wkRows(item);const done=rows.filter(s=>s.done).length;const focus=item.focus??"General";const isDone=item.completedDates?.includes(selectedDate)||completions.some(entry=>entry.workoutId===item.id&&entry.date===selectedDate&&entry.completed);const hasImg=wkIsImg(item.mediaUrl);const demoHidden=hiddenDemo[item.id];
        const cardStyle={"--i":index} as CSSProperties;
        return <article className={`wk-card ${isDone?"is-done":""} ${item.mediaUrl?"has-media":""}`} style={cardStyle} key={item.id}>
          <header className="wk-card-head">
            <span className="wk-num">{isDone?<Check size={17} strokeWidth={3}/>:index+1}</span>
            <div className="wk-title"><h4>{item.name}</h4><div className="wk-meta"><span className="wk-chip" style={wkChip(focus)}>{focus}</span><span className="wk-target">{item.sets>0?<><b>{item.sets}</b> sets × </>:null}<b>{item.reps}</b>{item.sets===0?"":" reps"}{item.rest&&item.rest!=="—"&&<> · Rest <b>{item.rest}</b></>}</span></div>{item.secondaryMuscles&&<small className="wk-secondary">Also works: {item.secondaryMuscles}</small>}{item.notes&&<small className="wk-exercise-note">{item.notes}</small>}</div>
            <div className="wk-icons"><button className="wk-icon" aria-label={`Edit ${item.name}`} onClick={()=>openEdit(item)}><Pencil size={16}/></button><button className="wk-icon danger" aria-label={`Remove ${item.name}`} onClick={()=>remove(item.id)}><Trash2 size={16}/></button></div>
          </header>
          {rows.length>0&&<div className="wk-progress"><div className="wk-bar"><i style={{transform:`scaleX(${Math.min(1,done/Math.max(1,rows.length))})`}}/></div><small>{done}/{rows.length} sets done</small></div>}
          {item.mediaUrl?<div className="wk-demo-block">
            <div className="wk-demo-actions">
              <button type="button" className="wk-demo-toggle" onClick={()=>setHiddenDemo(s=>({...s,[item.id]:!s[item.id]}))}>{demoHidden?"Show demo":"Hide demo"} <ChevronDown size={14} style={{transform:demoHidden?"none":"rotate(180deg)"}}/></button>
              {!readOnly&&<><button type="button" className="wk-demo-toggle" onClick={()=>openEdit(item)}>Replace URL</button><button type="button" className="wk-demo-toggle is-danger" onClick={()=>patch(item.id,current=>({...current,mediaUrl:""}))}>Remove demo <X size={14}/></button></>}
            </div>
            {!demoHidden&&(hasImg?<button type="button" className="wk-demo" onClick={()=>setZoom({url:item.mediaUrl,name:item.name})} aria-label={`Enlarge ${item.name} demo`}><img src={item.mediaUrl} alt={`${item.name} demo`} loading="eager" decoding="async"/><span>Tap to enlarge</span></button>:wkIsVideo(item.mediaUrl)?<video className="wk-video" src={item.mediaUrl} controls playsInline preload="metadata" aria-label={`${item.name} exercise demo`}/>:<a href={item.mediaUrl} target="_blank" rel="noreferrer" className="wk-guide-link"><ArrowRight size={15}/> Open exercise guide</a>)}
          </div>:!readOnly&&<button type="button" className="wk-btn wk-add-demo" onClick={()=>openEdit(item)}><ImagePlus size={15}/> Add GIF or demo</button>}
          <div className="wk-sets">
            <div className="wk-set-head"><span>Set</span><span>Reps</span><span>Kg</span><span>Done</span></div>
            {rows.map((s,i)=>{const extra=i>=item.sets;return <div className={`wk-set ${s.done?"is-done":""}`} key={i}><span className="wk-set-n">{i+1}{extra&&<em>Extra</em>}</span><input aria-label={`${item.name} set ${i+1} reps`} inputMode="numeric" type="number" min="0" placeholder={item.reps} value={s.reps} onChange={e=>updateSet(item,i,{reps:e.target.value})}/><input aria-label={`${item.name} set ${i+1} weight`} inputMode="decimal" type="number" min="0" step="0.5" placeholder="0" value={s.weight} onChange={e=>updateSet(item,i,{weight:e.target.value})}/><div className="wk-set-end"><button type="button" aria-pressed={!!s.done} aria-label={`Mark set ${i+1} done`} className={`wk-check ${s.done?"is-checked":""}`} onClick={()=>updateSet(item,i,{done:!s.done})}><Check size={14} strokeWidth={3}/></button>{extra&&<button type="button" className="wk-icon danger sm" aria-label={`Remove set ${i+1}`} onClick={()=>removeSet(item,i)}><X size={14}/></button>}</div></div>})}
          </div>
          {!readOnly&&<footer className="wk-card-foot"><button className="wk-btn" onClick={()=>addSet(item)}><Plus size={14}/> Add set</button><button className={`wk-btn workout-completion ${isDone?"is-complete":""}`} onClick={()=>toggleComplete(item)}>{isDone?<><Check size={14}/> Completed · undo</>:"Mark exercise complete"}</button></footer>}
        </article>})}</div>}

      <details className="wk-map-reference"><summary><span>Program guide</span><small>Progression, training rules and weekly focus</small><ChevronDown className="wk-chevron" size={16}/></summary><div className="wk-reference-grid">
        <section><h3>Training rules</h3>{TRAINING_RULES.map((rule,index)=><div className="wk-reference-row" key={rule}><b>{index+1}. {rule}</b></div>)}<div className="wk-reference-row"><b>Daily activity</b><small>Build toward 8,000–10,000 steps and increase gradually from your current average. Stand or walk for 3–5 minutes every 45–60 minutes; try a 10-minute walk after a meal.</small></div><div className="wk-reference-row"><b>Sleep and hydration</b><small>Aim for 7–9 hours of sleep. Drink regularly and adjust for heat, sweat, thirst and medical advice.</small></div></section>
        <section><h3>Planned strength sets</h3>{Object.values(MUSCLE_VOLUME).sort((a,b)=>b.sets-a.sets).map(row=><div className="wk-reference-row" key={row.muscle}><b>{row.muscle}</b><span>{row.days.length} {row.days.length===1?"day":"days"}</span><small>{row.sets} planned sets per week</small></div>)}</section>
        <section><h3>Progress and recovery</h3><div className="wk-reference-row"><b>Programme target</b><span>97.5 kg → 80 kg</span><small>Treat 80 kg as a longer-term goal; losing 17.5 kg in 3–4 months is aggressive.</small></div><div className="wk-reference-row"><b>Sustainable pace</b><span>About 0.5–0.9 kg per week</span><small>Track weekly average weight, waist, exercise loads and recovery—not just daily scale changes.</small></div><div className="wk-reference-row"><b>Weekly split</b><span>4 strength · 2 cardio</span><small>Sunday is recovery or easy walking. Cycling or elliptical may replace treadmill work when needed.</small></div><div className="wk-reference-row"><b>Safety</b><small>Do not force a steep incline or sprint intervals before conditioning. Stop for sharp pain, chest discomfort, dizziness, unusual breathlessness or palpitations; seek medical advice for concerning symptoms.</small></div></section>
        <section><h3>Incline treadmill progression</h3>{TREADMILL_PROGRESSION.map(row=><div className="wk-reference-row" key={row.period}><b>{row.period}</b><span>{row.incline}</span><small>{row.speed} · {row.duration}</small></div>)}<div className="wk-reference-row"><small>These are starting ranges. Increase only one variable at a time; lower the incline or speed if you need to hold the rails, lose form or feel pain.</small></div></section>
      </div></details>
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
