const date = (month:number,day:number) => '2025-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0')
export const sampleNames:Record<string,string> = {sales:'Retail sales.csv',hr:'People analytics.csv',survey:'Customer feedback.csv',series:'Daily traffic.csv',bank:'Bank statement.csv',messy:'Messy orders.csv'}
export function fixture(kind:string):string {
  if(kind==='sales'){
    const months=[42,47,44,56,52,61,58,68,54,77,82,96]
    const states=['Maharashtra','Karnataka','Delhi','Tamil Nadu']
    const products=['Home & Living','Electronics','Accessories','Office']
    return ['order_date,region,product,revenue,units,customer_id,order_id,noise',...months.flatMap((total,m)=>states.flatMap((state,s)=>products.flatMap((product,p)=>[0,1,2,3,4,5,6,7].map((i)=>{
      const id=m*128+s*32+p*8+i+1
      const units=(s+1)*2+p+i+1
      return [date(m+1, i+7),state,product,(total*1000*(4-s)*(4-p))/800,units,'C'+(id%73),'O'+id,(Math.imul(id,2654435761)>>>0)%101].join(',')
    }))))].join('\n')
  }
  if(kind==='hr') return ['employee_id,department,salary,tenure,attrition',...Array.from({length:120},(_,i)=>[i+1,['Engineering','Sales','Operations'][i%3],42000+(i%3===0?28000:0)+i*200,i%11,i%7===0?'Yes':'No'].join(','))].join('\n')
  if(kind==='survey') return ['respondent_id,satisfaction,channel,feedback',...Array.from({length:180},(_,i)=>[i+1,1+i%5,['Email','In store','Website'][i%3],['Helpful service','Delivery was slow','Great selection','Easy checkout','Price was fair'][i%5]].join(','))].join('\n')
  if(kind==='series') return ['date,visits',...Array.from({length:168},(_,i)=>[new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10),800+i*3+(i%7)*60+(i===79?1100:0)].join(','))].join('\n')
  if(kind==='bank') return ['transaction_date,merchant,debit,credit,balance,account',...Array.from({length:48},(_,i)=>[date(1+Math.floor(i/24),1+i%24),['Transit','Grocery','Payroll','Utilities'][i%4],i%4===2?0:50+i*5,i%4===2?1500:0,10000+i*140,'Checking'].join(','))].join('\n')
  return 'date,product,revenue\n2025-01-01,Desk,1200\n02/01/2025, Chair ,850\n02/01/2025, Chair ,850\n03-01-2025,Desk,bad\n2025/01/04,Desk,500\n2025-01-05,Table,-400\n,,'
}
