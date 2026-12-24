const fs=require('fs');
const src=fs.readFileSync(process.argv[2],'utf8');
function mkSheet(name,rows){ const s={name,rows:rows.map(r=>r.slice())};
 const width=()=>Math.max(0,...s.rows.map(r=>{let w=r.length;while(w>0&&(r[w-1]===''||r[w-1]==null))w--;return w;}));
 s.getName=()=>name; s.getLastRow=()=>{let n=s.rows.length;while(n>0&&s.rows[n-1].every(v=>v===''||v==null))n--;return n;}; s.getLastColumn=width;
 s.getRange=(r,c,nr=1,nc=1)=>({getValues:()=>{const o=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++){const v=(s.rows[r-1+i]||[])[c-1+j];row.push(v==null?'':v);}o.push(row);}return o;},
   getValue:()=>{const v=(s.rows[r-1]||[])[c-1];return v==null?'':v;},
   setValue:v=>{while(s.rows.length<r)s.rows.push([]);s.rows[r-1][c-1]=v;},
   setValues:vs=>{vs.forEach((row,i)=>row.forEach((v,j)=>{while(s.rows.length<r+i)s.rows.push([]);s.rows[r-1+i][c-1+j]=v;}));}});
 s.getDataRange=()=>s.getRange(1,1,s.getLastRow(),width());
 s.appendRow=a=>{s.rows.length=s.getLastRow();s.rows.push(a.slice());};
 s.deleteRow=r=>s.rows.splice(r-1,1); s.deleteRows=(r,n)=>s.rows.splice(r-1,n);
 return s;}
const sheets={};
const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>(sheets[n]=mkSheet(n,[]))};
global.SpreadsheetApp={getActiveSpreadsheet:()=>ss};
global.ContentService={createTextOutput:t=>({t,setMimeType(){return this;}}),MimeType:{JSON:1,TEXT:2}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
global.Logger={log(){}};
const api=new Function(src+';return {doGet,doPost};')();
const post=o=>JSON.parse(api.doPost({postData:{contents:JSON.stringify(o)}}).t);
const get=p=>JSON.parse(api.doGet({parameter:p}).t);
sheets.mastervault=mkSheet('mastervault',[['ID','City','Spot Name','Category','Notes','Status','Priority','Instagram URL','maps_url','Latitude','Longitude','parsed_query'],
 [1,'Paris','Louvre','Museum','', 'Pending','Normal','','https://maps.app.goo.gl/abc','48.86','2.33','q'],[2,'Rome','Colosseum','Sight','','Pending','Normal','','', '0','0','']]);
sheets.RegisteredUsers=mkSheet('RegisteredUsers',[['username'],['Raj'],['Maya']]);
sheets.History=mkSheet('History',[['t','u','m','s'],[1,'a','b','c'],[2,'a','b','c']]);
sheets.AppConfig=mkSheet('AppConfig',[['k','v'],['admin_purge_password','pw']]);
sheets.ItineraryVault=mkSheet('ItineraryVault',[['user','itin_id','data','last_updated','priority'],['Raj','t1','{"id":"t1","title":"A"}',new Date('2026-12-01'),false],['Raj','t2','{"id":"t2"}',new Date('2026-12-02'),false],['Maya','t9','{"id":"t9"}',new Date('2026-12-02'),false]]);
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
let r;
r=get({action:'check_user',name:'  raj '}); ok(r.exists===true&&r.name==='Raj'&&r.api===57,'check_user GET found '+JSON.stringify(r));
r=get({action:'check_user',name:'nobody'}); ok(r.exists===false&&r.name==='','check_user none');
r=post({action:'check_user',name:'MAYA'}); ok(r.exists===true&&r.name==='Maya','check_user POST');
r=get({}); ok(r[0].maps_url==='https://maps.app.goo.gl/abc'&&r[0].parsed_query==='q'&&r[1].maps_url==='','records maps_url '+r[0].maps_url);
r=post({action:'append_new_spot',user:'Raj',spot_name:'Eiffel',city:'Paris',maps_url:'https://www.google.com/maps/place/x/@48.858,2.294,17z',client_id:'add-1'});
ok(r.result==='success'&&r.id===3&&r.client_id==='add-1'&&!r.duplicate,'append new '+JSON.stringify(r));
const H=sheets.mastervault.rows[0]; ok(H.includes('client_id')&&H.includes('added_by'),'columns added '+H.join(','));
r=post({action:'append_new_spot',user:'Raj',spot_name:'Eiffel',city:'Paris',client_id:'add-1'}); ok(r.duplicate===true&&r.id===3&&sheets.mastervault.getLastRow()===4,'append duplicate skipped');
r=get({}); const e=r.find(x=>x.rowid===3); ok(e.added_by==='Raj'&&e.maps_url.includes('@48.858')&&e.latitude==='48.858','append wrote link/added_by/coords');
r=post({action:'append_new_spot',spot_name:'Old client'}); ok(r.result==='success'&&r.id===4,'append w/o client_id (old app)');
r=post({action:'ai_assist_write',user:'Maya',data:[{spotName:'A1',client_id:'ai-1'},{spotName:'A2',client_id:'ai-2'}]}); ok(r.count===2&&r.items[0].id===5&&r.items[1].id===6,'ai write '+JSON.stringify(r.items));
r=post({action:'ai_assist_write',user:'Maya',data:[{spotName:'A1',client_id:'ai-1'},{spotName:'A3',client_id:'ai-3'}]}); ok(r.items[0].duplicate&&r.items[0].id===5&&r.items[1].id===7,'ai retry dedup '+JSON.stringify(r.items));
r=post({action:'toggle_priority',rowId:1,value:'Starred',client_id:'w-1'}); ok(r.result==='success'&&r.id===1&&r.client_id==='w-1','toggle echo');
r=post({action:'update_status',rowId:99,value:'Done',client_id:'w-2'}); ok(r.result==='error'&&r.client_id==='w-2','update_status missing row echo');
r=post({action:'update_spot',rowId:2,fields:{maps_url:'maps.google.com/?q=41.89,12.49'},client_id:'e-1',user:'Raj'}); ok(r.result==='success'&&r.client_id==='e-1'&&r.changed.includes('maps_url'),'update_spot maps_url '+JSON.stringify(r));
r=post({action:'remove_spot',rowId:2,client_id:'e-2',user:'Maya'}); const Hm=sheets.mastervault.rows[0]; ok(r.client_id==='e-2'&&sheets.mastervault.rows[2][Hm.indexOf('removed_by')]==='Maya','remove_spot removed_by');
r=get({}); ok(!r.some(x=>x.rowid===2),'removed hidden');
r=post({action:'restore_spot',rowId:2,client_id:'e-3'}); ok(r.result==='success'&&get({}).some(x=>x.rowid===2),'restore');
// trips
r=post({action:'sync_itinerary',user:'Raj',itin_id:'t2',method:'delete'}); ok(r.result==='success'&&r.deleted_at,'trip delete');
r=get({action:'get_itineraries',user:'Raj'}); ok(Array.isArray(r)&&r.length===1&&r[0].itin_id==='t1','old shape skips tombstone');
r=get({action:'get_itineraries',user:'Raj',tombstones:'1'}); ok(r.itineraries.length===1&&r.tombstones.length===1&&r.tombstones[0].id==='t2','tombstones shape '+JSON.stringify(r.tombstones));
r=post({action:'sync_itinerary',user:'Raj',itin_id:'t2',method:'save',data:{id:'t2',title:'back'}}); r=get({action:'get_itineraries',user:'Raj',tombstones:'1'}); ok(r.itineraries.length===2&&r.tombstones.length===0,'save clears tombstone');
post({action:'sync_itinerary',user:'Raj',itin_id:'t2',method:'delete'});
// rename
r=post({action:'rename_user',old_name:'Raj',new_name:'maya'}); ok(r.result==='error'&&r.code==='name_taken','rename taken');
r=post({action:'rename_user',old_name:'Ghost',new_name:'Zed'}); ok(r.code==='not_found'&&!sheets.RegisteredUsers.rows.some(x=>x[0]==='Zed'),'rename missing never appends');
sheets.ItineraryVault.appendRow(['Rajesh','t1','{"id":"t1","title":"newer"}',new Date('2026-12-20'),false]);
r=post({action:'rename_user',old_name:'raj',new_name:'Rajesh'}); ok(r.result==='success'&&r.trips_moved===2&&r.duplicates_merged===1,'rename moves '+JSON.stringify(r));
r=get({action:'get_itineraries',user:'Rajesh',tombstones:'1'}); ok(r.itineraries.length===1&&r.itineraries[0].data.title==='newer'&&r.tombstones.length===1,'rename result trips '+JSON.stringify(r.itineraries.map(x=>x.data.title)));
ok(get({action:'check_user',name:'Raj'}).exists===false&&get({action:'check_user',name:'rajesh'}).exists,'registry renamed');
r=post({action:'rename_user',old_name:'Rajesh',new_name:'RAJESH'}); ok(r.result==='success'&&get({action:'get_itineraries',user:'RAJESH'}).length===1,'case-only rename');
// delete profile
const spotsBefore=sheets.mastervault.getLastRow();
r=post({action:'delete_my_profile',user:'RAJESH',confirm_name:'nope'}); ok(r.code==='confirm_mismatch','delete mismatch');
r=post({action:'delete_my_profile',user:'RAJESH',confirm_name:'rajesh'}); ok(r.trips_deleted===2&&r.profile_deleted===1&&sheets.mastervault.getLastRow()===spotsBefore&&sheets.ItineraryVault.rows.some(x=>x[0]==='Maya'),'delete profile '+JSON.stringify(r));
// purge
const usersBefore=sheets.RegisteredUsers.getLastRow();
r=post({action:'purge_server_history',password:'pw'}); ok(r.code==='confirm_required','purge needs confirm');
r=post({action:'purge_server_history',password:'bad',confirm:'PURGE'}); ok(r.result==='auth_failed','purge bad pw');
const hb=sheets.History.getLastRow()-1;
r=post({action:'purge_server_history',password:'pw',confirm:'PURGE'}); ok(r.result==='success'&&r.history_rows_deleted===hb&&r.users_kept===1&&sheets.RegisteredUsers.getLastRow()===usersBefore,'purge keeps users '+JSON.stringify(r));
r=post({action:'nope'}); ok(r.error==='Invalid Action Key','unknown action');
r=get({action:'get_users'}); ok(Array.isArray(r)&&r[0]==='Maya','get_users still works');
