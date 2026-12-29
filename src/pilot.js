const cases=[
  [10,8,7],[20,20,20],[12,12,11],[30,28,28],[25,25,25],
  [18,18,18],[15,12,14],[50,49,50],[40,40,40],[24,19,19],
];
export const example=i=>cases[i<10?i:[4,2,9,6,1,0,8,7,3,5][i-10]].map(n=>i<10?n:n+3);
export const median=values=>{
  const arr=[...values].sort((a,b)=>a-b);
  return (arr[Math.floor((arr.length-1)/2)]+arr[Math.floor(arr.length/2)])/2;
};
export function parsePilot(text){
  const [header,...lines]=text.trim().split(/\r?\n/);
  if(header!=='mode,caseNumber,total,driver,camp,entered,correct,falseClosure,seconds,preference,ease,group'||lines.length!==20)throw Error('Use a complete current 20-case CSV.');
  const first=lines[0].split(',')[0];
  const rows=lines.map((line,i)=>{
    const fields=line.split(',');
    const [mode,num,total,a,b,input,correct,closure,t,preference,ease,group]=fields;
    const key=Math.min(+a,+b);
    if(fields.length!==12 || !['Messages','Assisted'].includes(mode) || (i<10)!==(mode===first) ||
       +num!==i+1 || [total,a,b].join()!==example(i).join() ||
       !/^\d+$/.test(input)||+input>+total||String(+input===key)!==correct||
       String(+input===+total&&key!==+total)!==closure||!/^\d+(\.\d+)?$/.test(t)||!Number.isFinite(+t)||
       !['Skip','Messages','Assisted','Neither'].includes(preference)||!['Skip','1','2','3','4','5'].includes(ease)||
       !['Student','Relief worker','Other'].includes(group)||fields.slice(9).join()!==lines[0].split(',').slice(9).join())
       throw Error('Invalid response in case '+(i+1));
    return {mode,seconds:+t,correct:correct==='true',closed:closure==='true',preference,ease,group};
  });
  return rows;
}
export function stats(rows,mode){
  const all=rows.filter(r=>r.mode===mode);
  return {right:all.filter(r=>r.correct).length,closed:all.filter(r=>r.closed).length,
    median:median(all.map(r=>r.seconds)),mean:all.reduce((sum,r)=>sum+r.seconds,0)/all.length};
}
