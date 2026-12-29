import { priorValues } from './scope'
import { init, use } from 'echarts/core'
import type { EChartsType } from 'echarts/core'
import { BarChart, HeatmapChart, LineChart, PieChart, ScatterChart } from 'echarts/charts'
import { AriaComponent, AxisPointerComponent, BrushComponent, DataZoomComponent, GridComponent, MarkPointComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { currency, display, fmt, type Finding } from './model'

use([AriaComponent,AxisPointerComponent,BarChart,BrushComponent,CanvasRenderer,DataZoomComponent,GridComponent,HeatmapChart,LineChart,MarkPointComponent,PieChart,ScatterChart,TooltipComponent,VisualMapComponent])

export function createPlot(node:HTMLDivElement,f:Finding,dark:boolean,compare:boolean,onPoint:(i:number)=>void,onZoom:()=>void):EChartsType{
  const chart=init(node)
  const primary=dark?'#84e3ca':'#087f78'
  const dim=dark?'#b4cfc8':'#557177'
  const grid=dark?'#34555a':'#d7e6df'
  const ink=dark?'#f2fff9':'#112d33'
  const labels=f.rows.map(r=>String(r[f.label]))
  const values=f.rows.map(r=>r[f.metric])
  const scatter=f.chart==='scatter', line=f.chart==='line', range=f.chart==='range'
  const horizontal=f.chart==='bar' && labels.some(x=>x.length>9) && labels.length<=10
  const show=(v:number)=>f.format==='money'?currency(v):f.format==='percent'?fmt(v)+'%':fmt(v)
  const shared={animation:false,aria:{enabled:true,description:f.title},color:[primary],tooltip:{renderMode:'richText',confine:true}}
  if(f.chart==='heatmap'){
    const xs=[...new Set(f.rows.map(r=>String(r.x)))].sort((a,b)=>f.format==='percent'?Number(a)-Number(b):a.localeCompare(b))
    const ys=[...new Set(f.rows.map(r=>String(r.y)))].sort()
    const values=f.rows.flatMap(r=>typeof r.value==='number'?[[xs.indexOf(String(r.x)),ys.indexOf(String(r.y)),r.value]]:[])
    const tick={color:dim,fontSize:11,width:75,overflow:'truncate',hideOverlap:true}
    chart.setOption({...shared,grid:{left:85,right:14,top:8,bottom:75},xAxis:{type:'category',data:xs,position:'bottom',axisLabel:{...tick,rotate:f.format==='percent'?0:29,formatter:(v:string)=>f.format==='percent'?'M'+v:v}},yAxis:{type:'category',data:ys,inverse:true,axisLabel:tick},visualMap:{show:false,min:f.format==='percent'?0:-1,max:f.format==='percent'?100:1,inRange:{color:f.format==='percent'?['#e7f7e8','#087f78']:['#ec754e','#fff0c9','#087f78']},dimension:2},
      tooltip:{...shared.tooltip,formatter:(p:{value:number[]})=>xs[p.value[0]]+' × '+ys[p.value[1]]+'\n'+show(p.value[2])},series:[{type:'heatmap',data:values,label:{show:xs.length<=12,formatter:(p:{value:number[]})=>f.format==='percent'?fmt(p.value[2],0)+'%':fmt(p.value[2],2),color:ink,fontSize:10},itemStyle:{borderColor:dark?'#173139':'#fff',borderWidth:2}}]})
    return chart
  }
  if(f.chart==='pie'){
    chart.setOption({...shared,tooltip:{...shared.tooltip,formatter:(p:{name:string;value:number;percent:number})=>p.name+'\n'+show(p.value)+' · '+fmt(p.percent)+'%'},color:[primary,'#ed6748','#e2ad3f','#5aabd1','#78ae67','#b079a8','#315d66','#ec9e68'],
      series:[{type:'pie',radius:['33%','65%'],center:['50%','50%'],data:labels.map((name,i)=>({name,value:values[i]})),label:{color:ink,formatter:'{b}: {d}%',fontSize:11,overflow:'truncate',width:96},labelLayout:{hideOverlap:true},itemStyle:{borderWidth:2,borderColor:dark?'#173139':'#fff'}}]})
    chart.on('click',p=>{if(p.componentType==='series')onPoint(p.dataIndex)})
    return chart
  }
  const ticks=labels.map((s,i)=>f.chart==='histogram'?display(f.rows[i][f.label]):display(s))
  const category={type:'category',data:ticks,axisTick:{show:false},axisLine:{lineStyle:{color:grid}},axisLabel:{color:dim,fontSize:11,hideOverlap:true,width:102,overflow:'truncate'},inverse:horizontal}
  const scale={type:'value',splitNumber:horizontal?3:5,axisLabel:{color:dim,fontSize:11,hideOverlap:true,formatter:show},splitLine:{lineStyle:{color:grid}}}
  const pareto=f.chart==='pareto'
  const labelBars=horizontal&&f.rows.length<=6&&node.clientWidth>=285
  const points=line?callouts(values,labels,f.annotation):[]
  const main={
    type:scatter?'scatter':line||range?'line':'bar',name:'Observed',
    data:scatter?f.rows.map(r=>[r[f.label],r[f.metric],r.records]):values,
    symbol:'circle',symbolSize:scatter?8:6,barMaxWidth:38,
    lineStyle:{width:3,color:primary},itemStyle:{color:primary,borderRadius:horizontal?[0,5,5,0]:[5,5,0,0]},
    label:labelBars?{show:true,position:'right',color:ink,fontWeight:650,fontSize:10,formatter:(p:{value:number})=>show(p.value)}:undefined,
    labelLayout:labelBars?{hideOverlap:true}:undefined,
    areaStyle:line?{color:primary,opacity:.10}:undefined,
    markPoint:points.length?{symbol:'circle',symbolSize:9,itemStyle:{color:primary,borderColor:'#fff',borderWidth:1},label:{show:true,color:ink,fontSize:10,fontWeight:700,position:'top',formatter:(p:{name:string;value:number})=>p.name+' · '+show(p.value)},data:points}:undefined,
  }
  const series=range?
    [{type:'line',stack:'interval',stackStrategy:'all',data:f.rows.map(r=>r.low),lineStyle:{opacity:0},symbol:'none',silent:true},
      {type:'line',stack:'interval',stackStrategy:'all',data:f.rows.map(r=>Number(r.high)-Number(r.low)),lineStyle:{opacity:0},areaStyle:{color:primary,opacity:.18},symbol:'none',silent:true},main]
    :pareto?[main,{type:'line',name:'Cumulative share',yAxisIndex:1,data:f.rows.map(r=>r.cumulative),symbol:'diamond',symbolSize:5,lineStyle:{width:2,color:dark?'#7de5b7':'#237959'},itemStyle:{color:dark?'#7de5b7':'#237959'},tooltip:{valueFormatter:(v:number)=>fmt(v)+'%'}}]
    :compare?[main,{type:'line',name:'Prior calendar period',data:priorValues(f),symbol:'none',lineStyle:{type:'dashed',width:2,color:dark?'#83e1be':'#208366'},tooltip:{show:true}}]:[main]
  const brushing=line&&f.rows.length>=4
  chart.setOption({...shared,
    grid:{top:30,right:pareto?48:labelBars?61:23,bottom:38,left:horizontal?Math.min(110,node.clientWidth*.37):60},
    tooltip:{...shared.tooltip,trigger:scatter?'item':'axis',axisPointer:{type:line?'cross':'line'},valueFormatter:(v:number)=>v==null?'—':show(v)},
    xAxis:scatter?scale:horizontal?scale:category,
    yAxis:pareto?[scale,{type:'value',min:0,max:100,axisLabel:{color:dim,formatter:'{value}%'},splitLine:{show:false}}]:horizontal?category:scale,series,
    brush:brushing?{xAxisIndex:0,brushType:'lineX',brushMode:'single',brushStyle:{color:'#087f7840',borderColor:primary},transformable:false}:undefined,
    dataZoom:brushing?[{type:'inside',xAxisIndex:0,zoomOnMouseWheel:false,moveOnMouseWheel:false,moveOnMouseMove:false,filterMode:'none'}]:undefined,
  })
  chart.on('click',p=>{if(p.componentType==='series'&&p.seriesIndex===0)onPoint(p.dataIndex)})
  if(brushing)chart.on('brushEnd',(p:unknown)=>{
    const area=(p as {areas?:{coordRange?:[number,number]}[]}).areas?.[0]?.coordRange
    if(!area||!Number.isFinite(area[0])||!Number.isFinite(area[1])||Math.abs(area[1]-area[0])<1)return
    chart.dispatchAction({type:'dataZoom',startValue:Math.min(...area),endValue:Math.max(...area)})
    chart.dispatchAction({type:'brush',areas:[]})
    chart.dispatchAction({type:'takeGlobalCursor',key:'brush',brushOption:{brushType:false}})
    onZoom()
  })
  return chart
}

function callouts(values:Finding['rows'][number][string][],labels:string[],lastLabel?:string){
  const numbers=values.flatMap((value,index)=>typeof value==='number'?[[value,index]]:[])
  if(!numbers.length)return []
  const sorted=numbers.slice().sort((a,b)=>a[0]-b[0])
  const selected=lastLabel?labels.indexOf(lastLabel):-1
  const high=sorted.at(-1)!
  const candidates:{name:string;index:number}[]=[]
  if(high[0]!==sorted[0][0])candidates.push({name:'Peak',index:high[1]})
  if(numbers.length>=5&&high[0]!==sorted[0][0])candidates.push({name:'Low',index:sorted[0][1]})
  if(selected>=0)candidates.push({name:'Latest',index:selected})
  const accepted:{name:string;index:number}[]=[]
  for(const candidate of candidates){
    const overlap=accepted.find(a=>Math.abs(a.index-candidate.index)<Math.max(2,Math.round(values.length/9)))
    if(!overlap)accepted.push(candidate)
  }
  return accepted.map(({name,index})=>({name,value:values[index],coord:[index,values[index]],label:{offset:[index>=labels.length-2?-19:index<=1?15:0,0]}}))
}
