import { parseData, computeStats, aggregate } from "./lib/chart.ts";
const assert=(c:boolean,m:string)=>{if(!c)throw new Error(m)};
let r=parseData("Month,Revenue\nJan,12400\nFeb,15800"); assert(r.rows.length===2&&r.rows[0].value===12400,"csv");
r=parseData('[{"city":"Karachi","sales":920},{"city":"Lahore","sales":780}]'); assert(r.rows[1].label==="Lahore","json");
r=parseData("Rent: 45000\nGroceries: 32,000"); assert(r.rows[1].value===32000,"text");
r=parseData('Name,Note,Value\n"Smith, J",x,42'); assert(r.rows[0].label==="Smith, J"&&r.rows[0].value===42,"quoted");
const s=computeStats([{label:"a",value:10},{label:"b",value:30}]); assert(s!.total===40&&s!.median===20&&s!.growthPct===200,"stats");
assert(aggregate([{label:"a",value:1},{label:"a",value:2}])[0].value===3,"agg");
console.log("ALL TESTS PASS");
