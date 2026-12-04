// FILE NAME : history.tsx
"use client";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { Apple, ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Dumbbell, Flame, Weight, CalendarDays, FileDown, Flower2, Clock3 } from "lucide-react";
import { SavedPageHistory } from "@/components/pages/history-snapshots";
import { type PlannerEvent } from "@/components/planner-manager";
import { localDay, eventDay, fmt } from "@/lib/pulse/shared";
import type { Page, Food, Habit, WeightLog, WeeklyExercise, WorkoutHistoryEntry, WorkoutCompletionEntry, WorkoutWeekArchiveEntry, PageHistoryEntry } from "@/lib/pulse/shared";
import { monthOf, useMonthSnapshots, type DaySnapshot } from "@/lib/pulse/snapshots";

type HistoryData={foods:Food[];habits:Habit[];weights:WeightLog[];weeklyWorkouts:Record<string,WeeklyExercise[]>;workoutHistory:WorkoutHistoryEntry[];workoutCompletions:WorkoutCompletionEntry[];workoutWeekHistory:WorkoutWeekArchiveEntry[];pageHistory:PageHistoryEntry[];exerciseBurns:Record<string,number>;events:PlannerEvent[]};
type ReportMode="day"|"month";
type DayView=DaySnapshot&{fromSnapshot:boolean};

/* Cursor-follow glow used by cards (sets --mx / --my, the CSS draws the light) */
const spot=(event:ReactPointerEvent<HTMLElement>)=>{const box=event.currentTarget.getBoundingClientRect();event.currentTarget.style.setProperty("--mx",`${event.clientX-box.left}px`);event.currentTarget.style.setProperty("--my",`${event.clientY-box.top}px`)};
const clock=(iso:string)=>new Date(iso).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});

export function CalendarHistory({data,date,setDate,setPage,snapshots,readOnly=false}:{data:HistoryData;date:string;setDate:(d:string)=>void;setPage:(p:Page)=>void;snapshots:{save:(page:Page,date:string)=>void;build:(date:string)=>DaySnapshot};readOnly?:boolean}){
  const [month,setMonth]=useState(()=>new Date(date+"T12:00:00"));
  const [printReq,setPrintReq]=useState<{mode:ReportMode;n:number}|null>(null);
  const today=localDay();
  const year=month.getFullYear(),monthIndex=month.getMonth(),firstDay=new Date(year,monthIndex,1).getDay(),daysInMonth=new Date(year,monthIndex+1,0).getDate();
  const monthKey=`${year}-${String(monthIndex+1).padStart(2,"0")}`;
  const dates=Array.from({length:daysInMonth},(_,i)=>localDay(new Date(year,monthIndex,i+1,12)));
  const stepMonth=(amount:number)=>setMonth(current=>new Date(current.getFullYear(),current.getMonth()+amount,1));
  const savedMonth=useMonthSnapshots(monthKey);
  const savedSelectedMonth=useMonthSnapshots(monthOf(date));
  const isCurrentMonth=monthKey===monthOf(today);

  /* A finished day shows what was saved; today (and unsaved days) show live data. */
  const viewOf=(day:string,saved:Record<string,DaySnapshot>):DayView=>{const stored=saved[day];if(stored&&day<today)return{...stored,fromSnapshot:true};const live=snapshots.build(day);return stored?{...live,saves:stored.saves,createdAt:stored.createdAt,updatedAt:stored.updatedAt,fromSnapshot:false}:{...live,fromSnapshot:false}};
  const view=viewOf(date,savedSelectedMonth);
  const monthViews=useMemo(()=>dates.map(day=>viewOf(day,savedMonth)),[data,savedMonth,monthKey]);

  const recordDates=useMemo(()=>new Set<string>([...data.foods.map(f=>f.date.slice(0,10)),...Object.keys(data.exerciseBurns),...data.weights.map(w=>w.date.slice(0,10)),...data.events.map(e=>eventDay(e.date)),...data.habits.flatMap(h=>Object.entries(h.completions??{}).filter(([,done])=>done).map(([day])=>day)),...data.workoutCompletions.map(entry=>entry.date)]),[data]);
  const doneHabits=view.habits.filter(h=>h.done);
  const habitPct=view.habits.length?Math.round(doneHabits.length/view.habits.length*100):0;
  const monthLabel=month.toLocaleDateString("en-IN",{month:"long",year:"numeric"});
  const longDate=new Date(date+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const isToday=date===today;
  const stagger=(i:number)=>({"--i":i}) as CSSProperties;
  const lastSave=view.saves.at(-1);
  const savedDays=Object.keys(savedMonth).sort();

  /* ---------- Month snapshot totals (saved days only) ---------- */
  const saved=savedDays.map(day=>savedMonth[day]);
  const habitsPlanned=saved.reduce((sum,day)=>sum+day.habits.length,0),habitsDone=saved.reduce((sum,day)=>sum+day.habits.filter(h=>h.done).length,0);
  const foodDays=saved.filter(day=>day.totals.calories>0);
  const avgFood=foodDays.length?foodDays.reduce((sum,day)=>sum+day.totals.calories,0)/foodDays.length:0;
  const burnTotal=saved.reduce((sum,day)=>sum+day.exerciseBurn,0);
  const workoutsDone=saved.reduce((sum,day)=>sum+day.workouts.filter(w=>w.completed).length,0);
  const weighIns=saved.filter(day=>day.weight!==null);
  const weightChange=weighIns.length>1?(weighIns.at(-1)!.weight as number)-(weighIns[0].weight as number):null;
  const elapsedDays=dates.filter(day=>day<=today).length;

  /* ---------- PDF reports (browser print dialog -> "Save as PDF") ---------- */
  const requestPrint=(mode:ReportMode)=>setPrintReq(current=>({mode,n:(current?.n??0)+1}));
  useEffect(()=>{
    if(!printReq)return;
    const previousTitle=document.title;
    document.title=printReq.mode==="day"?`Pulse-day-report-${date}`:`Pulse-month-report-${monthKey}`;
    const restore=()=>{document.title=previousTitle;setPrintReq(null)};
    window.addEventListener("afterprint",restore,{once:true});
    const timer=window.setTimeout(()=>window.print(),80);
    return()=>{window.clearTimeout(timer);window.removeEventListener("afterprint",restore)};
  },[printReq]);
  const activeRows=printReq?.mode==="month"?monthViews.filter(row=>row.fromSnapshot||recordDates.has(row.date)):[];

  const dayReport=<>
    <h1>PULSE · Day report</h1>
    <p className="hs-pr-sub">{longDate}</p>
    <div className="hs-pr-stats">
      <div><small>Habits</small><b>{doneHabits.length} / {view.habits.length}</b></div>
      <div><small>Food</small><b>{fmt(view.totals.calories)} kcal</b></div>
      <div><small>Total burn</small><b>{fmt(view.totalBurn)} kcal</b></div>
      <div><small>{view.deficit>=0?"Deficit":"Surplus"}</small><b>{fmt(Math.abs(view.deficit))} kcal</b></div>
      <div><small>Exercise</small><b>{fmt(view.exerciseBurn)} kcal</b></div>
      <div><small>Protein / Carbs / Fat</small><b>{fmt(view.totals.protein)} / {fmt(view.totals.carbs)} / {fmt(view.totals.fats)} g</b></div>
      <div><small>Weight</small><b>{view.weight?`${view.weight.toFixed(1)} kg`:"—"}</b></div>
      <div><small>Workouts</small><b>{view.workouts.length}</b></div>
    </div>
    <h2>Habits</h2>
    {view.habits.length?<table><thead><tr><th>Habit</th><th>Status</th></tr></thead><tbody>{view.habits.map((h,index)=><tr key={h.id+"-"+index}><td>{h.title}</td><td>{h.done?"Done":"Not done"}</td></tr>)}</tbody></table>:<p>No routine scheduled.</p>}
    <h2>Workouts</h2>
    {view.workouts.length?view.workouts.map(w=><article key={w.id}><b>{w.name}</b><span>{w.focus} · Planned {w.sets} × {w.reps}{w.rest?` · Rest ${w.rest}`:""} · {w.completed?"Completed":"In progress"}</span>{w.actualSets.length?<small>{w.actualSets.map((set,index)=>`Set ${index+1}: ${set.reps||"—"} reps × ${set.weight||"—"} kg${set.done?" ✓":""}`).join("  ·  ")}</small>:<small>No set-by-set measurements saved.</small>}</article>):<p>No workout logged.</p>}
    <h2>Food</h2>
    {view.foods.length?<table><thead><tr><th>Item</th><th>Serving</th><th>kcal</th><th>P</th><th>C</th><th>F</th></tr></thead><tbody>{view.foods.map(f=><tr key={f.id}><td>{f.name}</td><td>{f.amount}</td><td>{fmt(f.calories)}</td><td>{fmt(f.protein)}g</td><td>{fmt(f.carbs)}g</td><td>{fmt(f.fats)}g</td></tr>)}<tr className="hs-pr-total"><td colSpan={2}>Total</td><td>{fmt(view.totals.calories)}</td><td>{fmt(view.totals.protein)}g</td><td>{fmt(view.totals.carbs)}g</td><td>{fmt(view.totals.fats)}g</td></tr></tbody></table>:<p>No food entries.</p>}
    <h2>Planner</h2>
    {view.events.length?<table><thead><tr><th>Event</th><th>Time</th><th>Status</th></tr></thead><tbody>{view.events.map(e=><tr key={e.id}><td>{e.title}</td><td>{e.time}</td><td>{e.completed?"Completed":"Planned"}</td></tr>)}</tbody></table>:<p>No planner events.</p>}
    <p className="hs-pr-foot">Generated {new Date().toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}. Energy figures are estimates.</p>
  </>;

  const monthReport=<>
    <h1>PULSE · Month report</h1>
    <p className="hs-pr-sub">{monthLabel}</p>
    <div className="hs-pr-stats">
      <div><small>Days with activity</small><b>{activeRows.length} / {daysInMonth}</b></div>
      <div><small>Habit completion</small><b>{habitsPlanned?Math.round(habitsDone/habitsPlanned*100):0}%</b></div>
      <div><small>Workouts completed</small><b>{workoutsDone}</b></div>
      <div><small>Avg food (logged days)</small><b>{fmt(avgFood)} kcal</b></div>
      <div><small>Exercise burn</small><b>{fmt(burnTotal)} kcal</b></div>
      <div><small>Weigh-ins</small><b>{weighIns.length}</b></div>
      <div><small>Weight change</small><b>{weightChange===null?"—":`${weightChange>0?"+":""}${weightChange.toFixed(1)} kg`}</b></div>
      <div><small>Snapshots saved</small><b>{savedDays.length}</b></div>
    </div>
    <h2>Day by day</h2>
    {activeRows.length?<table className="hs-pr-month"><thead><tr><th>Date</th><th>Habits</th><th>Workouts</th><th>Food</th><th>Exercise</th><th>Burn</th><th>Balance</th><th>Weight</th></tr></thead><tbody>{activeRows.map(row=><tr key={row.date}><td>{new Date(row.date+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}</td><td>{row.habits.filter(h=>h.done).length}/{row.habits.length}</td><td>{row.workouts.length?row.workouts.map(w=>w.name).join(", "):"—"}</td><td>{row.totals.calories?fmt(row.totals.calories):"—"}</td><td>{row.exerciseBurn?fmt(row.exerciseBurn):"—"}</td><td>{fmt(row.totalBurn)}</td><td>{row.totals.calories||row.exerciseBurn?fmt(row.deficit):"—"}</td><td>{row.weight?row.weight.toFixed(1):"—"}</td></tr>)}</tbody></table>:<p>No saved activity in this month.</p>}
    <p className="hs-pr-foot">Calories in kcal; balance is total burn minus food (positive = deficit). Generated {new Date().toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}. Energy figures are estimates.</p>
  </>;

  /* ---------- Calendar ---------- */
  const monthNav=<div className="hs-month-nav"><button type="button" className="hs-icon-btn" aria-label="Previous month" onClick={()=>stepMonth(-1)}><ChevronLeft size={17}/></button><b>{monthLabel}</b><button type="button" className="hs-icon-btn" aria-label="Next month" onClick={()=>stepMonth(1)}><ChevronRight size={17}/></button></div>;
  const monthGrid=<><div className="hs-weekdays">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><span key={d}>{d}</span>)}</div><div className="hs-grid" key={monthKey}>{Array.from({length:firstDay},(_,i)=><span className="hs-blank" key={`blank-${i}`}/>)}{dates.map((day,i)=>{
    const row=monthViews[i];const hasRecord=recordDates.has(day)||Boolean(savedMonth[day]);const isSaved=Boolean(savedMonth[day]);
    const tooltip=`${day}\nHabits: ${row.habits.filter(h=>h.done).length}/${row.habits.length} done\nWorkouts: ${row.workouts.length?row.workouts.map(w=>w.name).join(", "):"none"}\nFood: ${fmt(row.totals.calories)} kcal · Exercise: ${fmt(row.exerciseBurn)} kcal\n${isSaved?"Snapshot saved":"No snapshot yet"}`;
    return <button type="button" key={day} title={tooltip} aria-label={tooltip.replaceAll("\n",", ")} aria-pressed={day===date} className={`hs-day ${day===date?"is-selected ":""}${hasRecord?"has-records ":""}${isSaved?"is-saved ":""}${day===today?"is-today":""}`} onClick={()=>setDate(day)}><span className="hs-day-num">{i+1}</span>{hasRecord&&<i/>}</button>;
  })}</div></>;

  return <div className="hs">
    {/* ===== Top: calendar + selected day ===== */}
    <div className="hs-top">
      <section className="hs-panel hs-calendar">
        <div className="hs-head"><div><h3>Activity calendar</h3><p>Pick a month to open its saved snapshots.</p></div></div>
        {monthNav}
        {monthGrid}
        <div className="hs-legend"><span><i className="is-dot"/> Has activity</span><span><i className="is-saved"/> Snapshot saved</span><span><i className="is-box"/> Selected</span></div>
        <button type="button" className="hs-btn" onClick={()=>{setDate(today);setMonth(new Date(today+"T12:00:00"))}}>Jump to today <ArrowRight size={14}/></button>
      </section>

      <div className="hs-day-col">
        <section className="hs-hero" key={`hero-${date}`}>
          <div className="hs-hero-top">
            <div className="hs-hero-copy">
              <span className="hs-kicker">{isToday?"Today · daily summary":"Daily summary"}</span>
              <h2>{longDate}</h2>
              <p>{view.fromSnapshot?`Snapshot saved ${lastSave?`at ${clock(lastSave.at)}`:`at ${clock(view.updatedAt)}`}.`:isToday?"Live from today. It is saved automatically before the day ends.":"Live data for this date. Save a snapshot to keep it."}</p>
            </div>
            <div className="hs-hero-habits" role="img" aria-label={`${habitPct}% of habits done`}><b>{habitPct}<small>%</small></b><span>habits done</span></div>
          </div>
          <div className="hs-reports">
            {!readOnly&&<button type="button" className="hs-btn is-primary" onClick={()=>snapshots.save("History",date)}><Camera size={15}/> {savedSelectedMonth[date]?"Update snapshot":"Save snapshot"}</button>}
            <label className="hs-date-field"><span>Date</span><input type="date" value={date} onChange={event=>{if(!event.target.value)return;setDate(event.target.value);setMonth(new Date(event.target.value+"T12:00:00"))}}/></label>
            <button type="button" className="hs-btn" onClick={()=>requestPrint("day")}><FileDown size={15}/> Day PDF</button>
            <button type="button" className="hs-btn" onClick={()=>requestPrint("month")}><FileDown size={15}/> {monthLabel} PDF</button>
          </div>
          {view.saves.length>0&&<ol className="hs-timeline" aria-label="Snapshot updates">{view.saves.slice(-6).reverse().map((save,index)=><li key={`${save.at}-${index}`}><Clock3 size={12}/><b>{clock(save.at)}</b><span>{save.page}</span></li>)}</ol>}
        </section>

        <div className="hs-summary" key={`sum-${date}`}>
          <article className="hs-card" style={stagger(0)} onPointerMove={spot}><span><i className="hs-ic lime"><Check size={15}/></i>Habits</span><b>{doneHabits.length}<small> / {view.habits.length}</small></b><p>{view.habits.length?habitPct+"% of routine complete":"No routine scheduled"}</p></article>
          <article className="hs-card" style={stagger(1)} onPointerMove={spot}><span><i className="hs-ic orange"><Apple size={15}/></i>Food</span><b>{fmt(view.totals.calories)}<small> kcal</small></b><p>{view.foods.length} entries · P {fmt(view.totals.protein)}g · C {fmt(view.totals.carbs)}g</p></article>
          <article className="hs-card" style={stagger(2)} onPointerMove={spot}><span><i className="hs-ic violet"><Flame size={15}/></i>Energy</span><b>{fmt(view.totalBurn)}<small> kcal burn</small></b><p>{fmt(view.exerciseBurn)} kcal exercise · {fmt(view.deficit)} balance</p></article>
          <article className="hs-card" style={stagger(3)} onPointerMove={spot}><span><i className="hs-ic blue"><Weight size={15}/></i>Weight</span><b>{view.weight?view.weight.toFixed(1):"—"}<small>{view.weight?" kg":""}</small></b><p>{view.weight?"Weight record saved":"No weight record"}</p></article>
        </div>
      </div>
    </div>

    {/* ===== Month snapshot ===== */}
    <section className="hs-panel hs-month" key={`month-${monthKey}`}>
      <div className="hs-head"><div><h3>{monthLabel} snapshot</h3><p>{savedDays.length?`${savedDays.length} of ${isCurrentMonth?elapsedDays:daysInMonth} days saved${isCurrentMonth?" so far. A new month starts a fresh snapshot.":"."}`:isCurrentMonth?"No days saved yet. Use Save to snapshot on any page, or let PULSE capture each day automatically.":"No snapshots were saved in this month."}</p></div><span className="hs-count">{savedDays.length}</span></div>
      <div className="hs-month-stats">
        <div><small>Habit completion</small><b>{habitsPlanned?Math.round(habitsDone/habitsPlanned*100):0}<em>%</em></b></div>
        <div><small>Workouts done</small><b>{workoutsDone}</b></div>
        <div><small>Avg food</small><b>{fmt(avgFood)}<em> kcal</em></b></div>
        <div><small>Exercise burn</small><b>{fmt(burnTotal)}<em> kcal</em></b></div>
        <div><small>Weight change</small><b>{weightChange===null?"—":`${weightChange>0?"+":""}${weightChange.toFixed(1)}`}<em>{weightChange===null?"":" kg"}</em></b></div>
      </div>
      {savedDays.length>0&&<div className="hs-chips" role="list" aria-label="Days with a saved snapshot">{savedDays.map(day=><button type="button" role="listitem" key={day} className={day===date?"is-selected":""} onClick={()=>setDate(day)}>{new Date(day+"T12:00:00").getDate()}<small>{new Date(day+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short"})}</small></button>)}</div>}
    </section>

    {/* ===== Day records ===== */}
    <div className="hs-duo">
      <section className="hs-panel" key={`hab-${date}`}>
        <div className="hs-head"><div><h3>Habits and workouts</h3><p>{doneHabits.length} completed of {view.habits.length} scheduled</p></div></div>
        <div className="hs-rows">
          {view.habits.map((h,index)=><div className="hs-row" style={stagger(index)} key={h.id+"-"+index}><span className={`hs-ic ${h.color}`}><Check size={15}/></span><b>{h.title}</b><span className={`hs-pill ${h.done?"is-done":""}`}>{h.done?"Done":"Not done"}</span></div>)}
          {view.workouts.map((w,index)=><article className="hs-workout" style={stagger(view.habits.length+index)} key={w.id}>
            <div className="hs-row"><span className="hs-ic violet"><Dumbbell size={15}/></span><b>{w.name}</b><span className={`hs-pill ${w.completed?"is-done":""}`}>{w.completed?"Completed":"In progress"}</span></div>
            <small>{w.focus} · Planned {w.sets} × {w.reps}{w.rest?` · Rest ${w.rest}`:""}</small>
            {w.actualSets.length?<div className="hs-sets">{w.actualSets.map((set,index)=><span className={set.done?"is-done":""} key={`${w.id}-${index}`}>Set {index+1}: {set.reps||"—"} reps × {set.weight||"—"} kg {set.done?"✓":""}</span>)}</div>:<small className="hs-legacy">No set-by-set measurements saved.</small>}
          </article>)}
          {view.face.total>0&&view.face.done>0&&<div className="hs-row"><span className="hs-ic pink"><Flower2 size={15}/></span><b>Face care</b><span className="hs-pill is-done">{view.face.done}/{view.face.total} steps</span></div>}
        </div>
        {!view.habits.length&&!view.workouts.length&&<p className="hs-empty">No habit or workout records for this date.</p>}
      </section>

      <section className="hs-panel" key={`food-${date}`}>
        <div className="hs-head"><div><h3>Food and plans</h3><p>Meals and planner events for the selected date.</p></div></div>
        <div className="hs-rows">
          {view.foods.map((f,index)=><div className="hs-row" style={stagger(index)} key={f.id}><span className="hs-ic orange"><Apple size={15}/></span><b>{f.name}</b><span className="hs-meta">{fmt(f.calories)} kcal</span></div>)}
          {view.events.map((e,index)=><div className="hs-row" style={stagger(view.foods.length+index)} key={e.id}><span className="hs-ic blue"><CalendarDays size={15}/></span><b>{e.title}</b><span className="hs-meta">{e.time} · {e.completed?"Completed":"Planned"}</span></div>)}
        </div>
        {!view.foods.length&&!view.events.length&&<p className="hs-empty">No food entries or planner events for this date.</p>}
      </section>
    </div>

    {data.pageHistory.length>0&&<details className="hs-panel hs-legacy-box"><summary>Earlier saved page versions ({data.pageHistory.length})</summary><div className="hs-saved"><SavedPageHistory entries={data.pageHistory}/></div></details>}

    <div className="hs-actions"><button type="button" className="hs-btn" onClick={()=>setPage("Nutrition")}>Open food log</button><button type="button" className="hs-btn" onClick={()=>setPage("Calorie Burn")}>Open calorie burn</button><button type="button" className="hs-btn" onClick={()=>setPage("Planner")}>Open planner</button></div>

    {/* ===== Print-only report (hidden on screen) ===== */}
    {printReq&&<section className="hs-print-report" aria-hidden="true">{printReq.mode==="day"?dayReport:monthReport}</section>}
  </div>;
}
