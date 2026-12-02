(function(){
var firebaseConfig = window.firebaseConfig || {};

var $=function(i){return document.getElementById(i)};
var recs=[],editId=null,col=null,photos=[],files=[],sel={},lastList=[];
var configured=firebaseConfig.apiKey&&firebaseConfig.apiKey.indexOf("YOUR_")!==0&&window.firebase;

function note(t,bad){var m=$("msg");m.textContent=t;m.style.color=bad?"var(--er)":"var(--mu)";m.classList.toggle("hide",!t)}
function lsLoad(){try{return JSON.parse(localStorage.getItem("st_records")||"[]")}catch(e){return[]}}
function lsSave(){try{localStorage.setItem("st_records",JSON.stringify(recs))}catch(e){}}

/* ---- Storage layer: Firestore if configured, otherwise browser storage ---- */
var unsub=null;
function showApp(on){$("app").classList.toggle("hide",!on);$("login").classList.toggle("hide",on)}
function startData(){
  note("Connecting to Firebase…");
  unsub=col.onSnapshot(function(snap){
    recs=snap.docs.map(function(d){return d.data()});
    note("");
    render();
  },function(err){note("Firebase error: "+err.message+" (check your Firestore rules and config).",true)});
}
function stopData(){if(unsub){unsub();unsub=null}recs=[];render()}
if(configured){
  try{
    firebase.initializeApp(firebaseConfig);
    col=firebase.firestore().collection("solicitations");
    $("out").classList.remove("hide");
    firebase.auth().onAuthStateChanged(function(u){
      if(u){showApp(true);startData()}else{stopData();showApp(false)}
    });
  }catch(e){note("Firebase setup failed: "+e.message,true);col=null;recs=lsLoad();showApp(true)}
}else{
  recs=lsLoad();showApp(true);
  note("Firebase is not connected yet. Data is saved in this browser only. Paste your settings into firebase-config.js.",true);
}
function netUpdate(){var off=!navigator.onLine;$("offline").classList.toggle("hide",!off);$("lbtn").disabled=off}
window.addEventListener("online",netUpdate);window.addEventListener("offline",netUpdate);netUpdate();
$("lbtn").onclick=function(){
  var e=$("lerr");e.textContent="";
  var u=$("lu").value.trim(),p=$("lp").value;
  if(!u||!p){e.textContent="Enter your email and password.";return}
  if(!navigator.onLine){e.textContent="No internet connection. Please try again when you are online.";return}
  $("lbtn").disabled=true;
  firebase.auth().signInWithEmailAndPassword(u,p).then(function(){$("lp").value=""}).catch(function(err){
    e.textContent=err.code==="auth/network-request-failed"?"No internet connection. Please try again when you are online.":/invalid|wrong|not-found|credential/i.test(err.code+err.message)?"Wrong email or password.":err.message;
  }).then(netUpdate);
};
["lu","lp"].forEach(function(i){$(i).onkeydown=function(ev){if(ev.key==="Enter")$("lbtn").click()}});
$("showpw").onchange=function(){$("lp").type=this.checked?"text":"password"};
$("out").onclick=function(){firebase.auth().signOut()};
function put(r){
  if(col){col.doc(r.id).set(r).catch(function(e){note("Could not save: "+e.message,true)})}
  else{var i=recs.findIndex(function(x){return x.id===r.id});if(i>-1)recs[i]=r;else recs.unshift(r);lsSave();render()}
}
function remove(id){
  if(col){col.doc(id).delete().catch(function(e){note("Could not delete: "+e.message,true)})}
  else{recs=recs.filter(function(x){return x.id!==id});lsSave();render()}
}

function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function peso(n){return "₱"+(Number(n)||0).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2})}
function today(){var d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)}

function clearForm(){
  editId=null;["fName","fContact","fAmt","fFu","fRem"].forEach(function(i){$(i).value=""});
  photos=[];renderPrev();files=[];renderFiles();
  $("fDate").value=today();$("fType").selectedIndex=0;$("fSt").selectedIndex=0;
  $("fh").textContent="Add solicitation";$("cancel").classList.add("hide");$("save").textContent="Save record";
}
$("save").onclick=function(){
  var name=$("fName").value.trim();if(!name){alert("Please enter the solicitor's name.");$("fName").focus();return}
  put({id:editId||("r"+Date.now()+Math.floor(Math.random()*1000)),date:$("fDate").value||today(),name:name,type:$("fType").value,contact:$("fContact").value.trim(),amount:parseFloat($("fAmt").value)||0,fu:$("fFu").value,status:$("fSt").value,remarks:$("fRem").value.trim(),photos:photos.slice(),files:files.slice()});
  clearForm();
};
$("cancel").onclick=clearForm;
function edit(id){
  var r=recs.find(function(x){return x.id===id});if(!r)return;editId=id;
  $("fDate").value=r.date;$("fName").value=r.name;$("fType").value=r.type;$("fContact").value=r.contact;$("fAmt").value=r.amount||"";$("fFu").value=r.fu;$("fSt").value=r.status;$("fRem").value=r.remarks;photos=(r.photos||[]).slice();renderPrev();files=(r.files||[]).slice();renderFiles();
  $("fh").textContent="Edit solicitation";$("save").textContent="Update record";$("cancel").classList.remove("hide");
  window.scrollTo({top:0,behavior:"smooth"});
}
var fuOnly=false;
function isFu(r){return !!r.fu&&r.status==="Pending"}
function fuClass(r){if(!r.fu||r.status!=="Pending")return"";var t=today();if(r.fu<t)return"due";var d=(new Date(r.fu)-new Date(t))/864e5;return d<=3?"soon":""}
function render(){
  var q=$("q").value.toLowerCase(),ft=$("ft").value,fs=$("fs").value;
  var list=recs.filter(function(r){return(!fuOnly||isFu(r))&&(!ft||r.type===ft)&&(!fs||r.status===fs)&&(!q||(r.name+" "+r.contact+" "+r.remarks).toLowerCase().indexOf(q)>-1)});
  list.sort(function(a,b){return fuOnly?a.fu.localeCompare(b.fu):b.date.localeCompare(a.date)});
  lastList=list;
  var tot=0,pend=0,due=0,fu=0;recs.forEach(function(r){tot+=Number(r.amount)||0;if(isFu(r))fu++;if(r.status==="Pending")pend++;if(fuClass(r)==="due")due++});
  $("sTot").textContent=peso(tot);$("sCnt").textContent=recs.length;$("sPend").textContent=pend;$("sDue").textContent=due;$("sFu").textContent=fu;
  $("fuBtn").textContent=fuOnly?"Show all records":"Show follow-ups only";
  $("fuBtn").className=fuOnly?"p":"";$("fuCard").style.outline=fuOnly?"2px solid var(--ac)":"none";
  $("empty").textContent=fuOnly?"No follow-ups right now.":"No records yet. Add your first solicitation above.";
  $("empty").classList.toggle("hide",list.length>0);
  $("tb").innerHTML=list.map(function(r){
    return '<tr data-id="'+r.id+'"><td><input type="checkbox" class="sc" style="width:auto"'+(sel[r.id]?' checked':'')+'></td><td>'+esc(r.date)+'</td><td><b>'+esc(r.name)+'</b><br><span style="color:var(--mu)">'+esc(r.contact)+'</span></td><td>'+esc(r.type)+'</td><td>'+esc(r.remarks)+'</td>'+
    '<td><input type="number" min="0" step="0.01" class="ea" value="'+(r.amount||"")+'" placeholder="0.00"></td>'+
    '<td><input type="date" class="ef '+fuClass(r)+'" value="'+esc(r.fu)+'"></td>'+
    '<td><select class="es"><option'+(r.status==="Pending"?" selected":"")+'>Pending</option><option'+(r.status==="Given"?" selected":"")+'>Given</option><option'+(r.status==="Declined"?" selected":"")+'>Declined</option></select></td>'+
    '<td>'+(r.photos||[]).map(function(p,i){return '<img class="th" data-i="'+i+'" src="'+p+'" style="height:40px;border-radius:4px;margin-right:4px;cursor:pointer">'}).join("")+(r.files||[]).map(function(f,i){return '<button class="fl" data-i="'+i+'" title="'+esc(f.name)+'" style="display:block;margin-top:4px;padding:3px 8px;font-size:12px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">📎 '+esc(f.name)+'</button>'}).join("")+'</td>'+
    '<td style="white-space:nowrap"><button class="be">Edit</button> <button class="bd d">Delete</button></td></tr>';
  }).join("");
  updSel();
}
$("tb").addEventListener("change",function(e){
  if(e.target.classList.contains("sc")){var sid=e.target.closest("tr").dataset.id;if(e.target.checked)sel[sid]=1;else delete sel[sid];updSel();return}
  var tr=e.target.closest("tr");if(!tr)return;var r=recs.find(function(x){return x.id===tr.dataset.id});if(!r)return;
  var n=Object.assign({},r);
  if(e.target.classList.contains("ea"))n.amount=parseFloat(e.target.value)||0;
  else if(e.target.classList.contains("ef"))n.fu=e.target.value;
  else if(e.target.classList.contains("es"))n.status=e.target.value;
  put(n);
});
$("tb").addEventListener("click",function(e){
  var tr=e.target.closest("tr");if(!tr)return;var id=tr.dataset.id;
  if(e.target.classList.contains("be"))edit(id);
  if(e.target.classList.contains("th")){var rr=recs.find(function(x){return x.id===id});if(rr)openViewer(rr.photos[+e.target.dataset.i])}
  if(e.target.classList.contains("fl")){var r2=recs.find(function(x){return x.id===id});if(r2)dl(r2.files[+e.target.dataset.i])}
  if(e.target.classList.contains("bd")&&confirm("Delete this record?"))remove(id);
});
function toggleFu(){fuOnly=!fuOnly;render()}
$("fuBtn").onclick=toggleFu;$("fuCard").onclick=toggleFu;
["q","ft","fs"].forEach(function(i){$(i).oninput=render});

function selIds(){return Object.keys(sel).filter(function(id){return sel[id]&&recs.some(function(r){return r.id===id})})}
function updSel(){
  var n=selIds().length;
  $("csv").textContent=n?"Export CSV ("+n+" selected)":"Export CSV";
  $("xls").textContent=n?"Export Excel ("+n+" selected)":"Export Excel";
  $("clrSel").classList.toggle("hide",!n);
  $("selAll").checked=lastList.length>0&&lastList.every(function(r){return sel[r.id]});
}
$("selAll").onchange=function(){var on=this.checked;lastList.forEach(function(r){if(on)sel[r.id]=1;else delete sel[r.id]});render()};
$("clrSel").onclick=function(){sel={};render()};

/* Exports only the ticked records; if none are ticked, exports what is currently shown */
function exportRows(){
  var ids=selIds(),list=ids.length?recs.filter(function(r){return sel[r.id]}):lastList.slice();
  list.sort(function(a,b){return b.date.localeCompare(a.date)});
  var rows=[["Date","Name","Type","Contact","Remarks","Amount Given (PHP)","Follow-up","Status"]],tot=0;
  list.forEach(function(r){tot+=Number(r.amount)||0;rows.push([r.date,r.name,r.type,r.contact,r.remarks,Number(r.amount)||0,r.fu,r.status])});
  rows.push(["","","","","TOTAL",tot,"",""]);
  return {rows:rows,count:list.length};
}
$("csv").onclick=function(){
  var x=exportRows();if(!x.count){alert("No records to export.");return}
  var t=x.rows.map(function(r){return r.map(function(c){return '"'+String(c==null?"":c).replace(/"/g,'""')+'"'}).join(",")}).join("\n");
  var a=document.createElement("a");a.href="data:text/csv;charset=utf-8,\ufeff"+encodeURIComponent(t);a.download="solicit-track.csv";a.click();
};
$("xls").onclick=function(){
  var x=exportRows();if(!x.count){alert("No records to export.");return}
  if(!window.XLSX){alert("Excel export needs internet to load its tools. Try again online, or use Export CSV.");return}
  var ws=XLSX.utils.aoa_to_sheet(x.rows);
  ws["!cols"]=[{wch:12},{wch:28},{wch:20},{wch:16},{wch:40},{wch:18},{wch:12},{wch:10}];
  var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Solicitations");XLSX.writeFile(wb,"solicit-track.xlsx");
};

/* ---- Photos: camera / upload, compressed to fit Firestore ---- */
function openViewer(src){$("vimg").src=src;$("viewer").classList.remove("hide")}
$("viewer").onclick=function(){this.classList.add("hide");$("vimg").src=""};
function shrink(file){return new Promise(function(res,rej){var fr=new FileReader();fr.onerror=rej;fr.onload=function(){var im=new Image();im.onerror=rej;im.onload=function(){var k=Math.min(1,1000/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",0.6))};im.src=fr.result};fr.readAsDataURL(file)})}
function renderPrev(){
  $("prev").innerHTML=photos.map(function(p,i){return '<div class="thumb"><img src="'+p+'" data-i="'+i+'"><button type="button" class="d" data-i="'+i+'" title="Remove">×</button></div>'}).join("");
}
async function addFiles(files){
  for(var f of Array.from(files)){
    if(photos.length>=3){alert("Maximum of 3 photos per record.");break}
    try{
      var d=await shrink(f);
      if(used()+d.length>900000){alert("Not enough space left in this record. Remove a photo or file first.");break}
      photos.push(d);scanName(f);
    }catch(e){alert("Could not read that image.")}
  }
  renderPrev();
}
$("upBtn").onclick=function(){$("upIn").click()};
["upIn"].forEach(function(id){$(id).onchange=function(){var inp=this;addFiles(inp.files).then(function(){inp.value=""})}});
$("prev").onclick=function(e){
  var i=e.target.dataset.i;if(i==null)return;
  if(e.target.tagName==="BUTTON"){photos.splice(+i,1);renderPrev()}else openViewer(photos[+i]);
};

/* ---- Auto-scan a photo (OCR) to fill in the name ---- */
function cleanName(s){return s.replace(/\s+/g," ").replace(/[,:;.\-]+$/,"").trim()}
function looksName(l){var w=l.split(/\s+/);return /^[A-Za-z.\-' ]{5,50}$/.test(l)&&w.length>=2&&w.length<=6}
function guessName(text){
  var lines=text.split(/\r?\n/).map(function(l){return l.replace(/[^A-Za-z0-9\s.,'\-:]/g,"").trim()}).filter(function(l){return l.length>2});
  var i,j,m;
  for(i=0;i<lines.length;i++){
    m=lines[i].match(/^(?:name|from|requested by|requesting party|solicitor)\s*[:\-]\s*(.{3,60})$/i);
    if(m)return cleanName(m[1]);
  }
  for(i=0;i<lines.length;i++){
    if(/^(respectfully|very truly|sincerely|yours truly|thank you)/i.test(lines[i])){
      for(j=i+1;j<Math.min(i+4,lines.length);j++)if(looksName(lines[j]))return cleanName(lines[j]);
    }
  }
  return "";
}
async function scanName(file){
  var msg=$("scanMsg");
  if(!window.Tesseract||$("fName").value.trim())return;
  msg.textContent="Scanning document for the name…";
  try{
    var r=await Tesseract.recognize(file,"eng"),n=guessName(r.data.text||"");
    if(n&&!$("fName").value.trim()){$("fName").value=n;msg.textContent="Name filled from the scan: "+n+". Please check it.";}
    else msg.textContent=n?"":"Could not find a name in the scan. Please type it.";
  }catch(e){msg.textContent="Scan failed (it needs internet). Please type the name."}
}

/* ---- Auto-scan attached PDF / DOCX / TXT files for the name ---- */
if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
async function scanDoc(file){
  var msg=$("scanMsg"),ext=(file.name.split(".").pop()||"").toLowerCase();
  if($("fName").value.trim())return;
  if(["pdf","docx","txt","csv"].indexOf(ext)<0){msg.textContent="Auto-scan works for PDF, DOCX and TXT files. Please type the name for "+file.name+".";return}
  msg.textContent="Scanning "+file.name+" for the name…";
  try{
    var text="";
    if(ext==="pdf"){
      if(!window.pdfjsLib)throw new Error("pdf.js missing");
      var pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
      var pg=await pdf.getPage(1),tc=await pg.getTextContent(),lines=[],cur="",y=null;
      tc.items.forEach(function(it){var iy=it.transform[5];if(y!==null&&Math.abs(iy-y)>2){lines.push(cur);cur=""}cur+=it.str+" ";y=iy});
      lines.push(cur);text=lines.join("\n");
      if(text.replace(/\s/g,"").length<20&&window.Tesseract){
        var vp=pg.getViewport({scale:2}),cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;
        await pg.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
        text=(await Tesseract.recognize(cv,"eng")).data.text;
      }
    }else if(ext==="docx"){
      if(!window.mammoth)throw new Error("mammoth missing");
      text=(await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value;
    }else text=await file.text();
    var n=guessName(text);
    if(n&&!$("fName").value.trim()){$("fName").value=n;msg.textContent="Name filled from "+file.name+": "+n+". Please check it.";}
    else msg.textContent=n?"":"Could not find a name in "+file.name+". Please type it.";
  }catch(e){msg.textContent="Could not scan "+file.name+" (it needs internet). Please type the name."}
}

/* ---- Attach files (PDF, Word, Excel, etc.) ---- */
function used(){return photos.concat(files.map(function(f){return f.data})).reduce(function(a,p){return a+p.length},0)}
function dl(f){if(!f)return;var a=document.createElement("a");a.href=f.data;a.download=f.name;document.body.appendChild(a);a.click();a.remove()}
function fsize(n){return n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function renderFiles(){
  $("fprev").innerHTML=files.map(function(f,i){return '<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><a href="#" data-i="'+i+'">📎 '+esc(f.name)+'</a><span style="color:var(--mu);font-size:12px">'+fsize(f.size)+'</span><button type="button" class="d" data-i="'+i+'" style="padding:0 8px">×</button></div>'}).join("");
}
function readFile(file){return new Promise(function(res,rej){var fr=new FileReader();fr.onerror=rej;fr.onload=function(){res(fr.result)};fr.readAsDataURL(file)})}
async function addDocs(list){
  for(var f of Array.from(list)){
    if(files.length>=5){alert("Maximum of 5 files per record.");break}
    try{
      var d=await readFile(f);
      if(used()+d.length>900000){alert(f.name+" is too big. Each record can hold roughly 650 KB of photos and files together.");continue}
      files.push({name:f.name,type:f.type,size:f.size,data:d});scanDoc(f);
    }catch(e){alert("Could not read "+f.name)}
  }
  renderFiles();
}
$("fileBtn").onclick=function(){$("fileIn").click()};
$("fileIn").onchange=function(){var inp=this;addDocs(inp.files).then(function(){inp.value=""})};
$("fprev").onclick=function(e){var i=e.target.dataset.i;if(i==null)return;e.preventDefault();if(e.target.tagName==="BUTTON"){files.splice(+i,1);renderFiles()}else dl(files[+i])};

clearForm();render();
})();
