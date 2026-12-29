import {useEffect,useRef,useState} from 'react';

export default function Imagery(){
  const [pair,set]=useState([null,null]),[threshold,adjust]=useState(45);
  const [status,show]=useState('Choose two aligned satellite or aerial images.');
  const ref=useRef();
  useEffect(()=>{
    const ctx=ref.current.getContext('2d');
    ctx.clearRect(0,0,640,360);
    if(!pair.every(Boolean)){show('Choose two aligned satellite or aerial images.');return;}
    let cancelled=false;
    async function compare(){
      const data=[];
      let ratio;
      for(const file of pair){
        if(file.size>12000000)throw Error('Use images under 12 MB.');
        const bmp=await createImageBitmap(file);
        if(cancelled){bmp.close();return;}
        const aspect=bmp.width/bmp.height;
        if(ratio&&Math.abs(ratio-aspect)>.001){bmp.close();throw Error('Aspect ratios must match.');}
        ratio=aspect;
        ref.current.width=640;
        ref.current.height=Math.max(1,Math.min(1024,Math.round(640/aspect)));
        ctx.drawImage(bmp,0,0,640,ref.current.height);
        bmp.close();
        data.push(ctx.getImageData(0,0,640,ref.current.height));
      }
      const a=data[0].data,b=data[1].data;
      let count=0;
      for(let i=0;i<a.length;i+=4){
        if((Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3>threshold){
          b.set([255,65,100,255],i);count++;
        }
      }
      ctx.putImageData(data[1],0,0);
      show((400*count/a.length).toFixed(2)+'% of pixels changed above threshold (pink).');
    }
    compare().catch(e=>{if(!cancelled)show(e.message)});
    return ()=>{cancelled=true};
  },[pair,threshold]);
  return <details className="card"><summary className="font-bold cursor-pointer">Satellite image comparison · manual damage review</summary>
    <p className="my-3">Use aligned views of the same area. Images stay in your browser. Clouds, shadows and misalignment can trigger changes. A reviewer must verify damage.</p>
    <div className="grid md:grid-cols-2 gap-3">{['Before','After'].map((title,i)=><label key={title} className="field min-w-0">{title}<input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files[0];set(old=>old.map((v,j)=>i===j?f:v))}}/></label>)}</div>
    <label className="field my-3">Mean RGB difference threshold · {threshold}<input type="range" min="1" max="255" value={threshold} onChange={e=>adjust(+e.target.value)}/></label>
    <p role="status">{status}</p><canvas className="max-w-full" hidden={!pair.every(Boolean)} ref={ref}/>
  </details>
}
