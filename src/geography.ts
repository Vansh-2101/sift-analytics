// Schematic tile positions. Positions preserve rough adjacency and do not encode boundaries.
export const stateTiles = [
  ['Ladakh','LA',5,1],['Jammu and Kashmir','JK',4,1],['Himachal Pradesh','HP',5,2],
  ['Punjab','PB',3,2],['Chandigarh','CH',4,2],['Uttarakhand','UK',6,2],
  ['Rajasthan','RJ',3,4],['Haryana','HR',4,3],['Delhi','DL',5,3],['Uttar Pradesh','UP',6,3],
  ['Gujarat','GJ',2,5],['Madhya Pradesh','MP',4,5],['Bihar','BR',7,4],['Sikkim','SK',8,3],['Arunachal Pradesh','AR',11,3],
  ['Dadra and Nagar Haveli and Daman and Diu','DH',2,6],['Maharashtra','MH',3,6],['Chhattisgarh','CG',5,5],['Jharkhand','JH',7,5],
  ['West Bengal','WB',8,5],['Assam','AS',10,4],['Meghalaya','ML',9,4],['Nagaland','NL',11,4],
  ['Goa','GA',2,7],['Karnataka','KA',3,8],['Telangana','TS',4,7],['Odisha','OD',6,6],['Tripura','TR',9,5],['Manipur','MN',11,5],['Mizoram','MZ',10,6],
  ['Lakshadweep','LD',1,9],['Kerala','KL',3,10],['Tamil Nadu','TN',4,10],['Andhra Pradesh','AP',5,8],['Puducherry','PY',5,9],['Andaman and Nicobar Islands','AN',8,10],
] as const
export const cities:Record<string,string>={
  'mumbai':'Maharashtra','pune':'Maharashtra','nagpur':'Maharashtra','bengaluru':'Karnataka','bangalore':'Karnataka','mysuru':'Karnataka',
  'new delhi':'Delhi','chennai':'Tamil Nadu','coimbatore':'Tamil Nadu','hyderabad':'Telangana','ahmedabad':'Gujarat','surat':'Gujarat',
  'jaipur':'Rajasthan','jodhpur':'Rajasthan','lucknow':'Uttar Pradesh','noida':'Uttar Pradesh','kanpur':'Uttar Pradesh','varanasi':'Uttar Pradesh',
  'gurugram':'Haryana','gurgaon':'Haryana','kolkata':'West Bengal','kochi':'Kerala','thiruvananthapuram':'Kerala','patna':'Bihar',
  'bhopal':'Madhya Pradesh','indore':'Madhya Pradesh','bhubaneswar':'Odisha','guwahati':'Assam','amritsar':'Punjab','ranchi':'Jharkhand',
  'dehradun':'Uttarakhand','panaji':'Goa','vijayawada':'Andhra Pradesh','visakhapatnam':'Andhra Pradesh','pondicherry':'Puducherry',
}
