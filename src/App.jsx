import { useState, useRef, useEffect, Fragment } from "react";
import { createClient } from "@supabase/supabase-js";

// ─── DATA ────────────────────────────────────────────────────────────────────
// Λογαριασμοί ΜΟΝΟ για τη δοκιμαστική λειτουργία (?demo=1). Δεν είναι πραγματικοί κωδικοί.
const DEMO_USERS = [
  { id:1, username:"admin",      password:"demo1234", role:"admin",     name:"Διοίκηση",   initials:"Δ" },
  { id:2, username:"grammateia", password:"demo1234", role:"secretary", name:"Γραμματεία", initials:"Γ" },
  { id:3, username:"vrefikoA",   password:"demo1234", role:"teacher",   name:"Δασκάλα Βρεφικού Α", initials:"ΒΑ", tmima_id:"vr-a", tmima:"Βρεφικό Α" },
  { id:4, username:"vrefikoB",   password:"demo1234", role:"teacher",   name:"Δασκάλα Βρεφικού Β", initials:"ΒΒ", tmima_id:"vr-b", tmima:"Βρεφικό Β" },
  { id:5, username:"vrefikoC",   password:"demo1234", role:"teacher",   name:"Δασκάλα Βρεφικού Γ", initials:"ΒΓ", tmima_id:"vr-c", tmima:"Βρεφικό Γ" },
  { id:6, username:"paidikoA",   password:"demo1234", role:"teacher",   name:"Δασκάλα Παιδικού Α", initials:"ΠΑ", tmima_id:"pa-a", tmima:"Παιδικό Α" },
  { id:7, username:"paidikoB",   password:"demo1234", role:"teacher",   name:"Δασκάλα Παιδικού Β", initials:"ΠΒ", tmima_id:"pa-b", tmima:"Παιδικό Β" },
];
// Προτεινόμενοι λογαριασμοί προσωπικού — δημιουργούνται με ένα κουμπί από τη σελίδα «Χρήστες»
// (οι κωδικοί παράγονται τυχαία εκείνη τη στιγμή, δεν υπάρχουν στον κώδικα).
const DEFAULT_STAFF = [
  { username:"grammateia", role:"secretary", name:"Γραμματεία", initials:"Γ" },
  { username:"vrefikoa",   role:"teacher", name:"Δασκάλα Βρεφικού Α", initials:"ΒΑ", tmima_id:"vr-a" },
  { username:"vrefikob",   role:"teacher", name:"Δασκάλα Βρεφικού Β", initials:"ΒΒ", tmima_id:"vr-b" },
  { username:"vrefikoc",   role:"teacher", name:"Δασκάλα Βρεφικού Γ", initials:"ΒΓ", tmima_id:"vr-c" },
  { username:"paidikoa",   role:"teacher", name:"Δασκάλα Παιδικού Α", initials:"ΠΑ", tmima_id:"pa-a" },
  { username:"paidikob",   role:"teacher", name:"Δασκάλα Παιδικού Β", initials:"ΠΒ", tmima_id:"pa-b" },
];



// Τα τμήματα φορτώνονται από τη βάση (πίνακας «tmimata») και τροποποιούνται από τη σελίδα «Τμήματα».
// Αυτά εδώ είναι μόνο οι αρχικές τιμές (και για τη δοκιμαστική λειτουργία). Δεν υπάρχει όριο παιδιών.
const TMIMATA_DEFAULT = [
  { id:"vr-a", name:"Βρεφικό Α", type:"vrefiko", teacher:"", color:"#7CB9A0", fee:350 },
  { id:"vr-b", name:"Βρεφικό Β", type:"vrefiko", teacher:"", color:"#9BBDD4", fee:350 },
  { id:"vr-c", name:"Βρεφικό Γ", type:"vrefiko", teacher:"", color:"#C4A882", fee:350 },
  { id:"pa-a", name:"Παιδικό Α", type:"paidiko", teacher:"", color:"#A8C5A0", fee:280 },
  { id:"pa-b", name:"Παιδικό Β", type:"paidiko", teacher:"", color:"#C9B8A8", fee:280 },
];
const TMIMATA = TMIMATA_DEFAULT.map(t=>({...t}));     // ζωντανή λίστα· ενημερώνεται «επί τόπου»
const TM_STATE = { loaded:false, error:"" };
const TM_COLORS = ["#7CB9A0","#9BBDD4","#C4A882","#A8C5A0","#C9B8A8","#E0A3A3","#B7A3E0","#E0C46C","#6FB3C9","#D98E73"];
const tmName = (id) => TMIMATA.find(t=>t.id===id)?.name || "";

const localISO = (d=new Date()) => { const z=n=>String(n).padStart(2,"0"); return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`; };
const TODAY = localISO();
const todayGR = new Date().toLocaleDateString("el-GR",{weekday:"long",day:"numeric",month:"long",year:"numeric"});

// Τα παιδιά προστίθενται από το Μητρώο (κενό μέχρι να καταχωρηθούν πραγματικά)
const genKids = () => [];

// ─── ΔΟΚΙΜΑΣΤΙΚΑ ΔΕΔΟΜΕΝΑ (εμφανίζονται ΜΟΝΟ αν η διεύθυνση τελειώνει σε ?demo=1) ───
const DEMO = (()=>{ try { return /[?&]demo=1/.test(window.location.search); } catch { return false; } })();
function genDemoKids(){
  let seed = 20261009;
  const rnd = () => { seed = (seed*1664525 + 1013904223) % 4294967296; return seed/4294967296; };
  const pick = a => a[Math.floor(rnd()*a.length)];
  const shuffle = a => { const b=[...a]; for(let i=b.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } return b; };
  const boys=["Γιώργος","Νίκος","Δημήτρης","Κώστας","Αλέξανδρος","Μάριος","Θανάσης","Παναγιώτης","Χρήστος","Στέλιος","Άγγελος","Ορέστης","Φίλιππος","Λευτέρης"];
  const girls=["Μαρία","Ελένη","Σοφία","Αθηνά","Κατερίνα","Δήμητρα","Ειρήνη","Αναστασία","Χριστίνα","Ζωή","Ελίνα","Βασιλική","Ιωάννα","Φωτεινή"];
  const dads=["Γιάννης","Κώστας","Δημήτρης","Νίκος","Βασίλης","Αντώνης","Θοδωρής","Παύλος","Στάθης","Μιχάλης","Χάρης","Σάκης"];
  const moms=["Άννα","Μαρίνα","Εύα","Δέσποινα","Βάσω","Κική","Νάντια","Ρένα","Λία","Τζένη","Σίσσυ","Μαριλένα"];
  const fam=[["Παπαδόπουλος","Παπαδοπούλου"],["Γεωργίου","Γεωργίου"],["Νικολάου","Νικολάου"],["Ιωαννίδης","Ιωαννίδου"],["Καραγιάννης","Καραγιάννη"],["Δημητρίου","Δημητρίου"],["Αντωνίου","Αντωνίου"],["Παππάς","Παππά"],["Βασιλείου","Βασιλείου"],["Οικονόμου","Οικονόμου"],["Μαυρίδης","Μαυρίδου"],["Κωνσταντίνου","Κωνσταντίνου"],["Αθανασίου","Αθανασίου"],["Χρήστου","Χρήστου"],["Σταύρου","Σταύρου"],["Τσακίρης","Τσακίρη"],["Ζαχαρίου","Ζαχαρίου"],["Πετρίδης","Πετρίδου"],["Λαζαρίδης","Λαζαρίδου"],["Καλλιάνης","Καλλιάνη"],["Θεοδώρου","Θεοδώρου"],["Μιχαηλίδης","Μιχαηλίδου"],["Ξενίδης","Ξενίδου"],["Βλάχος","Βλάχου"],["Αναγνώστου","Αναγνώστου"],["Φωτίου","Φωτίου"],["Σιδηρόπουλος","Σιδηροπούλου"],["Ράπτης","Ράπτη"],["Κυριακίδης","Κυριακίδου"],["Τριανταφύλλου","Τριανταφύλλου"],["Γκούμας","Γκούμα"],["Τόλιος","Τόλιου"],["Μπίρος","Μπίρου"],["Σαββίδης","Σαββίδου"],["Καρανίκας","Καρανίκα"],["Δρόσος","Δρόσου"],["Ευαγγέλου","Ευαγγέλου"],["Ψαρράς","Ψαρρά"],["Κατσαρός","Κατσαρού"],["Μπακάλης","Μπακάλη"],["Τζήκας","Τζήκα"],["Λιάκος","Λιάκου"],["Χατζής","Χατζή"],["Παύλου","Παύλου"],["Μηλιώτης","Μηλιώτη"],["Σπανός","Σπανού"],["Αργυρίου","Αργυρίου"],["Κοσμίδης","Κοσμίδου"],["Τσιτσάνης","Τσιτσάνη"],["Ρήγας","Ρήγα"],["Μπουρνάς","Μπουρνά"],["Καζάκος","Καζάκου"],["Στεφάνου","Στεφάνου"],["Ζέρβας","Ζέρβα"],["Τσολάκης","Τσολάκη"],["Γαλάνης","Γαλάνη"]];
  const places=[["Λαγκαδάς","57200"],["Κολχικό","57200"],["Σωχός","57300"],["Λαγκαδάς","57200"],["Λαγκαδικιά","57200"]];
  const streets=["Εθνικής Αντιστάσεως","Μεγάλου Αλεξάνδρου","Αγίου Δημητρίου","Ελευθερίας","Βενιζέλου","Κεντρική","Ηρώων","Ολύμπου"];
  const jobs=["Μηχανικός","Δάσκαλος","Έμπορος","Γιατρός","Αγρότης","Υπάλληλος","Λογιστής","Ιδιωτικός υπάλληλος","Δικηγόρος","Τεχνίτης","Φαρμακοποιός","Αστυνομικός"];
  const allergies=["ΟΥΔΕΝ","ΟΥΔΕΝ","ΟΥΔΕΝ","ΟΥΔΕΝ","ΟΥΔΕΝ","ΟΥΔΕΝ","Αλλεργία στο αυγό","Δυσανεξία στη λακτόζη","Άσθμα (ανταπόκριση με συσκευή)","Αλλεργία στους ξηρούς καρπούς"];
  const meals=["Έφαγε κανονικά","Έφαγε κανονικά","Έφαγε πολύ καλά","Έφαγε λίγο","Δεν έφαγε"];
  const sleeps=["30 λεπτά","1 ώρα","1:30","2 ώρες","2:30","3 ώρες","Δεν κοιμήθηκε"];
  const moods=["😊 Χαρούμενο","😄 Πολύ χαρούμενο","😊 Χαρούμενο","😐 Ουδέτερο","😴 Κουρασμένο"];
  const notes=["Σήμερα έπαιξε πολύ με τα τουβλάκια.","Είχε λίγο κλάμα το πρωί αλλά ηρέμησε γρήγορα.","Τραγούδησε μαζί με τους φίλους του.","Ζωγράφισε ένα όμορφο σχέδιο!","Ήταν πολύ κοινωνικό και χαρούμενο.","","",""];
  const dateOffset = (days)=>{ const d=new Date(); d.setDate(d.getDate()-days); return localISO(d); };
  const plan=[["vr-a",10],["vr-b",10],["vr-c",10],["pa-a",13],["pa-b",13]];
  const families=shuffle(fam);
  const out=[]; let n=0;
  plan.forEach(([tid,count])=>{
    const t=TMIMATA.find(x=>x.id===tid);
    for(let i=0;i<count;i++){
      const [fm,ff]=families[n % families.length];
      const isGirl = rnd()<0.5;
      const first = isGirl?pick(girls):pick(boys);
      const ageDays = t.type==="vrefiko" ? 200+Math.floor(rnd()*620) : 930+Math.floor(rnd()*900);
      const [town,tk]=pick(places);
      const present = rnd()<0.78;
      const paid = rnd()<0.55;
      const phone = () => "69"+String(10000000+Math.floor(rnd()*89999999));
      const id = 9000+n;
      const kid = {
        id, name:`${first} ${fm}`, birthdate:dateOffset(ageDays), topos_katoikias:town, odos:pick(streets), arithmos:String(1+Math.floor(rnd()*80)), tk, tilefono_oikias:"23940"+String(10000+Math.floor(rnd()*89999)),
        tmima:tid,
        pat_name:`${pick(dads)} ${fm}`, pat_kinito:phone(), pat_epaggelma:pick(jobs), pat_ergasia:"", pat_afm:String(100000000+Math.floor(rnd()*899999999)), pat_doy:"Λαγκαδά", pat_email:`pateras${n+1}@example.com`,
        mit_name:`${pick(moms)} ${ff}`, mit_kinito:phone(), mit_epaggelma:pick(jobs), mit_ergasia:"", mit_afm:String(100000000+Math.floor(rnd()*899999999)), mit_doy:"Λαγκαδά", mit_email:`mitera${n+1}@example.com`,
        pappous_name:"", pappous_kinito:"", giagia_name: rnd()<0.5?`${pick(moms)} ${ff}`:"", giagia_kinito: "",
        ep1_name:"", ep1_kinito:"", ep2_name:"", ep2_kinito:"", ep3_name:"", ep3_kinito:"", ep4_name:"", ep4_kinito:"",
        iatrika:pick(allergies),
        scholiko: rnd()<0.35?"yes":"no", ora_afixis:"08:00", ora_anaxorisis:"15:00",
        mesimeri: rnd()<0.8?"yes":"no",
        parent_username: n<3?"gonea"+(n+1):"", parent_password: n<3?"Gonea!2026":"",
        par_espa_baba:rnd()<0.7, par_espa_baba_date:null, par_espa_baba_hist:[],
        par_espa_mama:rnd()<0.7, par_espa_mama_date:null, par_espa_mama_hist:[],
        par_did_baba:rnd()<0.6,  par_did_baba_date:null,  par_did_baba_hist:[],
        par_did_mama:rnd()<0.6,  par_did_mama_date:null,  par_did_mama_hist:[],
        par_erg_apodeixi:rnd()<0.8, par_erg_apodeixi_date:null, par_erg_apodeixi_hist:[],
        par_erg_timolog:rnd()<0.5,  par_erg_timolog_date:null,  par_erg_timolog_hist:[],
        present, didaktra:paid?"paid":"pending", amount:t.type==="vrefiko"?350:280,
        daily_reports:[], messages:[], docs:[],
      };
      // Δελτία: σήμερα (για όσα είναι παρόντα) + μερικές προηγούμενες μέρες
      [0,1,2].forEach(back=>{
        if(back===0 && !present) return;
        if(back>0 && rnd()<0.25) return;
        kid.daily_reports.push({
          date: back===0?TODAY:dateOffset(back),
          prwino:pick(meals), mesimeri:pick(meals), apogeyma:pick(meals), ypnos:rnd()<0.85?"Ναι":"Όχι", ypnos_notes:rnd()<0.6?"Κοιμήθηκε "+pick(sleeps.slice(0,6)):"",
          drastiriotita:true, proaulismos:rnd()<0.8, mood:pick(moods), notes:pick(notes), media:[],
        });
      });
      out.push(kid); n++;
    }
  });
  return out;
}
const KIDS0 = DEMO ? genDemoKids() : genKids();

const GALLERY_ITEMS = [];

const EVENTS = [];

const ACADEMY = [];

const SEC_MSGS = [];

const ROUTES = [];

// ─── ΣΥΝΔΕΣΗ ΜΕ ΒΑΣΗ ΔΕΔΟΜΕΝΩΝ (Supabase) ──────────────────────────────────────
// Το URL και το «publishable» κλειδί είναι δημόσια εξ ορισμού. Η ασφάλεια των δεδομένων
// προέρχεται από τους κανόνες (RLS) μέσα στη βάση, όχι από την απόκρυψη του κλειδιού.
const SB_URL = "https://wqwrehdmwzqpdvqdtbvx.supabase.co";
const SB_KEY = "sb_publishable_VioUUk4a6IKQyxHFrRHYLA_DqFp-8lk";
const REMEMBER_KEY = "oneiro_remember";
const store = (kind) => { try { return window[kind]; } catch { return null; } };
const sGet = (kind,k) => { try { return store(kind).getItem(k); } catch { return null; } };
const sSet = (kind,k,v) => { try { store(kind).setItem(k,v); } catch {} };
const sDel = (kind,k) => { try { store(kind).removeItem(k); } catch {} };
// Αν ο χρήστης δεν θέλει «Να με θυμάσαι», η σύνδεση κρατιέται μόνο όσο είναι ανοιχτή η καρτέλα.
const sbStorage = {
  getItem: (k) => sGet("localStorage",k) ?? sGet("sessionStorage",k),
  setItem: (k,v) => { sDel("localStorage",k); sDel("sessionStorage",k); sSet(sGet("localStorage",REMEMBER_KEY)==="1"?"localStorage":"sessionStorage",k,v); },
  removeItem: (k) => { sDel("localStorage",k); sDel("sessionStorage",k); },
};
const sb = DEMO ? null : createClient(SB_URL, SB_KEY, { auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:false, storage:sbStorage } });

// Το όνομα χρήστη γίνεται εσωτερικό «email» (δεν στέλνεται ποτέ email)
const emailOf = (u) => `${String(u||"").trim().toLowerCase()}@oneirochora.app`;
// Τα παιδιά ενός γονέα (αδέρφια): child_ids αν υπάρχει, αλλιώς το παλιό child_id
const childIdsOf = (p) => (Array.isArray(p.child_ids) && p.child_ids.length) ? p.child_ids.map(Number) : (p.child_id==null?[]:[Number(p.child_id)]);
const toUser = (p) => { const ids = childIdsOf(p); return {
  id:p.id, username:p.username, role:p.role, name:p.name,
  initials:p.initials || (p.name||"?").trim().charAt(0),
  tmima_id:p.tmima_id||undefined, tmima:tmName(p.tmima_id)||undefined,
  child_id: ids.length?ids[0]:undefined,
  child_ids: ids,
}; };

async function sbLoadTmimata(){
  const { data, error } = await sb.from("tmimata").select("*").order("sort",{ascending:true}).order("created_at",{ascending:true});
  if(error){ TM_STATE.error = error.message || String(error); return false; }     // ο πίνακας δεν υπάρχει ακόμα → μένουν τα αρχικά
  TMIMATA.splice(0, TMIMATA.length, ...data.map(r=>({ id:r.id, name:r.name, type:r.type==="vrefiko"?"vrefiko":"paidiko", teacher:r.teacher||"", color:r.color||"#7CB9A0", fee:Number(r.fee)||0 })));
  TM_STATE.loaded = true; TM_STATE.error = "";
  return true;
}

// Κλήση στη λειτουργία διαχείρισης χρηστών (δημιουργία/αλλαγή/διαγραφή λογαριασμών)
async function sbAdmin(action, payload){
  const { data, error } = await sb.functions.invoke("manage-users", { body:{ action, ...payload } });
  if(error){
    let msg = error.message || "Άγνωστο σφάλμα";
    try { const j = await error.context.json(); if(j?.error) msg = j.error; } catch {}
    throw new Error(msg);
  }
  if(data?.error) throw new Error(data.error);
  return data;
}

// Ποια πεδία του παιδιού είναι «ευαίσθητα» (μόνο Διοίκηση/Γραμματεία)
const PRIVATE_RE = /^(pat_afm|pat_doy|mit_afm|mit_doy|didaktra|amount|par_.*)$/;
const NOT_STORED = new Set(["id","daily_reports","parent_password"]);
const stable = (o) => JSON.stringify(o, (k,v)=> (v && typeof v==="object" && !Array.isArray(v)) ? Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])) : v);
// Οι φωτογραφίες από τον υπολογιστή (blob:) δεν αποθηκεύονται — έρχεται σύντομα με πραγματικό ανέβασμα
const cleanReport = (r) => { const { date, ...rest } = r; return { ...rest, media:(rest.media||[]).filter(m=>m && (m.path || (m.url && !String(m.url).startsWith("blob:")))) }; };
function splitKid(k){
  const core={}, priv={};
  for(const [key,val] of Object.entries(k)){
    if(NOT_STORED.has(key)) continue;
    if(PRIVATE_RE.test(key)) priv[key]=val; else core[key]=val;
  }
  core.present_date = TODAY;   // η «παρουσία» ισχύει μόνο για τη σημερινή μέρα
  return { core, priv };
}
async function fetchAllRows(build){
  const out=[];
  for(let from=0;;from+=1000){
    const { data, error } = await build().range(from, from+999);
    if(error) throw error;
    out.push(...data);
    if(data.length<1000) break;
  }
  return out;
}
async function sbLoadKids(role){
  const office = role==="admin"||role==="secretary";
  const since = localISO(new Date(Date.now()-60*864e5));
  const [kr, pr, rr] = await Promise.all([
    fetchAllRows(()=>sb.from("kids").select("id,tmima,data").order("id")),
    office ? fetchAllRows(()=>sb.from("kids_private").select("kid_id,data").order("kid_id")) : Promise.resolve([]),
    fetchAllRows(()=>sb.from("daily_reports").select("kid_id,date,data").gte("date",since).order("date",{ascending:false}).order("kid_id")),
  ]);
  const privBy = new Map(pr.map(x=>[Number(x.kid_id),x.data||{}]));
  const repBy = new Map();
  rr.forEach(x=>{ const id=Number(x.kid_id); if(!repBy.has(id)) repBy.set(id,[]); repBy.get(id).push({ ...(x.data||{}), date:x.date }); });
  const kids = kr.map(row=>{
    const id=Number(row.id), d=row.data||{};
    return { ...(privBy.get(id)||{}), ...d, id, tmima:row.tmima, present: !!d.present && d.present_date===TODAY, daily_reports: repBy.get(id)||[] };
  });
  const snap = new Map();
  kids.forEach(k=>{
    const { core, priv } = splitKid(k);
    const reports = new Map((k.daily_reports||[]).map(r=>[r.date, stable(cleanReport(r))]));
    snap.set(k.id, { core:stable(core), priv:stable(priv), tmima:k.tmima, reports, pres:!!k.present });
  });
  return { kids, snap };
}
// Στέλνει στη βάση ΜΟΝΟ ό,τι άλλαξε από την τελευταία αποθήκευση
async function sbFlushKids(kids, snap, role){
  const office = role==="admin"||role==="secretary";
  const ins=[], upd=[], priv=[], reps=[], dels=[], att=[];
  const next = new Map();
  const curIds = new Set();
  for(const k of kids){
    curIds.add(k.id);
    const { core, priv:pv } = splitKid(k);
    const cs=stable(core), ps=stable(pv), old=snap.get(k.id);
    const repMap = new Map();
    (k.daily_reports||[]).forEach(r=>{
      const cr=cleanReport(r), str=stable(cr); repMap.set(r.date,str);
      if(!old || old.reports.get(r.date)!==str) reps.push({ kid_id:k.id, date:r.date, data:cr });
    });
    if(!old) ins.push({ id:k.id, tmima:k.tmima, data:core });
    else if(old.core!==cs || old.tmima!==k.tmima) upd.push({ id:k.id, tmima:k.tmima, data:core });
    if(office && ps!=="{}" && (!old || old.priv!==ps)) priv.push({ kid_id:k.id, data:pv });
    // Ιστορικό παρουσιών: καταγράφεται κάθε αλλαγή «παρών/απών» της σημερινής ημέρας
    if((old && !!old.pres!==!!k.present) || (!old && k.present)) att.push({ kid_id:k.id, day:TODAY, present:!!k.present, tmima:k.tmima, updated_at:new Date().toISOString() });
    next.set(k.id, { core:cs, priv: office ? ps : (old?.priv ?? ps), tmima:k.tmima, reports:repMap, pres:!!k.present });
  }
  if(office) snap.forEach((_,id)=>{ if(!curIds.has(id)) dels.push(id); });
  if(!ins.length && !upd.length && !priv.length && !reps.length && !dels.length && !att.length) return false;
  if(ins.length){ const { error } = await sb.from("kids").upsert(ins,{ onConflict:"id" }); if(error) throw error; }
  for(const u of upd){ const { error } = await sb.from("kids").update({ tmima:u.tmima, data:u.data }).eq("id",u.id); if(error) throw error; }
  if(priv.length){ const { error } = await sb.from("kids_private").upsert(priv,{ onConflict:"kid_id" }); if(error) throw error; }
  if(reps.length){ const { error } = await sb.from("daily_reports").upsert(reps,{ onConflict:"kid_id,date" }); if(error) throw error; }
  if(att.length){ const { error } = await sb.from("attendance").upsert(att,{ onConflict:"kid_id,day" }); if(error) throw error; }
  if(dels.length){ const { error } = await sb.from("kids").delete().in("id",dels); if(error) throw error; }
  snap.clear(); next.forEach((v,k)=>snap.set(k,v));
  return true;
}

// ─── ΜΗΝΥΜΑΤΑ ΓΟΝΕΑ ↔ ΔΑΣΚΑΛΑΣ / ΔΙΟΙΚΗΣΗΣ ─────────────────────────────────────
// Κοινό «μαγαζί» μηνυμάτων: οποιοδήποτε component μπορεί να αντιδράσει σε νέα μηνύματα.
// Με σύνδεση στη βάση, τα μηνύματα αποθηκεύονται και φτάνουν σε πραγματικό χρόνο.
const PT_MESSAGES = {
  list: [],
  subs: [],
  notify(evt){ this.subs.forEach(fn=>{ try{ fn(evt); }catch(e){} }); },
  setAll(rows){ this.list = rows; this.notify({ type:"reset" }); },
  add(msg){
    if(!sb){
      const m = { ...msg, id:Date.now()+Math.random() };
      this.list = [m, ...this.list];
      this.notify({ type:"new", msg:m });
      return;
    }
    const tmp = { ...msg, id:"tmp-"+Date.now()+"-"+Math.random() };
    this.list = [tmp, ...this.list];
    this.notify({ type:"local", msg:tmp });
    sb.from("pt_messages").insert({
      from_role:msg.from_role, from_name:msg.from_name, child_id:msg.child_id, child_name:msg.child_name||null,
      to_teacher:msg.to_teacher||null, tmima:msg.tmima||null, text:msg.text, date:msg.date||null, time:msg.time||null, read:false,
    }).select().single().then(({ data, error })=>{
      if(error){
        this.list = this.list.filter(x=>x.id!==tmp.id); this.notify({ type:"reset" });
        alert("⚠️ Το μήνυμα ΔΕΝ στάλθηκε: "+error.message);
      } else {
        this.list = this.list.map(x=>x.id===tmp.id?data:x); this.notify({ type:"change" });
        notifyPush([data.id]);
      }
    });
  },
  // Ένα μήνυμα σε πολλούς γονείς: ένα αντίτυπο ανά παιδί (ώστε κάθε γονέας να βλέπει μόνο το δικό του)
  addMany(msgs){
    if(!msgs.length) return Promise.resolve(true);
    if(!sb){
      msgs.forEach(msg=>{ this.list = [{ ...msg, id:Date.now()+Math.random() }, ...this.list]; });
      this.notify({ type:"reset" });
      return Promise.resolve(true);
    }
    const tmps = msgs.map(m=>({ ...m, id:"tmp-"+Date.now()+"-"+Math.random() }));
    this.list = [...tmps, ...this.list];
    this.notify({ type:"reset" });
    const strip = (rows, noBatch) => rows.map(m=>({
      from_role:m.from_role, from_name:m.from_name, child_id:m.child_id, child_name:m.child_name||null,
      to_teacher:m.to_teacher||null, tmima:m.tmima||null, text:m.text, date:m.date||null, time:m.time||null, read:false,
      ...(noBatch?{}:{ batch_id:m.batch_id||null }),
    }));
    const run = async (noBatch) => sb.from("pt_messages").insert(strip(msgs,noBatch)).select();
    return run(false).then(async (r)=>{
      if(r.error && /batch_id/i.test(r.error.message||"")) r = await run(true);   // η βάση δεν έχει ακόμα τη στήλη → στέλνει χωρίς ομαδοποίηση
      const ids = new Set(tmps.map(t=>t.id));
      this.list = this.list.filter(x=>!ids.has(x.id));
      if(r.error){ this.notify({ type:"reset" }); alert("⚠️ Τα μηνύματα ΔΕΝ στάλθηκαν: "+r.error.message); return false; }
      this.list = [...r.data, ...this.list];
      this.notify({ type:"change" });
      notifyPush(r.data.map(x=>x.id));
      return true;
    });
  },
  // Διόρθωση μηνύματος μετά την αποστολή (μόνο ο αποστολέας· σε ομαδικό μήνυμα διορθώνονται όλα τα αντίτυπα)
  async edit(ids, text){
    const set = new Set(ids); const before = this.list.filter(x=>set.has(x.id));
    const now = new Date().toISOString();
    this.list = this.list.map(x=>set.has(x.id)?{ ...x, text, edited_at:now }:x);
    this.notify({ type:"change" });
    if(!sb) return true;
    const { error } = await sb.rpc("edit_pt_messages", { p_ids:ids, p_text:text });
    if(error){
      const m = new Map(before.map(b=>[b.id,b]));
      this.list = this.list.map(x=>m.get(x.id)||x); this.notify({ type:"change" });
      alert("⚠️ Δεν αποθηκεύτηκε η διόρθωση: "+error.message); return false;
    }
    return true;
  },
  markRead(id){
    this.list = this.list.map(x=>x.id===id?{ ...x, read:true }:x);
    this.notify({ type:"change" });
    if(sb && typeof id==="number") sb.from("pt_messages").update({ read:true }).eq("id",id).then(({ error })=>{ if(error) console.error(error); });
  },
  receive(row, myUid){            // μήνυμα από άλλον χρήστη (πραγματικός χρόνος)
    if(row.from_user && row.from_user===myUid) return;
    if(this.list.some(x=>x.id===row.id)) return;
    this.list = [row, ...this.list];
    this.notify({ type:"new", msg:row });
  },
  receiveUpdate(row){
    this.list = this.list.map(x=>x.id===row.id?{ ...x, ...row }:x);
    this.notify({ type:"change" });
  },
  subscribe(fn){ this.subs.push(fn); return ()=>{ this.subs = this.subs.filter(f=>f!==fn); }; },
};
// ─── ΣΥΝΟΜΙΛΙΑ ΠΡΟΣΩΠΙΚΟΥ (Διοίκηση · Γραμματεία · Δασκάλες) ───────────────────
// to_user κενό = «Όλο το προσωπικό», αλλιώς ιδιωτική συνομιλία δύο ατόμων
const STAFF_CHAT = {
  list: [], subs: [], me: null,
  notify(evt){ this.subs.forEach(fn=>{ try{ fn(evt); }catch(e){} }); },
  subscribe(fn){ this.subs.push(fn); return ()=>{ this.subs = this.subs.filter(f=>f!==fn); }; },
  setAll(rows, me){ this.list = rows; this.me = me ?? null; this.notify({ type:"reset" }); },
  async load(me){
    this.me = me;
    if(!sb){ this.setAll(this.list, me); return; }
    const { data, error } = await sb.from("staff_messages").select("*").order("created_at",{ascending:false}).limit(500);
    if(error){ console.error(error); return; }
    this.setAll((data||[]).reverse(), me);
  },
  async send(toUser, text, fromName){
    const tmp = { id:"tmp-"+Date.now()+"-"+Math.random(), from_user:this.me, from_name:fromName, to_user:toUser||null, text, read_by:[], created_at:new Date().toISOString(), _pending:true };
    this.list = [...this.list, tmp]; this.notify({ type:"local" });
    if(!sb){ this.list = this.list.map(x=>x.id===tmp.id?{ ...tmp, id:Date.now(), _pending:false }:x); this.notify({ type:"change" }); return true; }
    const { data, error } = await sb.from("staff_messages").insert({ from_name:fromName, to_user:toUser||null, text }).select().single();
    if(error){
      this.list = this.list.filter(x=>x.id!==tmp.id); this.notify({ type:"reset" });
      alert("⚠️ Το μήνυμα ΔΕΝ στάλθηκε: "+error.message); return false;
    }
    this.list = this.list.filter(x=>x.id!==data.id).map(x=>x.id===tmp.id?data:x); this.notify({ type:"change" });
    notifyPush([data.id], "staff");
    return true;
  },
  async edit(id, text){
    const old = this.list.find(x=>x.id===id); if(!old) return false;
    this.list = this.list.map(x=>x.id===id?{ ...x, text, edited_at:new Date().toISOString() }:x); this.notify({ type:"change" });
    if(!sb) return true;
    const { error } = await sb.rpc("edit_staff_message", { p_id:id, p_text:text });
    if(error){ this.list = this.list.map(x=>x.id===id?old:x); this.notify({ type:"change" }); alert("⚠️ Δεν αποθηκεύτηκε η διόρθωση: "+error.message); return false; }
    return true;
  },
  receive(row){
    if(row.from_user===this.me) return;                 // τα δικά μας μηνύματα τα έχουμε ήδη
    if(this.list.some(x=>x.id===row.id)) return;
    this.list = [...this.list, row]; this.notify({ type:"new", msg:row });
  },
  receiveUpdate(row){ this.list = this.list.map(x=>x.id===row.id?{ ...x, ...row }:x); this.notify({ type:"change" }); },
  convKey(m){ if(!m.to_user) return "all"; return m.from_user===this.me ? m.to_user : m.from_user; },
  isUnread(m){ return m.from_user!==this.me && !(m.read_by||[]).includes(this.me) && (!m.to_user || m.to_user===this.me); },
  unreadCount(){ return this.list.filter(m=>this.isUnread(m)).length; },
  markRead(key){
    let changed = false;
    this.list = this.list.map(m=>{ if(this.isUnread(m) && this.convKey(m)===key){ changed = true; return { ...m, read_by:[...(m.read_by||[]), this.me] }; } return m; });
    if(!changed) return;
    this.notify({ type:"change" });
    if(sb) sb.rpc("mark_staff_read", { p_other: key==="all" ? null : key }).then(({ error })=>{ if(error) console.error(error); });
  },
};

if(DEMO){
  const demoTexts=["Καλημέρα, θα έρθω να το πάρω νωρίτερα σήμερα, γύρω στις 13:00.","Το παιδί είχε λίγο πυρετό χθες το βράδυ. Παρακαλώ να το προσέχετε.","Ευχαριστούμε πολύ για τις φωτογραφίες, ήταν υπέροχες!"];
  PT_MESSAGES.list = KIDS0.slice(3,6).map((k,i)=>{ const t=TMIMATA.find(x=>x.id===k.tmima); return {
    id:Date.now()+i, from_role:"parent", from_name:k.mit_name, child_id:k.id, child_name:k.name,
    to_teacher:t?.teacher||"", tmima:k.tmima, text:demoTexts[i], date:TODAY, time:["08:41","09:15","10:02"][i], read:false }; });
}

// ─── ΠΡΩΤΟΚΟΛΛΑ ΕΠΙΧΕΙΡΗΣΗΣ (υπογεγραμμένα από προσωπικό) ─────────────────────
// ⚠️ PLACEHOLDER — θα αντικατασταθεί με τα πραγματικά κείμενα όταν ανεβούν.
const PROTOCOLS = [
  { id:1, title:"Πρωτόκολλο Υγιεινής & Ασφάλειας", short:"Κανόνες καθαριότητας, απολύμανσης χώρων και ατομικής υγιεινής.", signed:true, date:"2025-09-01" },
  { id:2, title:"Πρωτόκολλο Διαχείρισης Ατυχημάτων", short:"Διαδικασία πρώτων βοηθειών και ειδοποίησης γονέων σε περίπτωση ατυχήματος.", signed:true, date:"2025-09-01" },
  { id:3, title:"Πρωτόκολλο Προστασίας Προσωπικών Δεδομένων (GDPR)", short:"Χειρισμός φωτογραφιών, αρχείων και δεδομένων παιδιών βάσει Ν. 4624/2019.", signed:true, date:"2025-09-01" },
  { id:4, title:"Πρωτόκολλο Παράδοσης & Παραλαβής Παιδιών", short:"Εξουσιοδοτημένα άτομα, ταυτοποίηση και ασφαλής παράδοση.", signed:true, date:"2025-09-01" },
  { id:5, title:"Πρωτόκολλο Χορήγησης Φαρμάκων", short:"Προϋποθέσεις και καταγραφή χορήγησης φαρμακευτικής αγωγής.", signed:false, date:null },
];

// Ένα κοινό AudioContext. Στο iPhone ο ήχος επιτρέπεται μόνο αφού ο χρήστης αγγίξει την οθόνη μία φορά,
// οπότε το «ξεκλειδώνουμε» στο πρώτο άγγιγμα και μετά παίζει και για μηνύματα που έρχονται μόνα τους.
let AUDIO_CTX = null;
function getAudioCtx(){
  try{
    if(!AUDIO_CTX){ const C = window.AudioContext||window.webkitAudioContext; if(!C) return null; AUDIO_CTX = new C(); }
    if(AUDIO_CTX.state==="suspended") AUDIO_CTX.resume().catch(()=>{});
    return AUDIO_CTX;
  }catch{ return null; }
}
if(typeof window!=="undefined"){
  const evs = ["pointerdown","touchend","keydown"];
  const unlock = () => {
    const c = getAudioCtx(); if(!c) return;
    try{ const b=c.createBuffer(1,1,22050); const src=c.createBufferSource(); src.buffer=b; src.connect(c.destination); src.start(0); }catch{}
    if(c.state==="running") evs.forEach(e=>window.removeEventListener(e,unlock,true));
  };
  evs.forEach(e=>window.addEventListener(e,unlock,true));
}
function playNotifSound(){
  try {
    const ctx = getAudioCtx(); if(!ctx) return;
    const now = ctx.currentTime;
    // Two-tone pleasant chime
    [ [880, 0], [1318.5, 0.12] ].forEach(([freq,delay])=>{
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now+delay);
      gain.gain.linearRampToValueAtTime(0.18, now+delay+0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now+delay+0.35);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now+delay); osc.stop(now+delay+0.4);
    });
    try{ if(navigator.vibrate) navigator.vibrate([120,60,120]); }catch{}
  } catch(e){}
}


// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=DM+Sans:wght@300;400;500;600;700&display=swap');

*, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
html { font-size:16px; }
body { font-family:'DM Sans',sans-serif; background:#F6F4EE; color:#2A2A2A; -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility; }
button { font-family:inherit; }
button:focus-visible, .nav-item:focus-visible { outline:2px solid #F5B800; outline-offset:2px; }

:root {
  /* Ονειροχώρα brand colors from logo */
  --green:   #2D6A2D;   /* logo border green - primary */
  --green2:  #3A8A3A;   /* lighter green */
  --green3:  #E8F4E8;   /* very light green tint */
  --red:     #CC2929;   /* logo red */
  --red2:    #FFF0F0;   /* light red tint */
  --yellow:  #F5B800;   /* logo gold/yellow */
  --yellow2: #FFF9E0;   /* light yellow tint */
  --blue:    #3AAED8;   /* logo light blue */
  --blue2:   #EDF6FB;   /* light blue tint */
  --beige:   #F8F5F0;   /* warm background */
  --beige2:  #F1EDE5;
  --beige3:  #E8E3D9;
  --burg:    #CC2929;   /* use red as accent */
  --burg2:   #FFF0F0;
  --gray:    #ECE8E1;
  --gray2:   #D6D0C8;
  --text:    #1A2E1A;   /* dark green-tinted text */
  --text2:   #5A6A5A;
  --text3:   #96A096;
  --white:   #FFFFFF;
  --shadow:  0 1px 2px rgba(20,40,20,.04), 0 6px 18px rgba(20,40,20,.05);
  --shadow2: 0 2px 6px rgba(20,40,20,.06), 0 16px 40px rgba(20,40,20,.10);
  --radius:  16px;
  --radius2: 10px;
}

/* ── SCROLLBAR ── */
::-webkit-scrollbar { width:6px; height:6px; }
::-webkit-scrollbar-track { background:transparent; }
::-webkit-scrollbar-thumb { background:#D8D2C6; border-radius:3px; }
::-webkit-scrollbar-thumb:hover { background:#C4BCAC; }

/* ── LAYOUT ── */
.shell { display:flex; height:100vh; height:100dvh; overflow:hidden; }
.sidebar {
  width:256px; flex-shrink:0;
  background:linear-gradient(180deg,#1F4421 0%,#173519 52%,#112A13 100%);
  display:flex; flex-direction:column;
  position:relative; z-index:30;
  transition:width .28s cubic-bezier(.4,0,.2,1), transform .28s cubic-bezier(.4,0,.2,1), visibility 0s;
  box-shadow:1px 0 0 rgba(0,0,0,.25), 6px 0 28px rgba(15,35,15,.10);
}
.sidebar::before {
  content:''; position:absolute; inset:0; pointer-events:none;
  background: radial-gradient(ellipse at 15% 100%, rgba(245,184,0,.07) 0%, transparent 55%),
              radial-gradient(ellipse at 90% 0%, rgba(255,255,255,.05) 0%, transparent 50%);
}
.sb-toggle {
  position:absolute; top:26px; right:-13px; z-index:20;
  width:26px; height:26px; border-radius:50%;
  background:#fff; color:var(--green); border:1px solid var(--beige3);
  display:flex; align-items:center; justify-content:center;
  cursor:pointer; transition:all .2s;
  box-shadow:0 2px 8px rgba(20,40,20,.18);
}
.sb-toggle:hover { background:var(--green); color:#fff; border-color:var(--green); }
.mobile-menu-btn {
  display:none; width:40px; height:40px; border-radius:12px; flex-shrink:0;
  background:#fff; border:1px solid var(--beige3); color:var(--green);
  align-items:center; justify-content:center; cursor:pointer;
  box-shadow:0 1px 2px rgba(20,40,20,.06);
}
.mobile-menu-btn:active { background:var(--green3); }
.mobile-overlay { display:none; }
.ico { display:inline-block; vertical-align:middle; flex-shrink:0; }
.section-hd .ico, .report-key .ico, .flabel .ico, .lerr .ico, .dash-search-hero h2 .ico { margin-right:7px; vertical-align:-3px; }
.card-title .ico { color:var(--green2); }

/* Μενού «ράγα» (μόνο υπολογιστής) */
@media (min-width: 821px) {
  .sidebar.collapsed { width:78px; }
  .sidebar.collapsed .sb-brand h2,
  .sidebar.collapsed .sb-brand span,
  .sidebar.collapsed .sb-uname,
  .sidebar.collapsed .sb-urole,
  .sidebar.collapsed .sb-section,
  .sidebar.collapsed .sb-logout-label,
  .sidebar.collapsed .nav-label { display:none; }
  .sidebar.collapsed .nav-item { justify-content:center; padding:12px 0; }
  .sidebar.collapsed .nav-item.active::before { left:-12px; }
  .sidebar.collapsed .sb-user { justify-content:center; padding:9px 0; margin:14px 10px 4px; }
  .sidebar.collapsed .sb-brand { justify-content:center; }
  .sidebar.collapsed .sb-head { padding:18px 0 14px; }
  .sidebar.collapsed .sb-logout { padding:11px 0; justify-content:center; }
  .sidebar.collapsed .nav-badge { position:absolute; top:3px; right:12px; padding:0 5px; font-size:9px; }
}
.main { flex:1; display:flex; flex-direction:column; overflow:hidden; min-width:0; }

/* ── LOGIN ── */
.login-wrap {
  min-height:100vh; width:100%;
  background: linear-gradient(160deg, #1A3A1A 0%, #0F240F 60%, #1A2D0F 100%);
  display:flex; align-items:center; justify-content:center; padding:24px;
  position:relative; overflow:hidden;
}
.login-wrap::before {
  content:''; position:absolute; inset:0;
  background:
    radial-gradient(ellipse 60% 50% at 15% 85%, rgba(124,185,160,.15) 0%, transparent 60%),
    radial-gradient(ellipse 40% 60% at 85% 15%, rgba(196,168,130,.1) 0%, transparent 55%),
    url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.02'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E") repeat;
}
.login-card {
  background:var(--white); border-radius:24px;
  padding:48px 44px; width:100%; max-width:420px;
  box-shadow:0 32px 80px rgba(0,0,0,.25), 0 0 0 1px rgba(255,255,255,.1);
  position:relative; animation:rise .5s cubic-bezier(.22,1,.36,1);
}
@keyframes rise { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
.login-brand { text-align:center; margin-bottom:36px; }
.login-mark {
  width:120px; height:120px;
  display:flex; align-items:center; justify-content:center;
  margin:0 auto 14px;
}
.login-brand h1 { font-family:'Playfair Display',serif; font-size:26px; font-weight:700; color:#CC2929; margin-bottom:4px; }
.login-brand p { font-size:13px; color:var(--text3); font-weight:400; }
.lfield { margin-bottom:16px; }
.lfield label { display:block; font-size:12px; font-weight:600; color:var(--text2); margin-bottom:6px; letter-spacing:.03em; text-transform:uppercase; }
.lfield input {
  width:100%; padding:12px 16px;
  border:1.5px solid var(--beige3); border-radius:var(--radius2);
  font-family:'DM Sans',sans-serif; font-size:15px; color:var(--text);
  background:var(--beige); outline:none; transition:all .2s;
}
.lfield input:focus { border-color:var(--green); background:var(--white); box-shadow:0 0 0 3px rgba(47,79,62,.1); }
.lerr { background:#FEF2F2; border:1px solid #FECACA; color:#DC2626; padding:10px 14px; border-radius:var(--radius2); font-size:13px; margin-bottom:14px; }
.lbtn {
  width:100%; padding:13px; background:linear-gradient(135deg,#CC2929,#E53030); color:var(--white);
  border:none; border-radius:var(--radius2); font-family:'DM Sans',sans-serif;
  font-size:15px; font-weight:600; cursor:pointer; transition:all .2s; letter-spacing:.01em;
}
.lbtn:hover { background:linear-gradient(135deg,#B52222,#CC2929); box-shadow:0 4px 16px rgba(204,41,41,.35); transform:translateY(-1px); }
.ldemos { margin-top:24px; padding-top:20px; border-top:1px solid var(--beige3); }
.ldemos p { font-size:11px; font-weight:600; color:var(--text3); margin-bottom:10px; letter-spacing:.05em; text-transform:uppercase; }
.demo-chips { display:flex; flex-wrap:wrap; gap:6px; }
.chip {
  padding:5px 11px; border-radius:20px; font-size:12px; font-weight:500;
  background:var(--green3); color:var(--green); cursor:pointer;
  border:1px solid rgba(47,79,62,.15); transition:all .15s;
}
.chip:hover { background:#CC2929; color:var(--white); }

/* ── SIDEBAR ── */
.sb-head { padding:22px 20px 16px; border-bottom:1px solid rgba(255,255,255,.07); position:relative; }
.sb-brand { display:flex; align-items:center; gap:12px; }
.sb-icon { width:46px; height:46px; border-radius:14px; background:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden; box-shadow:0 2px 10px rgba(0,0,0,.25); }
.sb-brand h2 { font-family:'Playfair Display',serif; font-size:18px; font-weight:700; color:#fff; line-height:1.15; letter-spacing:.01em; }
.sb-brand span { font-size:10.5px; color:rgba(255,255,255,.5); font-weight:400; display:block; margin-top:2px; letter-spacing:.02em; }
.sb-user { margin:14px 12px 4px; padding:10px 12px; border-radius:14px; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.07); display:flex; align-items:center; gap:10px; position:relative; }
.sb-av {
  width:36px; height:36px; border-radius:11px;
  background:linear-gradient(135deg,#F5B800,#E39F00); color:#1A3A1A;
  display:flex; align-items:center; justify-content:center;
  font-size:12px; font-weight:800; flex-shrink:0; letter-spacing:.02em;
}
.sb-uname { font-size:13px; font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:150px; }
.sb-urole { font-size:11px; color:rgba(255,255,255,.5); font-weight:400; margin-top:1px; }
.sb-nav { flex:1; padding:8px 12px 12px; overflow-y:auto; position:relative; }
.sb-nav::-webkit-scrollbar { width:4px; }
.sb-nav::-webkit-scrollbar-thumb { background:rgba(255,255,255,.15); }
.sb-section { font-size:10px; font-weight:700; color:rgba(255,255,255,.34); letter-spacing:.14em; text-transform:uppercase; padding:14px 10px 8px; }
.nav-item {
  display:flex; align-items:center; gap:13px; padding:10px 12px;
  border-radius:12px; cursor:pointer; transition:background .15s, color .15s;
  font-size:13.5px; font-weight:500; color:rgba(255,255,255,.68);
  position:relative; margin-bottom:2px; user-select:none; -webkit-tap-highlight-color:transparent;
}
.nav-item:hover { background:rgba(255,255,255,.08); color:#fff; }
.nav-item.active { background:linear-gradient(90deg,rgba(245,184,0,.18),rgba(255,255,255,.07)); color:#fff; font-weight:600; }
.nav-item.active::before {
  content:''; position:absolute; left:-12px; top:50%; transform:translateY(-50%);
  width:4px; height:56%; background:#F5B800; border-radius:0 4px 4px 0;
}
.nav-ico { width:20px; height:20px; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; opacity:.9; }
.nav-item.active .nav-ico { color:#F5B800; opacity:1; }
.nav-badge { margin-left:auto; background:var(--red); color:#fff; font-size:10px; font-weight:700; padding:1px 7px; border-radius:10px; }
.sb-foot { padding:12px; border-top:1px solid rgba(255,255,255,.07); position:relative; }
.sb-logout {
  width:100%; padding:10px; background:rgba(255,255,255,.06); color:rgba(255,255,255,.75);
  border:1px solid rgba(255,255,255,.10); border-radius:12px; cursor:pointer;
  font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; transition:all .15s;
  display:flex; align-items:center; justify-content:center; gap:9px;
}
.sb-logout:hover { background:rgba(255,100,100,.16); color:#FFC4C4; border-color:rgba(255,100,100,.28); }

/* ── TOPBAR ── */
.topbar {
  height:66px; background:rgba(255,255,255,.88); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px);
  border-bottom:1px solid var(--beige3);
  padding:0 30px; display:flex; align-items:center; justify-content:space-between; gap:12px;
  flex-shrink:0; position:relative; z-index:10;
}
.topbar-lw { display:flex; align-items:center; gap:12px; min-width:0; }
.topbar-l { min-width:0; }
.topbar-l h1 { font-family:'Playfair Display',serif; font-size:21px; font-weight:600; color:var(--green); letter-spacing:.005em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.topbar-l p { font-size:12px; color:var(--text3); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.topbar-r { display:flex; align-items:center; gap:10px; flex-shrink:0; }
.top-date { display:inline-flex; align-items:center; gap:7px; background:var(--green3); color:var(--green); padding:7px 14px; border-radius:20px; font-size:12px; font-weight:600; border:1px solid rgba(45,106,45,.12); }
.sync-chip { font-size:11.5px; font-weight:700; padding:6px 12px; border-radius:20px; white-space:nowrap; }
.sync-saving { background:#EEF2FF; color:#4F46E5; }
.sync-saved { background:#ECFDF5; color:#047857; }
.sync-error { background:#FEF2F2; color:#B91C1C; cursor:pointer; border:1px solid #FECACA; }
.boot { min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; color:var(--text3); font-size:14px; }
.boot-spin { width:34px; height:34px; border-radius:50%; border:3px solid var(--beige3); border-top-color:var(--green); animation:spin .8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.demo-chip { background:#FFF4CC; color:#8A6400; border:1px solid #F0D68A; font-size:10.5px; font-weight:800; letter-spacing:.08em; padding:5px 10px; border-radius:20px; white-space:nowrap; }
.top-notif { width:40px; height:40px; border-radius:12px; background:#fff; border:1px solid var(--beige3); cursor:pointer; color:var(--text2); display:flex; align-items:center; justify-content:center; position:relative; transition:all .15s; box-shadow:0 1px 2px rgba(20,40,20,.05); }
.top-notif:hover { background:var(--green3); color:var(--green); border-color:rgba(45,106,45,.25); }
.notif-dot { position:absolute; top:8px; right:9px; width:9px; height:9px; background:var(--red); border-radius:50%; border:2px solid #fff; }
.content { flex:1; overflow-y:auto; padding:30px 32px 40px; }
.parent-content { flex:1; overflow-y:auto; padding:28px 32px; }

/* ── CARDS & GRID ── */
.stats-row { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-bottom:24px; }
.stats-row { align-items:stretch; }
.stat-card {
  height:100%;
  background:var(--white); border-radius:var(--radius); padding:22px;
  box-shadow:var(--shadow); border:1px solid var(--beige3); transition:all .2s;
}
.stat-card:hover { box-shadow:var(--shadow2); transform:translateY(-1px); }
.stat-ico { width:44px; height:44px; border-radius:13px; display:flex; align-items:center; justify-content:center; font-size:20px; margin-bottom:14px; color:var(--green); }
.stat-val { font-family:'Playfair Display',serif; font-size:30px; font-weight:700; color:var(--text); line-height:1; letter-spacing:-.01em; }
.stat-lbl { font-size:12px; color:var(--text3); font-weight:500; margin-top:4px; }
.stat-trend { display:inline-block; font-size:11px; font-weight:600; padding:2px 8px; border-radius:10px; margin-top:8px; }
.trend-up { background:#ECFDF5; color:#059669; }
.trend-dn { background:#FEF2F2; color:#DC2626; }
.g2 { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px; }
.g3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:14px; margin-bottom:20px; }
.card { background:var(--white); border-radius:var(--radius); padding:24px; box-shadow:var(--shadow); border:1px solid var(--beige3); }
.card-title { font-family:'Playfair Display',serif; font-size:15px; font-weight:600; color:var(--green); margin-bottom:16px; display:flex; align-items:center; gap:8px; }

/* ── TABLE ── */
.tbl-wrap { overflow-x:auto; }
table { width:100%; border-collapse:collapse; font-size:13px; }
th { text-align:left; padding:11px 12px; font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; letter-spacing:.08em; background:#FAF8F3; border-bottom:1px solid var(--beige3); white-space:nowrap; }
th:first-child { border-top-left-radius:10px; }
th:last-child { border-top-right-radius:10px; }
td { padding:11px 12px; border-bottom:1px solid var(--beige3); vertical-align:middle; }
tr:last-child td { border-bottom:none; }
tbody tr { transition:background .1s; cursor:pointer; }
tbody tr:hover td { background:var(--beige); }
.av { width:30px; height:30px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; color:#fff; flex-shrink:0; }
.badge { display:inline-block; white-space:nowrap; padding:3px 9px; border-radius:20px; font-size:11px; font-weight:600; }
.b-green { background:#ECFDF5; color:#059669; }
.b-red   { background:#FEF2F2; color:#DC2626; }
.b-blue  { background:#EFF6FF; color:#2563EB; }
.b-amber { background:#FFFBEB; color:#D97706; }
.b-gray  { background:var(--beige2); color:var(--text2); }
.b-earth { background:var(--green3); color:var(--green); }

/* ── FORMS & INPUTS ── */
.search-row { display:flex; gap:10px; margin-bottom:16px; align-items:center; }
.search-box { position:relative; flex:1; }
.search-box::before { content:''; position:absolute; left:14px; top:50%; transform:translateY(-50%); width:15px; height:15px; pointer-events:none; background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2396A096' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E") center/contain no-repeat; }
.sinput {
  width:100%; padding:9px 14px 9px 38px;
  border:1.5px solid var(--beige3); border-radius:var(--radius2);
  font-family:'DM Sans',sans-serif; font-size:13px; color:var(--text);
  background:var(--white); outline:none; transition:all .2s;
}
.sinput:focus { border-color:var(--green); box-shadow:0 0 0 3px rgba(47,79,62,.08); }
.select {
  padding:9px 13px; border:1.5px solid var(--beige3); border-radius:var(--radius2);
  font-family:'DM Sans',sans-serif; font-size:13px; color:var(--text);
  background:var(--white); outline:none; cursor:pointer; font-weight:500;
}
.select:focus { border-color:var(--green); }
.finput {
  width:100%; padding:9px 13px; border:1.5px solid var(--beige3); border-radius:var(--radius2);
  font-family:'DM Sans',sans-serif; font-size:13px; color:var(--text);
  background:var(--beige); outline:none; transition:all .2s;
}
.finput:focus { border-color:var(--green); background:var(--white); box-shadow:0 0 0 3px rgba(47,79,62,.08); }
.fgroup { margin-bottom:14px; }
.flabel { display:block; font-size:12px; font-weight:600; color:var(--text2); margin-bottom:6px; letter-spacing:.03em; }
.f2 { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.f3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; }
.section-hd { font-size:11px; font-weight:700; color:var(--green); letter-spacing:.08em; text-transform:uppercase; padding:14px 0 8px; border-bottom:1px solid var(--green3); margin-bottom:12px; }

/* ── BUTTONS ── */
.btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; padding:10px 18px; border-radius:var(--radius2); font-family:'DM Sans',sans-serif; font-size:13px; font-weight:600; cursor:pointer; border:none; transition:all .15s; letter-spacing:.005em; -webkit-tap-highlight-color:transparent; }
.btn:active { transform:translateY(1px); }
.btn-primary { background:linear-gradient(180deg,#378237,#2D6A2D); color:#fff; box-shadow:0 1px 2px rgba(20,60,20,.28), inset 0 1px 0 rgba(255,255,255,.16); }
.btn-primary:hover { background:linear-gradient(180deg,#3F903F,#348234); box-shadow:0 4px 14px rgba(45,106,45,.30), inset 0 1px 0 rgba(255,255,255,.18); transform:translateY(-1px); }
.btn-ghost { background:#fff; color:var(--text2); border:1px solid var(--beige3); }
.btn-ghost:hover { background:var(--beige); color:var(--text); border-color:var(--gray2); }
.btn-danger { background:var(--burg2); color:var(--burg); }
.btn-sm { padding:6px 12px; font-size:12px; }
.btn-xs { padding:4px 9px; font-size:11px; border-radius:6px; }

/* ── MODAL ── */
.modal-bg { position:fixed; inset:0; background:rgba(18,36,20,.46); z-index:1000; display:flex; align-items:center; justify-content:center; padding:20px; backdrop-filter:blur(4px); animation:fi .2s; }
@keyframes fi { from{opacity:0} to{opacity:1} }
.modal { background:var(--white); border-radius:22px; padding:30px; width:100%; max-width:640px; max-height:88vh; overflow-y:auto; box-shadow:0 30px 90px rgba(10,25,10,.28); animation:rise .3s cubic-bezier(.22,1,.36,1); }
.modal-lg { max-width:780px; }
.modal-title { font-family:'Playfair Display',serif; font-size:18px; font-weight:600; color:var(--green); margin-bottom:20px; display:flex; justify-content:space-between; align-items:center; }
.modal-close { background:var(--beige2); border:none; width:30px; height:30px; border-radius:8px; font-size:14px; cursor:pointer; color:var(--text2); display:flex; align-items:center; justify-content:center; }
.modal-close:hover { background:var(--beige3); }

/* ── TABS ── */
.tabs { display:flex; gap:4px; margin-bottom:16px; border-bottom:1.5px solid var(--beige3); }
.tab { padding:9px 16px; border:none; background:none; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; color:var(--text3); cursor:pointer; border-bottom:2px solid transparent; margin-bottom:-1.5px; transition:all .15s; }
.tab.active { color:var(--green); font-weight:600; border-bottom-color:var(--green); }
.tab:hover:not(.active) { color:var(--text); }

/* ── TMIMATA CARDS ── */
.tmima-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:12px; margin-bottom:22px; }
.tmima-card { border-radius:var(--radius); padding:16px; cursor:pointer; transition:all .2s; border:1.5px solid transparent; background:var(--white); box-shadow:var(--shadow); }
.tmima-card:hover { transform:translateY(-2px); box-shadow:var(--shadow2); }
.tm-name { font-weight:700; font-size:13px; margin-bottom:2px; color:var(--text); }
.tm-teacher { font-size:11px; color:var(--text3); margin-bottom:10px; }
.tm-count { font-family:'Playfair Display',serif; font-size:26px; font-weight:700; }
.pbar { height:4px; border-radius:2px; background:var(--beige3); margin-top:8px; overflow:hidden; }
.pbar-fill { height:100%; border-radius:2px; transition:width .5s; }

/* ── ATTENDANCE ── */
.att-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); gap:9px; }
.att-item { background:var(--white); border-radius:12px; padding:12px; text-align:center; border:1.5px solid var(--beige3); cursor:pointer; transition:all .15s; }
.att-item.present { border-color:#34D399; background:#F0FDF4; }
.att-item.absent  { border-color:#FCA5A5; background:#FEF2F2; }
.att-item:hover { transform:scale(1.02); }
.att-name { font-size:12px; font-weight:600; margin-top:7px; color:var(--text); }

/* ── DAILY REPORT ── */
.pill-row { display:flex; gap:7px; flex-wrap:wrap; margin-bottom:4px; }
.pill { padding:5px 13px; border-radius:20px; font-size:12px; font-weight:500; cursor:pointer; border:1.5px solid var(--beige3); background:var(--beige2); color:var(--text2); transition:all .15s; }
.pill.sel { background:var(--green); color:#fff; border-color:var(--green); }
.toggle-btn { width:40px; height:22px; border-radius:11px; border:none; cursor:pointer; position:relative; transition:background .2s; background:var(--gray2); }
.toggle-btn.on { background:var(--green); }
.toggle-btn::after { content:''; position:absolute; top:3px; left:3px; width:16px; height:16px; border-radius:50%; background:#fff; transition:left .2s; box-shadow:0 1px 3px rgba(0,0,0,.15); }
.toggle-btn.on::after { left:21px; }
.media-drop { border:2px dashed var(--beige3); border-radius:12px; padding:20px; text-align:center; cursor:pointer; transition:all .2s; background:var(--beige); }
.media-drop:hover { border-color:var(--green); background:var(--green3); }
.media-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-top:10px; }
.media-thumb {
  aspect-ratio:1; border-radius:10px; background:var(--beige2);
  display:flex; align-items:center; justify-content:center;
  font-size:24px; position:relative; overflow:hidden;
  user-select:none; -webkit-user-select:none;
  pointer-events:auto;
}
.media-thumb img {
  width:100%; height:100%; object-fit:cover;
  pointer-events:none;
  -webkit-user-drag:none; user-drag:none;
  -webkit-touch-callout:none;
}
.media-thumb video { pointer-events:none; }
.media-thumb-parent img {
  filter:blur(0px);
}
.media-thumb-parent:hover img {
  filter:blur(0px);
}
/* Invisible always-on top layer to block right-click save */
.media-protect {
  position:absolute; inset:0; z-index:2;
  background:transparent;
  cursor:default;
  -webkit-user-select:none; user-select:none;
}
.no-dl {
  position:absolute; bottom:0; left:0; right:0; z-index:3;
  background:linear-gradient(transparent,rgba(0,0,0,.65));
  display:flex; align-items:flex-end; justify-content:center;
  padding:6px 4px 5px;
  opacity:1; font-size:9px; color:rgba(255,255,255,.85);
  font-weight:600; text-align:center; letter-spacing:.02em;
  pointer-events:none;
}
.media-thumb .no-dl-hover {
  position:absolute; inset:0; background:rgba(0,0,0,0);
  display:flex; align-items:center; justify-content:center;
  opacity:0; transition:all .2s; font-size:10px; color:#fff;
  font-weight:600; text-align:center; padding:4px; z-index:4;
}
.media-thumb:hover .no-dl-hover { background:rgba(0,0,0,.5); opacity:1; }

/* ── EMOJI / ΔΙΟΡΘΩΣΗ ΜΗΝΥΜΑΤΩΝ ── */
.emoji-wrap { position:relative; }
.emoji-btn { position:absolute; right:8px; bottom:9px; width:32px; height:32px; border-radius:10px; border:none; background:transparent;
  font-size:19px; line-height:1; cursor:pointer; opacity:.75; transition:all .15s; }
.emoji-btn:hover, .emoji-btn.on { opacity:1; background:var(--beige2); }
.emoji-pop { position:absolute; right:0; bottom:calc(100% + 6px); z-index:60; background:#fff; border:1px solid var(--beige3); border-radius:16px;
  box-shadow:0 10px 32px rgba(0,0,0,.16); padding:8px; display:grid; grid-template-columns:repeat(8,1fr); gap:2px; width:min(320px,84vw); }
.emoji-pop button { border:none; background:none; font-size:22px; line-height:1; padding:6px 0; border-radius:8px; cursor:pointer; }
.emoji-pop button:hover { background:var(--beige2); }
.msg-edit-link { border:none; background:none; color:var(--green); font-size:11px; font-weight:600; cursor:pointer; padding:0; font-family:inherit; }

/* ── ΣΥΝΟΜΙΛΙΑ ΠΡΟΣΩΠΙΚΟΥ ── */
.sc-shell { display:flex; padding:0 !important; overflow:hidden; height:calc(100vh - 190px); min-height:460px; }
.sc-list { width:300px; flex-shrink:0; border-right:1px solid var(--beige3); overflow-y:auto; background:var(--beige); }
.sc-conv { display:flex; align-items:center; gap:10px; width:100%; padding:10px 12px; border:none; background:none; cursor:pointer; font-family:inherit;
  border-bottom:1px solid rgba(0,0,0,.04); color:var(--text); }
.sc-conv:hover { background:rgba(45,106,45,.05); }
.sc-conv.on { background:#fff; box-shadow:inset 3px 0 0 var(--green); }
.sc-unread { background:var(--green); color:#fff; border-radius:999px; font-size:10.5px; font-weight:700; min-width:19px; height:19px; padding:0 5px;
  display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
.sc-pane { flex:1; display:flex; flex-direction:column; min-width:0; background:#fff; }
.sc-head { display:flex; align-items:center; gap:10px; padding:11px 14px; border-bottom:1px solid var(--beige3); }
.sc-back { border:none; background:var(--beige2); width:34px; height:34px; border-radius:10px; font-size:24px; line-height:1; cursor:pointer; color:var(--green); flex-shrink:0; }
.sc-body { flex:1; overflow-y:auto; padding:14px 14px 6px; background:linear-gradient(180deg,#FAF8F3,#F6F3EC); }
.sc-day { text-align:center; margin:10px 0; }
.sc-day span { background:rgba(255,255,255,.9); border:1px solid var(--beige3); color:var(--text3); font-size:11px; padding:3px 11px; border-radius:999px; text-transform:capitalize; }
.sc-row { display:flex; margin-bottom:6px; }
.sc-row.mine { justify-content:flex-end; }
.sc-msg { max-width:78%; background:#fff; border:1px solid var(--beige3); border-radius:16px 16px 16px 5px; padding:8px 12px 6px; box-shadow:0 1px 2px rgba(0,0,0,.04); }
.sc-msg.mine { background:var(--green3); border-color:rgba(45,106,45,.18); border-radius:16px 16px 5px 16px; }
.sc-msg.pending { opacity:.6; }
.sc-from { font-size:11.5px; font-weight:700; margin-bottom:2px; }
.sc-text { font-size:14px; line-height:1.5; white-space:pre-wrap; word-break:break-word; color:var(--text); }
.sc-meta { display:flex; align-items:center; justify-content:flex-end; gap:5px; font-size:10.5px; color:var(--text3); margin-top:3px; }
.sc-edit { border:none; background:none; font-size:12px; cursor:pointer; padding:0 0 0 2px; opacity:.7; }
.sc-edit:hover { opacity:1; }
.sc-compose { display:flex; gap:8px; align-items:flex-end; padding:10px 12px; border-top:1px solid var(--beige3); background:#fff; }
.sc-compose .finput { min-height:46px; max-height:140px; }
.sc-send { height:46px; width:52px; justify-content:center; font-size:18px; flex-shrink:0; margin-bottom:6px; }
@media (max-width:820px){
  .sc-shell { height:calc(100vh - 150px); height:calc(100dvh - 150px); min-height:400px; }
  .sc-list { width:100%; border-right:none; }
  .sc-msg { max-width:86%; }
}

/* ── ΑΠΟΘΗΚΕΥΣΗ ΦΩΤΟΓΡΑΦΙΩΝ / ΕΙΔΟΠΟΙΗΣΕΙΣ ── */
.save-media-btn { display:inline-flex; align-items:center; gap:6px; border:1.5px solid var(--green); background:#fff; color:var(--green);
  border-radius:999px; padding:8px 16px; font-size:13px; font-weight:600; font-family:inherit; cursor:pointer; transition:all .15s; }
.save-media-btn:hover:not(:disabled) { background:var(--green); color:#fff; }
.save-media-btn:disabled { opacity:.6; cursor:default; }
.save-media-btn.dark { background:#fff; border-color:#fff; color:var(--green); padding:11px 22px; font-size:14px; box-shadow:0 4px 18px rgba(0,0,0,.35); }
.push-banner { display:flex; gap:12px; align-items:flex-start; background:linear-gradient(135deg,#FFF9E0,#FFFFFF); border:1.5px solid #F5B800;
  border-radius:14px; padding:13px 14px; margin:0 0 16px; box-shadow:var(--shadow); }
.push-banner .pb-ico { width:38px; height:38px; border-radius:12px; background:var(--green); color:#fff; display:flex; align-items:center; justify-content:center; font-size:18px; flex-shrink:0; }
.push-banner .pb-t { font-weight:700; font-size:14px; color:var(--green); margin-bottom:3px; }
.push-banner .pb-b { font-size:12.5px; color:var(--text2); line-height:1.6; }
.push-banner .pb-x { background:none; border:none; color:var(--text3); font-size:15px; cursor:pointer; padding:2px 4px; flex-shrink:0; }

/* ── GALLERY ── */
.gallery-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(180px,1fr)); gap:14px; }
.gallery-item { border-radius:var(--radius); overflow:hidden; background:var(--beige2); aspect-ratio:4/3; position:relative; cursor:pointer; box-shadow:var(--shadow); transition:all .2s; }
.gallery-item:hover { transform:scale(1.02); box-shadow:var(--shadow2); }
.gallery-emoji { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:48px; }
.gallery-overlay { position:absolute; bottom:0; left:0; right:0; background:linear-gradient(transparent,rgba(42,42,42,.75)); padding:10px 12px; }
.gallery-caption { font-size:12px; font-weight:600; color:#fff; }
.gallery-meta { font-size:10px; color:rgba(255,255,255,.7); margin-top:2px; }
.gallery-badge { position:absolute; top:10px; right:10px; font-size:9px; font-weight:700; padding:3px 7px; border-radius:10px; }

/* ── CALENDAR ── */
.cal-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:2px; }
.cal-day-name { text-align:center; font-size:11px; font-weight:600; color:var(--text3); padding:8px 0; letter-spacing:.04em; text-transform:uppercase; }
.cal-cell { min-height:72px; border-radius:8px; padding:6px; background:var(--white); border:1px solid var(--beige3); position:relative; cursor:pointer; transition:background .15s; }
.cal-cell:hover { background:var(--beige); }
.cal-cell.today { border-color:var(--green); background:var(--green3); }
.cal-cell.other-month { background:transparent; border-color:transparent; opacity:.4; }
.cal-num { font-size:12px; font-weight:600; color:var(--text2); margin-bottom:4px; }
.cal-cell.today .cal-num { color:var(--green); font-weight:700; }
.cal-event { font-size:10px; padding:2px 5px; border-radius:4px; margin-bottom:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:500; color:#fff; }

/* ── ACADEMY ── */
.academy-grid { display:grid; grid-template-columns:1fr 2.2fr; gap:20px; }
.academy-list { display:flex; flex-direction:column; gap:6px; }
.academy-item { padding:12px 14px; border-radius:10px; cursor:pointer; transition:all .15s; background:var(--white); border:1.5px solid var(--beige3); display:flex; align-items:center; gap:10px; }
.academy-item:hover { background:var(--beige); }
.academy-item.active { background:var(--green3); border-color:var(--green); }
.academy-item.active .ai-title { color:var(--green); font-weight:600; }
.ai-icon { font-size:18px; width:24px; text-align:center; flex-shrink:0; }
.ai-title { font-size:13px; font-weight:500; color:var(--text); }
.ai-cat { font-size:10px; color:var(--text3); margin-top:1px; }
.academy-content { background:var(--white); border-radius:var(--radius); padding:28px; box-shadow:var(--shadow); border:1px solid var(--beige3); min-height:400px; }
.ac-header { margin-bottom:20px; padding-bottom:16px; border-bottom:1px solid var(--beige3); }
.ac-title { font-family:'Playfair Display',serif; font-size:22px; font-weight:600; color:var(--green); margin-bottom:6px; }
.ac-body { font-size:14px; line-height:1.8; color:var(--text2); white-space:pre-wrap; }

/* ── MESSAGES ── */
.msg-item { padding:14px 16px; border-radius:12px; border:1.5px solid var(--beige3); margin-bottom:8px; cursor:pointer; transition:all .15s; background:var(--white); }
.msg-item:hover { border-color:var(--green); background:var(--green3); }
.msg-item.unread { border-left:3px solid var(--green); }
.msg-from { font-weight:700; font-size:13px; color:var(--text); }
.msg-subject { font-size:13px; font-weight:500; color:var(--text); margin-top:2px; }
.msg-preview { font-size:12px; color:var(--text3); margin-top:2px; }

/* ── ROUTES ── */
.route-item { display:flex; align-items:center; gap:13px; padding:13px 15px; border-radius:12px; border:1.5px solid var(--beige3); margin-bottom:9px; background:var(--white); transition:all .15s; }
.route-item:hover { border-color:var(--green); }
.route-ico { width:40px; height:40px; border-radius:11px; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0; }

/* ── PARENT PORTAL ── */
.parent-hero { background:linear-gradient(135deg,var(--green),var(--green2)); border-radius:var(--radius); padding:28px; color:#fff; margin-bottom:20px; }
.parent-tabs { display:flex; gap:8px; margin-bottom:18px; }
.parent-tab { padding:8px 16px; border-radius:10px; font-weight:600; font-size:13px; cursor:pointer; border:1.5px solid var(--beige3); background:var(--white); color:var(--text2); transition:all .15s; }
.parent-tab.active { border-color:var(--green); color:var(--green); background:var(--green3); }
.report-block { background:var(--beige); border-radius:12px; padding:14px; margin-bottom:10px; }
.report-block.highlight { background:var(--green3); border:1px solid rgba(47,79,62,.15); }
.report-key { font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; letter-spacing:.06em; margin-bottom:6px; }
.report-val { font-size:14px; font-weight:600; color:var(--text); display:flex; align-items:center; gap:8px; }

/* ── FINANCE ── */
.fin-row { display:grid; grid-template-columns:2fr 1fr 1fr 1fr 1fr; gap:8px; align-items:center; padding:11px 12px; border-radius:8px; transition:background .1s; }
.fin-row:hover { background:var(--beige); }

/* ── INVOICE LINK ── */
.inv-link { background:linear-gradient(135deg,var(--burg),#8B3A3A); border-radius:var(--radius); padding:16px 20px; color:#fff; cursor:pointer; transition:all .2s; display:flex; align-items:center; gap:14px; margin-bottom:20px; }
.inv-link:hover { transform:translateY(-1px); box-shadow:0 6px 20px rgba(107,46,46,.3); }

/* ── GLOBAL SEARCH ── */
.gsearch-wrap { position:relative; }
.gsearch-input {
  width:280px; padding:9px 16px 9px 38px;
  border:1.5px solid var(--beige3); border-radius:20px;
  font-family:'DM Sans',sans-serif; font-size:13px; color:var(--text);
  background:var(--beige); outline:none; transition:all .2s;
}
.gsearch-input:focus { border-color:var(--green); background:var(--white); width:340px; box-shadow:0 0 0 3px rgba(45,106,45,.1); }
.gsearch-input::placeholder { color:var(--text3); }
.gsearch-ico { position:absolute; left:13px; top:50%; transform:translateY(-50%); pointer-events:none; color:var(--text3); display:flex; }
.gsearch-results {
  position:absolute; top:calc(100% + 8px); right:0;
  width:420px; background:var(--white); border-radius:16px;
  box-shadow:0 8px 40px rgba(0,0,0,.18), 0 0 0 1px var(--beige3);
  z-index:500; max-height:480px; overflow-y:auto;
  animation:rise .2s cubic-bezier(.22,1,.36,1);
}
.gsr-header { padding:12px 16px 8px; font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; letter-spacing:.06em; border-bottom:1px solid var(--beige3); }
.gsr-item { display:flex; align-items:center; gap:12px; padding:11px 16px; cursor:pointer; transition:background .1s; border-bottom:1px solid var(--beige3); }
.gsr-item:last-child { border-bottom:none; }
.gsr-item:hover { background:var(--beige); }
.gsr-av { width:36px; height:36px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:700; color:#fff; flex-shrink:0; }
.gsr-name { font-weight:700; font-size:13px; color:var(--text); }
.gsr-meta { font-size:11px; color:var(--text3); margin-top:2px; }
.gsr-match { font-size:11px; color:var(--green); font-weight:600; margin-top:2px; }
.gsr-empty { padding:32px 16px; text-align:center; color:var(--text3); font-size:13px; }
.gsearch-overlay { position:fixed; inset:0; z-index:499; }

/* ── DASHBOARD SEARCH ── */
.dash-search-hero {
  background:linear-gradient(135deg,var(--green),#3A8A3A);
  border-radius:20px; padding:28px 32px; margin-bottom:24px;
  position:relative; overflow:hidden;
}
.dash-search-hero::before {
  content:''; position:absolute; inset:0;
  background:radial-gradient(ellipse at 80% 50%,rgba(255,255,255,.08),transparent 60%);
}
.dash-search-hero h2 { font-family:'Playfair Display',serif; font-size:20px; font-weight:600; color:#fff; margin-bottom:4px; }
.dash-search-hero p { font-size:13px; color:rgba(255,255,255,.7); margin-bottom:18px; }
.dash-search-bar { display:flex; gap:0; position:relative; }
.dash-search-bar input {
  flex:1; padding:14px 20px 14px 48px;
  border:none; border-radius:12px 0 0 12px;
  font-family:'DM Sans',sans-serif; font-size:15px; color:var(--text);
  background:#fff; outline:none;
}
.dash-search-bar button {
  padding:14px 24px; background:#CC2929; color:#fff; border:none;
  border-radius:0 12px 12px 0; font-family:'DM Sans',sans-serif;
  font-size:14px; font-weight:700; cursor:pointer; white-space:nowrap;
  transition:background .15s;
}
.dash-search-bar button:hover { background:#B52222; }
.dash-search-ico { position:absolute; left:17px; top:50%; transform:translateY(-50%); pointer-events:none; z-index:1; color:var(--text3); display:flex; }

/* ── MOBILE RESPONSIVE ── */
@media (max-width: 820px) {
  /* Το μενού γίνεται συρτάρι που ανοίγει πάνω από τη σελίδα */
  .sidebar {
    position:fixed; left:0; top:0; bottom:0; z-index:200;
    width:276px; max-width:84vw;
    box-shadow:0 0 44px rgba(10,25,10,.40);
  }
  .sidebar.collapsed {
    transform:translateX(-104%); visibility:hidden; box-shadow:none;
    transition:transform .28s cubic-bezier(.4,0,.2,1), visibility 0s linear .28s;
  }
  .sb-toggle { display:none; }
  .mobile-menu-btn { display:flex; }
  /* Ελαφρύ φόντο, χωρίς θόλωμα: η σελίδα πίσω φαίνεται καθαρά */
  .mobile-overlay { display:block; position:fixed; inset:0; background:rgba(16,34,18,.30); z-index:150; animation:fi .2s; -webkit-tap-highlight-color:transparent; }
  .content, .parent-content { padding:16px 14px 28px; }
  .topbar { padding:0 12px; height:60px; }
  .topbar-l h1 { font-size:17px; }
  .topbar-l p { display:none; }
  .topbar-r { gap:8px; }
  .gsearch-input { width:116px; }
  .gsearch-input:focus { width:150px; }
  .gsearch-results { width:290px; right:-50px; }
  .stats-row { grid-template-columns:1fr 1fr; }
  .tmima-grid { grid-template-columns:1fr 1fr; }
  .g2, .g3 { grid-template-columns:1fr; }
  .top-date { display:none; }
  .demo-chip { display:none; }
  .sync-chip { font-size:10.5px; padding:5px 9px; }
  .card { padding:18px; }
  .modal { padding:22px 18px; border-radius:20px; }
  .form-grid-4, .form-grid-3, .fin-row, .exoda-row { grid-template-columns:1fr !important; gap:4px !important; }
  .prog-grid { grid-template-columns:1fr 1fr !important; }
}

/* ── PRINT (κάρτα στοιχείων προσωπικού) ── */
@media print {
  body * { visibility:hidden; }
  #cred-card-print, #cred-card-print * { visibility:visible; }
  #cred-card-print { position:absolute; left:0; top:0; width:100%; }
}

.notif-center { position:fixed; top:70px; right:20px; width:340px; z-index:999; display:flex; flex-direction:column; gap:8px; pointer-events:none; }
.push-notif {
  background:var(--white); border-radius:14px; padding:14px 16px;
  box-shadow:0 8px 32px rgba(0,0,0,.18), 0 0 0 1px var(--beige3);
  display:flex; gap:12px; align-items:flex-start; pointer-events:all;
  animation:slideInRight .35s cubic-bezier(.22,1,.36,1);
}
@keyframes slideInRight { from{opacity:0;transform:translateX(40px)} to{opacity:1;transform:translateX(0)} }
.push-icon { width:38px; height:38px; border-radius:11px; display:flex; align-items:center; justify-content:center; font-size:18px; flex-shrink:0; }
.push-title { font-weight:700; font-size:13px; color:var(--text); margin-bottom:2px; }
.push-body { font-size:12px; color:var(--text3); line-height:1.4; }
.push-time { font-size:10px; color:var(--text3); margin-top:4px; }
.push-close { margin-left:auto; background:none; border:none; color:var(--text3); cursor:pointer; font-size:14px; flex-shrink:0; padding:2px; }

.page-in { animation:rise .3s cubic-bezier(.22,1,.36,1); }
.fade-in { animation:fi .25s ease; }
`;

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const mkColor = (name) => {
  const palette = ["#7CB9A0","#9BBDD4","#C4A882","#A8C5A0","#C9B8A8","#B8A9C9","#C9A8A8","#A8B8C9"];
  let h=0; for(const c of name) h=(h<<5)-h+c.charCodeAt(0);
  return palette[Math.abs(h)%palette.length];
};

// Φαγητό: Όλο / Λίγο / Καθόλου / Χ2 (τα παλιά δελτία με τις παλιές λέξεις εμφανίζονται κανονικά)
const FOOD_OPTS = ["Όλο","Λίγο","Καθόλου","Χ2"];
const MEAL_OPTS = FOOD_OPTS;
const LEGACY_FOOD = { "Έφαγε κανονικά":"Όλο", "Έφαγε πολύ καλά":"Όλο", "Έφαγε λίγο":"Λίγο", "Δεν έφαγε":"Καθόλου" };
const lgFood = (v) => LEGACY_FOOD[v] || v || "";
const WEEK_OPTS = ["1η","2η","3η","4η","5η"];
const NEW_REPORT = { food_week:"", prwino:"Όλο", mesimeri:"Όλο", apogeyma:"Όλο", food_notes:"", kenoseis:"Όχι", kenoseis_notes:"", ypnos:"Ναι", ypnos_notes:"", drastiriotita:true, proaulismos:true, mood:"😊 Χαρούμενο", notes:"" };
const normReport = (r) => {
  if(!r) return { ...NEW_REPORT };
  let base;
  if(r.ypnos==="Ναι"||r.ypnos==="Όχι") base = { ...NEW_REPORT, ...r };
  else {
    const no = r.ypnos==="Δεν κοιμήθηκε";
    base = { ...NEW_REPORT, ...r, ypnos:no?"Όχι":"Ναι", ypnos_notes: r.ypnos_notes || ((no||!r.ypnos)?"":`Κοιμήθηκε ${r.ypnos}`) };
  }
  return { ...base, prwino:lgFood(base.prwino), mesimeri:lgFood(base.mesimeri), apogeyma:lgFood(base.apogeyma) };
};
const SLEEP_OPTS = ["15 λεπτά","30 λεπτά","45 λεπτά","1 ώρα","1:15","1:30","1:45","2 ώρες","2:15","2:30","2:45","3 ώρες","Δεν κοιμήθηκε"];
const MOOD_OPTS = ["😊 Χαρούμενο","😄 Πολύ χαρούμενο","😐 Ουδέτερο","😴 Κουρασμένο"];


// ─── ΕΙΔΟΠΟΙΗΣΗ ΝΕΑΣ ΕΚΔΟΣΗΣ (για κινητά που κρατούν παλιά έκδοση στη μνήμη) ──────────────
(function installUpdateWatcher(){
  if(typeof window==="undefined" || window.__oneiroUpd || new URLSearchParams(location.search).has("demo")) return;
  window.__oneiroUpd = true;
  const mine = ()=>{ const s=[...document.scripts].map(x=>x.src||"").find(x=>/assets\/index-[^/]+\.js/.test(x)); const m=s&&s.match(/assets\/(index-[^/?]+\.js)/); return m?m[1]:null; };
  const cur = mine(); if(!cur) return;       // δεν είναι παραγωγική έκδοση
  let shown=false;
  const check = async ()=>{
    if(shown) return;
    try{
      const r = await fetch("/?_="+Date.now(),{ cache:"no-store" }); const t = await r.text();
      const m = t.match(/assets\/(index-[^"'/?]+\.js)/);
      if(m && m[1]!==cur){
        shown=true;
        const d=document.createElement("div");
        d.style.cssText="position:fixed;left:12px;right:12px;bottom:14px;z-index:5000;background:#1F5C2E;color:#fff;border-radius:14px;padding:12px 16px;font:600 14px DM Sans,Arial,sans-serif;display:flex;align-items:center;gap:12px;box-shadow:0 8px 30px rgba(0,0,0,.3)";
        d.innerHTML='<span style="flex:1">🔄 Υπάρχει νέα έκδοση της εφαρμογής</span><button style="background:#fff;color:#1F5C2E;border:none;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer">Ανανέωση</button>';
        d.querySelector("button").onclick=()=>location.reload();
        document.body.appendChild(d);
      }
    }catch{}
  };
  document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") check(); });
  setInterval(check, 5*60*1000);
  setTimeout(check, 4000);
})();
// ─── ΒΟΗΘΗΤΙΚΑ: ΡΥΘΜΙΣΕΙΣ, ΖΩΝΤΑΝΑ ΔΕΔΟΜΕΝΑ, ΑΡΧΕΙΑ (Storage) ─────────────────────────
const GR_DAYS = ["Δευτέρα","Τρίτη","Τετάρτη","Πέμπτη","Παρασκευή"];
const LOCAL_SETTINGS = {};          // μόνο για τη δοκιμαστική λειτουργία (χωρίς βάση)
const rnd = () => Math.random().toString(36).slice(2,8);

// Διαβάζει/γράφει μια ρύθμιση (π.χ. «program», «menu») από τον πίνακα app_settings
function useSetting(key, fallback){
  const [val,setVal] = useState(LOCAL_SETTINGS[key]!==undefined ? LOCAL_SETTINGS[key] : fallback);
  const [ready,setReady] = useState(!sb);
  const [tick,setTick] = useState(0);
  useEffect(()=>{
    if(!sb) return; let off=false;
    (async()=>{
      const { data, error } = await sb.from("app_settings").select("value").eq("key",key).maybeSingle();
      if(off) return;
      if(!error && data && data.value!=null) setVal(data.value);
      setReady(true);
    })();
    return ()=>{ off=true; };
  },[key,tick]);
  useEffect(()=>{
    if(!sb) return;
    const ch = sb.channel("set-"+key+"-"+rnd()).on("postgres_changes",{event:"*",schema:"public",table:"app_settings"},()=>setTick(x=>x+1)).subscribe();
    return ()=>{ try{ sb.removeChannel(ch); }catch{} };
  },[key]);
  const save = async (v) => {
    setVal(v); LOCAL_SETTINGS[key]=v;
    if(!sb) return;
    const { error } = await sb.from("app_settings").upsert({ key, value:v, updated_at:new Date().toISOString() });
    if(error) throw error;
  };
  return [val, save, ready];
}

// Φορτώνει γραμμές πίνακα και ξαναφορτώνει όταν κάποιος άλλος κάνει αλλαγή (ζωντανά)
function useLiveRows(table, build, deps=[]){
  const [rows,setRows] = useState([]);
  const [ready,setReady] = useState(!sb);
  const [err,setErr] = useState("");
  const [tick,setTick] = useState(0);
  const bref = useRef(build); bref.current = build;
  useEffect(()=>{
    if(!sb) return; let off=false;
    (async()=>{
      const out=[]; let error=null;
      for(let from=0;;from+=1000){
        const r = await bref.current(sb.from(table)).range(from,from+999);
        if(r.error){ error=r.error; break; }
        out.push(...(r.data||[]));
        if((r.data||[]).length<1000) break;
      }
      if(off) return;
      if(error) setErr(error.message||String(error)); else { setErr(""); setRows(out); }
      setReady(true);
    })();
    return ()=>{ off=true; };
  },[table,tick,...deps]);
  useEffect(()=>{
    if(!sb) return;
    const ch = sb.channel("live-"+table+"-"+rnd()).on("postgres_changes",{event:"*",schema:"public",table},()=>setTick(x=>x+1)).subscribe();
    const vis = () => { if(document.visibilityState==="visible") setTick(x=>x+1); };
    document.addEventListener("visibilitychange",vis);
    return ()=>{ document.removeEventListener("visibilitychange",vis); try{ sb.removeChannel(ch); }catch{} };
  },[table]);
  return { rows, setRows, ready, err, reload:()=>setTick(x=>x+1) };
}

// Προσωρινοί σύνδεσμοι (1 ώρα) για τα ιδιωτικά αρχεία
const URL_CACHE = new Map();
async function signPaths(paths){
  if(!sb) return {};
  const now = Date.now();
  const need = [...new Set(paths)].filter(p=>{ const c=URL_CACHE.get(p); return p && !(c && c.exp>now+60000); });
  if(need.length){
    const { data } = await sb.storage.from("media").createSignedUrls(need, 3600);
    (data||[]).forEach(d=>{ if(d && d.signedUrl && d.path) URL_CACHE.set(d.path,{ url:d.signedUrl, exp:now+3600000 }); });
  }
  const out = {}; paths.forEach(p=>{ const c=URL_CACHE.get(p); if(c) out[p]=c.url; });
  return out;
}
function useSignedUrls(paths){
  const key = (paths||[]).filter(Boolean).join("|");
  const [m,setM] = useState({});
  useEffect(()=>{
    let off=false; const list=(paths||[]).filter(Boolean);
    if(!list.length){ setM({}); return; }
    signPaths(list).then(r=>{ if(!off) setM(r); }).catch(()=>{});
    return ()=>{ off=true; };
  },[key]);
  return m;
}

// Συμπίεση φωτογραφίας πριν το ανέβασμα (μέγιστο 1600px) — γρηγορότερο και φθηνότερο
async function prepareImage(file){
  if(!file.type.startsWith("image/")) return file;
  let url="";
  try{
    url = URL.createObjectURL(file);
    const img = await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
    const max=1600; const s=Math.min(1, max/Math.max(img.naturalWidth||img.width, img.naturalHeight||img.height));
    const w=Math.max(1,Math.round((img.naturalWidth||img.width)*s)), h=Math.max(1,Math.round((img.naturalHeight||img.height)*s));
    const c=document.createElement("canvas"); c.width=w; c.height=h;
    c.getContext("2d").drawImage(img,0,0,w,h);
    const blob = await new Promise(r=>c.toBlob(r,"image/jpeg",0.82));
    return blob && blob.size>0 ? blob : file;
  }catch{ return file; }
  finally{ if(url) URL.revokeObjectURL(url); }
}
// Ανεβάζει ένα αρχείο στον ιδιωτικό χώρο «media». Επιστρέφει {path,name,type}
async function uploadMedia(folder, file){
  const isVideo = (file.type||"").startsWith("video/");
  if(file.size>50*1024*1024) throw new Error("Το αρχείο είναι πολύ μεγάλο (μέχρι 50MB).");
  if(!sb) return { url:URL.createObjectURL(file), name:file.name, type:isVideo?"video":"image" };   // δοκιμαστική λειτουργία
  let blob=file, ext;
  if(isVideo) ext=(file.name.split(".").pop()||"mp4").toLowerCase().replace(/[^a-z0-9]/g,"")||"mp4";
  else { blob = await prepareImage(file); ext = blob===file ? ((file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg") : "jpg"; }
  const path = `${folder}/${Date.now().toString(36)}${rnd()}.${ext}`;
  const { error } = await sb.storage.from("media").upload(path, blob, { contentType: blob.type||file.type||"application/octet-stream", upsert:false });
  if(error) throw error;
  return { path, name:file.name, type:isVideo?"video":"image" };
}
const removeMediaFile = async (path) => { if(sb && path) { try{ await sb.storage.from("media").remove([path]); }catch{} } };

// ─── ΑΠΟΘΗΚΕΥΣΗ ΦΩΤΟΓΡΑΦΙΩΝ/ΒΙΝΤΕΟ ΣΤΟ ΚΙΝΗΤΟ (μόνο για γονείς, στο ημερήσιο δελτίο) ─────────
const isTouchDevice = () => { try{ return window.matchMedia("(pointer:coarse)").matches; }catch{ return false; } };
const FILE_CACHE = new Map();   // path → Promise<File>
function mediaFile(m, url, i){
  const key = m.path || url;
  if(!FILE_CACHE.has(key)){
    const p = fetch(url).then(r=>{ if(!r.ok) throw new Error("HTTP "+r.status); return r.blob(); }).then(b=>{
      const raw = ((m.path||m.name||"").split(".").pop()||"").toLowerCase();
      const ext = /^[a-z0-9]{2,5}$/.test(raw) ? raw : (m.type==="video"?"mp4":"jpg");
      const type = b.type || (m.type==="video" ? (ext==="mov"?"video/quicktime":"video/mp4") : "image/jpeg");
      const id = m.path ? m.path.split("/").pop().split(".")[0].slice(-6) : String((i||0)+1);
      return new File([b], `Oneirochora_${TODAY}_${id}.${ext}`, { type });
    });
    p.catch(()=>FILE_CACHE.delete(key));
    FILE_CACHE.set(key, p);
  }
  return FILE_CACHE.get(key);
}
// Κινητό: ανοίγει το μενού «Αποθήκευση εικόνας / βίντεο». Υπολογιστής: κατεβάζει τα αρχεία.
async function saveFilesToDevice(files){
  if(isTouchDevice() && navigator.share && navigator.canShare){
    try{ if(navigator.canShare({ files })){ await navigator.share({ files }); return "ok"; } }
    catch(e){ if(e && e.name==="AbortError") return "cancel"; }
  }
  for(const f of files){
    const u = URL.createObjectURL(f);
    const a = document.createElement("a"); a.href=u; a.download=f.name; a.rel="noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(u), 60000);
    await new Promise(r=>setTimeout(r,350));
  }
  return "ok";
}
function SaveMediaButton({ items, urls, dark }){
  const touch = isTouchDevice();
  const list = items||[];
  const srcs = list.map(m=>(m.path && urls[m.path]) || m.url || "");
  const key = srcs.join("|");
  const ready = srcs.length>0 && srcs.every(Boolean);
  const [st,setSt] = useState("idle");          // idle | prep | ready | done | err
  const filesRef = useRef(null);
  const prepare = async ()=>{
    setSt("prep");
    try{ filesRef.current = await Promise.all(list.map((m,i)=>mediaFile(m, srcs[i], i))); setSt("ready"); return filesRef.current; }
    catch(e){ console.error(e); filesRef.current=null; setSt("err"); return null; }
  };
  useEffect(()=>{
    filesRef.current=null; setSt("idle");
    if(ready && touch && list.length===1) prepare();     // μία φωτογραφία: ετοιμάζεται αμέσως, ώστε να αρκεί ένα πάτημα
  },[key]);
  const click = async ()=>{
    if(st==="prep" || !ready) return;
    let files = filesRef.current;
    if(!files){
      if(touch){ await prepare(); return; }           // στο κινητό χρειάζεται δεύτερο πάτημα για να ανοίξει το μενού αποθήκευσης
      files = await prepare(); if(!files) return;
    }
    const r = await saveFilesToDevice(files);
    if(r!=="cancel") setSt("done");
  };
  const n = list.length;
  const label = !ready ? "⏳ Φόρτωση…"
    : st==="prep" ? "⏳ Προετοιμασία…"
    : st==="err" ? "⚠️ Δεν ετοιμάστηκε — δοκιμάστε ξανά"
    : st==="done" ? "✓ Έτοιμο — ξανά αποθήκευση"
    : st==="ready" && touch && n>1 ? `✅ Πατήστε για αποθήκευση (${n})`
    : n>1 ? `⬇️ Αποθήκευση όλων (${n})`
    : touch ? "⬇️ Αποθήκευση στο κινητό" : "⬇️ Λήψη";
  return (
    <button type="button" className={"save-media-btn"+(dark?" dark":"")} onClick={click} disabled={!ready||st==="prep"}>{label}</button>
  );
}

// ─── ΕΙΔΟΠΟΙΗΣΕΙΣ ΣΤΟ ΚΙΝΗΤΟ (Web Push) ─────────────────────────────────────────
const isIOS = () => { try{ return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1); }catch{ return false; } };
const isStandalone = () => { try{ return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone===true; }catch{ return false; } };
const pushSupported = () => { try{ return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }catch{ return false; } };
function pushState(){
  if(DEMO || !sb) return "off";
  if(!pushSupported()) return (isIOS() && !isStandalone()) ? "ios-install" : "unsupported";
  return Notification.permission;     // default | granted | denied
}
let PUSH_KEY = null;
async function getPushKey(){
  if(PUSH_KEY) return PUSH_KEY;
  const { data, error } = await sb.functions.invoke("send-push", { body:{ action:"key" } });
  if(error || !data || !data.publicKey) throw (error || new Error("Δεν βρέθηκε κλειδί ειδοποιήσεων"));
  PUSH_KEY = data.publicKey; return PUSH_KEY;
}
const keyBytes = (k) => { const b=k.replace(/-/g,"+").replace(/_/g,"/"); const raw=atob(b+"===".slice((b.length+3)%4)); return Uint8Array.from(raw, c=>c.charCodeAt(0)); };
async function subscribePush(){
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const want = keyBytes(await getPushKey());
  let sub = await reg.pushManager.getSubscription();
  if(sub && sub.options && sub.options.applicationServerKey){
    const cur = new Uint8Array(sub.options.applicationServerKey);
    if(cur.length!==want.length || cur.some((v,i)=>v!==want[i])){ try{ await sub.unsubscribe(); }catch{} sub=null; }
  }
  if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:want });
  const j = sub.toJSON();
  const { error } = await sb.rpc("save_push_sub", { p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth, p_ua:navigator.userAgent });
  if(error) throw error;
}
async function enablePush(){
  const p = await Notification.requestPermission();     // πρώτο βήμα, μέσα στο πάτημα του κουμπιού (απαραίτητο στο iPhone)
  if(p!=="granted") return p;
  await subscribePush();
  return "granted";
}
async function syncPushIfGranted(){ try{ if(pushState()==="granted") await subscribePush(); }catch(e){ console.warn("push sync", e); } }
async function dropPushOnLogout(){
  try{
    if(!sb || !pushSupported()) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    if(sub) await sb.rpc("delete_push_sub", { p_endpoint:sub.endpoint });
  }catch{}
}
function notifyPush(ids, kind){
  if(!sb || !ids || !ids.length) return;
  sb.functions.invoke("send-push", { body:{ action:"send", ids, kind:kind||"parents" } })
    .then(({ error })=>{ if(error) console.warn("push", error); }).catch(()=>{});
}
// ─── EMOJI ΣΤΑ ΜΗΝΥΜΑΤΑ ─────────────────────────────────────────────────────────
const EMOJIS = "😊 😂 🥰 😍 😘 😉 🙂 🤗 🤔 😮 😅 😢 😭 😴 🤒 🙏 👍 👎 👏 🙌 💪 👌 ✌️ 👋 ❤️ 💚 💛 💙 🧡 💜 🎉 🎂 🎈 🎁 🌟 ⭐ ☀️ 🌧️ ❄️ 🍼 🍎 🍝 🥪 🧸 🎨 📚 ✏️ 🚌 🏡 ⏰ 📅 📸 ✅ ❌ ⚠️ 💊 🩹 👶 👧 👦".split(" ");
function EmojiTextarea({ value, onChange, rows=3, placeholder, onKeyDown, autoFocus, style }){
  const ref = useRef(null), wrap = useRef(null), sel = useRef(null);
  const [open,setOpen] = useState(false);
  useEffect(()=>{
    if(!open) return;
    const h = e=>{ if(wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown",h); return ()=>document.removeEventListener("pointerdown",h);
  },[open]);
  const remember = ()=>{ const t=ref.current; if(t) sel.current=[t.selectionStart, t.selectionEnd]; };
  const insert = (em)=>{
    const v = value||"";
    const [a,b] = sel.current || [v.length, v.length];
    const nv = v.slice(0,a)+em+v.slice(b);
    const p = a+em.length; sel.current = [p,p];
    onChange(nv);
    if(!isTouchDevice()) requestAnimationFrame(()=>{ try{ ref.current.focus({preventScroll:true}); ref.current.setSelectionRange(p,p); }catch{} });
  };
  return (
    <div className="emoji-wrap" ref={wrap}>
      <textarea ref={ref} className="finput" rows={rows} value={value} placeholder={placeholder} autoFocus={autoFocus}
        onChange={e=>{ onChange(e.target.value); sel.current=[e.target.selectionStart,e.target.selectionEnd]; }}
        onSelect={remember} onKeyUp={remember} onClick={remember} onKeyDown={onKeyDown}
        style={{resize:"vertical",width:"100%",paddingRight:46,...(style||{})}}/>
      <button type="button" className={"emoji-btn"+(open?" on":"")} onClick={()=>setOpen(o=>!o)} title="Emoji" aria-label="Emoji">😊</button>
      {open && (
        <div className="emoji-pop">
          {EMOJIS.map(e=><button type="button" key={e} onClick={()=>insert(e)}>{e}</button>)}
        </div>
      )}
    </div>
  );
}
function EditMessageModal({ initial, note, onSave, onClose }){
  const [t,setT] = useState(initial||"");
  const [busy,setBusy] = useState(false);
  const save = async ()=>{
    if(!t.trim() || busy) return;
    if(t.trim()===String(initial||"").trim()){ onClose(); return; }
    setBusy(true); const ok = await onSave(t.trim()); setBusy(false);
    if(ok!==false) onClose();
  };
  return (
    <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-title">✏️ Διόρθωση μηνύματος<button className="modal-close" onClick={onClose}>✕</button></div>
        {note && <div style={{fontSize:12,color:"var(--text2)",background:"var(--beige)",borderRadius:10,padding:"8px 12px",marginBottom:12}}>{note}</div>}
        <div className="fgroup"><EmojiTextarea value={t} onChange={setT} rows={5}/></div>
        <div style={{fontSize:11.5,color:"var(--text3)",marginBottom:12}}>Μετά τη διόρθωση θα φαίνεται η ένδειξη «επεξεργάστηκε» δίπλα στο μήνυμα.</div>
        <div style={{display:"flex",gap:10}}>
          <button className="btn btn-primary" style={{flex:1}} disabled={busy||!t.trim()} onClick={save}>{busy?"Αποθήκευση…":"💾 Αποθήκευση διόρθωσης"}</button>
          <button className="btn btn-ghost" onClick={onClose}>Ακύρωση</button>
        </div>
      </div>
    </div>
  );
}

function PushBanner(){
  const [st,setSt] = useState(()=>pushState());
  const [busy,setBusy] = useState(false);
  const [hidden,setHidden] = useState(()=>{ try{ return Number(localStorage.getItem("oneiro_push_hide")||0) > Date.now(); }catch{ return false; } });
  if(hidden || st==="granted" || st==="off" || st==="unsupported") return null;
  const hide = ()=>{ try{ localStorage.setItem("oneiro_push_hide", String(Date.now()+3*864e5)); }catch{} setHidden(true); };
  const on = async ()=>{
    setBusy(true);
    try{ const r = await enablePush(); setSt(r); if(r==="granted") playNotifSound(); }
    catch(e){ alert("Δεν ενεργοποιήθηκαν οι ειδοποιήσεις: "+((e&&e.message)||e)); }
    finally{ setBusy(false); }
  };
  return (
    <div className="push-banner">
      <div className="pb-ico">🔔</div>
      <div style={{flex:1,minWidth:0}}>
        {st==="ios-install" ? (<>
          <div className="pb-t">Ειδοποιήσεις με ήχο στο iPhone</div>
          <div className="pb-b">1. Πατήστε το κουμπί <b>Κοινοποίηση</b> <span style={{whiteSpace:"nowrap"}}>(□↑)</span> κάτω στο Safari.<br/>2. Επιλέξτε <b>«Προσθήκη στην οθόνη Αφετηρίας»</b>.<br/>3. Ανοίξτε την Ονειροχώρα από το νέο εικονίδιο και πατήστε <b>«Ενεργοποίηση»</b>.</div>
        </>) : st==="denied" ? (<>
          <div className="pb-t">Οι ειδοποιήσεις είναι κλειστές</div>
          <div className="pb-b">Ανοίξτε τις <b>Ρυθμίσεις</b> του κινητού → <b>Ειδοποιήσεις</b> → <b>Ονειροχώρα</b> και επιλέξτε «Να επιτρέπονται».</div>
        </>) : (<>
          <div className="pb-t">Ειδοποιήσεις με ήχο στο κινητό</div>
          <div className="pb-b">Ενεργοποιήστε τις για να ακούτε κάθε νέο μήνυμα, ακόμα κι όταν η εφαρμογή είναι κλειστή.</div>
          <button className="btn btn-primary btn-sm" style={{marginTop:8}} disabled={busy} onClick={on}>{busy?"⏳ Ενεργοποίηση…":"🔔 Ενεργοποίηση"}</button>
        </>)}
      </div>
      <button className="pb-x" onClick={hide} title="Κλείσιμο">✕</button>
    </div>
  );
}

// Μικρογραφία αρχείου — μόνο προβολή (χωρίς λήψη/δεξί κλικ)
function SecureMedia({ m, url, onOpen, onRemove, label="🔒 Μόνο ιδ. προβολή" }){
  const src = url || m.url;
  const stop = e=>e.preventDefault();
  return (
    <div className="media-thumb" onContextMenu={stop} onDragStart={stop} style={{cursor:onOpen?"pointer":"default"}} onClick={()=>onOpen&&onOpen()}>
      {!src ? <div style={{fontSize:22,opacity:.5}}>⏳</div>
        : m.type==="video" ? <video src={src} muted playsInline preload="metadata" controlsList="nodownload noplaybackrate" disablePictureInPicture draggable="false" style={{width:"100%",height:"100%",objectFit:"cover"}}/>
        : <img src={src} alt="" draggable="false" loading="lazy"/>}
      {m.type==="video" && <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:30,color:"#fff",textShadow:"0 1px 6px rgba(0,0,0,.6)",pointerEvents:"none"}}>▶</div>}
      <div className="media-protect" onContextMenu={stop}/>
      <div className="no-dl">{label}</div>
      {onRemove && <button type="button" onClick={e=>{e.stopPropagation();onRemove();}} title="Αφαίρεση" style={{position:"absolute",top:4,right:4,zIndex:5,width:24,height:24,borderRadius:12,border:"none",background:"rgba(0,0,0,.65)",color:"#fff",cursor:"pointer",fontSize:13,lineHeight:"24px",padding:0}}>✕</button>}
    </div>
  );
}
// Μεγάλη προβολή (μόνο εικόνα/βίντεο, χωρίς λήψη)
function Lightbox({ items, index, urls, onClose, onIndex, allowDownload }){
  const m = items[index];
  useEffect(()=>{
    const k = e=>{ if(e.key==="Escape") onClose(); if(e.key==="ArrowRight"&&index<items.length-1) onIndex(index+1); if(e.key==="ArrowLeft"&&index>0) onIndex(index-1); };
    window.addEventListener("keydown",k); return ()=>window.removeEventListener("keydown",k);
  },[index,items.length]);
  if(!m) return null;
  const src = (m.path && urls[m.path]) || m.url;
  const stop = allowDownload ? (()=>{}) : (e=>e.preventDefault());
  return (
    <div className="modal-bg" style={{zIndex:400,background:"rgba(0,0,0,.88)"}} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <button className="modal-close" style={{position:"fixed",top:14,right:14,background:"#fff",zIndex:2}} onClick={onClose}>✕</button>
      {index>0 && <button className="btn btn-ghost" style={{position:"fixed",left:10,top:"50%",background:"#fff",zIndex:2}} onClick={()=>onIndex(index-1)}>‹</button>}
      {index<items.length-1 && <button className="btn btn-ghost" style={{position:"fixed",right:10,top:"50%",background:"#fff",zIndex:2}} onClick={()=>onIndex(index+1)}>›</button>}
      <div style={{maxWidth:"94vw",maxHeight:"88vh",position:"relative",display:"flex",flexDirection:"column",alignItems:"center",gap:8}} onContextMenu={stop}>
        {!src ? <div style={{color:"#fff"}}>Φόρτωση…</div>
          : m.type==="video" ? <video src={src} controls playsInline controlsList={allowDownload?"noplaybackrate":"nodownload noplaybackrate"} disablePictureInPicture onContextMenu={stop} style={{maxWidth:"94vw",maxHeight:allowDownload?"72vh":"80vh",borderRadius:10}}/>
          : <img src={src} alt="" draggable="false" onContextMenu={stop} onDragStart={stop} style={{maxWidth:"94vw",maxHeight:allowDownload?"72vh":"80vh",borderRadius:10,userSelect:"none",WebkitUserSelect:"none"}}/>}
        {m.caption && <div style={{color:"#fff",fontSize:14,textAlign:"center"}}>{m.caption}</div>}
        {allowDownload && <SaveMediaButton items={[m]} urls={urls} dark/>}
        <div style={{color:"#fff",fontSize:11,opacity:.8,textAlign:"center"}}>{allowDownload ? "🔒 Για προσωπική χρήση — απαγορεύεται η δημοσίευση και η κοινοποίηση" : "🔒 Μόνο ιδιωτική προβολή — απαγορεύεται η λήψη και η κοινοποίηση"}</div>
      </div>
    </div>
  );
}

// ─── ΕΙΚΟΝΙΔΙΑ (καθαρά γραμμικά, ίδιο στυλ παντού) ──────────────────────────────
const ICON_PATHS = {
  home:     <><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></>,
  clipboard:<><rect x="8" y="2.5" width="8" height="4" rx="1.2"/><path d="M16 4.5h2a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/></>,
  check:    <><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></>,
  filetext: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></>,
  image:    <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-4.5-4.5L6 21"/></>,
  message:  <><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/></>,
  calendar: <><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></>,
  bus:      <><rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M7 17v3M17 17v3"/><path d="M8 14h.01M16 14h.01"/></>,
  euro:     <><path d="M18 6.5A7 7 0 1 0 18 17.5"/><path d="M4 10h9M4 14h9"/></>,
  grid:     <><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></>,
  chart:    <><path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/></>,
  users:    <><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/></>,
  logout:   <><path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3"/><path d="m16 17 5-5-5-5M21 12H9"/></>,
  bell:     <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></>,
  menu:     <><path d="M4 7h16M4 12h16M4 17h10"/></>,
  chevL:    <><path d="m15 6-6 6 6 6"/></>,
  chevR:    <><path d="m9 6 6 6-6 6"/></>,
  search:   <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
  x:        <><path d="M6 6l12 12M18 6 6 18"/></>,
  shield:   <><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z"/></>,
  smile:    <><circle cx="12" cy="12" r="9"/><path d="M8.5 14a4.2 4.2 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/></>,
  clock:    <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  percent:  <><path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/></>,
  mail:     <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></>,
  user:     <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  mappin:   <><path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></>,
  utensils: <><path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M17 21V3c-2.5 1.5-3.5 4.5-3.5 8H17"/></>,
  moon:     <><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></>,
  palette:  <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.6-.4-1-.4-1.6 0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4C21 6.7 17 3 12 3z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/></>,
  sun:      <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  lock:     <><rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3"/></>,
  key:      <><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/></>,
  briefcase:<><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18"/></>,
  heart:    <><path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/></>,
  camera:   <><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></>,
  megaphone:<><path d="M3 11v3a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></>,
  trend:    <><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></>,
  pin:      <><path d="M12 17v5M8 3h8l-1 6 3 3H6l3-3z"/></>,
  eye:      <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
  alert:    <><path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5h.01"/></>,
};
// emoji → όνομα εικονιδίου (για τις κάρτες στατιστικών)
const EMOJI_ICON = { "👑":"shield", "📋":"clipboard", "👩‍🏫":"users", "👪":"users", "👶":"smile", "✓":"check", "€":"euro", "✉":"mail", "🚌":"bus", "⏳":"clock", "%":"percent" };
function Ico({n, s=18, sw=1.75}) {
  return (
    <svg className="ico" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON_PATHS[n]}</svg>
  );
}

function StatCard({icon, bg, value, label, trend, up}) {
  const nm = EMOJI_ICON[icon];
  return (
    <div className="stat-card">
      <div className="stat-ico" style={{background:bg}}>{nm ? <Ico n={nm} s={21}/> : icon}</div>
      <div className="stat-val">{value}</div>
      <div className="stat-lbl">{label}</div>
      {trend && <div className={`stat-trend ${up?"trend-up":"trend-dn"}`}>{trend}</div>}
    </div>
  );
}

// ─── LOGIN ────────────────────────────────────────────────────────────────────
function Login({onLogin, users}) {
  // Σύνδεση: στη δοκιμαστική λειτουργία (?demo=1) γίνεται τοπικά, αλλιώς μέσω της βάσης (Supabase)
  const [u,setU] = useState(()=>sGet("localStorage","oneiro_user")||"");
  const [p,setP] = useState("");
  const [err,setErr] = useState("");
  const [busy,setBusy] = useState(false);
  const [remember,setRemember] = useState(()=>sGet("localStorage",REMEMBER_KEY)==="1");
  const [forgot,setForgot] = useState(false);

  const go = async () => {
    if(busy) return;
    const name = u.trim();
    if(!name || !p){ setErr("Συμπληρώστε όνομα χρήστη και κωδικό."); return; }
    setErr("");
    // Δεν αποθηκεύουμε ποτέ τον κωδικό σε αυτή τη συσκευή (παλιές εκδόσεις το έκαναν)
    sDel("localStorage","oneiro_pass");
    if(remember){ sSet("localStorage","oneiro_user",name); sSet("localStorage",REMEMBER_KEY,"1"); }
    else { sDel("localStorage","oneiro_user"); sDel("localStorage",REMEMBER_KEY); }

    if(DEMO){
      const usr = users.find(x=>x.username===name&&x.password===p);
      if(usr) onLogin(usr); else setErr("Λάθος στοιχεία σύνδεσης.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email:emailOf(name), password:p });
      if(error){
        const offline = /fetch|network|failed/i.test(error.message||"");
        setErr(offline ? "Δεν υπάρχει σύνδεση στο διαδίκτυο. Δοκιμάστε ξανά." : "Λάθος στοιχεία σύνδεσης.");
        return;
      }
      await onLogin(data.user.id);
    } catch(e) {
      setErr(e.message || "Κάτι πήγε στραβά. Δοκιμάστε ξανά.");
    } finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-mark"><img src="data:image/jpeg;base64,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kHuACbARjDHmUCoU2uAIOid6bqh/lng0wCn4EwvMsKhpFAOoKakibHEGkWqOGxiTAAeF0rkQiAcHcFwQai/eaKoRqqIuprjUpERgN1Yyyt7dYN1ItTx8o1zjYpYruZT9WFAEyagKSoKI61ot2NgmjXmkms/5sgZGajrBEWzFraLMqky1EJBeqOiHYMdiKQoVk2MWuGnjvERCAgRMCJRaFRo7dYN1ItTx8jOX2FpKjS9quqQFlmNFTtK6ZT3gKVoqCgW6GaHBgUD/AEH+/wCi45TlgZUkCsvSyS5Wn4U+vVExvqXR3+PWDdSLU8fH/fM3CpNMAAn5JRzikg0PGoOUwZzGmHm5UkA3+lFEFBpBrBoTxlPTCrk1CZivVN4zumn6+RMtHIin9yoNBuInx8OsG6kWp4+F7InQXlfyDXV4qkxQMSwqtKas0bWbhs0QOEWZzwqH+qQ6eGZtArmiVyfSNTRFdQWvmv6EzpBTq+EYtynHVHMgJCYIIja/frBupFqeO8Ra3dMXrE6lDAAsMyo7T0KuCl7FOgUoor1CwISCASA/2LiAaRcRJGB1jNrhgtGibLzpm/lmhziqDPOkXpzBZJ7gvD4d2sG6kWp47o81sqsCkwekU06B/aiZYo2FMW3u8yzFyjoVpzwoA/3HkBYqTaOZoHABnHDSXtim8YK1SwRT+AezLRI7rVBmxqxzPZrBupFqeOyhwVpe54LUClgEIcNSYrginRbCJvIQDEXpqNuttZQAYQA/3ggxDgzBTkf2IVeyRh/7qXBHBAaamFkKd7xDV4MnCPajiqx6awbqRelZ0q6rS/qaDiJZeU8guAyCcXjUc9i8vgiDtzNzk+khom8LD3X/AII2CJQQ4UeOikSz5gTiI1nZJizQyETSUmBT0Rt5MfBkLEwqkg9IRGyCCIwHAKKSovivCdAWgU4CZwRB2SZEHK43L3BNxHod/EM7gmIG1SbzT/wzURKCHUaPiRC24NUVfjgOAONSgLF2wCnB06kSDUjkCLuha2jIXxRh1cDgGQYOmwGsaTeZn/ihJCJQQCp+lZzmmNU3O20GbU1juhTB4GJROiAsRsDZ14/8c3/pP//aAAwDAQMCEAMQAAAQ88888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888884wwwwwwww088888888888888888888888884+wIFlEH5Z0FVwLMH4w8888888888888888884wGcc+fQhxzjjhRxBx1ruJTEw888888888888844XPFRilO//AP8A/wD/AP8A/wD/APxQAcaBiZcNPPPPPPPPPPFo9ExQv/0gSTSzQTCTiWGf/wD/APBibPU8888888888IDAiwuKeMD7C6TkimZSWDeAB/8A/wAH1TzzzzzzzzzygMUILK4CdcMZVIoKJLM38LJ6s4kGlTzzzzzzzzzygNE8gIFEHEFIr9AACx/JF5s+ZPkGlTzzzzzzzzzygMAEGFL3cEQUlEPEEE0sPIObGUEGlTzzzzzzzzzygP8A9+CVCYAcs9sRgTTDx1PRAEA/BpU8888888888oBNQVVs8999998XDCGCHAizhcQOCpU8888888888pnq889w0998898XDCBjwJAAAAD1wrU8888888888oD8999ZU38Y098XDAQ+GBLAAAAAUiU8888888888oD8989+ZcJH998XDAATGyCIAAAA+DU8888888888oD898HQYE8Y998XDAAARLiHAAAA+DU8888888888oD899YXs98c998XDAAAAmClIAAA+DU8888888888oD8999M2oTx498XDAAAAAoy4AAA+DU8888888888oD8999otl8c998XDAAAAADKQLAA+DU8888888888oB899998999998XLCAAAAAALjAAW/U8888888888la8wwwwwwwwww4YihBBBBBBxhBB2hU8888888888GnBNNBBBBBNNJBqFC2GACyCCCCCdhU8888888888Bu8/wD/AKsZYb//AP8AalAx0JKLzNwwwwhnPPPPPPPPPPKAYP8A/wD2TLW//wD/AOpQN1Vc4ABwMP6ODzzzzzzzzzzyy0X/APKWKXq//wD/AOpSjJrEIWwcMN4R7zzzzzzzzzzzyyMn9BJZYI7/AP8A6lKHuzAig8wwiYXPPPPPPPPPPPPLIXFv/wCScX//AP8A6lBnoww7D3vhBEvPPPPPPPPPPPPPPGxP/wBr7sn/AP8A6lGDAAgUKwQsMPPPPPPPPPPPPPPPPB7yQv8A8E/7/wDqUHfqeJAIa6cM8888888888888888s2yC2/8AxTf/AOpQ7Io8woOihzzzzzzzzzzzzzzzzzzyyCFMn/8AEB/qUDD+SDIzIc888888888888888888888sR6h//e/qUDDDKHRwc8888888888888888888888888TdKm9qUDDGM5ac8888888888888888888888888sMivpJqRCZ+M888888888888888888888888888888s1KrIrg8M888888888888888888888888888888888s9dYM8888888888888888888840288888888888808w084604081k04w0408888/9oACAEDEwE/EP8A1UHonJGne7befpbhN6QJD9cEyj6f2doKcYiA4B0JP65Sbsmnik0VPWqkQxRPSpkRKhWm8FSEJRQPolCCiZUYxEZ20kTr4oIx8xrigbLoVv1mjniOhO+VgI70laMNMrlE5ygXg6uE+jyp/Si/fTLigR8OpFX4aCxF8nUdhrdBzHyxwRqjwUDGOF/aMYEiyvO1Cd8sDXlQytPtCZKc3Oind7J4Q+JFvCfCPOds6cDplHrSJTxdQUEC4Zi2qyTzOtXhE2tLK4zVCd4CbEfM+nrZEGqfI06DwUwvtVcD+Yo1boOAJWy6Ems0Ld6oCpzMIFUFF2oalOSCcs10hLyy5HfX0aK6j+IO+qdBThlCGkcdIOZ9DSaF05Jt+hYgdKf/AL4b6HveI1ZPhUppKeYKcZBWaHbaUBIJRR0MRVZBskmzYkLVO5jPqZRTJ0Ag0PI6oUFNy5/V7ZlUEnTiiqvGfP4jVugRcJLoCJ2OhbT0eK1XRQfRCF6Lqjz/AIvSeuwCSivh0NqgzohCTRV9+gvW6HQj5/Eat1dlsAoViYKUJ3HFVx7RBWQO1CwwATF9dlIN5QPbKRioFliTB9DxGvIakzc8FsmjiHwBApE0nQSDww69bftOmHdwy1QPPRHKS/zRAepqKvjvYSRohdQhMhD6iRNJ0IKkzY1giN3lgfHbJCjSE26Jqy+cgwdpHHUAAUQ3PVImk6vfVrQNvKTPYD3Yb6W4InUgdNO5MyRNJ2Q8zlwnC2rawr/+x9fEEDQ46DyHkBR72mkTSdgGiiklgekCijQfr4gidE8Ox7zJE0naX2iEwesFMfa8yH9gMQR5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" alt="Ονειροχώρα" style={{width:"110px",height:"110px",objectFit:"contain"}}/></div>
          <h1>Ονειροχώρα</h1>
          <p>«Η κάθε μέρα του παιδιού δεν γυρνάει πίσω.»</p>
        </div>
        {err && <div className="lerr"><Ico n="alert" s={16}/>{err}</div>}
        <div className="lfield"><label>Όνομα χρήστη</label><input value={u} onChange={e=>setU(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()} placeholder="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}/></div>
        <div className="lfield"><label>Κωδικός</label><input type="password" value={p} onChange={e=>setP(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()} placeholder="••••••••"/></div>
        <div onClick={()=>setRemember(!remember)} style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer",marginBottom:18,userSelect:"none"}}>
          <div style={{width:20,height:20,borderRadius:6,border:`2px solid ${remember?"var(--green)":"var(--beige3)"}`,background:remember?"var(--green)":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>
            {remember&&<span style={{color:"#fff",fontSize:12,fontWeight:900,lineHeight:1}}>✓</span>}
          </div>
          <span style={{fontSize:13,fontWeight:500,color:"var(--text2)"}}>Να με θυμάσαι σε αυτή τη συσκευή</span>
        </div>
        <button className="lbtn" onClick={go} disabled={busy} style={busy?{opacity:.7,cursor:"wait"}:undefined}>{busy?"Σύνδεση…":"Σύνδεση"}</button>
        <div style={{textAlign:"center",marginTop:14}}>
          <span onClick={()=>setForgot(!forgot)} style={{fontSize:13,color:"var(--green)",cursor:"pointer",textDecoration:"underline"}}>Ξέχασα τον κωδικό μου</span>
        </div>
        {forgot && (
          <div style={{marginTop:12,background:"var(--beige)",borderRadius:12,padding:"12px 14px",fontSize:13,color:"var(--text2)",lineHeight:1.6}}>
            Επικοινωνήστε με τη <strong>Γραμματεία της Ονειροχώρας</strong>. Θα σας δώσουν έναν <strong>νέο προσωρινό κωδικό</strong>.
            Μόλις συνδεθείτε, αλλάξτε τον σε δικό σας από το κουμπί <strong>«🔑 Αλλαγή κωδικού»</strong>.
          </div>
        )}
      </div>
    </div>
  );
}


// ─── ΑΛΛΑΓΗ ΚΩΔΙΚΟΥ (όλοι οι χρήστες, για τον δικό τους λογαριασμό) ───────────────────────
function ChangePassword({user, onClose}) {
  const [cur,setCur]=useState(""), [n1,setN1]=useState(""), [n2,setN2]=useState("");
  const [busy,setBusy]=useState(false), [err,setErr]=useState(""), [ok,setOk]=useState(false);
  const go = async ()=>{
    setErr("");
    if(DEMO){ setErr("Στη δοκιμαστική λειτουργία δεν αλλάζουν κωδικοί."); return; }
    if(!cur){ setErr("Γράψτε τον τωρινό κωδικό σας."); return; }
    if(n1.length<8){ setErr("Ο νέος κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες."); return; }
    if(n1!==n2){ setErr("Οι δύο νέοι κωδικοί δεν ταιριάζουν."); return; }
    if(n1===cur){ setErr("Ο νέος κωδικός πρέπει να είναι διαφορετικός από τον τωρινό."); return; }
    setBusy(true);
    try{
      const chk = await sb.auth.signInWithPassword({ email:emailOf(user.username), password:cur });
      if(chk.error){ setErr("Ο τωρινός κωδικός δεν είναι σωστός."); setBusy(false); return; }
      const { error } = await sb.auth.updateUser({ password:n1 });
      if(error){ setErr(/same|different/i.test(error.message||"")?"Ο νέος κωδικός πρέπει να είναι διαφορετικός.":"Δεν άλλαξε ο κωδικός: "+error.message); setBusy(false); return; }
      setOk(true);
    }catch(e){ setErr("Δεν άλλαξε ο κωδικός: "+(e.message||e)); }
    setBusy(false);
  };
  return (
    <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{maxWidth:420}}>
        <div className="modal-title">🔑 Αλλαγή κωδικού<button className="modal-close" onClick={onClose}>✕</button></div>
        {ok ? (
          <div style={{textAlign:"center",padding:"10px 0 4px"}}>
            <div style={{fontSize:40,marginBottom:8}}>✅</div>
            <div style={{fontWeight:600,marginBottom:6}}>Ο κωδικός σας άλλαξε!</div>
            <div style={{fontSize:13,color:"var(--text3)",marginBottom:14}}>Την επόμενη φορά συνδεθείτε με τον νέο κωδικό.</div>
            <button className="btn btn-primary" onClick={onClose}>Εντάξει</button>
          </div>
        ) : (
          <>
            {err && <div className="lerr" style={{marginBottom:12}}><Ico n="alert" s={16}/>{err}</div>}
            <div className="fgroup"><label className="flabel">Τωρινός κωδικός</label><input className="finput" type="password" value={cur} onChange={e=>setCur(e.target.value)} autoComplete="current-password"/></div>
            <div className="fgroup"><label className="flabel">Νέος κωδικός (τουλάχιστον 8 χαρακτήρες)</label><input className="finput" type="password" value={n1} onChange={e=>setN1(e.target.value)} autoComplete="new-password"/></div>
            <div className="fgroup"><label className="flabel">Νέος κωδικός ξανά</label><input className="finput" type="password" value={n2} onChange={e=>setN2(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()} autoComplete="new-password"/></div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={go} disabled={busy}>{busy?"Αλλαγή…":"Αλλαγή κωδικού"}</button>
              <button className="btn btn-ghost" onClick={onClose}>Ακύρωση</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── GLOBAL SEARCH ───────────────────────────────────────────────────────────
function GlobalSearch({kids, setPage, inline=false}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef();

  // Search engine — looks in ALL fields
  const search = (query) => {
    if(!query||query.trim().length<2) return [];
    const s = query.toLowerCase().trim();
    const results = [];

    kids.forEach(child => {
      const matches = [];
      const t = TMIMATA.find(t=>t.id===child.tmima);

      // Helper to check field and record match label
      const chk = (val, label) => {
        if(val && val.toString().toLowerCase().includes(s))
          matches.push({label, val: val.toString()});
      };

      chk(child.name,            "Όνομα παιδιού");
      chk(child.pat_name||child.goneas1, "Πατέρας");
      chk(child.mit_name||child.goneas2, "Μητέρα");
      chk(child.pat_kinito||child.phone_babas, "Τηλ. Μπαμπά");
      chk(child.mit_kinito||child.phone_mama,  "Τηλ. Μαμάς");
      chk(child.phone_spiti||child.tilefono_oikias, "Σταθερό σπιτιού");
      chk(child.pat_ergasia,     "Τηλ. εργασίας Πατέρα");
      chk(child.mit_ergasia,     "Τηλ. εργασίας Μητέρας");
      chk(child.pat_afm,         "ΑΦΜ Πατέρα");
      chk(child.mit_afm,         "ΑΦΜ Μητέρας");
      chk(child.pat_email,       "Email Πατέρα");
      chk(child.mit_email,       "Email Μητέρας");
      chk(child.address||([child.odos,child.arithmos,child.topos_katoikias].filter(Boolean).join(" ")), "Διεύθυνση");
      chk(child.allergies,       "Αλλεργίες");
      chk(child.iatrika,         "Ιατρικό");

      // Extra members
      (child.extra_members||[]).forEach(m=>{
        chk(m.name,  `Επαφή (${m.relation})`);
        chk(m.phone, `Τηλ. ${m.name}`);
      });

      if(matches.length>0) {
        results.push({ child, tmima:t, matches });
      }
    });

    return results.slice(0,12);
  };

  const results = search(q);
  const showDropdown = open && q.trim().length>=2;

  const handleSelect = () => {
    setOpen(false);
    setQ("");
    setPage("mitroo");
  };

  // highlight matching text
  const highlight = (text, query) => {
    if(!text||!query) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if(idx===-1) return text;
    return (
      <>
        {text.slice(0,idx)}
        <mark style={{background:"#FFF9C4",color:"#92400E",borderRadius:2,padding:"0 1px"}}>{text.slice(idx,idx+query.length)}</mark>
        {text.slice(idx+query.length)}
      </>
    );
  };

  if(inline) {
    // Dashboard hero version
    return (
      <div className="dash-search-hero">
        <h2><Ico n="search" s={16}/>Γρήγορη Αναζήτηση</h2>
        <p>Αναζήτηση σε παιδιά, γονείς, τηλέφωνα, ΑΦΜ, διευθύνσεις...</p>
        <div className="dash-search-bar" style={{position:"relative"}}>
          <span className="dash-search-ico"><Ico n="search" s={19}/></span>
          <input
            ref={inputRef}
            value={q}
            onChange={e=>{setQ(e.target.value);setOpen(true);}}
            onFocus={()=>setOpen(true)}
            placeholder='π.χ. "Παπαδόπουλος", "6944...", "ΑΦΜ 123..."'
            autoComplete="off"
          />
          <button onClick={()=>inputRef.current?.focus()}>Αναζήτηση</button>
          {showDropdown&&(
            <>
              <div className="gsearch-overlay" onClick={()=>setOpen(false)}/>
              <div className="gsearch-results" style={{top:"calc(100% + 10px)",left:0,right:0,width:"auto",borderRadius:"0 0 16px 16px"}}>
                {results.length===0?(
                  <div className="gsr-empty">
                    <div style={{fontSize:32,marginBottom:8}}>🔍</div>
                    <div style={{fontWeight:600,marginBottom:4}}>Δεν βρέθηκαν αποτελέσματα</div>
                    <div style={{fontSize:12}}>Δοκιμάστε τηλέφωνο, ΑΦΜ, επίθετο ή διεύθυνση</div>
                  </div>
                ):(
                  <>
                    <div className="gsr-header">{results.length} αποτέλεσμ{results.length===1?"α":"ατα"} για «{q}»</div>
                    {results.map(({child,tmima,matches})=>(
                      <div key={child.id} className="gsr-item" onClick={handleSelect}>
                        <div className="gsr-av" style={{background:mkColor(child.name)}}>{child.name.charAt(0)}</div>
                        <div style={{flex:1,minWidth:0}}>
                          <div className="gsr-name">{highlight(child.name,q)}</div>
                          <div className="gsr-meta">{tmima?.name}{child.pat_name?` · ${child.pat_name}`:""}</div>
                          {matches.slice(0,2).map((m,i)=>(
                            <div key={i} className="gsr-match">
                              {m.label}: {highlight(m.val,q)}
                            </div>
                          ))}
                          {matches.length>2&&<div style={{fontSize:10,color:"var(--text3)"}}>+{matches.length-2} ακόμα αντιστοιχίες</div>}
                        </div>
                        <span style={{fontSize:11,color:"var(--text3)",flexShrink:0}}>→ Μητρώο</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // Topbar compact version
  return (
    <div className="gsearch-wrap">
      <span className="gsearch-ico"><Ico n="search" s={16}/></span>
      <input
        className="gsearch-input"
        value={q}
        onChange={e=>{setQ(e.target.value);setOpen(true);}}
        onFocus={()=>setOpen(true)}
        placeholder="Αναζήτηση παιδιού, τηλεφώνου, ΑΦΜ..."
        autoComplete="off"
      />
      {showDropdown&&(
        <>
          <div className="gsearch-overlay" onClick={()=>setOpen(false)}/>
          <div className="gsearch-results">
            {results.length===0?(
              <div className="gsr-empty">
                <div style={{fontSize:28,marginBottom:6}}>🔍</div>
                <div style={{fontWeight:600,marginBottom:3}}>Δεν βρέθηκαν αποτελέσματα</div>
                <div style={{fontSize:12}}>Δοκιμάστε τηλέφωνο, ΑΦΜ ή επίθετο</div>
              </div>
            ):(
              <>
                <div className="gsr-header">{results.length} αποτελέσματα για «{q}»</div>
                {results.map(({child,tmima,matches})=>(
                  <div key={child.id} className="gsr-item" onClick={handleSelect}>
                    <div className="gsr-av" style={{background:mkColor(child.name)}}>{child.name.charAt(0)}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div className="gsr-name">{highlight(child.name,q)}</div>
                      <div className="gsr-meta">{tmima?.name}{child.pat_name?` · ${child.pat_name}`:""}</div>
                      {matches.slice(0,2).map((m,i)=>(
                        <div key={i} className="gsr-match">{m.label}: {highlight(m.val,q)}</div>
                      ))}
                      {matches.length>2&&<div style={{fontSize:10,color:"var(--text3)"}}>+{matches.length-2} ακόμα</div>}
                    </div>
                    <span style={{fontSize:10,color:"var(--text3)",flexShrink:0}}>→ Μητρώο</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}


// ─── ΔΙΑΧΕΙΡΙΣΗ ΧΡΗΣΤΩΝ (μόνο Διοίκηση) ───────────────────────────────────────
function Xristes({users, setUsers, currentUser, kids=[], reloadUsers}) {
  const [search,setSearch] = useState("");
  const [roleFilter,setRoleFilter] = useState("all");
  const [showAdd,setShowAdd] = useState(false);
  const [editUser,setEditUser] = useState(null);
  const [showPass,setShowPass] = useState({});
  const [confirmDel,setConfirmDel] = useState(null);
  const [showCredCard,setShowCredCard] = useState(false);
  const [issued,setIssued] = useState({});      // κωδικοί που ορίστηκαν σε αυτή τη συνεδρία (δεν διαβάζονται ξανά από τη βάση)
  const [newCred,setNewCred] = useState(null);
  const [busy,setBusy] = useState(false);
  const [kidQ,setKidQ] = useState("");

  const emptyForm = { username:"", password:"", role:"teacher", name:"", tmima_id:"", child_ids:[] };
  const [form,setForm] = useState(emptyForm);
  const f = (k,v) => setForm(p=>({...p,[k]:v}));

  const ROLE_LABEL = { admin:"👑 Διοίκηση", secretary:"📋 Γραμματεία", teacher:"👩‍🏫 Δασκάλα", parent:"👪 Γονέας" };
  const ROLE_COLOR = { admin:"#CC2929", secretary:"#3AAED8", teacher:"var(--green)", parent:"#F5B800" };

  const mkInitials = (name) => {
    const parts = (name||"").trim().split(" ").filter(Boolean);
    if(parts.length===0) return "?";
    if(parts.length===1) return parts[0].charAt(0);
    return parts[0].charAt(0)+parts[parts.length-1].charAt(0);
  };

  const genPassword = (len=10) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const arr = new Uint32Array(len);
    try { window.crypto.getRandomValues(arr); } catch { for(let i=0;i<len;i++) arr[i]=Math.floor(Math.random()*4294967295); }
    return Array.from(arr, n=>chars[n%chars.length]).join("");
  };

  const filt = users.filter(u=>{
    const s = search.toLowerCase();
    const matchS = u.name.toLowerCase().includes(s) || u.username.toLowerCase().includes(s);
    const matchR = roleFilter==="all" || u.role===roleFilter;
    return matchS && matchR;
  });

  const openAdd = () => { setForm({...emptyForm, password:genPassword()}); setEditUser(null); setShowAdd(true); };
  const openEdit = (u) => { setForm({username:u.username, password:u.password||"", role:u.role, name:u.name, tmima_id:u.tmima_id||"", child_ids:(u.child_ids&&u.child_ids.length)?u.child_ids:(u.child_id?[u.child_id]:[])}); setKidQ(""); setEditUser(u); setShowAdd(true); };
  const kidNames = (u) => { const ids=(u.child_ids&&u.child_ids.length)?u.child_ids:(u.child_id?[u.child_id]:[]); return ids.length?ids.map(id=>kids.find(k=>k.id===id)?.name||"⚠️ άγνωστο παιδί").join(", "):"⚠️ χωρίς παιδί"; };
  const toggleKid = (id) => setForm(p=>({...p, child_ids:p.child_ids.includes(id)?p.child_ids.filter(x=>x!==id):[...p.child_ids,id]}));

  const saveUser = async () => {
    if(busy) return;
    const needPass = DEMO || !editUser;
    if(!form.username.trim()||!form.name.trim()||(needPass&&!form.password.trim())){
      alert("Συμπληρώστε όνομα χρήστη, κωδικό και ονοματεπώνυμο.");
      return;
    }
    const uname = form.username.trim().toLowerCase();
    const dup = users.find(u=>u.username.toLowerCase()===uname && (!editUser||u.id!==editUser.id));
    if(dup){ alert("Αυτό το όνομα χρήστη υπάρχει ήδη. Επιλέξτε άλλο."); return; }
    const tmimaObj = TMIMATA.find(t=>t.id===form.tmima_id);

    if(DEMO){
      const payload = {
        username: form.username.trim(), password: form.password, role: form.role, name: form.name.trim(), initials: mkInitials(form.name),
        ...(form.role==="teacher" ? { tmima_id: form.tmima_id, tmima: tmimaObj?.name||"" } : {}),
        ...(form.role==="parent" ? { child_id: form.child_ids[0], child_ids: form.child_ids } : {}),
      };
      if(editUser) setUsers(users.map(u=>u.id===editUser.id?{...u,...payload}:u));
      else setUsers([...users, {id:Math.max(0,...users.map(u=>u.id))+1, ...payload}]);
      setShowAdd(false); setEditUser(null); setForm(emptyForm);
      return;
    }
    if(!/^[a-z0-9._-]{3,32}$/.test(uname)){ alert("Το όνομα χρήστη: μόνο λατινικά γράμματα, αριθμοί, τελεία ή παύλα (3–32 χαρακτήρες)."); return; }
    if(form.password && form.password.length<8){ alert("Ο κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες."); return; }
    if(form.role==="teacher" && !form.tmima_id){ alert("Επιλέξτε τμήμα για τη δασκάλα."); return; }
    if(form.role==="parent" && !form.child_ids.length){ alert("Επιλέξτε τουλάχιστον ένα παιδί για τον γονέα."); return; }
    const payload = {
      username:uname, role:form.role, name:form.name.trim(), initials:mkInitials(form.name),
      tmima_id: form.role==="teacher" ? form.tmima_id : null,
      child_id: form.role==="parent" ? form.child_ids[0] : null,
      child_ids: form.role==="parent" ? form.child_ids : [],
      ...(form.password ? { password:form.password } : {}),
    };
    setBusy(true);
    try {
      if(editUser){
        await sbAdmin("update", { id:editUser.id, ...payload });
        if(form.password) setIssued(p=>({...p,[editUser.id]:form.password}));
      } else {
        const r = await sbAdmin("create", payload);
        if(r?.id) setIssued(p=>({...p,[r.id]:form.password}));
      }
      if(form.password) setNewCred({ name:payload.name, username:uname, password:form.password });
      await reloadUsers();
      setShowAdd(false); setEditUser(null); setForm(emptyForm);
    } catch(e) { alert("⚠️ "+e.message); }
    finally { setBusy(false); }
  };

  const deleteUser = async (u) => {
    if(u.id===currentUser.id){ alert("Δεν μπορείτε να διαγράψετε τον δικό σας λογαριασμό."); return; }
    if(DEMO){ setUsers(users.filter(x=>x.id!==u.id)); setConfirmDel(null); return; }
    setBusy(true);
    try { await sbAdmin("delete",{ id:u.id }); await reloadUsers(); setConfirmDel(null); }
    catch(e){ alert("⚠️ "+e.message); }
    finally { setBusy(false); }
  };

  // Δημιουργία των προτεινόμενων λογαριασμών προσωπικού με τυχαίους κωδικούς
  const missingStaff = DEFAULT_STAFF.filter(d=>!users.some(u=>u.username.toLowerCase()===d.username) && (!d.tmima_id || TMIMATA.some(t=>t.id===d.tmima_id)));
  const createDefaultStaff = async () => {
    if(busy) return;
    if(!window.confirm(`Θα δημιουργηθούν ${missingStaff.length} λογαριασμοί προσωπικού (Γραμματεία και δασκάλες) με τυχαίους κωδικούς.\\nΟι κωδικοί θα εμφανιστούν ΜΙΑ φορά — θα πρέπει να τους σημειώσετε. Συνέχεια;`)) return;
    setBusy(true);
    const got = {}; const failed = [];
    for(const d of missingStaff){
      const pw = genPassword(10);
      try { const r = await sbAdmin("create", { ...d, password:pw }); if(r?.id) got[r.id]=pw; }
      catch(e){ failed.push(`${d.username}: ${e.message}`); }
    }
    setIssued(p=>({...p,...got}));
    try { await reloadUsers(); } catch {}
    setBusy(false);
    if(failed.length) alert("Δεν δημιουργήθηκαν:\\n"+failed.join("\\n"));
    else setShowCredCard(true);
  };

  const togglePass = (id) => setShowPass(p=>({...p,[id]:!p[id]}));

  const counts = {
    admin: users.filter(u=>u.role==="admin").length,
    secretary: users.filter(u=>u.role==="secretary").length,
    teacher: users.filter(u=>u.role==="teacher").length,
    parent: users.filter(u=>u.role==="parent").length,
  };

  return (
    <div className="page-in">
      {/* STATS */}
      <div className="g3" style={{marginBottom:20, gridTemplateColumns:"repeat(4,1fr)"}}>
        <StatCard icon="👑" bg="#FFF0F0" value={counts.admin} label="Διοίκηση"/>
        <StatCard icon="📋" bg="#EDF6FB" value={counts.secretary} label="Γραμματεία"/>
        <StatCard icon="👩‍🏫" bg="#E8F4E8" value={counts.teacher} label="Δασκάλες"/>
        <StatCard icon="👪" bg="#FFF9E0" value={counts.parent} label="Γονείς"/>
      </div>

      {/* TOOLBAR */}
      <div className="search-row">
        <div className="search-box">
          <input className="sinput" placeholder="Αναζήτηση ονόματος ή username..." value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <select className="select" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}>
          <option value="all">Όλοι οι ρόλοι</option>
          <option value="admin">Διοίκηση</option>
          <option value="secretary">Γραμματεία</option>
          <option value="teacher">Δασκάλες</option>
          <option value="parent">Γονείς</option>
        </select>
        <button className="btn btn-primary" onClick={openAdd}>+ Νέος χρήστης</button>
        <button className="btn btn-ghost" onClick={()=>setShowCredCard(true)}>🖨️ Κάρτα στοιχείων προσωπικού</button>
      </div>

      {/* SECURITY NOTICE */}
      <div style={{background:"#FFF8E7",border:"1.5px solid #F5B800",borderRadius:12,padding:"12px 15px",marginBottom:16,display:"flex",gap:10,alignItems:"flex-start"}}>
        <span style={{fontSize:18,flexShrink:0}}>⚠️</span>
        <div style={{fontSize:12,color:"#78350F",lineHeight:1.6}}>
          {DEMO
            ? <>Δοκιμαστική λειτουργία — οι αλλαγές <strong>χάνονται όταν κλείσετε τη σελίδα</strong>.</>
            : <>Οι κωδικοί αποθηκεύονται <strong>κρυπτογραφημένα</strong> και δεν μπορούν να ξαναδιαβαστούν — εμφανίζονται μόνο τη στιγμή που τους ορίζετε. Σημειώστε τους και δώστε τους στο άτομο. Για νέο κωδικό πατήστε «Επεξεργασία».</>}
        </div>
      </div>

      {!DEMO && missingStaff.length>0 && (
        <div style={{background:"var(--green3)",border:"1.5px solid rgba(45,106,45,.25)",borderRadius:12,padding:"14px 16px",marginBottom:16,display:"flex",gap:14,alignItems:"center",flexWrap:"wrap"}}>
          <div style={{flex:1,minWidth:220,fontSize:13,color:"var(--green)",lineHeight:1.5}}>
            <strong>Λογαριασμοί προσωπικού:</strong> λείπουν {missingStaff.length} (Γραμματεία και δασκάλες). Πατήστε το κουμπί για να δημιουργηθούν αυτόματα με ασφαλείς κωδικούς.
          </div>
          <button className="btn btn-primary" onClick={createDefaultStaff} disabled={busy}>{busy?"Δημιουργία…":"Δημιουργία λογαριασμών προσωπικού"}</button>
        </div>
      )}

      {newCred && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setNewCred(null)}>
          <div className="modal" style={{maxWidth:440}}>
            <div className="modal-title">✅ Ο λογαριασμός αποθηκεύτηκε <button className="modal-close" onClick={()=>setNewCred(null)}>✕</button></div>
            <div style={{fontSize:13,color:"var(--text2)",marginBottom:14,lineHeight:1.5}}>Σημειώστε τα στοιχεία και δώστε τα στον/στην <strong>{newCred.name}</strong>. Ο κωδικός δεν εμφανίζεται ξανά.</div>
            <div style={{background:"var(--beige)",borderRadius:12,padding:"14px 16px",fontFamily:"monospace",fontSize:14,lineHeight:1.9}}>
              Όνομα χρήστη: <strong>{newCred.username}</strong><br/>Κωδικός: <strong>{newCred.password}</strong>
            </div>
            <button className="btn btn-primary" style={{width:"100%",marginTop:16,justifyContent:"center"}} onClick={()=>setNewCred(null)}>Το σημείωσα</button>
          </div>
        </div>
      )}

      {/* ΚΑΡΤΑ ΣΤΟΙΧΕΙΩΝ ΠΡΟΣΩΠΙΚΟΥ — για εκτύπωση/παράδοση */}
      {showCredCard && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowCredCard(false)}>
          <div className="modal modal-lg" style={{maxWidth:640}}>
            <div className="modal-title">
              🖨️ Στοιχεία σύνδεσης προσωπικού
              <button className="modal-close" onClick={()=>setShowCredCard(false)}>✕</button>
            </div>
            <div style={{fontSize:12,color:"var(--text3)",marginBottom:16}}>
              Δώστε προσωπικά σε κάθε άτομο τη γραμμή που του αντιστοιχεί. Δεν περιλαμβάνονται γονείς —
              οι λογαριασμοί τους δημιουργούνται από το Μητρώο. Εμφανίζονται μόνο οι κωδικοί που ορίστηκαν σε αυτή τη συνεδρία.
            </div>

            <div id="cred-card-print" style={{border:"1px solid var(--beige3)",borderRadius:12,overflow:"hidden"}}>
              <div style={{background:"var(--green)",color:"#fff",padding:"14px 18px",display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:20}}>🛡️</span>
                <div>
                  <div style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:16}}>Ονειροχώρα</div>
                  <div style={{fontSize:11,opacity:.85}}>Στοιχεία σύνδεσης προσωπικού — εμπιστευτικό</div>
                </div>
              </div>
              {users.filter(u=>u.role!=="parent").map((u,i)=>(
                <div key={u.id} style={{display:"grid",gridTemplateColumns:"1.4fr 1fr 1fr",gap:10,padding:"12px 18px",background:i%2===0?"var(--beige)":"var(--white)",borderTop:i===0?"none":"1px solid var(--beige3)"}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:13}}>{u.name}</div>
                    <div style={{fontSize:11,color:"var(--text3)"}}>{u.role==="parent" ? kidNames(u) : (tmName(u.tmima_id) || (u.role==="admin"?"Διοίκηση":u.role==="secretary"?"Γραμματεία":""))}</div>
                  </div>
                  <div>
                    <div style={{fontSize:10,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em"}}>Username</div>
                    <div style={{fontFamily:"monospace",fontWeight:700,fontSize:13}}>{u.username}</div>
                  </div>
                  <div>
                    <div style={{fontSize:10,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".04em"}}>Κωδικός</div>
                    <div style={{fontFamily:"monospace",fontWeight:700,fontSize:13,color:"var(--burg)"}}>{u.password ?? issued[u.id] ?? "—"}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{display:"flex",gap:10,marginTop:16}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={()=>window.print()}>🖨️ Εκτύπωση</button>
              <button className="btn btn-ghost" onClick={()=>setShowCredCard(false)}>Κλείσιμο</button>
            </div>
          </div>
        </div>
      )}

      {/* USER LIST */}
      <div className="card">
        {filt.length===0 && (
          <div style={{textAlign:"center",padding:"40px 16px",color:"var(--text3)"}}>
            <div style={{fontSize:32,marginBottom:8}}>👥</div>
            <div>Δεν βρέθηκαν χρήστες</div>
          </div>
        )}
        {filt.map(u=>(
          <div key={u.id} style={{display:"flex",alignItems:"center",gap:14,padding:"13px 14px",borderRadius:12,border:"1.5px solid var(--beige3)",marginBottom:8,background:"var(--white)"}}>
            <div className="av" style={{background:mkColor(u.name),width:42,height:42,fontSize:15,borderRadius:12,flexShrink:0}}>{u.initials}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                <span style={{fontWeight:700,fontSize:14}}>{u.name}</span>
                <span style={{fontSize:10,fontWeight:700,padding:"2px 9px",borderRadius:20,background:ROLE_COLOR[u.role]+"18",color:ROLE_COLOR[u.role]}}>{ROLE_LABEL[u.role]}</span>
                {tmName(u.tmima_id) && <span className="badge b-earth" style={{fontSize:10}}>{tmName(u.tmima_id)}</span>}
              </div>
              <div style={{fontSize:12,color:"var(--text3)",marginTop:3,display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
                <span><Ico n="user" s={16}/>{u.username}</span>
                {u.role==="parent" && <span style={{color:kidNames(u).includes("⚠️")?"#B91C1C":"var(--text2)"}}>👶 {kidNames(u)}</span>}
                {(u.password ?? issued[u.id]) ? (
                  <span style={{display:"flex",alignItems:"center",gap:5}}>
                    🔑 {showPass[u.id] ? (u.password ?? issued[u.id]) : "••••••••"}
                    <button onClick={()=>togglePass(u.id)} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:"var(--green)",fontWeight:600,padding:0}}>
                      {showPass[u.id]?"Απόκρυψη":"Εμφάνιση"}
                    </button>
                  </span>
                ) : <span>🔑 κρυπτογραφημένος</span>}
              </div>
            </div>
            <div style={{display:"flex",gap:6,flexShrink:0}}>
              <button className="btn btn-ghost btn-xs" onClick={()=>openEdit(u)}>✏️ Επεξεργασία</button>
              {confirmDel===u.id ? (
                <>
                  <button className="btn btn-xs" disabled={busy} style={{background:"#CC2929",color:"#fff",border:"none"}} onClick={()=>deleteUser(u)}>Επιβεβαίωση</button>
                  <button className="btn btn-ghost btn-xs" onClick={()=>setConfirmDel(null)}>Άκυρο</button>
                </>
              ) : (
                <button className="btn btn-ghost btn-xs" onClick={()=>setConfirmDel(u.id)}>🗑️</button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ADD / EDIT MODAL */}
      {showAdd && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowAdd(false)}>
          <div className="modal">
            <div className="modal-title">
              {editUser?"Επεξεργασία χρήστη":"Νέος χρήστης"}
              <button className="modal-close" onClick={()=>setShowAdd(false)}>✕</button>
            </div>

            <div className="fgroup">
              <label className="flabel">Ρόλος *</label>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {[["admin","👑 Διοίκηση"],["secretary","📋 Γραμματεία"],["teacher","👩‍🏫 Δασκάλα"],["parent","👪 Γονέας"]].map(([v,l])=>(
                  <button key={v} onClick={()=>f("role",v)}
                    className="btn" style={{justifyContent:"center",background:form.role===v?"var(--green)":"var(--beige2)",color:form.role===v?"#fff":"var(--text2)",border:`1.5px solid ${form.role===v?"var(--green)":"var(--beige3)"}`}}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="fgroup">
              <label className="flabel">Ονοματεπώνυμο *</label>
              <input className="finput" value={form.name} onChange={e=>f("name",e.target.value)} placeholder="π.χ. Κατερίνα Ιωάννου"/>
            </div>

            <div className="f2">
              <div className="fgroup">
                <label className="flabel">Όνομα χρήστη (username) *</label>
                <input className="finput" value={form.username} onChange={e=>f("username",e.target.value.toLowerCase().replace(/\s/g,""))} placeholder="π.χ. katerina" autoCapitalize="none" disabled={!!editUser&&!DEMO}/>
              </div>
              <div className="fgroup">
                <label className="flabel">{(editUser&&!DEMO)?"Νέος κωδικός (κενό = να μείνει ο ίδιος)":"Κωδικός πρόσβασης *"}</label>
                <div style={{display:"flex",gap:6}}>
                  <input className="finput" value={form.password} onChange={e=>f("password",e.target.value)} placeholder={(editUser&&!DEMO)?"Αφήστε κενό αν δεν αλλάζει":"Κωδικός"}/>
                  <button className="btn btn-ghost btn-sm" style={{flexShrink:0}} onClick={()=>f("password",genPassword())} title="Δημιουργία τυχαίου κωδικού">🎲</button>
                </div>
              </div>
            </div>

            {form.role==="teacher" && (
              <div className="fgroup">
                <label className="flabel">Τμήμα</label>
                <select className="finput" value={form.tmima_id} onChange={e=>f("tmima_id",e.target.value)}>
                  <option value="">Επιλέξτε τμήμα...</option>
                  {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}

            {form.role==="parent" && (
              <div className="fgroup">
                <label className="flabel">Παιδιά που θα βλέπει ο γονέας <span style={{color:"var(--text3)",fontWeight:400}}>(για αδέρφια, επιλέξτε περισσότερα)</span></label>
                {form.child_ids.length>0&&(
                  <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
                    {form.child_ids.map(id=>(
                      <span key={id} className="badge b-green" style={{fontSize:11,cursor:"pointer"}} onClick={()=>toggleKid(id)}>{kids.find(k=>k.id===id)?.name||"?"} ✕</span>
                    ))}
                  </div>
                )}
                <input className="finput" placeholder="Αναζήτηση παιδιού…" value={kidQ} onChange={e=>setKidQ(e.target.value)} style={{marginBottom:6}}/>
                <div style={{maxHeight:180,overflowY:"auto",border:"1.5px solid var(--beige3)",borderRadius:10,padding:"4px 10px"}}>
                  {[...kids].filter(c=>c.name.toLowerCase().includes(kidQ.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,"el")).map(c=>(
                    <label key={c.id} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 2px",fontSize:13,cursor:"pointer"}}>
                      <input type="checkbox" checked={form.child_ids.includes(c.id)} onChange={()=>toggleKid(c.id)}/>
                      <span>{c.name}</span><span style={{marginLeft:"auto",fontSize:11,color:"var(--text3)"}}>{tmName(c.tmima)}</span>
                    </label>
                  ))}
                  {kids.length===0&&<div style={{fontSize:12,color:"var(--text3)",padding:8}}>Δεν υπάρχουν παιδιά στο Μητρώο.</div>}
                </div>
              </div>
            )}

            <div style={{display:"flex",gap:10,marginTop:6}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={saveUser} disabled={busy}>{busy?"Αποθήκευση…":"💾 Αποθήκευση"}</button>
              <button className="btn btn-ghost" onClick={()=>setShowAdd(false)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// ─── DASHBOARD ───────────────────────────────────────────────────────────────
function Dashboard({user, kids, setPage}) {
  const pres = kids.filter(c=>c.present).length;
  const pend = kids.filter(c=>c.didaktra==="pending").length;
  const today_events = EVENTS.filter(e=>e.date===TODAY);
  const [viewProtocol, setViewProtocol] = useState(null);
  const myTmima = user.tmima_id || user.tmima;
  const unreadMsgs = PT_MESSAGES.list.filter(m=>{
    if(m.read || m.from_role!=="parent") return false;
    if(user.role==="admin"||user.role==="secretary") return true;
    if(user.role==="teacher") return m.tmima===myTmima || m.to_teacher===user.name;
    return false;
  }).length;
  return (
    <div className="page-in">
      {/* GLOBAL SEARCH HERO */}
      <GlobalSearch kids={kids} setPage={setPage} inline={true}/>

      {/* ΠΡΩΤΟΚΟΛΛΑ — μόνο για δασκάλες */}
      {user.role==="teacher" && (
        <div className="card" style={{marginBottom:20,borderLeft:"4px solid var(--green)"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
            <span style={{fontSize:22}}>📜</span>
            <div>
              <div className="card-title" style={{margin:0}}>Πρωτόκολλα Επιχείρησης</div>
              <div style={{fontSize:12,color:"var(--text3)"}}>Τα πρωτόκολλα που έχετε υπογράψει</div>
            </div>
            <span className="badge b-green" style={{marginLeft:"auto",fontSize:11}}>
              {PROTOCOLS.filter(p=>p.signed).length}/{PROTOCOLS.length} υπογεγραμμένα
            </span>
          </div>

          <div style={{marginTop:12}}>
            {PROTOCOLS.map(p=>(
              <div key={p.id} style={{display:"flex",alignItems:"flex-start",gap:12,padding:"12px 14px",borderRadius:11,border:`1.5px solid ${p.signed?"var(--beige3)":"#F5B800"}`,background:p.signed?"var(--white)":"#FFFBEB",marginBottom:8}}>
                <div style={{width:34,height:34,borderRadius:9,background:p.signed?"var(--green3)":"#FEF3C7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>
                  {p.signed?"✅":"⏳"}
                </div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,fontSize:13.5}}>{p.title}</div>
                  <div style={{fontSize:12,color:"var(--text2)",marginTop:2,lineHeight:1.5}}>{p.short}</div>
                  {p.signed
                    ? <div style={{fontSize:11,color:"var(--green)",fontWeight:600,marginTop:4}}>Υπεγράφη {new Date(p.date).toLocaleDateString("el-GR")}</div>
                    : <div style={{fontSize:11,color:"#B45309",fontWeight:600,marginTop:4}}>Εκκρεμεί υπογραφή</div>}
                </div>
                <button className="btn btn-ghost btn-xs" style={{flexShrink:0}} onClick={()=>setViewProtocol(p)}>Προβολή</button>
              </div>
            ))}
          </div>
          <div style={{fontSize:11,color:"var(--text3)",marginTop:8,fontStyle:"italic"}}>
            ℹ️ Τα πλήρη κείμενα των πρωτοκόλλων θα προστεθούν σύντομα.
          </div>
        </div>
      )}

      {/* PROTOCOL VIEW MODAL */}
      {viewProtocol && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setViewProtocol(null)}>
          <div className="modal">
            <div className="modal-title">
              📜 {viewProtocol.title}
              <button className="modal-close" onClick={()=>setViewProtocol(null)}>✕</button>
            </div>
            <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:16}}>{viewProtocol.short}</div>
            <div style={{background:"var(--beige)",borderRadius:12,padding:16,fontSize:12,color:"var(--text3)",fontStyle:"italic",lineHeight:1.6}}>
              ℹ️ Το πλήρες κείμενο αυτού του πρωτοκόλλου θα προστεθεί εδώ μόλις ανέβει από τη Διοίκηση.
            </div>
            {viewProtocol.signed && (
              <div style={{marginTop:14,padding:"10px 14px",background:"var(--green3)",borderRadius:10,fontSize:12,color:"var(--green)",fontWeight:600}}>
                ✅ Υπεγράφη στις {new Date(viewProtocol.date).toLocaleDateString("el-GR")}
              </div>
            )}
          </div>
        </div>
      )}

      {(user.role==="admin"||user.role==="secretary") && (
        <div className="inv-link" onClick={()=>alert("🔗 Σύνδεση με πρόγραμμα τιμολογίων — θα ενεργοποιηθεί με τον σύνδεσμό σας")}>
          <span style={{fontSize:28}}>🧾</span>
          <div><div style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:15}}>Πρόγραμμα Αποδείξεων & Τιμολογίων</div>
          <div style={{fontSize:12,opacity:.8,marginTop:2}}>Κλικ για άνοιγμα → Σύνδεσμος θα ενεργοποιηθεί</div></div>
          <div style={{marginLeft:"auto",fontSize:20}}>→</div>
        </div>
      )}

      <div className="stats-row">
        <StatCard icon="👶" bg="#E8F4E8" value={kids.length} label="Σύνολο παιδιών"/>
        <StatCard icon="✓" bg="#ECFDF5" value={pres} label="Παρόντες σήμερα" trend={kids.length?Math.round(pres/kids.length*100)+"%":"—"} up/>
        <StatCard icon="€" bg="#FFFBEB" value={pend} label="Εκκρεμείς πληρωμές" trend={pend>5?"Χρειάζεται προσοχή":""} up={false}/>
        <div onClick={()=>setPage("epikoinonia")} style={{cursor:"pointer"}}>
          <StatCard icon="✉" bg="#F5EDEC" value={unreadMsgs} label="Νέα μηνύματα"/>
        </div>
      </div>

      <div className="card-title" style={{fontFamily:"Playfair Display,serif",fontSize:15,color:"var(--green)",marginBottom:12}}>
        🏡 Τμήματα σήμερα
      </div>
      <div className="tmima-grid" style={{marginBottom:24}}>
        {TMIMATA.filter(t=>user.role!=="teacher" || t.id===user.tmima_id).map(t=>{
          const tk=kids.filter(c=>c.tmima===t.id);
          const p=tk.filter(c=>c.present).length;
          return (
            <div key={t.id} className="tmima-card" style={{borderColor:t.color+"55"}} onClick={()=>setPage("parousies")}>
              <div className="tm-name">{t.name}</div>
              <div className="tm-teacher">{t.teacher ? t.teacher.split(" ")[0] : `${tk.length} παιδιά`}</div>
              <div className="tm-count" style={{color:t.color}}>{p}<span style={{fontSize:14,color:"var(--text3)",fontFamily:"DM Sans",fontWeight:500}}>/{tk.length}</span></div>
              <div className="pbar"><div className="pbar-fill" style={{width:`${tk.length?p/tk.length*100:0}%`,background:t.color}}/></div>
            </div>
          );
        })}
      </div>

      <div className="g2">
        <div className="card">
          <div className="card-title"><Ico n="bus" s={16}/>Δρομολόγια σήμερα</div>
          {ROUTES.map(r=>(
            <div key={r.id} className="route-item">
              <div className="route-ico" style={{background:r.status==="active"?"#ECFDF5":"#FFFBEB"}}>{r.status==="active"?"🚌":"⏳"}</div>
              <div style={{flex:1}}>
                <div style={{fontWeight:600,fontSize:13}}>{r.name}</div>
                <div style={{fontSize:11,color:"var(--text3)",marginTop:1}}>{r.driver} · {r.plate} · {r.kids} παιδιά</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:16}}>{r.time}</div>
                <span className={`badge ${r.status==="active"?"b-green":"b-amber"}`} style={{fontSize:10}}>
                  {r.status==="active"?"Σε κίνηση":"Καθυστέρηση"}
                </span>
              </div>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" style={{width:"100%",marginTop:6,justifyContent:"center"}} onClick={()=>setPage("dromologia")}>Διαχείριση δρομολογίων</button>
        </div>

        <div className="card">
          <div className="card-title"><Ico n="calendar" s={16}/>Σήμερα & Επόμενα</div>
          {today_events.length===0 && <div style={{fontSize:13,color:"var(--text3)",padding:"8px 0"}}>Δεν υπάρχουν εκδηλώσεις σήμερα</div>}
          {EVENTS.slice(0,4).map(e=>(
            <div key={e.id} style={{display:"flex",alignItems:"center",gap:11,padding:"10px 0",borderBottom:"1px solid var(--beige3)"}}>
              <div style={{width:36,height:36,borderRadius:10,background:e.color+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>{e.emoji}</div>
              <div style={{flex:1}}>
                <div style={{fontWeight:600,fontSize:13}}>{e.title}</div>
                <div style={{fontSize:11,color:"var(--text3)"}}>{new Date(e.date).toLocaleDateString("el-GR",{day:"numeric",month:"short"})}{e.tmima?" · "+TMIMATA.find(t=>t.id===e.tmima)?.name:""}</div>
              </div>
              <span className="badge b-earth" style={{fontSize:10,flexShrink:0}}>{e.date===TODAY?"Σήμερα":""}</span>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" style={{width:"100%",marginTop:8,justifyContent:"center"}} onClick={()=>setPage("calendar")}>Άνοιγμα ημερολογίου</button>
        </div>
      </div>
    </div>
  );
}

// ─── PARASTATIKO COMPONENT ───────────────────────────────────────────────────
function ParastatikoPar({label, icon, color, colorLight, user, selId, subcats, sel, setKids, kids}) {
  const canEdit = user.role==="admin"||user.role==="secretary";
  const allChecked = subcats.every(s=>sel[s.key]);
  const anyChecked = subcats.some(s=>sel[s.key]);

  const toggle = (key) => {
    if(!canEdit) return;
    const now = new Date().toLocaleDateString("el-GR",{day:"2-digit",month:"2-digit",year:"numeric"});
    const time = new Date().toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"});
    const wasChecked = sel[key];
    // Build history entry
    const histKey = key+"_hist";
    const hist = sel[histKey]||[];
    const newHist = wasChecked
      ? [{action:"Αποεπιλογή",date:now,time,by:user.name,...(sel[key+"_date"]&&{prev:sel[key+"_date"]})},...hist]
      : [{action:"Εκδόθηκε",date:now,time,by:user.name},...hist];
    // Update child
    setKids(kids.map(c=>c.id===selId?{
      ...c,
      [key]:!wasChecked,
      [key+"_date"]:!wasChecked?`${now} ${time}`:null,
      [histKey]:newHist,
    }:c));
  };

  const borderColor = anyChecked ? color : "var(--beige3)";
  const bg = anyChecked ? colorLight : "var(--white)";

  return (
    <div style={{border:`1.5px solid ${borderColor}`,borderRadius:14,marginBottom:12,overflow:"hidden",transition:"all .2s"}}>
      {/* HEADER */}
      <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px",background:bg,borderBottom:`1px solid ${anyChecked?color+"33":"var(--beige3)"}`}}>
        <span style={{fontSize:20}}>{icon}</span>
        <div style={{flex:1}}>
          <div style={{fontWeight:700,fontSize:13,color:anyChecked?color:"var(--text)"}}>{label}</div>
          <div style={{fontSize:11,color:"var(--text3)",marginTop:1}}>
            {allChecked?"✓ Ολοκληρωμένο":anyChecked?"Μερικώς εκδοθέν":"Εκκρεμεί"}
          </div>
        </div>
        <span style={{fontSize:10,fontWeight:700,padding:"3px 9px",borderRadius:20,background:allChecked?"#ECFDF5":anyChecked?colorLight:"var(--beige2)",color:allChecked?"#059669":anyChecked?color:"var(--text3)",border:`1px solid ${allChecked?"#34D399":anyChecked?color+"44":"var(--beige3)"}`}}>
          {subcats.filter(s=>sel[s.key]).length}/{subcats.length}
        </span>
      </div>

      {/* SUBCATEGORIES */}
      <div style={{padding:"10px 16px 4px",background:bg}}>
        {subcats.map(s=>{
          const checked = sel[s.key]||false;
          const dateStr = sel[s.key+"_date"];
          const hist = sel[s.key+"_hist"]||[];
          return (
            <div key={s.key}>
              {/* Subcat row */}
              <div
                onClick={()=>toggle(s.key)}
                style={{display:"flex",alignItems:"center",gap:12,padding:"9px 12px",borderRadius:10,border:`1.5px solid ${checked?color+"66":"var(--beige3)"}`,background:checked?colorLight+"99":"var(--white)",marginBottom:6,cursor:canEdit?"pointer":"default",transition:"all .15s"}}>
                {/* Checkbox */}
                <div style={{width:20,height:20,borderRadius:5,border:`2px solid ${checked?color:"var(--gray2)"}`,background:checked?color:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>
                  {checked&&<span style={{color:"#fff",fontSize:11,fontWeight:900,lineHeight:1}}>✓</span>}
                </div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:600,fontSize:13,color:checked?color:"var(--text)"}}>{s.label}</div>
                  {s.af&&<div style={{fontSize:11,color:"var(--text3)",marginTop:1}}>ΑΦΜ: {s.af}</div>}
                </div>
                {checked&&dateStr&&(
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:10,color:color,fontWeight:600}}>{dateStr}</div>
                    <div style={{fontSize:10,color:"var(--text3)"}}>από {hist[0]?.by||"—"}</div>
                  </div>
                )}
                {!checked&&<span style={{fontSize:10,color:"var(--text3)",fontWeight:600}}>Εκκρεμεί</span>}
              </div>

              {/* ΙΣΤΟΡΙΚΟ */}
              {hist.length>0&&(
                <div style={{marginLeft:20,marginBottom:8,borderLeft:`2px solid ${color}33`,paddingLeft:12}}>
                  <div style={{fontSize:10,fontWeight:700,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",marginBottom:5}}>Ιστορικό</div>
                  {hist.slice(0,3).map((h,i)=>(
                    <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <div style={{width:6,height:6,borderRadius:"50%",background:h.action==="Εκδόθηκε"?color:"var(--gray2)",flexShrink:0}}/>
                      <div style={{fontSize:11,color:"var(--text2)"}}>
                        <span style={{fontWeight:600,color:h.action==="Εκδόθηκε"?color:"var(--text3)"}}>{h.action}</span>
                        {" · "}{h.date} {h.time}
                        {" · "}<span style={{color:"var(--text3)"}}>{h.by}</span>
                      </div>
                    </div>
                  ))}
                  {hist.length>3&&<div style={{fontSize:10,color:"var(--text3)",paddingLeft:14}}>+{hist.length-3} παλαιότερες εγγραφές</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── ΠΑΙΔΙΑ & ΦΑΚΕΛΟΙ ───────────────────────────────────────────────────────

// ─── ΑΙΤΗΣΗ ΠΑΡΑΔΟΣΗΣ–ΠΑΡΑΛΑΒΗΣ (πρόσωπα που επιτρέπεται να παραλαμβάνουν το παιδί, με ταυτότητες) ───
const escHtml = (s)=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function printPickup(kid, persons, blank){
  const rows = blank ? Array.from({length:6},()=>({})) : (persons&&persons.length?persons:Array.from({length:3},()=>({})));
  const kname = blank ? "" : kid.name;
  const tm = blank ? "" : tmName(kid.tmima);
  const parent = blank ? "" : [kid.pat_name,kid.mit_name].filter(Boolean).join(" / ");
  const html = `<!doctype html><html lang="el"><head><meta charset="utf-8"><title>Αίτηση Παράδοσης–Παραλαβής</title>
<style>body{font-family:Arial,Helvetica,sans-serif;margin:30px;color:#222;font-size:14px}h1{font-size:19px;text-align:center;margin:0 0 4px}h2{font-size:14px;text-align:center;font-weight:normal;margin:0 0 20px;color:#555}
table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid #444;padding:8px;text-align:left;height:26px}th{background:#f1f1f1;font-size:13px}
.l{margin:7px 0}.sig{display:flex;justify-content:space-between;margin-top:50px}.sig div{width:45%;border-top:1px solid #222;padding-top:6px;text-align:center;font-size:13px}
.small{font-size:12px;color:#444;line-height:1.5;margin-top:14px}</style></head><body>
<h1>ΟΝΕΙΡΟΧΩΡΑ — Βρεφονηπιακός Σταθμός</h1><h2>ΑΙΤΗΣΗ ΠΑΡΑΔΟΣΗΣ – ΠΑΡΑΛΑΒΗΣ ΝΗΠΙΟΥ</h2>
<div class="l"><b>Παιδί:</b> ${escHtml(kname)||"............................................................"} &nbsp; <b>Τμήμα:</b> ${escHtml(tm)||"......................"}</div>
<div class="l"><b>Γονέας / Κηδεμόνας:</b> ${escHtml(parent)||"............................................................"}</div>
<p class="l">Δηλώνω ότι εξουσιοδοτώ τα παρακάτω πρόσωπα να παραδίδουν και να παραλαμβάνουν το παιδί μου από τον σταθμό. Τα πρόσωπα αυτά θα επιδεικνύουν το δελτίο αστυνομικής τους ταυτότητας κατά την παραλαβή.</p>
<table><thead><tr><th style="width:30px">#</th><th>Ονοματεπώνυμο</th><th>Σχέση με το παιδί</th><th>Αρ. Ταυτότητας</th><th>Τηλέφωνο</th></tr></thead><tbody>
${rows.map((p,i)=>`<tr><td>${i+1}</td><td>${escHtml(p.name)}</td><td>${escHtml(p.relation)}</td><td>${escHtml(p.id_number)}</td><td>${escHtml(p.phone)}</td></tr>`).join("")}
</tbody></table>
<div class="small">Οι αλλαγές στη λίστα των εξουσιοδοτημένων προσώπων γίνονται μόνο γραπτώς από τον γονέα/κηδεμόνα. Τα προσωπικά δεδομένα τηρούνται σύμφωνα με τον Κανονισμό GDPR (ΕΕ 2016/679) και τον Ν. 4624/2019, αποκλειστικά για την ασφαλή παραλαβή του παιδιού.</div>
<div class="l" style="margin-top:20px"><b>Ημερομηνία:</b> ${blank||!kid.pickup_date?"....... / ....... / ..........":escHtml(new Date(kid.pickup_date+"T12:00:00").toLocaleDateString("el-GR"))}</div>
<div class="sig"><div>Ο/Η Γονέας – Κηδεμόνας<br/>(υπογραφή)</div><div>Για τον σταθμό<br/>(υπογραφή – σφραγίδα)</div></div>
<script>window.onload=function(){window.print()}</script></body></html>`;
  const w = window.open("","_blank");
  if(!w){ alert("Το πρόγραμμα περιήγησης μπλόκαρε το νέο παράθυρο. Επιτρέψτε τα αναδυόμενα παράθυρα και δοκιμάστε ξανά."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
function PickupTab({kid, canEdit, onSave}) {
  const init = ()=> (kid.pickup_persons||[]).map(p=>({...p}));
  const [rows,setRows] = useState(init);
  const [date,setDate] = useState(kid.pickup_date||"");
  const [dirty,setDirty] = useState(false);
  const upd = (i,k,v)=>{ setRows(rows.map((r,j)=>j===i?{...r,[k]:v}:r)); setDirty(true); };
  const clean = ()=>rows.map(r=>({ name:(r.name||"").trim(), relation:(r.relation||"").trim(), id_number:(r.id_number||"").trim(), phone:(r.phone||"").trim() })).filter(r=>r.name||r.id_number);
  const save = ()=>{ const c=clean(); setRows(c); onSave(c,date); setDirty(false); };
  return (
    <div>
      <div style={{background:"var(--beige)",borderRadius:10,padding:"10px 14px",marginBottom:12,fontSize:12,color:"var(--text2)",lineHeight:1.6}}>
        Εδώ καταγράφονται τα πρόσωπα που επιτρέπεται να παραλαμβάνουν το παιδί, με τον αριθμό ταυτότητάς τους. Η δασκάλα του τμήματος τα βλέπει για να τα ελέγχει στην παραλαβή.
      </div>
      {rows.length===0 && <div style={{textAlign:"center",padding:"18px 8px",color:"var(--text3)",fontSize:13}}>Δεν έχουν καταχωρηθεί εξουσιοδοτημένα πρόσωπα.</div>}
      {rows.map((r,i)=>(
        <div key={i} style={{display:"grid",gridTemplateColumns:"2fr 1.2fr 1.2fr 1.2fr auto",gap:8,marginBottom:8,alignItems:"center"}}>
          {canEdit ? <>
            <input className="finput" placeholder="Ονοματεπώνυμο" value={r.name||""} onChange={e=>upd(i,"name",e.target.value)}/>
            <input className="finput" placeholder="Σχέση (π.χ. Γιαγιά)" value={r.relation||""} onChange={e=>upd(i,"relation",e.target.value)}/>
            <input className="finput" placeholder="Αρ. ταυτότητας" value={r.id_number||""} onChange={e=>upd(i,"id_number",e.target.value)}/>
            <input className="finput" placeholder="Τηλέφωνο" value={r.phone||""} onChange={e=>upd(i,"phone",e.target.value)}/>
            <button className="btn btn-danger btn-sm" onClick={()=>{ setRows(rows.filter((_,j)=>j!==i)); setDirty(true); }} title="Αφαίρεση">✕</button>
          </> : <>
            <div style={{fontWeight:600}}>{r.name}</div><div>{r.relation}</div><div>🪪 {r.id_number||"—"}</div><div>{r.phone}</div><div/>
          </>}
        </div>
      ))}
      {canEdit && (
        <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginTop:8}}>
          <button className="btn btn-ghost btn-sm" onClick={()=>{ setRows([...rows,{name:"",relation:"",id_number:"",phone:""}]); setDirty(true); }}>+ Προσθήκη προσώπου</button>
          <label style={{fontSize:12,color:"var(--text3)",marginLeft:"auto"}}>Ημερομηνία αίτησης: <input type="date" className="finput" value={date} onChange={e=>{setDate(e.target.value);setDirty(true);}} style={{width:160,display:"inline-block"}}/></label>
          <button className="btn btn-primary btn-sm" onClick={save} disabled={!dirty}>💾 Αποθήκευση</button>
        </div>
      )}
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14,paddingTop:12,borderTop:"1px solid var(--beige3)"}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>printPickup({...kid,pickup_date:date},clean(),false)}>🖨️ Εκτύπωση αίτησης</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>printPickup(kid,[],true)}>📄 Κενό έντυπο</button>
      </div>
      {dirty && canEdit && <div style={{fontSize:11,color:"#B45309",marginTop:8}}>⚠️ Υπάρχουν αλλαγές που δεν έχουν αποθηκευτεί.</div>}
    </div>
  );
}

function Paidia({user, kids, setKids, onCreateParent, onDeleteKid}) {
  const [search,setSearch] = useState("");
  const [ft,setFt] = useState("all");
  const [showAdd,setShowAdd] = useState(false);
  const [sel,setSel] = useState(null);
  const [ctab,setCtab] = useState("paidiko");
  const [addStep,setAddStep] = useState(1); // multi-step form

  const emptyForm = {
    // ΣΤΟΙΧΕΙΑ ΠΑΙΔΙΟΥ
    name:"", birthdate:"", topos_katoikias:"", odos:"", arithmos:"", tk:"", tilefono_oikias:"",
    tmima:TMIMATA[0]?.id||"",
    // ΠΑΤΕΡΑΣ
    pat_name:"", pat_kinito:"", pat_epaggelma:"", pat_ergasia:"",
    pat_afm:"", pat_doy:"", pat_email:"",
    // ΜΗΤΕΡΑ
    mit_name:"", mit_kinito:"", mit_epaggelma:"", mit_ergasia:"",
    mit_afm:"", mit_doy:"", mit_email:"",
    // ΠΑΠΠΟΥΣ / ΓΙΑΓΙΑ
    pappous_name:"", pappous_kinito:"",
    giagia_name:"", giagia_kinito:"",
    // ΑΛΛΑ ΑΤΟΜΑ (4 slots)
    ep1_name:"", ep1_kinito:"",
    ep2_name:"", ep2_kinito:"",
    ep3_name:"", ep3_kinito:"",
    ep4_name:"", ep4_kinito:"",
    // ΙΑΤΡΙΚΟ
    iatrika:"ΟΥΔΕΝ",
    // ΜΕΤΑΦΟΡΑ
    scholiko:"no", ora_afixis:"", ora_anaxorisis:"",
    // ΜΕΣΗΜΕΡΙΑΝΟ
    mesimeri:"yes",
    // PORTAL
    parent_username:"", parent_password:"",
    // Παραστατικά — υποκατηγορίες
    par_espa_baba:false, par_espa_baba_date:null, par_espa_baba_hist:[],
    par_espa_mama:false, par_espa_mama_date:null, par_espa_mama_hist:[],
    par_did_baba:false,  par_did_baba_date:null,  par_did_baba_hist:[],
    par_did_mama:false,  par_did_mama_date:null,  par_did_mama_hist:[],
    par_erg_apodeixi:false, par_erg_apodeixi_date:null, par_erg_apodeixi_hist:[],
    par_erg_timolog:false,  par_erg_timolog_date:null,  par_erg_timolog_hist:[],
    // computed
    present:false, didaktra:"pending", amount:TMIMATA[0]?.fee||0,
    daily_reports:[], messages:[], docs:[],
  };
  const [form,setForm] = useState(emptyForm);
  const f = (k,v) => setForm(p=>({...p,[k]:v}));
  const [editMode,setEditMode] = useState(false);
  const [showMsgModal,setShowMsgModal] = useState(false);
  const [msgText,setMsgText] = useState("");

  const getSurname = (name) => (name||"").trim().split(" ").slice(1).join(" ") || name;
  const [sortBy,setSortBy] = useState(()=>sGet("localStorage","oneiro_sort")||"first");
  const changeSort = (v)=>{ setSortBy(v); sSet("localStorage","oneiro_sort",v); };
  const cmp = (x,y)=>String(x||"").localeCompare(String(y||""),"el",{sensitivity:"base"});
  const firstName = (n)=>(n||"").trim().split(/\s+/)[0]||"";
  const sorter = sortBy==="surname" ? (a,b)=>cmp(getSurname(a.name),getSurname(b.name))||cmp(firstName(a.name),firstName(b.name))
    : sortBy==="tmima" ? (a,b)=>cmp(tmName(a.tmima),tmName(b.tmima))||cmp(firstName(a.name),firstName(b.name))
    : (a,b)=>cmp(firstName(a.name),firstName(b.name))||cmp(getSurname(a.name),getSurname(b.name));

  const filt = kids.filter(c=>{
    const s=search.toLowerCase();
    return (c.name.toLowerCase().includes(s)||(c.pat_name||"").toLowerCase().includes(s)||(c.mit_name||"").toLowerCase().includes(s))
      && (ft==="all"||c.tmima===ft);
  }).sort(sorter);

  const saveKid = async () => {
    const t = TMIMATA.find(t=>t.id===form.tmima);
    const wantParent = !DEMO && !form.parent_account && form.parent_username.trim() && form.parent_password;
    if(wantParent){
      if(!/^[a-z0-9._-]{3,32}$/.test(form.parent_username.trim().toLowerCase())){ alert("Το όνομα χρήστη γονέα: μόνο λατινικά γράμματα, αριθμοί, τελεία ή παύλα (3–32 χαρακτήρες)."); return; }
      if(form.parent_password.length<8){ alert("Ο κωδικός του γονέα πρέπει να έχει τουλάχιστον 8 χαρακτήρες."); return; }
    }
    // Δίδακτρα: μόνο η Διοίκηση ορίζει ποσό/κατάσταση. Η Γραμματεία κρατά ό,τι υπάρχει (ή την προεπιλογή του τμήματος για νέο παιδί).
    const isAdmin = user.role==="admin";
    const amount = isAdmin ? (Number(String(form.amount).replace(",","."))||0) : (editMode&&sel ? sel.amount : (t?.fee||0));
    const didaktra = isAdmin ? (form.didaktra||"pending") : (editMode&&sel ? sel.didaktra : "pending");
    let kidId;
    if(editMode && sel){
      kidId = sel.id;
      // ενημερώνουμε το υπάρχον παιδί (ίδιο id) — δεν πειράζουμε παρουσία/δελτία που άλλαξαν στο μεταξύ
      const { daily_reports:_dr, present:_pr, ...fields } = form;
      setKids(prev=>prev.map(c=>c.id===sel.id?{...c,...fields,id:c.id,amount,didaktra}:c));
      setSel({...sel,...fields,id:sel.id,amount,didaktra});
    } else {
      kidId = Date.now();
      setKids([...kids,{...form, id:kidId, amount, didaktra}]);
    }
    const pwd = form.parent_password, uname = form.parent_username.trim().toLowerCase(), pname = form.mit_name||form.pat_name||"Γονέας";
    setShowAdd(false); setAddStep(1); setForm(emptyForm); setEditMode(false);
    if(wantParent){
      try {
        await onCreateParent({ username:uname, password:pwd, name:pname, child_id:kidId });
        setKids(prev=>prev.map(c=>c.id===kidId?{...c,parent_username:uname,parent_account:true,parent_password:""}:c));
        alert(`✅ Δημιουργήθηκε λογαριασμός γονέα.\n\nΌνομα χρήστη: ${uname}\nΚωδικός: ${pwd}\n\nΣημειώστε τα και δώστε τα στον γονέα — ο κωδικός δεν εμφανίζεται ξανά.`);
      } catch(e) {
        alert("⚠️ Το παιδί αποθηκεύτηκε, αλλά ο λογαριασμός γονέα ΔΕΝ δημιουργήθηκε:\n"+e.message+"\n\nΜπορείτε να τον φτιάξετε από «Χρήστες».");
      }
    }
  };

  const deleteKid = async () => {
    if(!sel || user.role!=="admin") return;
    const k = sel;
    if(!window.confirm(`Διαγραφή του παιδιού «${k.name}»;\n\nΘα διαγραφούν ΜΟΝΙΜΑ η καρτέλα, τα ημερήσια δελτία και τα μηνύματά του.\nΑν ο γονέας δεν έχει άλλο παιδί, διαγράφεται και ο λογαριασμός του.\nΔεν μπορεί να αναιρεθεί.`)) return;
    setSel(null);
    setKids(prev=>prev.filter(c=>c.id!==k.id));
    try { if(onDeleteKid) await onDeleteKid(k); }
    catch(e){ alert("⚠️ Το παιδί διαγράφηκε, αλλά δεν ολοκληρώθηκε ο καθαρισμός του λογαριασμού γονέα:\n"+e.message+"\n\nΜπορείτε να τον διορθώσετε από «Χρήστες»."); }
  };
  const quickAmount = () => {
    if(!sel || user.role!=="admin") return;
    const v = window.prompt(`Μηνιαίο ποσό για «${sel.name}» (€):`, String(sel.amount??0));
    if(v===null) return;
    const n = Number(String(v).replace(",","."));
    if(!Number.isFinite(n) || n<0){ alert("Γράψτε έναν έγκυρο αριθμό."); return; }
    setKids(prev=>prev.map(c=>c.id===sel.id?{...c,amount:n}:c)); setSel({...sel,amount:n});
  };
  const toggleKidPaid = () => {
    if(!sel || user.role!=="admin") return;
    const next = sel.didaktra==="paid"?"pending":"paid";
    setKids(prev=>prev.map(c=>c.id===sel.id?{...c,didaktra:next}:c)); setSel({...sel,didaktra:next});
  };

  const openEditKid = () => {
    setForm({...emptyForm, ...sel});
    setEditMode(true);
    setAddStep(1);
    setShowAdd(true);
  };

  const sendParentMsg = () => {
    if(!msgText.trim()) return;
    const t = TMIMATA.find(t=>t.id===sel.tmima);
    PT_MESSAGES.add({
      from_role:"staff", from_name:user.name, child_id:sel.id, child_name:sel.name,
      to_teacher:t?.teacher||"", tmima:sel.tmima,
      text:msgText, date:TODAY, time:new Date().toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"}), read:false,
    });
    setShowMsgModal(false); setMsgText("");
    alert("✅ Το μήνυμα εστάλη στον γονέα!");
  };

  const DOC_TYPES=[
    {label:"Πιστοποιητικό Οικογενειακής Κατάστασης", icon:"📋"},
    {label:"Ληξιαρχική Πράξη Γέννησης", icon:"📄"},
    {label:"Ταυτότητα Πατέρα", icon:"🪪"},
    {label:"Ταυτότητα Μητέρας", icon:"🪪"},
    {label:"Χαρτί Γιατρού / Ιατρικό", icon:"🏥"},
    {label:"Εμβόλια", icon:"💉"},
    {label:"Άλλο έγγραφο", icon:"📝"},
  ];

  // Field row helper for detail view
  const Row = ({label, value}) => (
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"10px 0",borderBottom:"1px solid var(--beige3)"}}>
      <span style={{fontSize:11,fontWeight:700,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",flexShrink:0,marginRight:12}}>{label}</span>
      <span style={{fontWeight:500,fontSize:13,textAlign:"right",color:value&&value!=="—"?"var(--text)":"var(--text3)"}}>{value||"—"}</span>
    </div>
  );

  const STEPS = ["Στοιχεία Παιδιού","Οικογένεια","Ιατρικό & Λοιπά","Οικονομικά"];

  return (
    <div className="page-in">
      {/* TOOLBAR */}
      <div className="search-row">
        <div className="search-box">
          <input className="sinput" placeholder="Αναζήτηση παιδιού, πατέρα ή μητέρας..." value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <select className="select" value={ft} onChange={e=>setFt(e.target.value)}>
          <option value="all">Όλα τα τμήματα</option>
          {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className="select" value={sortBy} onChange={e=>changeSort(e.target.value)} title="Σειρά εμφάνισης">
          <option value="first">Σειρά: Α–Ω κατά Όνομα</option>
          <option value="surname">Σειρά: Α–Ω κατά Επώνυμο</option>
          <option value="tmima">Σειρά: Ανά τμήμα</option>
        </select>
        {(user.role==="admin"||user.role==="secretary")&&(
          <button className="btn btn-primary" onClick={()=>{setShowAdd(true);setAddStep(1);setForm(emptyForm);setEditMode(false);}}>+ Νέο παιδί</button>
        )}
      </div>

      {/* TABLE */}
      <div className="card">
        <div className="tbl-wrap">
          <table>
            <thead><tr>
              <th>Παιδί</th><th>Τμήμα</th><th>Ημ/νία γέν.</th>
              <th>Πατέρας</th><th>Μητέρα</th>
              <th>Κινητό Πατέρα</th><th>Κινητό Μητέρας</th>
              <th>Σχολικό</th><th>Δίδακτρα</th><th>Παρουσία</th>
            </tr></thead>
            <tbody>
              {filt.map(c=>{
                const t=TMIMATA.find(t=>t.id===c.tmima);
                return (
                  <tr key={c.id} onClick={()=>{setSel(c);setCtab("paidiko");}}>
                    <td>
                      <div style={{display:"flex",alignItems:"center",gap:9}}>
                        <div className="av" style={{background:mkColor(c.name)}}>{c.name.charAt(0)}</div>
                        <span style={{fontWeight:600}}>{c.name}</span>
                      </div>
                    </td>
                    <td><span className="badge b-earth">{t?.name}</span></td>
                    <td style={{fontSize:12,color:"var(--text2)"}}>{c.birthdate||c.age||"—"}</td>
                    <td style={{fontSize:12}}>{c.pat_name||c.goneas1||"—"}</td>
                    <td style={{fontSize:12,color:"var(--text2)"}}>{c.mit_name||c.goneas2||"—"}</td>
                    <td style={{fontSize:12}}>{c.pat_kinito||c.phone_babas||"—"}</td>
                    <td style={{fontSize:12}}>{c.mit_kinito||c.phone_mama||"—"}</td>
                    <td>
                      <span className={`badge ${c.scholiko==="yes"?"b-earth":"b-gray"}`}>
                        {c.scholiko==="yes"?"✓ Ναι":"Όχι"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${c.didaktra==="paid"?"b-green":"b-amber"}`}>
                        {c.didaktra==="paid"?"✓ Εξοφλημένο":"Εκκρεμεί"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${c.present?"b-green":"b-red"}`}>
                        {c.present?"Παρών":"Απών"}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filt.length===0&&(
                <tr><td colSpan={10} style={{textAlign:"center",padding:"32px",color:"var(--text3)"}}>Δεν βρέθηκαν παιδιά</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div style={{padding:"10px 0 0",fontSize:12,color:"var(--text3)"}}>
          Εμφάνιση {filt.length} από {kids.length} παιδιά
        </div>
      </div>

      {/* ── ADD MODAL (multi-step) ── */}
      {showAdd&&(
        <div className="modal-bg" style={{zIndex:1100}} onClick={e=>e.target===e.currentTarget&&setShowAdd(false)}>
          <div className="modal modal-lg" style={{maxWidth:820}}>

            {/* Header */}
            <div className="modal-title" style={{marginBottom:10}}>
              {editMode?"Επεξεργασία Στοιχείων":"Αίτηση Εγγραφής"} — {STEPS[addStep-1]}
              <button className="modal-close" onClick={()=>setShowAdd(false)}>✕</button>
            </div>

            {/* Step indicators */}
            <div style={{display:"flex",gap:6,marginBottom:22}}>
              {STEPS.map((s,i)=>(
                <div key={i} style={{flex:1,height:4,borderRadius:2,background:addStep>i?"var(--green)":"var(--beige3)",transition:"background .3s"}}/>
              ))}
            </div>
            <div style={{fontSize:11,color:"var(--text3)",marginBottom:18,fontWeight:600}}>
              Βήμα {addStep} από {STEPS.length} — {STEPS[addStep-1]}
            </div>

            {/* ── STEP 1: ΣΤΟΙΧΕΙΑ ΠΑΙΔΙΟΥ ── */}
            {addStep===1&&(
              <div>
                <div className="section-hd"><Ico n="smile" s={16}/>Στοιχεία Μαθητή/Μαθήτριας</div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Ονοματεπώνυμο παιδιού *</label>
                    <input className="finput" value={form.name} onChange={e=>f("name",e.target.value)} placeholder="π.χ. Αλέξης Παπαδόπουλος"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Ημερομηνία γέννησης *</label>
                    <input className="finput" type="date" value={form.birthdate} onChange={e=>f("birthdate",e.target.value)}/>
                  </div>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Τμήμα εγγραφής *</label>
                    <select className="finput" value={form.tmima} onChange={e=>{ const v=e.target.value; setForm(p=>({...p,tmima:v,...(editMode?{}:{amount:TMIMATA.find(t=>t.id===v)?.fee||0})})); }}>
                      {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name} ({t.type==="vrefiko"?"Βρεφικό":"Παιδικό"})</option>)}
                    </select>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Τηλέφωνο οικίας</label>
                    <input className="finput" value={form.tilefono_oikias} onChange={e=>f("tilefono_oikias",e.target.value)} placeholder="231xxxxxxx"/>
                  </div>
                </div>

                <div className="section-hd"><Ico n="mappin" s={16}/>Τόπος Κατοικίας</div>
                <div className="form-grid-4" style={{display:"grid",gridTemplateColumns:"2fr 2fr 1fr 1fr",gap:10}}>
                  <div className="fgroup">
                    <label className="flabel">Τόπος κατοικίας</label>
                    <input className="finput" value={form.topos_katoikias} onChange={e=>f("topos_katoikias",e.target.value)} placeholder="π.χ. Θεσσαλονίκη"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Οδός</label>
                    <input className="finput" value={form.odos} onChange={e=>f("odos",e.target.value)} placeholder="π.χ. Εγνατία"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Αριθμός</label>
                    <input className="finput" value={form.arithmos} onChange={e=>f("arithmos",e.target.value)} placeholder="45"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Τ.Κ.</label>
                    <input className="finput" value={form.tk} onChange={e=>f("tk",e.target.value)} placeholder="54xxx"/>
                  </div>
                </div>

                <div className="section-hd"><Ico n="bus" s={16}/>Μεταφορά με Σχολικό</div>
                <div style={{display:"flex",gap:10,marginBottom:14}}>
                  {[["yes","✓ ΝΑΙ"],["no","✕ ΟΧΙ"]].map(([v,l])=>(
                    <button key={v} onClick={()=>f("scholiko",v)}
                      className="btn" style={{flex:1,justifyContent:"center",background:form.scholiko===v?"var(--green)":"var(--beige2)",color:form.scholiko===v?"#fff":"var(--text2)",border:`1.5px solid ${form.scholiko===v?"var(--green)":"var(--beige3)"}`}}>
                      {l}
                    </button>
                  ))}
                </div>
                {form.scholiko==="yes"&&(
                  <div className="f2">
                    <div className="fgroup">
                      <label className="flabel">Προτεινόμενη ώρα άφιξης</label>
                      <input className="finput" type="time" value={form.ora_afixis} onChange={e=>f("ora_afixis",e.target.value)}/>
                    </div>
                    <div className="fgroup">
                      <label className="flabel">Προτεινόμενη ώρα αναχώρησης</label>
                      <input className="finput" type="time" value={form.ora_anaxorisis} onChange={e=>f("ora_anaxorisis",e.target.value)}/>
                    </div>
                  </div>
                )}

                <div className="section-hd"><Ico n="utensils" s={16}/>Μεσημεριανό</div>
                <div style={{display:"flex",gap:10,marginBottom:6}}>
                  {[["yes","Επιθυμώ σίτιση"],["no","Δεν επιθυμώ σίτιση"]].map(([v,l])=>(
                    <button key={v} onClick={()=>f("mesimeri",v)}
                      className="btn" style={{flex:1,justifyContent:"center",background:form.mesimeri===v?"var(--green)":"var(--beige2)",color:form.mesimeri===v?"#fff":"var(--text2)",border:`1.5px solid ${form.mesimeri===v?"var(--green)":"var(--beige3)"}`}}>
                      {l}
                    </button>
                  ))}
                </div>
                <div style={{fontSize:12,color:"var(--text3)",marginBottom:14}}>Έχω ενημερωθεί για τα γεύματα και έχω λάβει το πρόγραμμα.</div>
              </div>
            )}

            {/* ── STEP 2: ΟΙΚΟΓΕΝΕΙΑ ── */}
            {addStep===2&&(
              <div>
                <div className="section-hd"><Ico n="user" s={16}/>Στοιχεία Πατέρα</div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Ονοματεπώνυμο Πατέρα *</label>
                    <input className="finput" value={form.pat_name} onChange={e=>f("pat_name",e.target.value)} placeholder="Πλήρες ονοματεπώνυμο"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κινητό τηλέφωνο *</label>
                    <input className="finput" value={form.pat_kinito} onChange={e=>f("pat_kinito",e.target.value)} placeholder="69xxxxxxxx"/>
                  </div>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Επάγγελμα</label>
                    <input className="finput" value={form.pat_epaggelma} onChange={e=>f("pat_epaggelma",e.target.value)} placeholder="π.χ. Μηχανικός"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Τηλέφωνο εργασίας</label>
                    <input className="finput" value={form.pat_ergasia} onChange={e=>f("pat_ergasia",e.target.value)} placeholder="231xxxxxxx"/>
                  </div>
                </div>

                <div className="section-hd"><Ico n="user" s={16}/>Στοιχεία Μητέρας</div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Ονοματεπώνυμο Μητέρας *</label>
                    <input className="finput" value={form.mit_name} onChange={e=>f("mit_name",e.target.value)} placeholder="Πλήρες ονοματεπώνυμο"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κινητό τηλέφωνο *</label>
                    <input className="finput" value={form.mit_kinito} onChange={e=>f("mit_kinito",e.target.value)} placeholder="69xxxxxxxx"/>
                  </div>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Επάγγελμα</label>
                    <input className="finput" value={form.mit_epaggelma} onChange={e=>f("mit_epaggelma",e.target.value)} placeholder="π.χ. Εκπαιδευτικός"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Τηλέφωνο εργασίας</label>
                    <input className="finput" value={form.mit_ergasia} onChange={e=>f("mit_ergasia",e.target.value)} placeholder="231xxxxxxx"/>
                  </div>
                </div>

                <div className="section-hd">👴👵 Παππούς & Γιαγιά</div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Ονοματεπώνυμο Παππού</label>
                    <input className="finput" value={form.pappous_name} onChange={e=>f("pappous_name",e.target.value)}/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κινητό Παππού</label>
                    <input className="finput" value={form.pappous_kinito} onChange={e=>f("pappous_kinito",e.target.value)} placeholder="69xxxxxxxx"/>
                  </div>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Ονοματεπώνυμο Γιαγιάς</label>
                    <input className="finput" value={form.giagia_name} onChange={e=>f("giagia_name",e.target.value)}/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κινητό Γιαγιάς</label>
                    <input className="finput" value={form.giagia_kinito} onChange={e=>f("giagia_kinito",e.target.value)} placeholder="69xxxxxxxx"/>
                  </div>
                </div>

                <div className="section-hd"><Ico n="user" s={16}/>Άλλα άτομα επικοινωνίας</div>
                {[[1,"ep1"],[2,"ep2"],[3,"ep3"],[4,"ep4"]].map(([n,k])=>(
                  <div key={k} className="f2" style={{marginBottom:4}}>
                    <div className="fgroup" style={{marginBottom:8}}>
                      <label className="flabel">Ονοματεπώνυμο {n}</label>
                      <input className="finput" value={form[k+"_name"]} onChange={e=>f(k+"_name",e.target.value)} placeholder="Προαιρετικό"/>
                    </div>
                    <div className="fgroup" style={{marginBottom:8}}>
                      <label className="flabel">Κινητό {n}</label>
                      <input className="finput" value={form[k+"_kinito"]} onChange={e=>f(k+"_kinito",e.target.value)} placeholder="69xxxxxxxx"/>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ── STEP 3: ΙΑΤΡΙΚΟ & ΛΟΙΠΑ ── */}
            {addStep===3&&(
              <div>
                <div className="section-hd"><Ico n="heart" s={16}/>Ιατρικό Ιστορικό</div>
                <div style={{background:"var(--beige)",borderRadius:12,padding:"12px 14px",marginBottom:12,fontSize:13,color:"var(--text2)"}}>
                  Αν υπάρχει κάποιο θέμα υγείας (π.χ. αλλεργία) να καταγραφεί, ή <strong>«ΟΥΔΕΝ»</strong> αν δεν υπάρχει.
                </div>
                <div className="fgroup">
                  <label className="flabel">Ιατρικές πληροφορίες *</label>
                  <textarea className="finput" rows={5} value={form.iatrika} onChange={e=>f("iatrika",e.target.value)}
                    placeholder="π.χ. Αλλεργία στη γλουτένη — απαγορεύεται η κατανάλωση ψωμιού, ζυμαρικών&#10;ή γράψτε: ΟΥΔΕΝ"/>
                </div>

                <div className="section-hd"><Ico n="key" s={16}/>Portal Γονέα (Πρόσβαση στην εφαρμογή)</div>
                {form.parent_account ? (
                  <div style={{background:"#ECFDF5",border:"1px solid #A7F3D0",borderRadius:10,padding:"12px 14px",fontSize:13,color:"#065F46",marginBottom:10}}>
                    ✅ Ο γονέας έχει λογαριασμό (<strong>{form.parent_username}</strong>). Για νέο κωδικό πηγαίνετε στη σελίδα <strong>Χρήστες</strong>.
                  </div>
                ) : (
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Username γονέα</label>
                    <input className="finput" value={form.parent_username} onChange={e=>f("parent_username",e.target.value.toLowerCase().replace(/\s/g,""))} placeholder="π.χ. papadopoulos2026" autoCapitalize="none"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κωδικός πρόσβασης</label>
                    <input className="finput" type="text" value={form.parent_password} onChange={e=>f("parent_password",e.target.value)} placeholder="Τουλάχιστον 8 χαρακτήρες"/>
                  </div>
                </div>
                )}
                <div style={{background:"var(--green3)",borderRadius:10,padding:"10px 14px",fontSize:12,color:"var(--green)",fontWeight:500}}>
                  ℹ️ Ο γονέας θα χρησιμοποιεί αυτά τα στοιχεία για να συνδεθεί στην εφαρμογή και να βλέπει το ημερήσιο δελτίο του παιδιού.
                </div>

                <div className="section-hd" style={{marginTop:18}}>📋 Έγγραφα Εγγραφής</div>
                <div style={{fontSize:13,color:"var(--text2)",marginBottom:12}}>Ελέγξτε ποια δικαιολογητικά έχουν κατατεθεί:</div>
                {DOC_TYPES.map((dt,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",border:"1.5px solid var(--beige3)",borderRadius:10,marginBottom:7,background:"var(--white)"}}>
                    <span style={{fontSize:20}}>{dt.icon}</span>
                    <span style={{flex:1,fontSize:13,fontWeight:500}}>{dt.label}</span>
                    <label style={{display:"flex",alignItems:"center",gap:6,background:"var(--green3)",color:"var(--green)",padding:"5px 11px",borderRadius:8,fontSize:12,fontWeight:600,cursor:"pointer",border:"1px solid rgba(47,79,62,.2)",whiteSpace:"nowrap"}}>
                      📎 Ανέβασμα αρχείου
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{display:"none"}} onChange={e=>{if(e.target.files[0])alert(`✅ Αρχείο "${e.target.files[0].name}" επιλέχθηκε για: ${dt.label}`);}}/>
                    </label>
                  </div>
                ))}
              </div>
            )}

            {/* ── STEP 4: ΟΙΚΟΝΟΜΙΚΑ ── */}
            {addStep===4&&(
              <div>
                <div className="section-hd"><Ico n="euro" s={16}/>Δίδακτρα</div>
                {user.role==="admin" ? (
                  <div className="f2" style={{marginBottom:18}}>
                    <div className="fgroup">
                      <label className="flabel">Μηνιαίο ποσό (€)</label>
                      <input className="finput" type="number" min="0" step="1" value={form.amount??""} onChange={e=>f("amount",e.target.value)}/>
                    </div>
                    <div className="fgroup">
                      <label className="flabel">Κατάσταση πληρωμής</label>
                      <select className="finput" value={form.didaktra||"pending"} onChange={e=>f("didaktra",e.target.value)}>
                        <option value="pending">Εκκρεμεί</option><option value="paid">Πληρωμένο</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div style={{background:"var(--beige)",borderRadius:10,padding:"10px 14px",marginBottom:18,fontSize:12,color:"var(--text3)"}}>
                    ℹ️ Το ποσό των διδάκτρων{editMode&&form.amount!=null?` (${form.amount} €)`:""} ορίζεται και αλλάζει μόνο από τη Διοίκηση.
                  </div>
                )}
                <div className="section-hd"><Ico n="briefcase" s={16}/>Οικονομικά Στοιχεία Πατέρα <span style={{color:"var(--burg)",fontSize:11}}>(υποχρεωτική συμπλήρωση)</span></div>
                <div className="fgroup">
                  <label className="flabel">Ονοματεπώνυμο (όπως στην ταυτότητα) *</label>
                  <input className="finput" value={form.pat_name} onChange={e=>f("pat_name",e.target.value)} placeholder="Ακριβώς όπως αναγράφεται στην ταυτότητα"/>
                </div>
                <div className="form-grid-3" style={{display:"grid",gridTemplateColumns:"1fr 1fr 2fr",gap:10}}>
                  <div className="fgroup">
                    <label className="flabel">Α.Φ.Μ. *</label>
                    <input className="finput" value={form.pat_afm} onChange={e=>f("pat_afm",e.target.value)} placeholder="xxxxxxxxx"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Δ.Ο.Υ. *</label>
                    <input className="finput" value={form.pat_doy} onChange={e=>f("pat_doy",e.target.value)} placeholder="π.χ. Α' Θεσσαλονίκης"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Email *</label>
                    <input className="finput" type="email" value={form.pat_email} onChange={e=>f("pat_email",e.target.value)} placeholder="email@example.gr"/>
                  </div>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Επάγγελμα</label>
                    <input className="finput" value={form.pat_epaggelma} onChange={e=>f("pat_epaggelma",e.target.value)}/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κινητό τηλέφωνο</label>
                    <input className="finput" value={form.pat_kinito} onChange={e=>f("pat_kinito",e.target.value)}/>
                  </div>
                </div>

                <div className="section-hd"><Ico n="briefcase" s={16}/>Οικονομικά Στοιχεία Μητέρας <span style={{color:"var(--burg)",fontSize:11}}>(υποχρεωτική συμπλήρωση)</span></div>
                <div className="fgroup">
                  <label className="flabel">Ονοματεπώνυμο (όπως στην ταυτότητα) *</label>
                  <input className="finput" value={form.mit_name} onChange={e=>f("mit_name",e.target.value)} placeholder="Ακριβώς όπως αναγράφεται στην ταυτότητα"/>
                </div>
                <div className="form-grid-3" style={{display:"grid",gridTemplateColumns:"1fr 1fr 2fr",gap:10}}>
                  <div className="fgroup">
                    <label className="flabel">Α.Φ.Μ. *</label>
                    <input className="finput" value={form.mit_afm} onChange={e=>f("mit_afm",e.target.value)} placeholder="xxxxxxxxx"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Δ.Ο.Υ. *</label>
                    <input className="finput" value={form.mit_doy} onChange={e=>f("mit_doy",e.target.value)} placeholder="π.χ. Α' Θεσσαλονίκης"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Email *</label>
                    <input className="finput" type="email" value={form.mit_email} onChange={e=>f("mit_email",e.target.value)} placeholder="email@example.gr"/>
                  </div>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Επάγγελμα</label>
                    <input className="finput" value={form.mit_epaggelma} onChange={e=>f("mit_epaggelma",e.target.value)}/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Κινητό τηλέφωνο</label>
                    <input className="finput" value={form.mit_kinito} onChange={e=>f("mit_kinito",e.target.value)}/>
                  </div>
                </div>

                <div style={{background:"var(--beige)",borderRadius:12,padding:"14px 16px",marginTop:6,fontSize:12,color:"var(--text2)",lineHeight:1.7}}>
                  <div style={{fontWeight:700,marginBottom:6,color:"var(--text)"}}>📌 Γενικοί Όροι Καταβολής Διδάκτρων</div>
                  <div>• Τα δίδακτρα προκαταβάλλονται κάθε 1η–5η του μήνα.</div>
                  <div>• Η προκαταβολή σε καμία περίπτωση δεν επιστρέφεται.</div>
                  <div>• Εκπτώσεις παρέχονται μόνο για φοίτηση δύο ή τριών αδελφών.</div>
                  <div>• Αποδοχή πληρωμής: μετρητά, κάρτα Visa/Mastercard, τράπεζα.</div>
                </div>
                <div style={{display:"flex",alignItems:"flex-start",gap:10,marginTop:14,padding:"12px 14px",background:"var(--green3)",borderRadius:10}}>
                  <span style={{fontSize:16,flexShrink:0}}>✅</span>
                  <span style={{fontSize:12,color:"var(--green)",fontWeight:500}}>
                    Με την αποθήκευση επιβεβαιώνετε ότι έχετε διαβάσει και αποδεχτεί τους όρους εγγραφής και την πολιτική προστασίας προσωπικών δεδομένων της Ονειροχώρας.
                  </span>
                </div>

                <div className="section-hd" style={{marginTop:18}}>📄 Παραστατικά</div>
                <div style={{fontSize:13,color:"var(--text2)",marginBottom:12,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                  <span>Επισημάνετε τα παραστατικά που εκδόθηκαν:</span>
                  <button onClick={()=>window.open("https://www.prosvasisgo.gr","_blank")}
                    style={{display:"flex",alignItems:"center",gap:5,background:"#1A3A6E",color:"#fff",border:"none",borderRadius:7,padding:"4px 10px",fontSize:11,fontWeight:700,cursor:"pointer"}}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                    ProsvasisGo
                  </button>
                </div>

                {[
                  {label:"Παραστατικό ΕΣΠΑ", icon:"🏛️", color:"#1A3A6E", light:"#EEF2FF",
                   subs:[{key:"par_espa_baba",label:"Στον Μπαμπά"},{key:"par_espa_mama",label:"Στη Μαμά"}]},
                  {label:"Παραστατικό Διδάκτρων", icon:"🧾", color:"#065F46", light:"#ECFDF5",
                   subs:[{key:"par_did_baba",label:"Στον Μπαμπά"},{key:"par_did_mama",label:"Στη Μαμά"}]},
                  {label:"Παραστατικό μέσω Εργάσιας", icon:"💼", color:"#92400E", light:"#FFFBEB",
                   subs:[{key:"par_erg_apodeixi",label:"Απόδειξη"},{key:"par_erg_timolog",label:"Τιμολόγιο"}]},
                ].map(p=>{
                  const anyChecked = p.subs.some(s=>form[s.key]);
                  return (
                    <div key={p.label} style={{border:`1.5px solid ${anyChecked?p.color+"66":"var(--beige3)"}`,borderRadius:12,marginBottom:10,overflow:"hidden"}}>
                      <div style={{padding:"10px 14px",background:anyChecked?p.light:"var(--beige)",borderBottom:`1px solid ${anyChecked?p.color+"22":"var(--beige3)"}`,display:"flex",alignItems:"center",gap:8}}>
                        <span style={{fontSize:18}}>{p.icon}</span>
                        <span style={{fontWeight:700,fontSize:13,color:anyChecked?p.color:"var(--text)"}}>{p.label}</span>
                        <span style={{marginLeft:"auto",fontSize:10,fontWeight:700,color:"var(--text3)"}}>{p.subs.filter(s=>form[s.key]).length}/{p.subs.length}</span>
                      </div>
                      <div style={{padding:"8px 14px 10px",background:anyChecked?p.light+"88":"var(--white)",display:"flex",gap:10}}>
                        {p.subs.map(s=>(
                          <div key={s.key} onClick={()=>f(s.key,!form[s.key])}
                            style={{flex:1,display:"flex",alignItems:"center",gap:8,padding:"8px 12px",borderRadius:9,border:`1.5px solid ${form[s.key]?p.color:"var(--beige3)"}`,background:form[s.key]?p.light:"var(--white)",cursor:"pointer",transition:"all .15s"}}>
                            <div style={{width:18,height:18,borderRadius:4,border:`2px solid ${form[s.key]?p.color:"var(--gray2)"}`,background:form[s.key]?p.color:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                              {form[s.key]&&<span style={{color:"#fff",fontSize:10,fontWeight:900}}>✓</span>}
                            </div>
                            <span style={{fontSize:12,fontWeight:600,color:form[s.key]?p.color:"var(--text2)"}}>{s.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Navigation buttons */}
            <div style={{display:"flex",gap:10,marginTop:22,paddingTop:16,borderTop:"1px solid var(--beige3)"}}>
              {addStep>1&&(
                <button className="btn btn-ghost" onClick={()=>setAddStep(s=>s-1)}>← Πίσω</button>
              )}
              <div style={{flex:1}}/>
              {addStep<4?(
                <button className="btn btn-primary" onClick={()=>setAddStep(s=>s+1)}
                  disabled={addStep===1&&!form.name}>
                  Επόμενο →
                </button>
              ):(
                <button className="btn btn-primary" onClick={saveKid}
                  style={{background:"var(--green)",padding:"10px 24px"}}>
                  💾 {editMode?"Ενημέρωση στοιχείων":"Αποθήκευση εγγραφής"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── DETAIL MODAL ── */}
      {sel&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setSel(null)}>
          <div className="modal modal-lg" style={{maxWidth:820}}>
            {/* Header */}
            <div className="modal-title">
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div className="av" style={{background:mkColor(sel.name),width:46,height:46,fontSize:17,borderRadius:13,flexShrink:0}}>{sel.name.charAt(0)}</div>
                <div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:18}}>{sel.name}</div>
                  <div style={{fontSize:12,fontWeight:400,color:"var(--text3)",marginTop:2}}>
                    {TMIMATA.find(t=>t.id===sel.tmima)?.name}
                    {sel.birthdate&&" · "+sel.birthdate}
                    {sel.scholiko==="yes"&&" · 🚌 Σχολικό"}
                    {sel.mesimeri==="yes"&&" · 🍽️ Μεσημεριανό"}
                  </div>
                </div>
              </div>
              <button className="modal-close" onClick={()=>setSel(null)}>✕</button>
            </div>

            {/* Tabs */}
            <div className="tabs">
              {[
                {k:"paidiko", l:"👶 Παιδί"},
                {k:"pateras", l:"👨 Πατέρας"},
                {k:"mitera",  l:"👩 Μητέρα"},
                {k:"epafes",  l:"📞 Επαφές"},
                {k:"iatrika", l:"🏥 Ιατρικό"},
                {k:"oikon",   l:"💼 Οικονομικά"},
                {k:"paradosi", l:"🚪 Παράδοση/Παραλαβή"},
                {k:"eggrafa", l:"📁 Έγγραφα"},
              ].map(({k,l})=>(
                <button key={k} className={`tab ${ctab===k?"active":""}`} onClick={()=>setCtab(k)}>{l}</button>
              ))}
            </div>

            {/* Tab: ΠΑΙΔΙ */}
            {ctab==="paidiko"&&(
              <div>
                <Row label="Ονοματεπώνυμο"      value={sel.name}/>
                <Row label="Ημ/νία γέννησης"    value={sel.birthdate||sel.age}/>
                <Row label="Τμήμα"              value={TMIMATA.find(t=>t.id===sel.tmima)?.name}/>
                <Row label="Τόπος κατοικίας"    value={[sel.odos,sel.arithmos,sel.topos_katoikias,sel.tk].filter(Boolean).join(", ")||sel.address}/>
                <Row label="Τηλέφωνο οικίας"    value={sel.tilefono_oikias||sel.phone_spiti}/>
                <Row label="Σχολικό"            value={sel.scholiko==="yes"?`Ναι — Άφιξη ${sel.ora_afixis||"—"}, Αναχώρηση ${sel.ora_anaxorisis||"—"}`:"Όχι"}/>
                <Row label="Μεσημεριανό"        value={sel.mesimeri==="yes"?"Επιθυμεί σίτιση":"Δεν επιθυμεί σίτιση"}/>
                <div style={{marginTop:12}}>
                  {sel.address&&<button className="btn btn-ghost btn-sm" onClick={()=>window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sel.address||[sel.odos,sel.arithmos,sel.topos_katoikias].join(" "))}`)}>🗺️ Άνοιγμα στο Google Maps</button>}
                </div>
              </div>
            )}

            {/* Tab: ΠΑΤΕΡΑΣ */}
            {ctab==="pateras"&&(
              <div>
                <Row label="Ονοματεπώνυμο"    value={sel.pat_name||sel.goneas1}/>
                <Row label="Κινητό τηλέφωνο"  value={sel.pat_kinito||sel.phone_babas}/>
                <Row label="Επάγγελμα"         value={sel.pat_epaggelma}/>
                <Row label="Τηλ. εργασίας"    value={sel.pat_ergasia}/>
                <Row label="Email"             value={sel.pat_email||sel.goneas1_email}/>
                <Row label="Α.Φ.Μ."            value={sel.pat_afm}/>
                <Row label="Δ.Ο.Υ."            value={sel.pat_doy}/>
                {(sel.pat_kinito||sel.phone_babas)&&(
                  <button className="btn btn-ghost btn-sm" style={{marginTop:12}} onClick={()=>window.location.href=`tel:${sel.pat_kinito||sel.phone_babas}`}>📞 Κλήση</button>
                )}
              </div>
            )}

            {/* Tab: ΜΗΤΕΡΑ */}
            {ctab==="mitera"&&(
              <div>
                <Row label="Ονοματεπώνυμο"    value={sel.mit_name||sel.goneas2}/>
                <Row label="Κινητό τηλέφωνο"  value={sel.mit_kinito||sel.phone_mama}/>
                <Row label="Επάγγελμα"         value={sel.mit_epaggelma}/>
                <Row label="Τηλ. εργασίας"    value={sel.mit_ergasia}/>
                <Row label="Email"             value={sel.mit_email||sel.goneas2_email}/>
                <Row label="Α.Φ.Μ."            value={sel.mit_afm}/>
                <Row label="Δ.Ο.Υ."            value={sel.mit_doy}/>
                {(sel.mit_kinito||sel.phone_mama)&&(
                  <button className="btn btn-ghost btn-sm" style={{marginTop:12}} onClick={()=>window.location.href=`tel:${sel.mit_kinito||sel.phone_mama}`}>📞 Κλήση</button>
                )}
              </div>
            )}

            {/* Tab: ΕΠΑΦΕΣ */}
            {ctab==="epafes"&&(
              <div>
                {sel.pappous_name&&<><div style={{fontWeight:700,fontSize:12,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",padding:"12px 0 4px"}}>ΠΑΠΠΟΥΣ</div><Row label="Ονοματεπώνυμο" value={sel.pappous_name}/><Row label="Κινητό" value={sel.pappous_kinito}/></>}
                {sel.giagia_name&&<><div style={{fontWeight:700,fontSize:12,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",padding:"12px 0 4px"}}>ΓΙΑΓΙΑ</div><Row label="Ονοματεπώνυμο" value={sel.giagia_name}/><Row label="Κινητό" value={sel.giagia_kinito}/></>}
                {[[1,"ep1"],[2,"ep2"],[3,"ep3"],[4,"ep4"]].map(([n,k])=>sel[k+"_name"]?(
                  <div key={k}>
                    <div style={{fontWeight:700,fontSize:12,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",padding:"12px 0 4px"}}>ΕΠΑΦΗ {n}</div>
                    <Row label="Ονοματεπώνυμο" value={sel[k+"_name"]}/>
                    <Row label="Κινητό"        value={sel[k+"_kinito"]}/>
                  </div>
                ):null)}
                {!sel.pappous_name&&!sel.giagia_name&&!sel.ep1_name&&(
                  <div style={{textAlign:"center",padding:"24px",color:"var(--text3)",fontSize:13}}>Δεν έχουν καταχωρηθεί επιπλέον επαφές</div>
                )}
              </div>
            )}

            {/* Tab: ΙΑΤΡΙΚΟ */}
            {ctab==="iatrika"&&(
              <div>
                <div style={{background:sel.iatrika&&sel.iatrika!=="ΟΥΔΕΝ"?"#FEF2F2":"var(--green3)",borderRadius:12,padding:"16px",marginBottom:14,borderLeft:`3px solid ${sel.iatrika&&sel.iatrika!=="ΟΥΔΕΝ"?"#FCA5A5":"var(--green)"}`}}>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",marginBottom:8}}>Ιατρικό Ιστορικό</div>
                  <div style={{fontSize:14,fontWeight:500,color:"var(--text)",whiteSpace:"pre-wrap",lineHeight:1.6}}>{sel.iatrika||"ΟΥΔΕΝ"}</div>
                </div>
                <Row label="Διατροφή"   value={sel.diatrofi||"Κανονική"}/>
                <Row label="Μεσημεριανό" value={sel.mesimeri==="yes"?"Επιθυμεί σίτιση":"Δεν επιθυμεί"}/>
              </div>
            )}

            {/* Tab: ΟΙΚΟΝΟΜΙΚΑ */}
            {ctab==="oikon"&&(
              <div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16}}>
                  <div style={{padding:"14px 16px",background:"var(--beige)",borderRadius:12,textAlign:"center"}}>
                    <div style={{fontSize:11,color:"var(--text3)",marginBottom:4,fontWeight:600,textTransform:"uppercase"}}>Μηνιαία δίδακτρα</div>
                    <div style={{fontFamily:"Playfair Display,serif",fontSize:26,fontWeight:700,color:"var(--green)"}}>{sel.amount||"—"}€</div>
                    {user.role==="admin"&&<button className="btn btn-ghost btn-xs" style={{marginTop:8}} onClick={quickAmount}>✏️ Αλλαγή ποσού</button>}
                  </div>
                  <div style={{padding:"14px 16px",background:sel.didaktra==="paid"?"#ECFDF5":"#FFFBEB",borderRadius:12,textAlign:"center"}}>
                    <div style={{fontSize:11,color:"var(--text3)",marginBottom:4,fontWeight:600,textTransform:"uppercase"}}>Κατάσταση</div>
                    <div style={{fontFamily:"Playfair Display,serif",fontSize:18,fontWeight:700,color:sel.didaktra==="paid"?"#059669":"#D97706"}}>{sel.didaktra==="paid"?"✓ Εξοφλημένο":"⏳ Εκκρεμεί"}</div>
                    {user.role==="admin"&&<button className="btn btn-ghost btn-xs" style={{marginTop:8}} onClick={toggleKidPaid}>{sel.didaktra==="paid"?"Σήμανση ως εκκρεμές":"Σήμανση ως πληρωμένο"}</button>}
                  </div>
                </div>

                {/* ΠΑΡΑΣΤΑΤΙΚΑ */}
                <div style={{fontWeight:700,fontSize:12,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",padding:"8px 0 10px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                  <span><Ico n="filetext" s={16}/>Παραστατικά</span>
                  <button
                    onClick={()=>window.open("https://www.prosvasisgo.gr","_blank")}
                    style={{display:"flex",alignItems:"center",gap:6,background:"#1A3A6E",color:"#fff",border:"none",borderRadius:8,padding:"5px 12px",fontSize:11,fontWeight:700,cursor:"pointer",letterSpacing:".02em"}}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                    Άνοιγμα ProsvasisGo
                  </button>
                </div>

                {/* 1. ΕΣΠΑ */}
                <ParastatikoPar
                  label="Παραστατικό ΕΣΠΑ"
                  icon="🏛️"
                  color="#1A3A6E"
                  colorLight="#EEF2FF"
                  user={user}
                  selId={sel.id}
                  subcats={[
                    {key:"par_espa_baba", label:"Στον Μπαμπά", af: sel.pat_afm},
                    {key:"par_espa_mama", label:"Στη Μαμά",    af: sel.mit_afm},
                  ]}
                  sel={sel}
                  setKids={setKids}
                  kids={kids}
                />

                {/* 2. ΔΙΔΑΚΤΡΑ */}
                <ParastatikoPar
                  label="Παραστατικό Διδάκτρων"
                  icon="🧾"
                  color="#065F46"
                  colorLight="#ECFDF5"
                  user={user}
                  selId={sel.id}
                  subcats={[
                    {key:"par_did_baba", label:"Στον Μπαμπά", af: sel.pat_afm},
                    {key:"par_did_mama", label:"Στη Μαμά",    af: sel.mit_afm},
                  ]}
                  sel={sel}
                  setKids={setKids}
                  kids={kids}
                />

                {/* 3. ΕΡΓΑΣΙΑ */}
                <ParastatikoPar
                  label="Παραστατικό μέσω Εργάσιας"
                  icon="💼"
                  color="#92400E"
                  colorLight="#FFFBEB"
                  user={user}
                  selId={sel.id}
                  subcats={[
                    {key:"par_erg_apodeixi", label:"Απόδειξη",   af:""},
                    {key:"par_erg_timolog",  label:"Τιμολόγιο",  af:""},
                  ]}
                  sel={sel}
                  setKids={setKids}
                  kids={kids}
                />

                <div style={{fontWeight:700,fontSize:12,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",padding:"14px 0 6px"}}>Στοιχεία τιμολόγησης — Πατέρας</div>
                <Row label="Α.Φ.Μ." value={sel.pat_afm}/>
                <Row label="Δ.Ο.Υ." value={sel.pat_doy}/>
                <Row label="Email"   value={sel.pat_email}/>
                <div style={{fontWeight:700,fontSize:12,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em",padding:"14px 0 6px"}}>Στοιχεία τιμολόγησης — Μητέρα</div>
                <Row label="Α.Φ.Μ." value={sel.mit_afm}/>
                <Row label="Δ.Ο.Υ." value={sel.mit_doy}/>
                <Row label="Email"   value={sel.mit_email}/>
              </div>
            )}

            {/* Tab: ΠΑΡΑΔΟΣΗ / ΠΑΡΑΛΑΒΗ */}
            {ctab==="paradosi"&&(
              <PickupTab key={sel.id} kid={sel} canEdit={user.role==="admin"||user.role==="secretary"}
                onSave={(persons,date)=>{ setKids(prev=>prev.map(c=>c.id===sel.id?{...c,pickup_persons:persons,pickup_date:date}:c)); setSel(s=>s?{...s,pickup_persons:persons,pickup_date:date}:s); }}/>
            )}

            {/* Tab: ΕΓΓΡΑΦΑ */}
            {ctab==="eggrafa"&&(
              <div>
                {DOC_TYPES.map((dt,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",border:`1.5px solid ${i<1?"#34D399":"var(--beige3)"}`,borderRadius:11,marginBottom:8,background:i<1?"#F0FDF4":"var(--white)"}}>
                    <span style={{fontSize:22}}>{dt.icon}</span>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:600,fontSize:13}}>{dt.label}</div>
                      <div style={{fontSize:11,color:i<1?"#059669":"var(--text3)",marginTop:1}}>
                        {i<1?"✓ Κατατέθηκε 10/1/2026":"Δεν έχει ανεβεί ακόμα"}
                      </div>
                    </div>
                    {(user.role==="admin"||user.role==="secretary") ? (
                      <label style={{display:"flex",alignItems:"center",gap:5,background:i<1?"var(--green3)":"var(--beige2)",color:i<1?"var(--green)":"var(--text2)",padding:"6px 12px",borderRadius:8,fontSize:12,fontWeight:600,cursor:"pointer",border:`1px solid ${i<1?"rgba(47,79,62,.2)":"var(--beige3)"}`,whiteSpace:"nowrap",transition:"all .15s"}}>
                        {i<1?"🔄 Αντικατάσταση":"📎 Ανέβασμα αρχείου"}
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{display:"none"}} onChange={e=>{if(e.target.files[0])alert(`✅ "${e.target.files[0].name}" → ${dt.label}`);}}/>
                      </label>
                    ) : (
                      <span className={`badge ${i<1?"b-green":"b-gray"}`}>{i<1?"✓ Υπάρχει":"Λείπει"}</span>
                    )}
                  </div>
                ))}
                {(user.role==="admin"||user.role==="secretary")&&(
                  <label style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,border:"2px dashed var(--beige3)",borderRadius:11,padding:14,cursor:"pointer",color:"var(--text3)",fontWeight:500,fontSize:13,marginTop:4,transition:"all .15s",background:"var(--beige)"}}>
                    + Ανέβασμα πρόσθετου εγγράφου
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{display:"none"}} onChange={e=>{if(e.target.files[0])alert(`✅ Πρόσθετο έγγραφο: "${e.target.files[0].name}"`)}}/>
                  </label>
                )}
                <div style={{background:"var(--beige)",borderRadius:10,padding:"10px 14px",marginTop:12,fontSize:12,color:"var(--text3)"}}>
                  ℹ️ Τα αρχεία ανεβαίνουν μόνο από τη Γραμματεία ή τη Διοίκηση. Οι γονείς δεν έχουν δικαίωμα ανεβάσματος.
                </div>
              </div>
            )}

            <div style={{display:"flex",gap:8,marginTop:16,paddingTop:14,borderTop:"1px solid var(--beige3)"}}>
              {(user.role==="admin"||user.role==="secretary")&&(
                <button className="btn btn-primary btn-sm" onClick={()=>setShowMsgModal(true)}>✉️ Μήνυμα γονέα</button>
              )}
              <button className="btn btn-ghost btn-sm" onClick={openEditKid}>✏️ Επεξεργασία</button>
              {user.role==="admin"&&<button className="btn btn-ghost btn-sm" style={{color:"#B91C1C",borderColor:"#F3C9C9"}} onClick={deleteKid}>🗑️ Διαγραφή</button>}
              <div style={{flex:1}}/>
              <button className="modal-close" style={{width:"auto",padding:"6px 12px",borderRadius:8,fontSize:13}} onClick={()=>setSel(null)}>Κλείσιμο</button>
            </div>
          </div>
        </div>
      )}

      {/* SEND MESSAGE TO PARENT MODAL */}
      {showMsgModal && sel && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowMsgModal(false)}>
          <div className="modal">
            <div className="modal-title">
              ✉️ Μήνυμα προς γονέα — {sel.name}
              <button className="modal-close" onClick={()=>setShowMsgModal(false)}>✕</button>
            </div>
            <div style={{fontSize:12,color:"var(--text3)",marginBottom:14}}>
              Παραλήπτης: {sel.pat_name||sel.goneas1||"—"} / {sel.mit_name||sel.goneas2||"—"}
            </div>
            <div className="fgroup">
              <label className="flabel">Μήνυμα</label>
              <textarea className="finput" rows={5} value={msgText} onChange={e=>setMsgText(e.target.value)} placeholder="Γράψτε το μήνυμά σας..." style={{resize:"vertical",width:"100%"}}/>
            </div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={sendParentMsg}>📤 Αποστολή</button>
              <button className="btn btn-ghost" onClick={()=>setShowMsgModal(false)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΠΑΡΟΥΣΙΕΣ ───────────────────────────────────────────────────────────────
function Parousies({user, kids, setKids}) {
  const def = user.role==="teacher"?(user.tmima_id||TMIMATA[0]?.id||""):(TMIMATA[0]?.id||"");
  const [st,setSt] = useState(def);
  const t = TMIMATA.find(t=>t.id===st);
  const tk = kids.filter(c=>c.tmima===st);
  const pres = tk.filter(c=>c.present).length;
  const tog = (id) => setKids(kids.map(c=>c.id===id?{...c,present:!c.present}:c));

  return (
    <div className="page-in">
      <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
        {TMIMATA.map(t=>(
          <button key={t.id} className={`btn ${st===t.id?"btn-primary":"btn-ghost"}`}
            onClick={()=>setSt(t.id)}
            disabled={user.role==="teacher"&&user.tmima_id!==t.id}
          >{t.name}</button>
        ))}
      </div>
      <div className="card" style={{marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
          <div>
            <div className="card-title" style={{marginBottom:2}}>{t?.name} — Παρουσίες</div>
            <div style={{fontSize:12,color:"var(--text3)"}}>{t?.teacher?t.teacher+" · ":""}{todayGR}</div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontFamily:"Playfair Display,serif",fontSize:32,fontWeight:700,color:"var(--green)"}}>{pres}<span style={{fontSize:16,color:"var(--text3)",fontFamily:"DM Sans"}}>/{tk.length}</span></div>
            <div style={{fontSize:11,color:"var(--text3)"}}>παρόντες</div>
          </div>
        </div>
        <div className="pbar" style={{height:6}}>
          <div className="pbar-fill" style={{width:`${pres/Math.max(tk.length,1)*100}%`,background:t?.color||"var(--green)"}}/>
        </div>
      </div>
      <div className="att-grid">
        {tk.map(c=>(
          <div key={c.id} className={`att-item ${c.present?"present":"absent"}`} onClick={()=>tog(c.id)}>
            <div style={{fontSize:26}}>{c.present?"✅":"❌"}</div>
            <div className="att-name">{c.name}</div>
            <div style={{fontSize:11,fontWeight:600,marginTop:3,color:c.present?"#059669":"#DC2626"}}>{c.present?"Παρών":"Απών"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ΗΜΕΡΗΣΙΟ ΔΕΛΤΙΟ ─────────────────────────────────────────────────────────
function Deltion({user, kids, setKids}) {
  const isStaffAll = user.role==="admin"||user.role==="secretary";
  const [tmimaFilter, setTmimaFilter] = useState(isStaffAll ? "all" : (user.tmima_id||""));
  const [sk,setSk] = useState(null);
  const [form,setForm] = useState({ ...NEW_REPORT });
  const [ml,setMl] = useState([]);
  const [busy,setBusy] = useState(false);
  const [lb,setLb] = useState(-1);
  const freshRef = useRef([]), removedRef = useRef([]);
  const fr = useRef();
  const [menu] = useSetting("menu", null);
  const urls = useSignedUrls(ml.map(m=>m.path));

  const myKids = kids.filter(c=>{
    if(isStaffAll) return tmimaFilter==="all" || c.tmima===tmimaFilter;
    return c.tmima===user.tmima_id;
  });

  const openKid = (c)=>{
    const r=(c.daily_reports||[]).find(r=>r.date===TODAY);
    const f=normReport(r);
    if(!r){ const w=menuInfoFor(menu,TODAY).week; if(w) f.food_week=`${w}η`; }
    setSk(c); setForm(f); setMl(r?.media ? [...r.media] : []);
    freshRef.current=[]; removedRef.current=[]; setBusy(false); setLb(-1);
  };
  const closeForm = async ()=>{
    const orphans = freshRef.current.slice(); freshRef.current=[]; removedRef.current=[];
    setSk(null);
    for(const p of orphans) await removeMediaFile(p);
  };
  const save=async()=>{
    if(busy){ alert("Περιμένετε να ολοκληρωθεί το ανέβασμα των αρχείων."); return; }
    const rep={date:TODAY,...form,media:ml};
    setKids(kids.map(c=>c.id===sk.id?{...c,daily_reports:[rep,...(c.daily_reports||[]).filter(r=>r.date!==TODAY)]}:c));
    const gone = removedRef.current.slice(); freshRef.current=[]; removedRef.current=[];
    setSk(null);
    for(const p of gone) await removeMediaFile(p);
    alert("✅ Δελτίο αποθηκεύτηκε!");
  };
  const hf = async (e)=>{
    const files=[...(e.target.files||[])]; e.target.value="";
    if(!files.length||!sk) return;
    setBusy(true);
    const added=[]; const errs=[];
    for(const f of files){
      try{
        const m = await uploadMedia(`reports/${sk.id}`, f);
        if(m.path) freshRef.current.push(m.path);
        added.push(m);
      }catch(er){ errs.push(`${f.name}: ${er.message||er}`); }
    }
    setMl(cur=>[...cur,...added]); setBusy(false);
    if(errs.length) alert("Δεν ανέβηκαν:\n"+errs.join("\n"));
  };
  const removeMedia = (i)=>{
    const m=ml[i]; if(!m) return;
    if(m.path){
      if(freshRef.current.includes(m.path)){ freshRef.current=freshRef.current.filter(p=>p!==m.path); removeMediaFile(m.path); }
      else removedRef.current.push(m.path);
    }
    setMl(ml.filter((_,j)=>j!==i));
  };
  const Pills = ({k,opts,labels}) => <div className="pill-row">{opts.map(o=><div key={o} className={`pill ${form[k]===o?"sel":""}`} onClick={()=>setForm({...form,[k]:o})}>{labels?labels[o]:o}</div>)}</div>;

  return (
    <div className="page-in">
      <div className="card" style={{marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10,marginBottom:6}}>
          <div className="card-title" style={{margin:0}}>📝 Ημερήσιο Δελτίο{!isStaffAll?` — ${tmName(user.tmima_id)}`:""}</div>
          {isStaffAll && (
            <select className="select" value={tmimaFilter} onChange={e=>setTmimaFilter(e.target.value)}>
              <option value="all">Όλα τα τμήματα</option>
              {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
        </div>
        <p style={{fontSize:13,color:"var(--text3)",marginBottom:14}}>Επιλέξτε παιδί για συμπλήρωση δελτίου {new Date().toLocaleDateString("el-GR",{day:"numeric",month:"long"})}</p>
        {myKids.length===0 ? (
          <div style={{textAlign:"center",padding:"32px 16px",color:"var(--text3)"}}>
            <div style={{fontSize:32,marginBottom:8}}>👶</div>
            <div>{isStaffAll?"Δεν υπάρχουν παιδιά καταχωρημένα ακόμα στο Μητρώο.":"Δεν υπάρχουν παιδιά στο τμήμα σας ακόμα."}</div>
          </div>
        ) : (
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:10}}>
          {myKids.map(c=>{
            const has=(c.daily_reports||[]).some(r=>r.date===TODAY);
            const t = TMIMATA.find(t=>t.id===c.tmima);
            return (
              <div key={c.id} onClick={()=>openKid(c)}
                style={{padding:14,borderRadius:12,border:`1.5px solid ${has?"#34D399":"var(--beige3)"}`,background:has?"#F0FDF4":"var(--white)",cursor:"pointer",textAlign:"center",transition:"all .15s"}}>
                <div style={{fontSize:26}}>{has?"✅":"📝"}</div>
                <div style={{fontWeight:600,fontSize:12,marginTop:7}}>{c.name}</div>
                {isStaffAll && tmimaFilter==="all" && <div style={{fontSize:10,color:"var(--text3)",marginTop:1}}>{t?.name}</div>}
                <div style={{fontSize:11,marginTop:2,color:has?"#059669":"var(--text3)"}}>{has?"Συμπληρώθηκε":"Εκκρεμεί"}</div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {sk&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&closeForm()}>
          <div className="modal modal-lg">
            <div className="modal-title">📝 Δελτίο — {sk.name}<button className="modal-close" onClick={closeForm}>✕</button></div>
            <div style={{fontSize:12,color:"var(--text3)",marginBottom:16}}>📅 {todayGR}</div>

            <div className="section-hd"><Ico n="utensils" s={16}/>Φαγητό</div>
            <div style={{marginBottom:14}}>
              <div style={{fontSize:12,fontWeight:600,color:"var(--text2)",marginBottom:7}}>🗓️ Εβδομάδα φαγητού</div>
              <div className="pill-row">{WEEK_OPTS.map(o=><div key={o} className={`pill ${form.food_week===o?"sel":""}`} onClick={()=>setForm({...form,food_week:form.food_week===o?"":o})}>{o}</div>)}</div>
            </div>
            {[["prwino","Πρωινό 🌅"],["mesimeri","Μεσημεριανό ☀️"],["apogeyma","Απογευματινό 🌇"]].map(([k,l])=>(
              <div key={k} style={{marginBottom:14}}>
                <div style={{fontSize:12,fontWeight:600,color:"var(--text2)",marginBottom:7}}>{l}</div>
                <Pills k={k} opts={FOOD_OPTS}/>
              </div>
            ))}
            <textarea className="finput" rows={2} placeholder="Σημειώσεις φαγητού (π.χ. δεν ήθελε το ψάρι, ζήτησε κι άλλο φρούτο)..." value={form.food_notes||""} onChange={e=>setForm({...form,food_notes:e.target.value})} style={{marginBottom:16,resize:"vertical",width:"100%"}}/>

            <div className="section-hd"><Ico n="clipboard" s={16}/>Κενώσεις</div>
            <div className="pill-row" style={{marginBottom:10}}>{["Ναι","Όχι"].map(o=><div key={o} className={`pill ${form.kenoseis===o?"sel":""}`} onClick={()=>setForm({...form,kenoseis:o})}>{o==="Ναι"?"✅ ΝΑΙ":"❌ ΟΧΙ"}</div>)}</div>
            <textarea className="finput" rows={2} placeholder="Σημειώσεις κενώσεων (π.χ. 2 φορές, μαλακές)..." value={form.kenoseis_notes||""} onChange={e=>setForm({...form,kenoseis_notes:e.target.value})} style={{marginBottom:16,resize:"vertical",width:"100%"}}/>

            <div className="section-hd"><Ico n="moon" s={16}/>Ύπνος</div>
            <div className="pill-row" style={{marginBottom:10}}>{["Ναι","Όχι"].map(o=><div key={o} className={`pill ${form.ypnos===o?"sel":""}`} onClick={()=>setForm({...form,ypnos:o})}>{o==="Ναι"?"😴 Ναι, κοιμήθηκε":"🙂 Όχι"}</div>)}</div>
            <textarea className="finput" rows={2} placeholder="Σημειώσεις ύπνου (π.χ. κοιμήθηκε 1,5 ώρα, ξύπνησε δύο φορές)..." value={form.ypnos_notes||""} onChange={e=>setForm({...form,ypnos_notes:e.target.value})} style={{marginBottom:16,resize:"vertical",width:"100%"}}/>

            <div className="section-hd"><Ico n="palette" s={16}/>Δραστηριότητα · Προαύλιο</div>
            <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:16}}>
              <div style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:"var(--beige)",borderRadius:10}}>
                <span style={{fontSize:13,fontWeight:600,color:"var(--text2)",width:180,flexShrink:0}}>🎨 Δραστηριότητα</span>
                <button className={`toggle-btn ${form.drastiriotita?"on":""}`} onClick={()=>setForm({...form,drastiriotita:!form.drastiriotita})}/>
                <span style={{fontSize:13,fontWeight:500,color:form.drastiriotita?"var(--green)":"var(--text3)"}}>{form.drastiriotita?"Συμμετείχε κανονικά":"Δεν συμμετείχε"}</span>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:"var(--beige)",borderRadius:10}}>
                <span style={{fontSize:13,fontWeight:600,color:"var(--text2)",width:180,flexShrink:0}}>🌤️ Προαύλιο</span>
                <button className={`toggle-btn ${form.proaulismos?"on":""}`} onClick={()=>setForm({...form,proaulismos:!form.proaulismos})}/>
                <span style={{fontSize:13,fontWeight:500,color:form.proaulismos?"var(--green)":"var(--text3)"}}>{form.proaulismos?"Βγήκε στο προαύλιο":"Δεν βγήκε στο προαύλιο"}</span>
              </div>
            </div>
            <div className="section-hd" style={{marginTop:4}}>😊 Διάθεση παιδιού</div>
            <div className="pill-row" style={{marginBottom:16}}>{MOOD_OPTS.map(o=><div key={o} className={`pill ${form.mood===o?"sel":""}`} onClick={()=>setForm({...form,mood:o})}>{o}</div>)}</div>

            <div className="section-hd"><Ico n="pin" s={16}/>Σημειώσεις</div>
            <textarea className="finput" rows={4} placeholder="π.χ. Τελειώνουν οι πάνες, Καλή διάθεση σήμερα, Έχει κρυολόγημα..." value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} style={{marginBottom:16,resize:"vertical",width:"100%"}}/>

            <div className="section-hd"><Ico n="camera" s={16}/>Φωτογραφίες & Βίντεο</div>
            <div className="media-drop" onClick={()=>!busy&&fr.current.click()}>
              <div style={{fontSize:28,marginBottom:6}}>{busy?"⏳":"📷"}</div>
              <div style={{fontWeight:600,fontSize:13}}>{busy?"Ανεβαίνουν τα αρχεία… περιμένετε":"Πατήστε για να προσθέσετε φωτογραφίες ή βίντεο"}</div>
              <div style={{fontSize:11,color:"var(--text3)",marginTop:3}}>⚠️ Οι γονείς μπορούν μόνο να τα βλέπουν</div>
              <input ref={fr} type="file" multiple accept="image/*,video/*" style={{display:"none"}} onChange={hf}/>
            </div>
            {ml.length>0&&(
              <div className="media-grid" style={{marginTop:10}} onContextMenu={e=>e.preventDefault()}>
                {ml.map((m,i)=><SecureMedia key={(m.path||m.url||"")+i} m={m} url={m.path?urls[m.path]:m.url} onOpen={()=>setLb(i)} onRemove={()=>removeMedia(i)}/>)}
              </div>
            )}

            <div style={{display:"flex",gap:10,marginTop:20}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={save} disabled={busy}>💾 Αποθήκευση δελτίου</button>
              <button className="btn btn-ghost" onClick={closeForm}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
      {lb>=0 && <Lightbox items={ml} index={lb} urls={urls} onClose={()=>setLb(-1)} onIndex={setLb}/>}
    </div>
  );
}

// ─── GALLERY ─────────────────────────────────────────────────────────────────
function Gallery({user, kids=[], child=null}) {
  const isParent = user.role==="parent";
  const canUpload = !isParent;                       // Γραμματεία, Διοίκηση, Δασκάλες
  const isOffice = isOfficeRole(user);
  const [ft,setFt] = useState(isParent?"all":(isOffice?"all":(user.tmima_id||"all")));
  const { rows, setRows, ready, err, reload } = useLiveRows("gallery_items", q=>q.select("*").order("created_at",{ascending:false}).order("id",{ascending:false}), []);
  const [showUp,setShowUp] = useState(false);
  const [lb,setLb] = useState(-1);
  const [busy,setBusy] = useState(false), [prog,setProg] = useState("");
  const [files,setFiles] = useState([]);
  const [caption,setCaption] = useState("");
  const [tmima,setTmima] = useState(isOffice?(TMIMATA[0]?.id||""):(user.tmima_id||""));
  const [target,setTarget] = useState("all");     // "all" = όλο το τμήμα, αλλιώς id παιδιού
  const fr = useRef();

  // Ποια στοιχεία φαίνονται
  const list = rows.filter(i=>{
    if(isParent) return child ? (Number(i.kid_id)===Number(child.id) || (!i.kid_id && i.tmima===child.tmima)) : true;
    return ft==="all" || i.tmima===ft;
  });
  const items = list.map(i=>({ ...i, type:i.kind==="video"?"video":"image" }));
  const urls = useSignedUrls(items.map(i=>i.path));
  const tmKids = kids.filter(k=>k.tmima===tmima).slice().sort((x,y)=>String(x.name).localeCompare(String(y.name),"el"));

  const pick = (e)=>{ setFiles([...(e.target.files||[])]); e.target.value=""; };
  const doUpload = async ()=>{
    if(!files.length){ alert("Επιλέξτε πρώτα φωτογραφίες ή βίντεο."); return; }
    if(!tmima){ alert("Επιλέξτε τμήμα."); return; }
    setBusy(true); const errs=[]; let n=0;
    const added=[];
    for(const f of files){
      n++; setProg(`Ανεβαίνει ${n} από ${files.length}…`);
      try{
        const m = await uploadMedia(`gallery/${tmima}`, f);
        const rec = { tmima, kid_id: target==="all"?null:Number(target), path:m.path||m.url, kind:m.type, caption:caption.trim(), author_name:user.name };
        if(!sb) added.push({ id:Date.now()+n, ...rec, url:m.url, created_at:new Date().toISOString() });
        else {
          const { error } = await sb.from("gallery_items").insert(rec);
          if(error){ await removeMediaFile(m.path); throw error; }
        }
      }catch(er){ errs.push(`${f.name}: ${er.message||er}`); }
    }
    if(!sb && added.length) setRows(r=>[...added,...r]); else reload();
    setBusy(false); setProg("");
    if(errs.length) alert("Δεν ανέβηκαν:\n"+errs.join("\n"));
    if(errs.length<files.length){ setShowUp(false); setFiles([]); setCaption(""); setTarget("all"); }
  };
  const canDelete = (i)=> isOffice || (!isParent && i.created_by && i.created_by===user.id);
  const del = async (i)=>{
    if(!window.confirm("Να διαγραφεί αυτό το αρχείο από το Gallery;")) return;
    if(!sb){ setRows(rows.filter(x=>x.id!==i.id)); return; }
    const { error } = await sb.from("gallery_items").delete().eq("id",i.id);
    if(error){ alert("Δεν διαγράφηκε: "+error.message); return; }
    await removeMediaFile(i.path); reload();
  };

  return (
    <div className="page-in">
      {!isParent && (
        <div className="search-row">
          <select className="select" value={ft} onChange={e=>setFt(e.target.value)}>
            <option value="all">{isOffice?"Όλα τα τμήματα":"Όλες οι φωτογραφίες"}</option>
            {TMIMATA.filter(t=>isOffice||t.id===user.tmima_id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {canUpload && <button className="btn btn-primary" style={{marginLeft:"auto"}} onClick={()=>setShowUp(true)}>📷 Νέες φωτογραφίες / βίντεο</button>}
        </div>
      )}
      {err && <div style={{fontSize:12,color:"var(--red)",marginBottom:10}}>Δεν φορτώθηκε το Gallery: {err}</div>}
      {ready && items.length===0 ? (
        <div style={{textAlign:"center",padding:"60px 20px",color:"var(--text3)"}}>
          <div style={{fontSize:48,marginBottom:12}}>📷</div>
          <div style={{fontFamily:"Playfair Display,serif",fontSize:18,fontWeight:600,marginBottom:6}}>Δεν υπάρχουν φωτογραφίες ακόμα</div>
          <div style={{fontSize:13}}>{canUpload?"Πατήστε «Νέες φωτογραφίες / βίντεο» για να ανεβάσετε.":"Όταν η δασκάλα ανεβάσει φωτογραφίες, θα τις δείτε εδώ."}</div>
        </div>
      ) : (
        <div className="media-grid" style={{gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:12}} onContextMenu={e=>e.preventDefault()}>
          {items.map((i,idx)=>{
            const t=TMIMATA.find(t=>t.id===i.tmima);
            const kidName = i.kid_id ? (kids.find(k=>Number(k.id)===Number(i.kid_id))?.name) : "";
            return (
              <div key={i.id}>
                <SecureMedia m={i} url={i.path&&!i.url?urls[i.path]:i.url} onOpen={()=>setLb(idx)} onRemove={canDelete(i)?()=>del(i):null}/>
                <div style={{fontSize:11,marginTop:4,color:"var(--text2)"}}>
                  {i.caption && <div style={{fontWeight:600}}>{i.caption}</div>}
                  <div style={{color:"var(--text3)"}}>{!isParent && <>{t?.name}{kidName?` · ${kidName}`:""} · </>}{new Date(i.created_at).toLocaleDateString("el-GR",{day:"numeric",month:"short"})}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {lb>=0 && <Lightbox items={items} index={lb} urls={urls} onClose={()=>setLb(-1)} onIndex={setLb}/>}

      {showUp&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&!busy&&setShowUp(false)}>
          <div className="modal">
            <div className="modal-title">📷 Νέες φωτογραφίες / βίντεο<button className="modal-close" onClick={()=>!busy&&setShowUp(false)}>✕</button></div>
            <div className="media-drop" onClick={()=>!busy&&fr.current.click()}>
              <div style={{fontSize:36,marginBottom:8}}>📷</div>
              <div style={{fontWeight:600,fontSize:14}}>{files.length?`${files.length} αρχεία επιλέχθηκαν`:"Πατήστε για επιλογή αρχείων"}</div>
              <div style={{fontSize:12,color:"var(--text3)",marginTop:4}}>Φωτογραφίες ή βίντεο (μέχρι 50MB το καθένα) — μπορείτε να διαλέξετε πολλά μαζί</div>
              <input ref={fr} type="file" multiple accept="image/*,video/*" style={{display:"none"}} onChange={pick}/>
            </div>
            <div className="f2" style={{marginTop:14}}>
              <div className="fgroup"><label className="flabel">Τμήμα</label>
                <select className="finput" value={tmima} onChange={e=>{setTmima(e.target.value);setTarget("all");}} disabled={!isOffice}>
                  {TMIMATA.filter(t=>isOffice||t.id===user.tmima_id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select></div>
              <div className="fgroup"><label className="flabel">Για ποιον;</label>
                <select className="finput" value={target} onChange={e=>setTarget(e.target.value)}>
                  <option value="all">Όλο το τμήμα (το βλέπουν όλοι οι γονείς του τμήματος)</option>
                  {tmKids.map(k=><option key={k.id} value={k.id}>Μόνο: {k.name}</option>)}
                </select></div>
            </div>
            <div className="fgroup"><label className="flabel">Λεζάντα (προαιρετικά)</label><input className="finput" value={caption} onChange={e=>setCaption(e.target.value)} placeholder="π.χ. Ζωγραφική με νερομπογιές"/></div>
            <div style={{fontSize:11,color:"var(--text3)",marginBottom:12}}>⚖️ Οι γονείς μπορούν μόνο να βλέπουν — όχι να κατεβάζουν.</div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={doUpload} disabled={busy}>{busy?(prog||"Ανεβαίνει…"):"⬆️ Ανέβασμα"}</button>
              <button className="btn btn-ghost" onClick={()=>!busy&&setShowUp(false)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΠΡΟΒΟΛΗ ΗΜΕΡΗΣΙΟΥ ΔΕΛΤΙΟΥ (κοινή για γονείς & Γραμματεία) ─────────────────────────
const foodEmoji = (v)=> v==="Όλο"?"😋":v==="Λίγο"?"😐":v==="Καθόλου"?"😞":v==="Χ2"?"🤩":"❓";
function ReportView({rep}) {
  const nr = normReport(rep); const slept = nr.ypnos==="Ναι";
  return (
    <div>
      {nr.food_week && <div style={{fontSize:12,color:"var(--text3)",marginBottom:8}}>🗓️ Εβδομάδα φαγητού: <strong>{nr.food_week}</strong></div>}
      <div className="g2" style={{marginBottom:12}}>
        {[["🌅 Πρωινό",nr.prwino],["☀️ Μεσημεριανό",nr.mesimeri],["🌇 Απογευματινό",nr.apogeyma]].map(([l,v])=>(
          <div key={l} className="report-block">
            <div className="report-key">{l}</div>
            <div className="report-val"><span style={{fontSize:22}}>{foodEmoji(v)}</span>{v||"—"}</div>
          </div>
        ))}
      </div>
      {nr.food_notes && <div className="report-block" style={{marginBottom:10}}><div className="report-key"><Ico n="utensils" s={16}/>Σημειώσεις φαγητού</div><div style={{fontSize:13,color:"var(--text2)"}}>{nr.food_notes}</div></div>}
      {rep && (rep.kenoseis==="Ναι"||rep.kenoseis==="Όχι") && (
        <div className="report-block" style={{marginBottom:10}}>
          <div className="report-key"><Ico n="clipboard" s={16}/>Κενώσεις</div>
          <div className="report-val"><span style={{fontSize:22}}>{rep.kenoseis==="Ναι"?"✅":"❌"}</span>{rep.kenoseis==="Ναι"?"ΝΑΙ":"ΟΧΙ"}</div>
          {nr.kenoseis_notes && <div style={{fontSize:13,color:"var(--text2)",marginTop:6}}>{nr.kenoseis_notes}</div>}
        </div>
      )}
      <div className="report-block" style={{marginBottom:10}}>
        <div className="report-key"><Ico n="moon" s={16}/>Ύπνος</div>
        <div className="report-val"><span style={{fontSize:22}}>{slept?"😴":"🙂"}</span>{slept?"Κοιμήθηκε":"Δεν κοιμήθηκε"}</div>
        {nr.ypnos_notes&&<div style={{fontSize:13,color:"var(--text2)",marginTop:6}}>{nr.ypnos_notes}</div>}
      </div>
      <div className="report-block" style={{marginBottom:10}}>
        <div className="report-key"><Ico n="palette" s={16}/>Δραστηριότητα</div>
        <div className="report-val"><span style={{fontSize:22}}>{nr.drastiriotita?"✅":"❌"}</span>{nr.drastiriotita?"Συμμετείχε κανονικά":"Δεν συμμετείχε"}</div>
      </div>
      <div className="report-block" style={{marginBottom:10}}>
        <div className="report-key"><Ico n="sun" s={16}/>Προαύλιο</div>
        <div className="report-val"><span style={{fontSize:22}}>{nr.proaulismos?"✅":"❌"}</span>{nr.proaulismos?"Βγήκε στο προαύλιο":"Δεν βγήκε στο προαύλιο"}</div>
      </div>
      <div className="report-block" style={{marginBottom:10}}>
        <div className="report-key"><Ico n="smile" s={16}/>Διάθεση</div>
        <div className="report-val">{nr.mood||"—"}</div>
      </div>
      {nr.notes&&<div className="report-block highlight"><div className="report-key"><Ico n="pin" s={16}/>Σημειώσεις δασκάλας</div><div style={{fontSize:14,fontWeight:500,color:"var(--green)"}}>{nr.notes}</div></div>}
    </div>
  );
}
// Φωτογραφίες ενός δελτίου — μόνο προβολή
function ReportMedia({media, label, allowDownload}) {
  const list = media||[];
  const urls = useSignedUrls(list.map(m=>m.path));
  const [lb,setLb] = useState(-1);
  if(!list.length) return null;
  return (
    <div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap",margin:"14px 0 8px"}}>
        <div style={{fontSize:12,fontWeight:600,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".05em"}}>📸 Φωτογραφίες</div>
        {allowDownload && list.length>1 && <SaveMediaButton items={list} urls={urls}/>}
      </div>
      <div className="media-grid" onContextMenu={e=>e.preventDefault()} style={{WebkitUserSelect:"none",userSelect:"none"}}>
        {list.map((m,i)=><SecureMedia key={(m.path||m.url||"")+i} m={m} url={m.path?urls[m.path]:m.url} onOpen={()=>setLb(i)} label={label}/>)}
      </div>
      {allowDownload && <div style={{fontSize:11.5,color:"var(--text3)",marginTop:8}}>Πατήστε μια φωτογραφία ή ένα βίντεο για να το ανοίξετε και να το αποθηκεύσετε στο κινητό σας.</div>}
      {lb>=0 && <Lightbox items={list} index={lb} urls={urls} onClose={()=>setLb(-1)} onIndex={setLb} allowDownload={allowDownload}/>}
    </div>
  );
}

// ─── ΙΣΤΟΡΙΚΟ ΑΠΟΥΣΙΩΝ & ΗΜΕΡΗΣΙΩΝ ΔΕΛΤΙΩΝ (Γραμματεία / Διοίκηση) ─────────────────────
const monthOf = (iso)=>iso.slice(0,7);
function Istoriko({user, kids}) {
  const [month,setMonth] = useState(monthOf(TODAY));
  const [tm,setTm] = useState("all");
  const [tab,setTab] = useState("apousies");
  const [q,setQ] = useState("");
  const [open,setOpen] = useState(null);
  const [y,m] = month.split("-").map(Number);
  const from = `${month}-01`, to = `${month}-${String(new Date(y,m,0).getDate()).padStart(2,"0")}`;
  const att = useLiveRows("attendance", qq=>qq.select("kid_id,day,present").gte("day",from).lte("day",to).order("day").order("kid_id"), [month]);
  const reps = useLiveRows("daily_reports", qq=>qq.select("kid_id,date,data").gte("date",from).lte("date",to).order("date",{ascending:false}).order("kid_id"), [month]);
  const days = []; for(let d=1; d<=new Date(y,m,0).getDate(); d++){ const dt=new Date(y,m-1,d); const wd=dt.getDay(); if(wd!==0&&wd!==6) days.push({ iso:`${month}-${String(d).padStart(2,"0")}`, d, wd:GR_DAYS[wd-1] }); }
  const kidList = kids.filter(k=>(tm==="all"||k.tmima===tm) && (!q.trim() || String(k.name).toLowerCase().includes(q.trim().toLowerCase()))).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),"el"));
  const presentSet = new Set(att.rows.filter(r=>r.present).map(r=>`${r.kid_id}|${r.day}`));
  const recorded = new Set(att.rows.filter(r=>r.present).map(r=>r.day));          // ημέρες με καταγραφή παρουσιών
  const cellOf = (kid,iso)=> presentSet.has(`${kid.id}|${iso}`) ? "P" : (recorded.has(iso) ? "A" : "-");
  const recDays = days.filter(d=>recorded.has(d.iso));
  const kidMap = new Map(kids.map(k=>[Number(k.id),k]));
  const repRows = reps.rows.map(r=>({ ...r, kid:kidMap.get(Number(r.kid_id)) })).filter(r=>r.kid && (tm==="all"||r.kid.tmima===tm) && (!q.trim() || String(r.kid.name).toLowerCase().includes(q.trim().toLowerCase())));
  const exportCsv = ()=>{
    const head=["Παιδί","Τμήμα",...days.map(d=>d.iso),"Παρουσίες","Απουσίες"];
    const lines=[head, ...kidList.map(k=>{ const cs=days.map(d=>cellOf(k,d.iso)); return [k.name,tmName(k.tmima),...cs.map(c=>c==="P"?"Π":c==="A"?"Α":""),cs.filter(c=>c==="P").length,cs.filter(c=>c==="A").length]; })];
    const csv="﻿"+lines.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(";")).join("\n");
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})); a.download=`paroysies-${month}.csv`; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  const shiftMonth = (n)=>{ const d=new Date(y,m-1+n,1); setMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`); };
  const mName = new Date(y,m-1,1).toLocaleDateString("el-GR",{month:"long",year:"numeric"});
  return (
    <div className="page-in">
      <div className="card" style={{marginBottom:16}}>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
          <button className="btn btn-ghost btn-sm" onClick={()=>shiftMonth(-1)}>‹</button>
          <div style={{fontFamily:"Playfair Display,serif",fontWeight:600,fontSize:16,minWidth:150,textAlign:"center",textTransform:"capitalize"}}>{mName}</div>
          <button className="btn btn-ghost btn-sm" onClick={()=>shiftMonth(1)} disabled={month>=monthOf(TODAY)}>›</button>
          <select className="select" value={tm} onChange={e=>setTm(e.target.value)}><option value="all">Όλα τα τμήματα</option>{TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>
          <input className="finput" placeholder="Αναζήτηση παιδιού…" value={q} onChange={e=>setQ(e.target.value)} style={{maxWidth:200}}/>
          {tab==="apousies" && <button className="btn btn-ghost btn-sm" style={{marginLeft:"auto"}} onClick={exportCsv}>⬇️ Εξαγωγή (Excel)</button>}
        </div>
        <div className="parent-tabs" style={{marginTop:14,marginBottom:0}}>
          <button className={`parent-tab ${tab==="apousies"?"active":""}`} onClick={()=>setTab("apousies")}>📅 Παρουσίες / Απουσίες</button>
          <button className={`parent-tab ${tab==="deltia"?"active":""}`} onClick={()=>setTab("deltia")}>📝 Ημερήσια δελτία</button>
        </div>
      </div>

      {tab==="apousies" && (
        <div className="card">
          {att.err && <div style={{fontSize:12,color:"var(--red)",marginBottom:8}}>Δεν φορτώθηκε το ιστορικό: {att.err}</div>}
          {recDays.length===0 ? (
            <div style={{textAlign:"center",padding:"30px 10px",color:"var(--text3)",fontSize:13}}>Δεν υπάρχουν καταγεγραμμένες παρουσίες αυτόν τον μήνα.<br/>Το ιστορικό ξεκινά από τη στιγμή που οι δασκάλες/γραμματεία σημειώνουν παρουσίες στην οθόνη «Παρουσίες».</div>
          ) : (
            <div style={{overflowX:"auto"}}>
              <table style={{minWidth:360+recDays.length*34}}>
                <thead><tr><th style={{position:"sticky",left:0,background:"var(--white)"}}>Παιδί</th>{recDays.map(d=><th key={d.iso} style={{textAlign:"center",padding:"6px 4px",fontSize:11}} title={`${d.wd} ${d.iso}`}>{d.d}</th>)}<th style={{textAlign:"center"}}>Π</th><th style={{textAlign:"center"}}>Α</th></tr></thead>
                <tbody>
                  {kidList.map(k=>{ const cs=recDays.map(d=>cellOf(k,d.iso)); const pc=cs.filter(c=>c==="P").length, ac=cs.filter(c=>c==="A").length; return (
                    <tr key={k.id}>
                      <td style={{position:"sticky",left:0,background:"var(--white)",fontWeight:600,whiteSpace:"nowrap"}}>{k.name}{tm==="all"&&<div style={{fontSize:10,fontWeight:400,color:"var(--text3)"}}>{tmName(k.tmima)}</div>}</td>
                      {cs.map((c,i)=><td key={i} style={{textAlign:"center",padding:"6px 4px",color:c==="P"?"var(--green)":c==="A"?"var(--red)":"var(--text3)",background:c==="A"?"#FEF2F2":"transparent",fontWeight:700,fontSize:12}}>{c==="P"?"✓":c==="A"?"Α":"·"}</td>)}
                      <td style={{textAlign:"center",fontWeight:700,color:"var(--green)"}}>{pc}</td>
                      <td style={{textAlign:"center",fontWeight:700,color:ac?"var(--red)":"var(--text3)"}}>{ac}</td>
                    </tr>); })}
                </tbody>
              </table>
              <div style={{fontSize:11,color:"var(--text3)",marginTop:10}}>✓ παρών · Α απών (δεν σημειώθηκε παρουσία σε ημέρα λειτουργίας) · Εμφανίζονται μόνο οι ημέρες που σημειώθηκαν παρουσίες.</div>
            </div>
          )}
        </div>
      )}

      {tab==="deltia" && (
        <div className="card">
          {reps.err && <div style={{fontSize:12,color:"var(--red)",marginBottom:8}}>Δεν φορτώθηκαν τα δελτία: {reps.err}</div>}
          {repRows.length===0 ? <div style={{textAlign:"center",padding:"30px 10px",color:"var(--text3)",fontSize:13}}>Δεν υπάρχουν δελτία για αυτά τα φίλτρα.</div> : (
            <table>
              <thead><tr><th>Ημερομηνία</th><th>Παιδί</th><th>Τμήμα</th><th>Φαγητό</th><th>Ύπνος</th><th>Κενώσεις</th><th></th></tr></thead>
              <tbody>
                {repRows.map(r=>{ const nr=normReport(r.data); return (
                  <tr key={r.kid_id+"|"+r.date} style={{cursor:"pointer"}} onClick={()=>setOpen(r)}>
                    <td style={{whiteSpace:"nowrap"}}>{new Date(r.date+"T12:00:00").toLocaleDateString("el-GR",{weekday:"short",day:"numeric",month:"short"})}</td>
                    <td style={{fontWeight:600}}>{r.kid.name}</td>
                    <td>{tmName(r.kid.tmima)}</td>
                    <td>{[nr.prwino,nr.mesimeri,nr.apogeyma].join(" · ")}</td>
                    <td>{nr.ypnos}</td>
                    <td>{r.data&&r.data.kenoseis?r.data.kenoseis:"—"}</td>
                    <td>{(r.data?.media||[]).length>0?`📷 ${(r.data.media).length}`:""}</td>
                  </tr>); })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {open && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setOpen(null)}>
          <div className="modal modal-lg">
            <div className="modal-title">📝 {open.kid.name} — {new Date(open.date+"T12:00:00").toLocaleDateString("el-GR",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}<button className="modal-close" onClick={()=>setOpen(null)}>✕</button></div>
            <ReportView rep={open.data}/>
            <ReportMedia media={open.data?.media} label="🔒 Μόνο προβολή"/>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΗΜΕΡΟΛΟΓΙΟ ──────────────────────────────────────────────────────────────
function Calendar({user}) {
  const [view,setView] = useState("month");
  const [current,setCurrent] = useState(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),1);});
  const [showAdd,setShowAdd] = useState(false);
  const [events,setEvents] = useState(EVENTS);
  const [ne,setNe] = useState({title:"",date:"",type:"activity",emoji:"📅",desc:"",author:"",visibility:"all",tmima:"",sendPush:true});

  const daysInMonth=(y,m)=>new Date(y,m+1,0).getDate();
  const firstDay=(y,m)=>new Date(y,m,1).getDay();
  const y=current.getFullYear(), m=current.getMonth();
  const dim=daysInMonth(y,m);
  const fd=(firstDay(y,m)+6)%7; // Monday first

  const dayNames=["Δευ","Τρι","Τετ","Πεμ","Παρ","Σαβ","Κυρ"];
  const monthNames=["Ιανουάριος","Φεβρουάριος","Μάρτιος","Απρίλιος","Μάιος","Ιούνιος","Ιούλιος","Αύγουστος","Σεπτέμβριος","Οκτώβριος","Νοέμβριος","Δεκέμβριος"];

  const cells = [];
  for(let i=0;i<fd;i++) cells.push(null);
  for(let d=1;d<=dim;d++) cells.push(d);

  const eventsOnDay=(d)=>{
    const dateStr=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    return events.filter(e=>e.date===dateStr);
  };

  const addEvent=()=>{
    if(!ne.title||!ne.date) return;
    const ev={id:Date.now(),...ne,color:ne.type==="holiday"?"#C4A882":ne.type==="birthday"?"#C9B8A8":ne.type==="party"?"#C9785A":"#7CB9A0"};
    setEvents([...events,ev]);
    if(ne.sendPush) alert("🔔 Push notification εστάλη!\n\n\""+ne.title+"\"\n"+new Date(ne.date).toLocaleDateString("el-GR")+"\n\nΠαραλήπτες: "+(ne.visibility==="all"?"Όλοι":ne.visibility==="staff"?"Μόνο προσωπικό":ne.visibility==="parents"?"Μόνο γονείς":"Συγκεκριμένο τμήμα"));
    setShowAdd(false);setNe({title:"",date:"",type:"activity",emoji:"📅",desc:"",author:"",visibility:"all",tmima:"",sendPush:true});
  };

  const upcomingEvents=[...events].filter(e=>e.date>=TODAY).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6);

  return (
    <div className="page-in">
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:20,flexWrap:"wrap"}}>
        <div style={{display:"flex",gap:6}}>
          {["month","agenda"].map(v=><button key={v} className={`btn ${view===v?"btn-primary":"btn-ghost"}`} onClick={()=>setView(v)}>{v==="month"?"Μήνας":"Agenda"}</button>)}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,marginLeft:"auto"}}>
          <button className="btn btn-ghost btn-sm" onClick={()=>setCurrent(new Date(y,m-1,1))}>←</button>
          <span style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:600,minWidth:160,textAlign:"center"}}>{monthNames[m]} {y}</span>
          <button className="btn btn-ghost btn-sm" onClick={()=>setCurrent(new Date(y,m+1,1))}>→</button>
        </div>
        {(user.role==="admin"||user.role==="secretary")&&<button className="btn btn-primary btn-sm" onClick={()=>setShowAdd(true)}>+ Εκδήλωση</button>}
      </div>

      {view==="month"&&(
        <div className="card" style={{padding:16}}>
          <div className="cal-grid" style={{marginBottom:8}}>
            {dayNames.map(d=><div key={d} className="cal-day-name">{d}</div>)}
          </div>
          <div className="cal-grid">
            {cells.map((d,i)=>{
              if(!d) return <div key={i} style={{minHeight:72}}/>;
              const dateStr=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
              const isToday=dateStr===TODAY;
              const evs=eventsOnDay(d);
              return (
                <div key={i} className={`cal-cell${isToday?" today":""}`}>
                  <div className="cal-num">{d}</div>
                  {evs.slice(0,2).map(e=>(
                    <div key={e.id} className="cal-event" style={{background:e.color}} title={e.desc}>
                      {e.emoji} {e.title}
                    </div>
                  ))}
                  {evs.length>2&&<div style={{fontSize:9,color:"var(--text3)"}}>+{evs.length-2}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view==="agenda"&&(
        <div className="card">
          <div className="card-title">📋 Επερχόμενες εκδηλώσεις</div>
          {upcomingEvents.map(e=>(
            <div key={e.id} style={{display:"flex",alignItems:"center",gap:12,padding:"13px 0",borderBottom:"1px solid var(--beige3)"}}>
              <div style={{width:40,height:40,borderRadius:10,background:e.color+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>{e.emoji}</div>
              <div style={{flex:1}}>
                <div style={{fontWeight:600,fontSize:14}}>{e.title}</div>
                <div style={{fontSize:12,color:"var(--text3)",marginTop:2}}>{e.desc}</div>
                {e.author&&<div style={{fontSize:11,color:"var(--text3)",marginTop:3,fontStyle:"italic"}}>✏️ {e.author}</div>}
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontWeight:600,fontSize:13}}>{new Date(e.date).toLocaleDateString("el-GR",{day:"numeric",month:"short"})}</div>
                {e.tmima&&<div style={{fontSize:11,color:"var(--text3)"}}>{TMIMATA.find(t=>t.id===e.tmima)?.name}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADD EVENT MODAL */}
      {showAdd&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowAdd(false)}>
          <div className="modal">
            <div className="modal-title">Νέα εκδήλωση<button className="modal-close" onClick={()=>setShowAdd(false)}>✕</button></div>
            <div className="f2">
              <div className="fgroup"><label className="flabel">Τίτλος *</label><input className="finput" value={ne.title} onChange={e=>setNe({...ne,title:e.target.value})}/></div>
              <div className="fgroup"><label className="flabel">Ημερομηνία *</label><input className="finput" type="date" value={ne.date} onChange={e=>setNe({...ne,date:e.target.value})}/></div>
            </div>
            <div className="f2">
              <div className="fgroup"><label className="flabel">Τύπος</label>
                <select className="finput" value={ne.type} onChange={e=>setNe({...ne,type:e.target.value})}>
                  <option value="activity">Δραστηριότητα</option>
                  <option value="party">Γιορτή</option>
                  <option value="holiday">Αργία</option>
                  <option value="birthday">Γενέθλια</option>
                  <option value="trip">Εκδρομή</option>
                  <option value="event">Weekend Event</option>
                </select>
              </div>
              <div className="fgroup"><label className="flabel">Emoji</label>
                <select className="finput" value={ne.emoji} onChange={e=>setNe({...ne,emoji:e.target.value})}>
                  {["📅","🎉","🎂","🚌","🏖️","🎭","🍳","🌿","🎪","👥"].map(em=><option key={em} value={em}>{em} {em}</option>)}
                </select>
              </div>
            </div>
            <div className="fgroup"><label className="flabel">Περιγραφή</label><textarea className="finput" rows={3} value={ne.desc} onChange={e=>setNe({...ne,desc:e.target.value})}/></div>
            <div className="fgroup">
              <label className="flabel"><Ico n="user" s={16}/>Καταχωρήθηκε από</label>
              <input className="finput" value={ne.author} onChange={e=>setNe({...ne,author:e.target.value})} placeholder="π.χ. Διοίκηση — Πέτρος, Τζο, Γιώτα"/>
            </div>

            {/* VISIBILITY */}
            <div className="fgroup">
              <label className="flabel"><Ico n="eye" s={16}/>Ποιος βλέπει αυτό το γεγονός; *</label>
              <div style={{display:"flex",flexDirection:"column",gap:7,marginTop:4}}>
                {[
                  {val:"all",    label:"📢 Όλοι (γονείς + προσωπικό)", desc:"Εμφανίζεται σε όλους"},
                  {val:"staff",  label:"👩‍🏫 Μόνο προσωπικό",             desc:"Γονείς δεν το βλέπουν"},
                  {val:"parents",label:"👨‍👩‍👧 Μόνο γονείς",                desc:"Προσωπικό & γονείς"},
                  {val:"tmima",  label:"🏫 Συγκεκριμένο τμήμα",          desc:"Επιλέξτε παρακάτω"},
                ].map(v=>(
                  <div key={v.val} onClick={()=>setNe({...ne,visibility:v.val})}
                    style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",borderRadius:10,border:`1.5px solid ${ne.visibility===v.val?"var(--green)":"var(--beige3)"}`,background:ne.visibility===v.val?"var(--green3)":"var(--white)",cursor:"pointer",transition:"all .15s"}}>
                    <div style={{width:18,height:18,borderRadius:"50%",border:`2px solid ${ne.visibility===v.val?"var(--green)":"var(--beige3)"}`,background:ne.visibility===v.val?"var(--green)":"transparent",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                      {ne.visibility===v.val&&<div style={{width:8,height:8,borderRadius:"50%",background:"#fff"}}/>}
                    </div>
                    <div>
                      <div style={{fontWeight:600,fontSize:13}}>{v.label}</div>
                      <div style={{fontSize:11,color:"var(--text3)"}}>{v.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {ne.visibility==="tmima"&&(
              <div className="fgroup">
                <label className="flabel">Επιλογή τμήματος</label>
                <select className="finput" value={ne.tmima||""} onChange={e=>setNe({...ne,tmima:e.target.value})}>
                  <option value="">Επιλέξτε τμήμα...</option>
                  {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}

            {/* PUSH NOTIFICATION */}
            <div style={{background:"var(--green3)",borderRadius:12,padding:"12px 14px",marginBottom:14}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <button className={`toggle-btn ${ne.sendPush?"on":""}`} onClick={()=>setNe({...ne,sendPush:!ne.sendPush})}/>
                <div>
                  <div style={{fontWeight:600,fontSize:13}}>🔔 Αποστολή push notification</div>
                  <div style={{fontSize:11,color:"var(--text3)"}}>Ειδοποίηση στις συσκευές των παραληπτών αμέσως</div>
                </div>
              </div>
            </div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={addEvent}>Αποθήκευση</button>
              <button className="btn btn-ghost" onClick={()=>setShowAdd(false)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΑΚΑΔΗΜΙΑ ────────────────────────────────────────────────────────────────
function Academy() {
  const [sel,setSel] = useState(ACADEMY[0]);
  const [search,setSearch] = useState("");
  const cats = {philosophy:"Φιλοσοφία",montessori:"Montessori",reggio:"Reggio Emilia",outdoor:"Υπαίθρια",safety:"Ασφάλεια",infant:"Βρεφικά",checklist:"Checklists",environment:"Περιβάλλον"};
  const filt = ACADEMY.filter(a=>a.title.toLowerCase().includes(search.toLowerCase())||a.cat.includes(search.toLowerCase()));

  return (
    <div className="page-in">
      <div className="search-row" style={{marginBottom:20}}>
        <div className="search-box"><input className="sinput" placeholder="Αναζήτηση θέματος..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
      </div>
      <div className="academy-grid">
        <div>
          <div style={{fontFamily:"Playfair Display,serif",fontSize:14,fontWeight:600,color:"var(--green)",marginBottom:12}}>Θεματικές ενότητες</div>
          <div className="academy-list">
            {filt.map(a=>(
              <div key={a.id} className={`academy-item ${sel?.id===a.id?"active":""}`} onClick={()=>setSel(a)}>
                <span className="ai-icon">{a.icon}</span>
                <div>
                  <div className="ai-title">{a.title}</div>
                  <div className="ai-cat">{cats[a.cat]||a.cat}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          {sel?(
            <div className="academy-content">
              <div className="ac-header">
                <div style={{fontSize:32,marginBottom:10}}>{sel.icon}</div>
                <div className="ac-title">{sel.title}</div>
                <span className="badge b-earth" style={{fontSize:11}}>{cats[sel.cat]||sel.cat}</span>
              </div>
              <div className="ac-body">{sel.content}</div>
            </div>
          ):(
            <div style={{textAlign:"center",padding:"60px 20px",color:"var(--text3)"}}>
              <div style={{fontSize:48,marginBottom:12}}>🎓</div>
              <div style={{fontFamily:"Playfair Display,serif",fontSize:18}}>Επιλέξτε θέμα</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── ΕΠΙΚΟΙΝΩΝΙΑ ─────────────────────────────────────────────────────────────
function Epikoinonia({user, kids=[]}) {
  const isTeacher = user.role==="teacher";
  const [ptMsgs,setPtMsgs]=useState(PT_MESSAGES.list);
  const [replyTo,setReplyTo]=useState(null);
  const [replyText,setReplyText]=useState("");
  const [showCompose,setShowCompose]=useState(false);
  const [mode,setMode]=useState("one");            // one = ένας γονέας · group = ομάδα γονέων
  const [oneKid,setOneKid]=useState("");
  const [grp,setGrp]=useState("");
  const [picked,setPicked]=useState(()=>new Set());
  const [kidSearch,setKidSearch]=useState("");
  const [body,setBody]=useState("");
  const [sending,setSending]=useState(false);
  const [openBatch,setOpenBatch]=useState({});
  const [editing,setEditing]=useState(null);   // { ids, text, count }

  // Ζωντανά μηνύματα
  useEffect(()=>PT_MESSAGES.subscribe(()=>setPtMsgs([...PT_MESSAGES.list])),[]);

  const nowTime = () => new Date().toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"});
  const myTmima = user.tmima_id;

  // Ποια μηνύματα βλέπει ο καθένας: δασκάλες μόνο του τμήματός τους, Διοίκηση/Γραμματεία όλα
  const visible = ptMsgs.filter(m=>{
    if(user.role==="admin"||user.role==="secretary") return true;
    if(isTeacher) return m.tmima===myTmima || m.to_teacher===user.name;
    return false;
  });
  const unread = visible.filter(m=>m.from_role==="parent" && !m.read).length;

  // Τα μηνύματα που έστειλε το προσωπικό ομαδοποιούνται (ένα μήνυμα προς πολλούς γονείς = μία κάρτα)
  const items = []; const seen = new Map();
  visible.forEach(m=>{
    if(m.from_role==="staff" && m.batch_id){
      let g = seen.get(m.batch_id);
      if(!g){ g = { ...m, _group:[m] }; seen.set(m.batch_id,g); items.push(g); } else g._group.push(m);
    } else items.push(m);
  });

  // Παραλήπτες που μπορεί να επιλέξει ο χρήστης (οι δασκάλες: μόνο το τμήμα τους)
  const mine = kids.filter(c=>!isTeacher||c.tmima===myTmima).slice().sort((a,b)=>a.name.localeCompare(b.name,"el"));
  const tms = TMIMATA.filter(t=>!isTeacher||t.id===myTmima);
  const shown = mine.filter(c=>c.name.toLowerCase().includes(kidSearch.trim().toLowerCase()));

  let targets = [];
  if(mode==="one") targets = mine.filter(c=>String(c.id)===String(oneKid));
  else if(grp==="all") targets = mine;
  else if(grp==="pick") targets = mine.filter(c=>picked.has(c.id));
  else if(grp.startsWith("t:")) targets = mine.filter(c=>c.tmima===grp.slice(2));

  const openCompose = () => {
    setMode("one"); setOneKid(""); setGrp(isTeacher&&myTmima?"t:"+myTmima:""); setPicked(new Set()); setKidSearch(""); setBody(""); setShowCompose(true);
  };
  const togglePick = (id) => setPicked(p=>{ const n=new Set(p); n.has(id)?n.delete(id):n.add(id); return n; });

  const send = async () => {
    if(sending || !body.trim() || !targets.length) return;
    if(targets.length>1 && !window.confirm(`Να σταλεί το μήνυμα σε ${targets.length} γονείς;`)) return;
    setSending(true);
    const batch = targets.length>1 ? "b"+Date.now().toString(36)+Math.random().toString(36).slice(2,6) : null;
    const time = nowTime();
    const rows = targets.map(k=>({
      from_role:"staff", from_name:user.name, child_id:k.id, child_name:k.name,
      to_teacher:TMIMATA.find(t=>t.id===k.tmima)?.teacher||"", tmima:k.tmima,
      text:body.trim(), date:TODAY, time, read:true, batch_id:batch,
    }));
    const ok = await PT_MESSAGES.addMany(rows);
    setSending(false);
    if(ok){ setShowCompose(false); setBody(""); alert(targets.length>1 ? `✅ Το μήνυμα στάλθηκε σε ${targets.length} γονείς.` : "✅ Το μήνυμα στάλθηκε στον γονέα."); }
  };

  return (
    <div className="page-in">
      <div style={{display:"flex",gap:8,marginBottom:20,alignItems:"center",flexWrap:"wrap"}}>
        <div style={{fontFamily:"Playfair Display,serif",fontWeight:600,fontSize:16,color:"var(--green)"}}>👨‍👩‍👧 Επικοινωνία με γονείς</div>
        {unread>0&&<span className="badge b-red" style={{fontSize:10}}>{unread} νέα</span>}
        <button className="btn btn-primary" style={{marginLeft:"auto"}} onClick={openCompose}>✉️ Νέο μήνυμα</button>
      </div>

      {(user.role==="admin"||user.role==="secretary")&&(
        <div style={{background:"var(--blue2)",border:"1px solid var(--blue)",borderRadius:12,padding:"11px 15px",marginBottom:14,fontSize:12,color:"#0E5A75",display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:16}}>👁️</span>
          <span>Ως Διοίκηση βλέπετε <strong>όλη</strong> την επικοινωνία γονέων με τις δασκάλες, για εποπτεία.</span>
        </div>
      )}

      <div className="card">
        {items.length===0?(
          <div style={{textAlign:"center",padding:"40px 16px",color:"var(--text3)"}}>
            <div style={{fontSize:36,marginBottom:10}}>📭</div>
            <div style={{fontSize:14,fontWeight:600,marginBottom:4}}>Κανένα μήνυμα ακόμα</div>
            <div style={{fontSize:12}}>Τα μηνύματα προς και από τους γονείς θα εμφανίζονται εδώ</div>
          </div>
        ):items.map(m=>{
          const staff = m.from_role==="staff";
          const grpList = m._group || [m];
          return (
            <div key={m.id} style={{padding:"14px 16px",borderRadius:12,border:`1.5px solid ${staff?"var(--beige3)":(m.read?"var(--beige3)":"var(--green)")}`,marginBottom:9,background:staff?"var(--beige)":(m.read?"var(--white)":"var(--green3)")}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:7}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div className="av" style={{background:mkColor(m.from_name),width:38,height:38,fontSize:15,borderRadius:11}}>{m.from_name.charAt(0)}</div>
                  <div>
                    <div style={{fontWeight:700,fontSize:13}}>{staff?`📤 ${m.from_name}`:m.from_name}</div>
                    <div style={{fontSize:11,color:"var(--text3)"}}>
                      {staff
                        ? (grpList.length>1 ? <>Προς <strong>{grpList.length} γονείς</strong></> : <>Προς γονέα του/της <strong>{m.child_name}</strong></>)
                        : <>Γονέας του/της <strong>{m.child_name}</strong></>}
                    </div>
                  </div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div style={{fontSize:11,color:"var(--text3)"}}>{m.date}</div>
                  <div style={{fontSize:11,color:"var(--text3)"}}>{m.time}</div>
                  {m.edited_at&&<div style={{fontSize:10.5,color:"var(--text3)",fontStyle:"italic"}}>✏️ επεξεργάστηκε</div>}
                </div>
              </div>
              <div style={{fontSize:13,color:"var(--text)",lineHeight:1.6,marginBottom:8,paddingLeft:48,whiteSpace:"pre-wrap"}}>{m.text}</div>
              <div style={{display:"flex",alignItems:"center",gap:8,paddingLeft:48,flexWrap:"wrap"}}>
                {tmName(m.tmima)&&<span className="badge b-earth" style={{fontSize:10}}>📚 {tmName(m.tmima)}</span>}
                {!staff&&m.to_teacher&&<span className="badge b-gray" style={{fontSize:10}}>➡️ {m.to_teacher}</span>}
                {!staff&&!m.read&&<span className="badge b-red" style={{fontSize:10}}>Μη αναγνωσμένο</span>}
                {staff&&m.from_user&&m.from_user===user.id&&grpList.every(g=>typeof g.id==="number")&&(
                  <button className="btn btn-ghost btn-xs" onClick={()=>setEditing({ ids:grpList.map(g=>g.id), text:m.text, count:grpList.length })}>✏️ Διόρθωση</button>
                )}
                {staff&&grpList.length>1&&(
                  <button className="btn btn-ghost btn-xs" onClick={()=>setOpenBatch(o=>({...o,[m.batch_id]:!o[m.batch_id]}))}>
                    {openBatch[m.batch_id]?"Απόκρυψη παραληπτών":"Δες παραλήπτες"}
                  </button>
                )}
                {!staff&&(<>
                  <button className="btn btn-ghost btn-xs" style={{marginLeft:"auto"}} onClick={()=>PT_MESSAGES.markRead(m.id)}>{m.read?"✓ Διαβάστηκε":"Σήμανση ως διαβασμένο"}</button>
                  <button className="btn btn-primary btn-xs" onClick={()=>{setReplyTo(m);setReplyText("");}}>↩️ Απάντηση</button>
                </>)}
              </div>
              {staff&&grpList.length>1&&openBatch[m.batch_id]&&(
                <div style={{paddingLeft:48,marginTop:8,fontSize:12,color:"var(--text2)",lineHeight:1.7}}>{grpList.map(g=>g.child_name).filter(Boolean).join(" · ")}</div>
              )}
            </div>
          );
        })}
      </div>

      {editing && (
        <EditMessageModal initial={editing.text}
          note={editing.count>1 ? `Η διόρθωση θα φανεί και στους ${editing.count} γονείς που το έλαβαν.` : null}
          onSave={t=>PT_MESSAGES.edit(editing.ids, t)} onClose={()=>setEditing(null)}/>
      )}

      {/* ΑΠΑΝΤΗΣΗ */}
      {replyTo && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setReplyTo(null)}>
          <div className="modal">
            <div className="modal-title">↩️ Απάντηση σε {replyTo.from_name}<button className="modal-close" onClick={()=>setReplyTo(null)}>✕</button></div>
            <div style={{background:"var(--beige)",borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:"var(--text2)",fontStyle:"italic"}}>«{replyTo.text}»</div>
            <div className="fgroup">
              <label className="flabel">Η απάντησή σας</label>
              <EmojiTextarea rows={4} value={replyText} onChange={setReplyText} placeholder="Γράψτε την απάντησή σας..."/>
            </div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={()=>{
                if(!replyText.trim())return;
                PT_MESSAGES.add({
                  from_role:"staff", from_name:user.name, child_id:replyTo.child_id, child_name:replyTo.child_name,
                  to_teacher:replyTo.to_teacher, tmima:replyTo.tmima,
                  text:replyText, date:TODAY, time:nowTime(), read:true,
                });
                setReplyTo(null); setReplyText("");
                alert("✅ Η απάντηση εστάλη!");
              }}>📤 Αποστολή</button>
              <button className="btn btn-ghost" onClick={()=>setReplyTo(null)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}

      {/* ΝΕΟ ΜΗΝΥΜΑ: σε έναν γονέα ή σε ομάδα γονέων */}
      {showCompose&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowCompose(false)}>
          <div className="modal">
            <div className="modal-title">✉️ Νέο μήνυμα προς γονείς<button className="modal-close" onClick={()=>setShowCompose(false)}>✕</button></div>

            <div style={{display:"flex",gap:8,marginBottom:14}}>
              <button className={`btn ${mode==="one"?"btn-primary":"btn-ghost"}`} style={{flex:1,justifyContent:"center"}} onClick={()=>setMode("one")}>👤 Σε έναν γονέα</button>
              <button className={`btn ${mode==="group"?"btn-primary":"btn-ghost"}`} style={{flex:1,justifyContent:"center"}} onClick={()=>setMode("group")}>👥 Σε ομάδα γονέων</button>
            </div>

            {mode==="one"&&(
              <div className="fgroup"><label className="flabel">Γονέας του παιδιού</label>
                <select className="finput" value={oneKid} onChange={e=>setOneKid(e.target.value)}>
                  <option value="">Επιλέξτε παιδί…</option>
                  {mine.map(c=><option key={c.id} value={c.id}>{c.name}{!isTeacher&&tmName(c.tmima)?` — ${tmName(c.tmima)}`:""}</option>)}
                </select>
              </div>
            )}

            {mode==="group"&&(<>
              <div className="fgroup"><label className="flabel">Ομάδα</label>
                <select className="finput" value={grp} onChange={e=>setGrp(e.target.value)}>
                  <option value="">Επιλέξτε ομάδα…</option>
                  {!isTeacher&&<option value="all">📢 Όλοι οι γονείς ({mine.length})</option>}
                  {tms.map(t=><option key={t.id} value={"t:"+t.id}>Γονείς {t.name} ({mine.filter(c=>c.tmima===t.id).length})</option>)}
                  <option value="pick">☑️ Επιλογή συγκεκριμένων γονέων…</option>
                </select>
              </div>
              {grp==="pick"&&(
                <div style={{marginBottom:14}}>
                  <input className="finput" placeholder="Αναζήτηση παιδιού…" value={kidSearch} onChange={e=>setKidSearch(e.target.value)} style={{marginBottom:8}}/>
                  <div style={{maxHeight:200,overflowY:"auto",border:"1.5px solid var(--beige3)",borderRadius:10,padding:"6px 10px"}}>
                    {shown.length===0&&<div style={{fontSize:12,color:"var(--text3)",padding:8}}>Δεν βρέθηκαν παιδιά.</div>}
                    {shown.map(c=>(
                      <label key={c.id} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 2px",fontSize:13,cursor:"pointer"}}>
                        <input type="checkbox" checked={picked.has(c.id)} onChange={()=>togglePick(c.id)}/>
                        <span>{c.name}</span>
                        {!isTeacher&&<span style={{marginLeft:"auto",fontSize:11,color:"var(--text3)"}}>{tmName(c.tmima)}</span>}
                      </label>
                    ))}
                  </div>
                  <div style={{display:"flex",gap:8,marginTop:6}}>
                    <button className="btn btn-ghost btn-xs" onClick={()=>setPicked(p=>{ const n=new Set(p); shown.forEach(c=>n.add(c.id)); return n; })}>Επιλογή όλων που εμφανίζονται</button>
                    <button className="btn btn-ghost btn-xs" onClick={()=>setPicked(new Set())}>Καθαρισμός</button>
                  </div>
                </div>
              )}
            </>)}

            <div style={{fontSize:12,color:targets.length?"var(--green)":"var(--text3)",fontWeight:600,marginBottom:10}}>
              {targets.length?`Παραλήπτες: ${targets.length} ${targets.length===1?"γονέας":"γονείς"}`:"Δεν έχουν επιλεγεί παραλήπτες"}
            </div>
            <div className="fgroup"><label className="flabel">Μήνυμα</label>
              <EmojiTextarea rows={5} value={body} onChange={setBody} placeholder="Γράψτε το μήνυμά σας…"/>
            </div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} disabled={sending||!body.trim()||!targets.length} onClick={send}>{sending?"Αποστολή…":"📤 Αποστολή"}</button>
              <button className="btn btn-ghost" onClick={()=>setShowCompose(false)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PORTAL ΓΟΝΕΑ ────────────────────────────────────────────────────────────
// ─── ΣΥΝΟΜΙΛΙΑ ΠΡΟΣΩΠΙΚΟΥ ────────────────────────────────────────────────────────
const STAFF_ROLE_LABEL = { admin:"Διοίκηση", secretary:"Γραμματεία", teacher:"Δασκάλα" };
function useWide(px=820){
  const [w,setW] = useState(()=>typeof window!=="undefined" && window.innerWidth>px);
  useEffect(()=>{ const f=()=>setW(window.innerWidth>px); window.addEventListener("resize",f); return ()=>window.removeEventListener("resize",f); },[px]);
  return w;
}
const chatDay = (iso) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(); y.setDate(t.getDate()-1);
  if(d.toDateString()===t.toDateString()) return "Σήμερα";
  if(d.toDateString()===y.toDateString()) return "Χθες";
  return d.toLocaleDateString("el-GR",{weekday:"long",day:"numeric",month:"long"});
};
const chatTime = (iso) => new Date(iso).toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"});

function StaffChat({ user }){
  const wide = useWide();
  const [list,setList] = useState(STAFF_CHAT.list);
  useEffect(()=>STAFF_CHAT.subscribe(()=>setList([...STAFF_CHAT.list])),[]);
  const [people,setPeople] = useState([]);
  useEffect(()=>{
    let alive = true;
    if(DEMO || !sb){ setPeople(DEMO_USERS.filter(u=>u.id!==user.id).map(u=>({ id:u.id, name:u.name, role:u.role, tmima_id:u.tmima_id }))); return; }
    sb.rpc("staff_directory").then(({ data, error })=>{ if(!alive) return; if(error){ console.error(error); return; } setPeople((data||[]).filter(p=>p.id!==user.id)); });
    return ()=>{ alive=false; };
  },[user.id]);
  const [open,setOpen] = useState(null);
  const [text,setText] = useState("");
  const [editing,setEditing] = useState(null);
  const [search,setSearch] = useState("");
  const endRef = useRef(null);
  const active = open || (wide ? "all" : null);

  const msgsOf = (key) => list.filter(m=>STAFF_CHAT.convKey(m)===key);
  const convs = [
    { key:"all", name:"Όλο το προσωπικό", sub:"Ομαδική συνομιλία", group:true },
    ...people.map(p=>({ key:p.id, name:p.name, sub: p.role==="teacher" ? (tmName(p.tmima_id) ? "Δασκάλα · "+tmName(p.tmima_id) : "Δασκάλα") : STAFF_ROLE_LABEL[p.role]||"" })),
  ].map(c=>{ const ms = msgsOf(c.key); const last = ms[ms.length-1]; return { ...c, last, unread: ms.filter(m=>STAFF_CHAT.isUnread(m)).length }; });
  const sorted = [convs[0], ...convs.slice(1).sort((a,b)=>{
    const ta = a.last ? a.last.created_at : "", tb = b.last ? b.last.created_at : "";
    if(ta!==tb) return tb.localeCompare(ta);
    return a.name.localeCompare(b.name,"el");
  })].filter(c=>!search.trim() || c.name.toLowerCase().includes(search.trim().toLowerCase()));
  const cur = convs.find(c=>c.key===active);
  const msgs = active ? msgsOf(active) : [];

  useEffect(()=>{ if(active) STAFF_CHAT.markRead(active); },[active, msgs.length]);
  useEffect(()=>{ if(endRef.current) endRef.current.scrollIntoView({ block:"end" }); },[active, msgs.length]);

  const send = async ()=>{
    const t = text.trim(); if(!t || !active) return;
    setText("");
    const ok = await STAFF_CHAT.send(active==="all"?null:active, t, user.name);
    if(!ok) setText(t);
  };
  const onKey = (e)=>{ if(e.key==="Enter" && !e.shiftKey && !isTouchDevice()){ e.preventDefault(); send(); } };

  const listPane = (
    <div className="sc-list">
      <div style={{padding:"12px 12px 8px"}}>
        <input className="finput" placeholder="🔍 Αναζήτηση συναδέλφου…" value={search} onChange={e=>setSearch(e.target.value)}/>
      </div>
      {sorted.map(c=>(
        <button key={c.key} className={"sc-conv"+(c.key===active?" on":"")} onClick={()=>setOpen(c.key)}>
          <div className="av" style={{background:c.group?"var(--green)":mkColor(c.name),width:40,height:40,fontSize:c.group?18:15,borderRadius:12,flexShrink:0}}>{c.group?"👥":(c.name||"?").charAt(0)}</div>
          <div style={{flex:1,minWidth:0,textAlign:"left"}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontWeight:700,fontSize:13.5,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.name}</span>
              {c.last && <span style={{marginLeft:"auto",fontSize:10.5,color:"var(--text3)",flexShrink:0}}>{chatDay(c.last.created_at)==="Σήμερα"?chatTime(c.last.created_at):chatDay(c.last.created_at).split(" ")[0]}</span>}
            </div>
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontSize:12,color:"var(--text3)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",flex:1}}>
                {c.last ? `${c.last.from_user===user.id?"Εσείς: ":(c.group?c.last.from_name.split(" ")[0]+": ":"")}${c.last.text}` : c.sub}
              </span>
              {c.unread>0 && <span className="sc-unread">{c.unread}</span>}
            </div>
          </div>
        </button>
      ))}
      {people.length===0 && <div style={{fontSize:12,color:"var(--text3)",padding:"10px 16px"}}>Φόρτωση συναδέλφων…</div>}
    </div>
  );

  let lastDay = "";
  const convPane = cur && (
    <div className="sc-pane">
      <div className="sc-head">
        {!wide && <button className="sc-back" onClick={()=>setOpen(null)} aria-label="Πίσω">‹</button>}
        <div className="av" style={{background:cur.group?"var(--green)":mkColor(cur.name),width:36,height:36,fontSize:cur.group?16:14,borderRadius:11}}>{cur.group?"👥":cur.name.charAt(0)}</div>
        <div style={{minWidth:0}}>
          <div style={{fontWeight:700,fontSize:14}}>{cur.name}</div>
          <div style={{fontSize:11.5,color:"var(--text3)"}}>{cur.group?"Το βλέπουν η Διοίκηση, η Γραμματεία και όλες οι δασκάλες":cur.sub}</div>
        </div>
      </div>
      <div className="sc-body">
        {msgs.length===0 && (
          <div style={{textAlign:"center",color:"var(--text3)",padding:"40px 16px"}}>
            <div style={{fontSize:34,marginBottom:8}}>💬</div>
            <div style={{fontSize:13}}>{cur.group?"Γράψτε το πρώτο μήνυμα προς όλο το προσωπικό":"Ξεκινήστε τη συνομιλία με "+cur.name}</div>
          </div>
        )}
        {msgs.map(m=>{
          const mine = m.from_user===user.id;
          const day = chatDay(m.created_at); const showDay = day!==lastDay; lastDay = day;
          const seen = mine && m.to_user && (m.read_by||[]).includes(m.to_user);
          return (
            <Fragment key={m.id}>
              {showDay && <div className="sc-day"><span>{day}</span></div>}
              <div className={"sc-row"+(mine?" mine":"")}>
                <div className={"sc-msg"+(mine?" mine":"")+(m._pending?" pending":"")}>
                  {!mine && cur.group && <div className="sc-from" style={{color:mkColor(m.from_name)}}>{m.from_name}</div>}
                  <div className="sc-text">{m.text}</div>
                  <div className="sc-meta">
                    {m.edited_at && <span>επεξεργάστηκε ·</span>}
                    <span>{m._pending?"αποστολή…":chatTime(m.created_at)}</span>
                    {seen && <span title="Διαβάστηκε" style={{color:"var(--blue)"}}>✓✓</span>}
                    {mine && !m._pending && typeof m.id==="number" && <button className="sc-edit" onClick={()=>setEditing(m)} title="Διόρθωση">✏️</button>}
                  </div>
                </div>
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef}/>
      </div>
      <div className="sc-compose">
        <div style={{flex:1,minWidth:0}}><EmojiTextarea rows={2} value={text} onChange={setText} onKeyDown={onKey} placeholder={cur.group?"Μήνυμα προς όλο το προσωπικό…":"Μήνυμα προς "+cur.name+"…"}/></div>
        <button className="btn btn-primary sc-send" disabled={!text.trim()} onClick={send} aria-label="Αποστολή">📤</button>
      </div>
    </div>
  );

  return (
    <div className="page-in">
      <div className="card sc-shell">
        {(wide || !active) && listPane}
        {(wide || active) && convPane}
      </div>
      {editing && <EditMessageModal initial={editing.text} onSave={t=>STAFF_CHAT.edit(editing.id, t)} onClose={()=>setEditing(null)}/>}
    </div>
  );
}

function ParentPortal({user, kids}) {
  const myIds = ((user.child_ids&&user.child_ids.length)?user.child_ids:[user.child_id]).map(Number);
  const myKids = kids.filter(c=>myIds.includes(Number(c.id)));
  const [selChild,setSelChild] = useState(null);
  const child = myKids.find(c=>c.id===selChild) || myKids[0];
  const [tab,setTab] = useState("deltion");
  const [msg,setMsg] = useState(""), [sent,setSent] = useState([]);
  const [editMsg,setEditMsg] = useState(null);
  // Η συνομιλία του γονέα: τα δικά του μηνύματα και οι απαντήσεις του προσωπικού (αποθηκεύονται στη βάση)
  const [ptm,setPtm] = useState(PT_MESSAGES.list);
  useEffect(()=>PT_MESSAGES.subscribe(()=>setPtm([...PT_MESSAGES.list])),[]);
  const conv = ptm.filter(m=>child && Number(m.child_id)===Number(child.id)).slice().reverse();
  if(!child) return (
    <div className="page-in">
      <div className="card" style={{maxWidth:480,margin:"60px auto",textAlign:"center",padding:32}}>
        <div style={{fontSize:40,marginBottom:12}}>👶</div>
        <div style={{fontFamily:"Playfair Display,serif",fontSize:18,fontWeight:600,marginBottom:8}}>Δεν έχει βρεθεί το παιδί σας</div>
        <p style={{fontSize:13,color:"var(--text3)",lineHeight:1.6}}>Ο λογαριασμός σας δεν είναι ακόμα συνδεδεμένος με κάποιο παιδί στο Μητρώο. Επικοινωνήστε με τη Γραμματεία για διόρθωση.</p>
      </div>
    </div>
  );
  const rep=(child.daily_reports||[]).find(r=>r.date===TODAY);
  const t=TMIMATA.find(t=>t.id===child.tmima);
  const sendMsg=()=>{
    if(!msg.trim())return;
    const t2=TMIMATA.find(x=>x.id===child.tmima);
    const entry={
      from_role:"parent", from_name:user.name, child_id:child.id, child_name:child.name,
      to_teacher:t2?.teacher||"", tmima:child.tmima,
      text:msg, date:TODAY, time:new Date().toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"}), read:false,
    };
    PT_MESSAGES.add(entry);     // goes to teacher + admin automatically
    playNotifSound();
    setSent([...sent,{text:msg,date:TODAY,time:entry.time}]);
    setMsg("");
  };

  return (
    <div className="page-in">
      <div style={{maxWidth:680,margin:"0 auto"}}>
        <div className="parent-hero">
          <div style={{display:"flex",alignItems:"center",gap:14}}>
            <div style={{width:56,height:56,borderRadius:16,background:"rgba(255,255,255,.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,fontWeight:700}}>{child.name.charAt(0)}</div>
            <div>
              <div style={{fontSize:11,opacity:.7,marginBottom:3,letterSpacing:".05em",textTransform:"uppercase"}}>Το παιδί μου</div>
              <div style={{fontFamily:"Playfair Display,serif",fontSize:24,fontWeight:700}}>{child.name}</div>
              <div style={{fontSize:12,opacity:.75,marginTop:3}}>🏡 {t?.name}{t?.teacher?` · ${t.teacher}`:""}</div>
            </div>
          </div>
          {myKids.length>1&&(
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}>
              {myKids.map(k=>(
                <button key={k.id} onClick={()=>setSelChild(k.id)} style={{border:"1.5px solid rgba(255,255,255,.55)",background:k.id===child.id?"#fff":"transparent",color:k.id===child.id?"var(--green)":"#fff",borderRadius:999,padding:"6px 14px",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>{k.name.split(" ")[0]}</button>
              ))}
            </div>
          )}
        </div>

        <div className="parent-tabs" style={{flexWrap:"wrap"}}>
          {["deltion","anakoinoseis","programma","menu","gallery","paroxes","epikoinonia"].map(tb=>(
            <button key={tb} className={`parent-tab ${tab===tb?"active":""}`} onClick={()=>setTab(tb)}>
              {tb==="deltion"?"📋 Δελτίο":tb==="anakoinoseis"?"📢 Ανακοινώσεις":tb==="programma"?"🗓️ Πρόγραμμα":tb==="menu"?"🍽️ Μενού":tb==="gallery"?"📸 Gallery":tb==="paroxes"?"⭐ Παροχές":"✉️ Επικοινωνία"}
            </button>
          ))}
        </div>

        {tab==="deltion"&&(rep?(
          <div className="card">
            <div style={{fontFamily:"Playfair Display,serif",fontWeight:600,fontSize:16,color:"var(--green)",marginBottom:16}}>📅 Δελτίο {new Date().toLocaleDateString("el-GR",{day:"numeric",month:"long"})}</div>
            <ReportView rep={rep}/>
            {(rep.media||[]).length>0&&(
              <div>
                {/* ΝΟΜΙΚΗ ΣΗΜΕΙΩΣΗ */}
                <div style={{background:"#FFF8E7",border:"1.5px solid #F5B800",borderRadius:12,padding:"12px 14px",margin:"14px 0 12px",display:"flex",gap:10,alignItems:"flex-start"}}>
                  <span style={{fontSize:20,flexShrink:0}}>⚖️</span>
                  <div>
                    <div style={{fontWeight:700,fontSize:12,color:"#92400E",marginBottom:4}}>
                      ΙΔΙΩΤΙΚΗ ΠΡΟΒΟΛΗ ΜΟΝΟ — GDPR / Ν. 4624/2019
                    </div>
                    <div style={{fontSize:11,color:"#78350F",lineHeight:1.7}}>
                      Μπορείτε να αποθηκεύσετε τις φωτογραφίες και τα βίντεο στο κινητό σας <strong>αποκλειστικά για ιδιωτική χρήση</strong>.
                      Απαγορεύεται ρητά κάθε μορφή κοινοποίησης, δημοσίευσης ή ανάρτησης σε μέσα κοινωνικής δικτύωσης
                      ή οποιοδήποτε άλλο μέσο χωρίς έγγραφη άδεια της Ονειροχώρας, καθώς εικονίζονται και άλλα παιδιά.
                      Η παραβίαση αποτελεί παράβαση της νομοθεσίας περί προστασίας προσωπικών δεδομένων.
                    </div>
                  </div>
                </div>
                <ReportMedia media={rep.media} label="📥 Πατήστε για αποθήκευση" allowDownload/>
                <div style={{fontSize:10,color:"var(--text3)",marginTop:8,textAlign:"center",fontStyle:"italic"}}>
                  Βάσει GDPR · Ν. 4624/2019 · Προστασία Προσωπικών Δεδομένων Ανηλίκων
                </div>
              </div>
            )}
          </div>
        ):(
          <div style={{textAlign:"center",padding:"44px 20px",background:"var(--white)",borderRadius:"var(--radius)",border:"1.5px dashed var(--beige3)"}}>
            <div style={{fontSize:44,marginBottom:12}}>⏳</div>
            <div style={{fontFamily:"Playfair Display,serif",fontSize:17,fontWeight:600,marginBottom:6}}>Το δελτίο δεν έχει ετοιμαστεί ακόμα</div>
            <div style={{fontSize:13,color:"var(--text3)"}}>Η δασκάλα θα το συμπληρώσει στη διάρκεια της ημέρας</div>
          </div>
        ))}

        {tab==="anakoinoseis" && <Anakoinoseis user={user}/>}
        {tab==="programma" && <Programma user={user} child={child}/>}
        {tab==="menu" && <Menou user={user}/>}

        {tab==="gallery"&&(
          <div>
            <div style={{background:"#FFF8E7",border:"1.5px solid #F5B800",borderRadius:12,padding:"13px 15px",marginBottom:14,display:"flex",gap:10,alignItems:"flex-start"}}>
              <span style={{fontSize:20,flexShrink:0}}>⚖️</span>
              <div>
                <div style={{fontWeight:700,fontSize:12,color:"#92400E",marginBottom:4}}>
                  ΙΔΙΩΤΙΚΗ ΠΡΟΒΟΛΗ ΜΟΝΟ — GDPR / Ν. 4624/2019
                </div>
                <div style={{fontSize:11,color:"#78350F",lineHeight:1.7}}>
                  Οι φωτογραφίες αυτές προορίζονται <strong>αποκλειστικά για ιδιωτική χρήση</strong> του δικαιούχου γονέα.
                  Απαγορεύεται ρητά κάθε μορφή αναπαραγωγής, κοινοποίησης, δημοσίευσης ή ανάρτησης σε μέσα κοινωνικής δικτύωσης
                  ή οποιοδήποτε άλλο μέσο, χωρίς έγγραφη άδεια της Ονειροχώρας.
                  Η παραβίαση αποτελεί παράβαση της νομοθεσίας περί προστασίας προσωπικών δεδομένων ανηλίκων.
                </div>
              </div>
            </div>
            <Gallery user={user} kids={myKids} child={child}/>
            <div style={{fontSize:10,color:"var(--text3)",marginTop:10,textAlign:"center",fontStyle:"italic"}}>
              Βάσει GDPR · Ν. 4624/2019 · Προστασία Προσωπικών Δεδομένων Ανηλίκων
            </div>
          </div>
        )}

        {tab==="paroxes"&&(
          <div>
            {/* INTRO */}
            <div style={{background:"linear-gradient(135deg,var(--green),var(--green2))",borderRadius:16,padding:"20px 22px",marginBottom:20,color:"#fff"}}>
              <div style={{fontFamily:"Playfair Display,serif",fontSize:18,fontWeight:700,marginBottom:6}}>Οι Παροχές μας</div>
              <div style={{fontSize:13,opacity:.85,lineHeight:1.6}}>Η Ονειροχώρα προσφέρει ένα πλούσιο πρόγραμμα δραστηριοτήτων και εξειδικευμένων παροχών που στηρίζουν την ολόπλευρη ανάπτυξη του παιδιού σας.</div>
            </div>

            {/* GRID ΚΑΡΤΕΣ */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>

              {/* MESSY PLAY */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#c8e6c9,#a5d6a7)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🎨</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#2E7D32"}}>Messy Play</div>
                  <div style={{fontSize:11,color:"#388E3C",marginTop:3}}>Αισθητηριακή εξερεύνηση</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    Εκπαιδευτικό παιχνίδι που βοηθά τα παιδιά να αναπτύξουν σημαντικές δεξιότητες μέσα από τη διαδραστική και αισθητηριακή εξερεύνηση.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Οφέλη</div>
                  {["Σωματική ανάπτυξη","Γλωσσική επικοινωνία","Συναισθηματική ευημερία","Δημιουργικότητα & ανεξαρτησία","Μνήμη & προσοχή"].map((b,i)=>(
                    <div key={i} style={{fontSize:12,color:"var(--text2)",display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
                      <span style={{color:"var(--green)",fontWeight:700,flexShrink:0}}>✓</span>{b}
                    </div>
                  ))}
                </div>
              </div>

              {/* MINI TENNIS */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#FFE0B2,#FFCC80)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🎾</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#E65100"}}>Mini Tennis</div>
                  <div style={{fontSize:11,color:"#F57C00",marginTop:3}}>Γιαμούκογλου Νικολέτα · Προπονήτρια Τέννις</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    Το τέννις βοηθά στην προσωπικότητα του παιδιού καθώς μεγαλώνει, αναπτύσσοντας αυτοέλεγχο, αυτοσυγκέντρωση και αυτοεκτίμηση.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Οφέλη</div>
                  {["Αντοχή οστών","Συντονισμός όρασης-χεριών","Ευκαμψία & ευκινησία","Ισορροπία","Αερόβια άσκηση"].map((b,i)=>(
                    <div key={i} style={{fontSize:12,color:"var(--text2)",display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
                      <span style={{color:"var(--green)",fontWeight:700,flexShrink:0}}>✓</span>{b}
                    </div>
                  ))}
                </div>
              </div>

              {/* ΑΙΣΘΗΤΗΡΙΑΚΟ ΠΑΙΧΝΙΔΙ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#F8BBD0,#F48FB1)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🌈</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#880E4F"}}>Αισθητηριακό Παιχνίδι</div>
                  <div style={{fontSize:11,color:"#AD1457",marginTop:3}}>Εξερεύνηση των 5 αισθήσεων</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    Αισθητηριακά ονομάζονται τα παιχνίδια που έχουν σχέση με τις πέντε αισθήσεις — όραση, αφή, ακοή, γεύση, όσφρηση.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Συμβάλλει</div>
                  {["Γλωσσική ανάπτυξη","Ανάπτυξη λεπτής κινητικότητας","Ανάπτυξη εγκεφάλου","Επεξεργασία ερεθισμάτων"].map((b,i)=>(
                    <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                      <div style={{width:22,height:22,borderRadius:"50%",background:"#F8BBD0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#880E4F",flexShrink:0}}>{i+1}</div>
                      <span style={{fontSize:12,color:"var(--text2)"}}>{b}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* ΒΡΕΦΙΚΟ ΜΑΣΑΖ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#FCE4EC,#F8BBD0)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>👶</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#880E4F"}}>Βρεφικό Μασάζ</div>
                  <div style={{fontSize:11,color:"#AD1457",marginTop:3}}>Αλληλεπίδραση · Διέγερση · Χαλάρωση</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    Τα οφέλη του βρεφικού μασάζ αφορούν την αλληλεπίδραση, τη διέγερση, την ανακούφιση και τη χαλάρωση.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Περιλαμβάνει</div>
                  {["Αύξηση χαλάρωσης","Βελτίωση ύπνου","Ανακούφιση από τον πόνο","Προώθηση εγκεφαλικής ανάπτυξης","Ανάπτυξη κινητικότητας"].map((b,i)=>(
                    <div key={i} style={{fontSize:12,color:"var(--text2)",display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
                      <span style={{color:"#E91E8C",fontWeight:700,flexShrink:0}}>♡</span>{b}
                    </div>
                  ))}
                </div>
              </div>

              {/* ΔΙΑΤΡΟΦΙΚΟ ΕΡΓΑΣΤΗΡΙΟ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#B3E5FC,#81D4FA)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🥗</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#01579B"}}>Διατροφικό Εργαστήριο</div>
                  <div style={{fontSize:11,color:"#0277BD",marginTop:3}}>Μπαϊρακτάρη Μαρκέλλα · Διαιτολόγος-Διατροφολόγος</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    «Τρώω, παίζω, μαθαίνω!» Μαθαίνουμε τα μυστικά της ισορροπημένης διατροφής και τις σωστές διατροφικές συνήθειες με διαδραστικό τρόπο, μέσα από το παιχνίδι!
                  </div>
                  <div style={{fontSize:12,color:"#01579B",fontStyle:"italic",borderLeft:"3px solid #81D4FA",paddingLeft:10,lineHeight:1.6}}>
                    «Όσο πιο νωρίς ένα παιδί αποκτήσει σωστές διατροφικές συνήθειες, τόσο πιο γερές βάσεις θέτει για μια υγιή ενήλικη ζωή.»
                  </div>
                </div>
              </div>

              {/* ΘΕΑΤΡΙΚΟ ΠΑΙΧΝΙΔΙ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#D7CCC8,#BCAAA4)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🎭</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#3E2723"}}>Θεατρικό Παιχνίδι</div>
                  <div style={{fontSize:11,color:"#4E342E",marginTop:3}}>Λιάπη Πελαγία · Καθηγήτρια χορού & θεάτρου</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    «Είμαι ό,τι... ΦΑΝΤAΣΤΩ!!!» — 5 λόγοι που καθιστούν το θεατρικό παιχνίδι ιδανική δραστηριότητα για τα παιδιά.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>5 Λόγοι</div>
                  {["Άμεση χαρά & εκτόνωση","Πραγματοποίηση ονείρων","Μοιρασιά ιδεών σε ομάδα","Σεβασμός & διεκδίκηση θέσης","Ενίσχυση αυτοέκφρασης"].map((b,i)=>(
                    <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
                      <div style={{width:20,height:20,borderRadius:"50%",background:"#D7CCC8",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:"#3E2723",flexShrink:0}}>{i+1}</div>
                      <span style={{fontSize:12,color:"var(--text2)"}}>{b}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* ΜΟΥΣΙΚΟΚΙΝΗΤΙΚΗ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#FFF9C4,#FFF176)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🎵</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#F57F17"}}>Μουσικοκινητική Αγωγή</div>
                  <div style={{fontSize:11,color:"#FF8F00",marginTop:3}}>Λιάπη Πελαγία · Χορογράφος</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    Ο χορός επιτρέπει τη σωματική, πνευματική & κοινωνικογνωστική ωρίμανση. Τα παιδιά χαλαρώνουν, εκτονώνονται και μαθαίνουν να αυτοπειθαρχούνται.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Αποτελέσματα</div>
                  {["Σωματική ωρίμανση","Πνευματική ανάπτυξη","Κοινωνικογνωστική ωρίμανση","Αυτοπειθαρχία","Συντονισμός κινήσεων & ήχων"].map((b,i)=>(
                    <div key={i} style={{fontSize:12,color:"var(--text2)",display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
                      <span style={{color:"#F57F17",fontWeight:700,flexShrink:0}}>♪</span>{b}
                    </div>
                  ))}
                </div>
              </div>

              {/* ΜΠΑΛΕΤΟ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)"}}>
                <div style={{background:"linear-gradient(135deg,#F8BBD0,#FCE4EC)",padding:"18px 18px 14px",textAlign:"center"}}>
                  <div style={{fontSize:40,marginBottom:6}}>🩰</div>
                  <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700,color:"#880E4F"}}>Μπαλέτο</div>
                  <div style={{fontSize:11,color:"#AD1457",marginTop:3}}>Λιάπη Πελαγία · Καθηγήτρια χορού</div>
                </div>
                <div style={{padding:"14px 16px"}}>
                  <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.7,marginBottom:10}}>
                    Το μπαλέτο αναπτύσσει τη συγκέντρωση, την πειθαρχία και την αυτοπεποίθηση μέσα από την ομορφιά της κίνησης.
                  </div>
                  <div style={{fontSize:11,fontWeight:700,color:"var(--green)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:6}}>Οφέλη</div>
                  {["Αύξηση συγκέντρωσης","Μυϊκή ενδυνάμωση","Βελτίωση στάσης σώματος","Τόνωση αυτοπεποίθησης","Ομαδικότητα & συνεργασία"].map((b,i)=>(
                    <div key={i} style={{fontSize:12,color:"var(--text2)",display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
                      <span style={{color:"#E91E63",fontWeight:700,flexShrink:0}}>✦</span>{b}
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* ΕΙΔΙΚΟΙ — full width */}
            <div style={{marginTop:16,fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:600,color:"var(--green)",marginBottom:14}}>👩‍⚕️ Εξειδικευμένοι Επιστήμονες</div>

            <div style={{display:"flex",flexDirection:"column",gap:14}}>

              {/* ΠΑΙΔΙΑΤΡΟΣ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)",display:"flex"}}>
                <div style={{width:6,background:"#1565C0",flexShrink:0,borderRadius:"16px 0 0 16px"}}/>
                <div style={{padding:"18px 20px",flex:1}}>
                  <div style={{display:"flex",alignItems:"flex-start",gap:14}}>
                    <div style={{width:52,height:52,borderRadius:14,background:"linear-gradient(135deg,#BBDEFB,#90CAF9)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,flexShrink:0}}>🩺</div>
                    <div style={{flex:1}}>
                      <div style={{fontFamily:"Playfair Display,serif",fontSize:15,fontWeight:700,color:"#0D47A1",marginBottom:2}}>Παιδίατρος</div>
                      <div style={{fontSize:12,color:"#1565C0",fontWeight:600,marginBottom:10}}>Dr. Βικελούδα Αικατερίνη</div>
                      <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.75,background:"#EFF6FF",borderRadius:10,padding:"12px 14px"}}>
                        «Εξετάζω κάθε μήνα όλα τα παιδάκια & ενημερώνω τις καρτέλες υγείας τους. Μετά την επίσκεψή μου στην τσάντα του παιδιού θα υπάρχει το φύλλο επίσκεψης και τυχόν παρατηρήσεις αν προκύψουν.»
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ΨΥΧΟΛΟΓΟΣ */}
              <div style={{background:"var(--white)",borderRadius:16,overflow:"hidden",boxShadow:"var(--shadow)",border:"1px solid var(--beige3)",display:"flex"}}>
                <div style={{width:6,background:"#2E7D32",flexShrink:0,borderRadius:"16px 0 0 16px"}}/>
                <div style={{padding:"18px 20px",flex:1}}>
                  <div style={{display:"flex",alignItems:"flex-start",gap:14}}>
                    <div style={{width:52,height:52,borderRadius:14,background:"linear-gradient(135deg,#C8E6C9,#A5D6A7)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,flexShrink:0}}>🧠</div>
                    <div style={{flex:1}}>
                      <div style={{fontFamily:"Playfair Display,serif",fontSize:15,fontWeight:700,color:"#1B5E20",marginBottom:2}}>Ψυχολόγος - Ψυχοθεραπεύτρια</div>
                      <div style={{fontSize:12,color:"#2E7D32",fontWeight:600,marginBottom:10}}>Κοκκάρα Πολυτίμη Γεωργία</div>
                      <div style={{fontSize:13,color:"var(--text2)",lineHeight:1.75,background:"#F1F8E9",borderRadius:10,padding:"12px 14px"}}>
                        «Επισκέπτομαι κάθε μήνα τη δομή, ενσωματώνομαι στο καθημερινό πρόγραμμα των παιδιών, παρατηρώ & συζητώ με τις παιδαγωγούς και ενημερώνω το φύλλο αξιολόγησης του κάθε παιδιού.»
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {tab==="epikoinonia"&&(
          <div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontFamily:"Playfair Display,serif",fontWeight:600,fontSize:14,marginBottom:12}}>Τα μηνύματά μου</div>
              {conv.length===0?<div style={{textAlign:"center",color:"var(--text3)",fontSize:13,padding:"20px 0"}}>Δεν υπάρχουν μηνύματα ακόμα</div>:
                conv.map((m,i)=>{
                  const mine=m.from_role==="parent";
                  const canEdit = mine && typeof m.id==="number" && m.from_user && m.from_user===user.id;
                  return (
                    <div key={m.id||i} style={{background:mine?"var(--green3)":"var(--beige2)",borderRadius:12,padding:"10px 13px",marginBottom:8,marginLeft:mine?24:0,marginRight:mine?0:24}}>
                      <div style={{fontSize:11,fontWeight:700,color:mine?"var(--green)":"var(--text2)",marginBottom:3}}>{mine?"Εσείς":m.from_name}</div>
                      <div style={{fontWeight:500,fontSize:13,whiteSpace:"pre-wrap"}}>{m.text}</div>
                      <div style={{display:"flex",alignItems:"center",gap:8,fontSize:11,color:"var(--text3)",marginTop:3}}>
                        <span>{m.date} {m.time}{m.edited_at?" · επεξεργάστηκε":""}</span>
                        {canEdit && <button className="msg-edit-link" onClick={()=>setEditMsg(m)}>✏️ Διόρθωση</button>}
                      </div>
                    </div>
                  );
                })
              }
            </div>
            <div style={{background:"var(--beige2)",borderRadius:12,padding:16}}>
              <div style={{fontWeight:600,fontSize:13,marginBottom:10}}>✍️ Νέο μήνυμα</div>
              <EmojiTextarea rows={3} placeholder="Γράψτε μήνυμα προς τη δασκάλα ή γραμματεία..." value={msg} onChange={setMsg}/>
              <button className="btn btn-primary" style={{marginTop:10}} onClick={sendMsg}>📤 Αποστολή</button>
            </div>
            {editMsg && <EditMessageModal initial={editMsg.text} onSave={t=>PT_MESSAGES.edit([editMsg.id], t)} onClose={()=>setEditMsg(null)}/>}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ΔΡΟΜΟΛΟΓΙΑ ──────────────────────────────────────────────────────────────
function Dromologia() {
  const [routes,setRoutes] = useState(ROUTES);
  const [showAdd,setShowAdd] = useState(false);
  const [nr,setNr] = useState({name:"",driver:"",plate:"",kids:0,time:"",status:"active"});
  const [notifText,setNotifText] = useState("");

  const addRoute = () => {
    if(!nr.name.trim()||!nr.driver.trim()) { alert("Συμπληρώστε τουλάχιστον όνομα και οδηγό."); return; }
    setRoutes([...routes,{...nr,id:Date.now(),kids:Number(nr.kids)||0}]);
    setShowAdd(false); setNr({name:"",driver:"",plate:"",kids:0,time:"",status:"active"});
  };

  const deleteRoute = (id) => setRoutes(routes.filter(r=>r.id!==id));

  const sendNotif = () => {
    if(!notifText.trim()) { alert("Γράψτε το κείμενο της ειδοποίησης πρώτα."); return; }
    alert(`🔔 Η ειδοποίηση εστάλη σε όλους τους γονείς!\n\n"${notifText}"`);
    setNotifText("");
  };

  return (
    <div className="page-in">
      <div className="g3" style={{marginBottom:20}}>
        <StatCard icon="🚌" bg="#EBF0EC" value={routes.length} label="Συνολικά δρομολόγια"/>
        <StatCard icon="👶" bg="#ECFDF5" value={routes.reduce((s,r)=>s+r.kids,0)} label="Παιδιά σε σχολικό"/>
        <StatCard icon="⏳" bg="#FFFBEB" value={routes.filter(r=>r.status==="delayed").length} label="Καθυστερήσεις"/>
      </div>
      <div className="card" style={{marginBottom:16}}>
        <div className="card-title"><Ico n="bus" s={16}/>Ενεργά δρομολόγια</div>
        {routes.length===0 && (
          <div style={{textAlign:"center",padding:"28px 16px",color:"var(--text3)"}}>
            <div style={{fontSize:30,marginBottom:8}}>🚌</div>
            <div>Δεν υπάρχουν καταχωρημένα δρομολόγια ακόμα.</div>
          </div>
        )}
        {routes.map(r=>(
          <div key={r.id} className="route-item">
            <div className="route-ico" style={{background:r.status==="active"?"#ECFDF5":"#FFFBEB"}}>{r.status==="active"?"🚌":"⏳"}</div>
            <div style={{flex:1}}>
              <div style={{fontWeight:600,fontSize:14}}>{r.name}</div>
              <div style={{fontSize:12,color:"var(--text3)",marginTop:2}}>Οδηγός: {r.driver} · {r.plate} · {r.kids} παιδιά</div>
            </div>
            <div style={{textAlign:"right"}}>
              <div style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:18}}>{r.time}</div>
              <span className={`badge ${r.status==="active"?"b-green":"b-amber"}`} style={{fontSize:10}}>{r.status==="active"?"● Σε κίνηση":"⏳ Καθ/ση"}</span>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={()=>window.open("https://www.google.com/maps")}>🗺️</button>
            <button className="btn btn-ghost btn-sm" onClick={()=>deleteRoute(r.id)}>🗑️</button>
          </div>
        ))}
        <button className="btn btn-primary btn-sm" style={{marginTop:12}} onClick={()=>setShowAdd(true)}>+ Νέο δρομολόγιο</button>
      </div>
      <div className="card">
        <div className="card-title"><Ico n="megaphone" s={16}/>Ειδοποίηση αλλαγής δρομολογίου</div>
        <textarea className="finput" rows={3} placeholder="π.χ. Αύριο το δρομολόγιο Β καθυστερεί 15 λεπτά..." style={{marginBottom:10}} value={notifText} onChange={e=>setNotifText(e.target.value)}/>
        <button className="btn btn-primary" onClick={sendNotif}>🚨 Αποστολή σε όλους τους γονείς</button>
      </div>

      {showAdd && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowAdd(false)}>
          <div className="modal">
            <div className="modal-title">+ Νέο δρομολόγιο<button className="modal-close" onClick={()=>setShowAdd(false)}>✕</button></div>
            <div className="fgroup"><label className="flabel">Όνομα δρομολογίου *</label><input className="finput" value={nr.name} onChange={e=>setNr({...nr,name:e.target.value})} placeholder="π.χ. Δρομολόγιο Δ — Δυτικά"/></div>
            <div className="f2">
              <div className="fgroup"><label className="flabel">Οδηγός *</label><input className="finput" value={nr.driver} onChange={e=>setNr({...nr,driver:e.target.value})}/></div>
              <div className="fgroup"><label className="flabel">Πινακίδα</label><input className="finput" value={nr.plate} onChange={e=>setNr({...nr,plate:e.target.value})} placeholder="π.χ. ΑΒΓ-1234"/></div>
            </div>
            <div className="f2">
              <div className="fgroup"><label className="flabel">Αριθμός παιδιών</label><input className="finput" type="number" min="0" value={nr.kids} onChange={e=>setNr({...nr,kids:e.target.value})}/></div>
              <div className="fgroup"><label className="flabel">Ώρα</label><input className="finput" type="time" value={nr.time} onChange={e=>setNr({...nr,time:e.target.value})}/></div>
            </div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={addRoute}>💾 Αποθήκευση</button>
              <button className="btn btn-ghost" onClick={()=>setShowAdd(false)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΟΙΚΟΝΟΜΙΚΑ ──────────────────────────────────────────────────────────────
function downloadCSV(name, rows){
  const esc = v => `"${String(v??"").replace(/"/g,'""')}"`;
  const csv = "\uFEFF" + rows.map(r=>r.map(esc).join(";")).join("\r\n");   // ; ώστε το ελληνικό Excel να σπάει σωστά τις στήλες
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function AmountEdit({ value, onSave, editable }) {
  const [ed,setEd] = useState(false); const [v,setV] = useState("");
  const base = {fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:15};
  if(!editable) return <div style={base}>{Number(value)||0}€</div>;
  if(!ed) return <div style={{...base,cursor:"pointer"}} title="Κλικ για αλλαγή ποσού" onClick={()=>{setV(String(value??0));setEd(true);}}>{Number(value)||0}€ <span style={{fontSize:11,opacity:.45}}>✏️</span></div>;
  const commit = () => { const n = Number(String(v).replace(",",".")); if(Number.isFinite(n) && n>=0 && n!==Number(value)) onSave(n); setEd(false); };
  return <input autoFocus type="number" min="0" step="1" className="finput" style={{width:90,padding:"4px 8px"}} value={v} onChange={e=>setV(e.target.value)} onBlur={commit} onKeyDown={e=>{ if(e.key==="Enter") commit(); if(e.key==="Escape") setEd(false); }}/>;
}
const EXODA_CATEGORIES = [
  "ΑΠΔ","ΚΕΑΟ","ΦΜΥ","ΤΕΚΑ","ΕΝΦΙΑ","ΕΦΚΑ","ΕΦΟΡΙΑ","ΑΣΦΑΛΕΙΕΣ","ΑΣΦΑΛΕΙΑ ΣΧΟΛΙΚΟΥ",
  "ΛΟΓΙΣΤΗΣ","ΡΕΥΜΑ","ΝΕΡΟ","ΑΕΡΙΟ","ΤΡΟΦΙΜΑ","ΚΑΘΑΡΙΣΤΙΚΑ","ΕΝΟΙΚΙΟ",
  "AYVENS","ΚΑΥΣΙΜΑ","ΤΗΛΕΦΩΝΙΑ","ΚΟΜΒΟΣ","ΝΟΜΙΚΟΣ","ΔΙΑΦΟΡΑ"
];

const SAMPLE_EXODA = [];

function Oikonomika({user, kids, setKids}) {
  const [oikTab, setOikTab] = useState("didaktra");
  const [fs,setFs] = useState("all"), [ft,setFt] = useState("all");
  const [exoda, setExoda] = useState(SAMPLE_EXODA);
  const [selMonth, setSelMonth] = useState("2026-09");
  const [showAddExodo, setShowAddExodo] = useState(false);
  const [newEx, setNewEx] = useState({aitia:"ΑΠΔ", poso:"", date:"", notes:""});

  const filt = kids.filter(c=>(fs==="all"||c.didaktra===fs)&&(ft==="all"||c.tmima===ft));
  const paid = kids.filter(c=>c.didaktra==="paid").reduce((s,c)=>s+(Number(c.amount)||0),0);
  const pend = kids.filter(c=>c.didaktra==="pending").reduce((s,c)=>s+(Number(c.amount)||0),0);
  const isAdmin = user.role==="admin";

  const monthExoda = exoda.filter(e=>e.month===selMonth);
  const totalExoda = monthExoda.reduce((s,e)=>s+Number(e.poso),0);

  const [exEditId,setExEditId] = useState(null);
  const [exErr,setExErr] = useState("");
  useEffect(()=>{
    if(DEMO || !sb || user.role!=="admin") return;
    let alive = true;
    sb.from("expenses").select("*").order("date",{ascending:true}).then(({data,error})=>{
      if(!alive) return;
      if(error){ setExErr(error.message||"σφάλμα"); return; }
      setExoda(data.map(r=>({ id:r.id, month:r.month, aitia:r.aitia, poso:Number(r.poso), date:r.date||"", notes:r.notes||"" })));
    });
    return ()=>{ alive=false; };
  },[]);
  const openExodo = (e) => {
    if(e){ setExEditId(e.id); setNewEx({ aitia:e.aitia, poso:String(e.poso), date:e.date||"", notes:e.notes||"" }); }
    else { setExEditId(null); setNewEx({aitia:"ΑΠΔ",poso:"",date:"",notes:""}); }
    setShowAddExodo(true);
  };
  const saveExodo = async () => {
    if(!newEx.poso||!newEx.date) return;
    const row = { aitia:newEx.aitia, poso:Number(newEx.poso), date:newEx.date, notes:newEx.notes||"" };
    const useDb = !DEMO && sb && !exErr;
    try {
      if(exEditId){
        if(useDb){ const { error } = await sb.from("expenses").update(row).eq("id",exEditId); if(error) throw error; }
        setExoda(prev=>prev.map(e=>e.id===exEditId?{...e,...row}:e));
      } else if(useDb){
        const { data, error } = await sb.from("expenses").insert({ month:selMonth, ...row }).select().single();
        if(error) throw error;
        setExoda(prev=>[...prev,{ id:data.id, month:data.month, ...row }]);
      } else setExoda(prev=>[...prev,{ id:Date.now(), month:selMonth, ...row }]);
    } catch(e){ alert("⚠️ Το έξοδο δεν αποθηκεύτηκε: "+e.message); return; }
    setShowAddExodo(false); setExEditId(null); setNewEx({aitia:"ΑΠΔ",poso:"",date:"",notes:""});
  };
  const delExodo = async (e) => {
    if(!window.confirm("Διαγραφή αυτού του εξόδου;")) return;
    if(!DEMO && sb && !exErr){ const { error } = await sb.from("expenses").delete().eq("id",e.id); if(error){ alert("⚠️ "+error.message); return; } }
    setExoda(prev=>prev.filter(x=>x.id!==e.id));
  };

  // Group expenses by category for summary
  const catSummary = EXODA_CATEGORIES.map(cat=>({
    cat, total: monthExoda.filter(e=>e.aitia===cat).reduce((s,e)=>s+Number(e.poso),0)
  })).filter(c=>c.total>0);

  const MONTHS = [
    {val:"2026-09",label:"Σεπτέμβριος 2025-26"},
    {val:"2026-10",label:"Οκτώβριος 2025-26"},
    {val:"2026-11",label:"Νοέμβριος 2025-26"},
    {val:"2026-12",label:"Δεκέμβριος 2025-26"},
    {val:"2027-01",label:"Ιανουάριος 2025-26"},
    {val:"2027-02",label:"Φεβρουάριος 2025-26"},
    {val:"2027-03",label:"Μάρτιος 2025-26"},
    {val:"2027-04",label:"Απρίλιος 2025-26"},
    {val:"2027-05",label:"Μάιος 2025-26"},
    {val:"2027-06",label:"Ιούνιος 2025-26"},
  ];

  return (
    <div className="page-in">
      {/* TABS */}
      <div className="tabs" style={{marginBottom:20}}>
        <button className={`tab ${oikTab==="didaktra"?"active":""}`} onClick={()=>setOikTab("didaktra")}>💰 Δίδακτρα</button>
        {user.role==="admin" && <button className={`tab ${oikTab==="exoda"?"active":""}`} onClick={()=>setOikTab("exoda")}>📊 Έξοδα</button>}
        {user.role==="admin" && <button className={`tab ${oikTab==="synolo"?"active":""}`} onClick={()=>setOikTab("synolo")}>📈 Σύνολα</button>}
      </div>

      {/* ── ΔIΔΑΚΤΡΑ ── */}
      {oikTab==="didaktra"&&(
        <>
          {!isAdmin&&(
            <div style={{background:"var(--beige)",borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:"var(--text3)"}}>
              ℹ️ Προβολή μόνο: τα ποσά και η κατάσταση πληρωμής αλλάζουν αποκλειστικά από τη Διοίκηση.
            </div>
          )}
          <div className="g3" style={{marginBottom:20}}>
            <StatCard icon="€" bg="#ECFDF5" value={`${paid}€`} label="Εισπραχθέντα μήνα" trend="↑" up/>
            <StatCard icon="⏳" bg="#FFFBEB" value={`${pend}€`} label="Εκκρεμείς" trend={`${kids.filter(c=>c.didaktra==="pending").length} παιδιά`} up={false}/>
            <StatCard icon="%" bg="#EBF0EC" value={(paid+pend)?`${Math.round(paid/(paid+pend)*100)}%`:"—"} label="Ποσοστό είσπραξης" trend="↑" up/>
          </div>
          <div className="search-row">
            <select className="select" value={fs} onChange={e=>setFs(e.target.value)}>
              <option value="all">Όλες</option><option value="paid">Πληρωμένα</option><option value="pending">Εκκρεμεί</option>
            </select>
            <select className="select" value={ft} onChange={e=>setFt(e.target.value)}>
              <option value="all">Όλα τα τμήματα</option>
              {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button className="btn btn-ghost" style={{marginLeft:"auto"}} onClick={()=>downloadCSV(`didaktra-${TODAY}.csv`,[["Παιδί","Τμήμα","Πατέρας","Μητέρα","Ποσό (€)","Κατάσταση"],...filt.map(c=>[c.name,tmName(c.tmima),c.pat_name||"",c.mit_name||"",Number(c.amount)||0,c.didaktra==="paid"?"Πληρωμένο":"Εκκρεμεί"])])}>📊 Εξαγωγή Excel</button>
          </div>
          <div className="card">
            <div style={{overflowX:"auto"}}>
            <div style={{minWidth:520}}>
            <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr",gap:8,padding:"6px 12px",marginBottom:4}}>
              {["Παιδί / Γονέας","Τμήμα","Ποσό","Κατάσταση",""].map(h=>(
                <div key={h} style={{fontSize:11,fontWeight:600,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".06em"}}>{h}</div>
              ))}
            </div>
            {filt.map((c,i)=>{
              const t=TMIMATA.find(t=>t.id===c.tmima);
              return (
                <div key={c.id} className="fin-row" style={{background:i%2===0?"var(--beige)":"var(--white)"}}>
                  <div><div style={{fontWeight:600,fontSize:13}}>{c.name}</div><div style={{fontSize:11,color:"var(--text3)"}}>{c.pat_name||c.goneas1}</div></div>
                  <div><span className="badge b-earth" style={{fontSize:10}}>{t?.name}</span></div>
                  <AmountEdit value={c.amount} editable={isAdmin} onSave={n=>setKids(prev=>prev.map(k=>k.id===c.id?{...k,amount:n}:k))}/>
                  <div><span className={`badge ${c.didaktra==="paid"?"b-green":"b-amber"}`}>{c.didaktra==="paid"?"✓ Πληρωμένο":"Εκκρεμεί"}</span></div>
                  <div style={{display:"flex",gap:5}}>
                    {isAdmin&&<button className="btn btn-ghost btn-xs" title={c.didaktra==="pending"?"Σήμανση ως πληρωμένο":"Επαναφορά σε εκκρεμές"} onClick={()=>setKids(prev=>prev.map(k=>k.id===c.id?{...k,didaktra:c.didaktra==="pending"?"paid":"pending"}:k))}>{c.didaktra==="pending"?"✓":"↩"}</button>}
                    <button className="btn btn-ghost btn-xs" title="Εκτύπωση απόδειξης" onClick={()=>window.print()}>🖨️</button>
                  </div>
                </div>
              );
            })}
            </div>
            </div>
          </div>
        </>
      )}

      {/* ── ΕΞΟΔΑ (admin only) ── */}
      {oikTab==="exoda"&&user.role==="admin"&&(
        <>
          {exErr&&(
            <div style={{background:"#FEF2F2",border:"1px solid #F3C9C9",borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:12,color:"#991B1B"}}>
              ⚠️ Τα έξοδα δεν αποθηκεύονται ακόμα μόνιμα: λείπει το SQL «Βήμα 9» από το Supabase. Μέχρι τότε χάνονται με την ανανέωση της σελίδας.
            </div>
          )}
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20,flexWrap:"wrap"}}>
            <select className="select" value={selMonth} onChange={e=>setSelMonth(e.target.value)}>
              {MONTHS.map(m=><option key={m.val} value={m.val}>{m.label}</option>)}
            </select>
            <div style={{marginLeft:"auto",display:"flex",gap:10}}>
              <button className="btn btn-ghost" onClick={()=>downloadCSV(`exoda-${selMonth}.csv`,[["Αιτιολογία","Ποσό (€)","Ημερομηνία","Σημείωση"],...monthExoda.map(e=>[e.aitia,Number(e.poso)||0,e.date||"",e.notes||""])])}>📊 Εξαγωγή Excel</button>
              <button className="btn btn-primary" onClick={()=>openExodo(null)}>+ Νέο έξοδο</button>
            </div>
          </div>

          {/* Summary bar */}
          <div style={{background:"linear-gradient(135deg,var(--green),var(--green2))",borderRadius:16,padding:"18px 24px",marginBottom:20,display:"flex",alignItems:"center",gap:20,color:"#fff",flexWrap:"wrap"}}>
            <div>
              <div style={{fontSize:11,opacity:.7,textTransform:"uppercase",letterSpacing:".08em",marginBottom:4}}>Σύνολο εξόδων {MONTHS.find(m=>m.val===selMonth)?.label}</div>
              <div style={{fontFamily:"Playfair Display,serif",fontSize:32,fontWeight:700}}>{totalExoda.toFixed(2)}€</div>
            </div>
            <div style={{marginLeft:"auto",display:"flex",gap:16,flexWrap:"wrap"}}>
              {catSummary.slice(0,4).map(c=>(
                <div key={c.cat} style={{textAlign:"center"}}>
                  <div style={{fontSize:11,opacity:.7,marginBottom:2}}>{c.cat}</div>
                  <div style={{fontWeight:700,fontSize:15}}>{c.total.toFixed(2)}€</div>
                </div>
              ))}
            </div>
          </div>

          {/* Expense table */}
          <div className="card">
            <div style={{overflowX:"auto"}}>
            <div style={{minWidth:560}}>
            <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1.2fr 2fr 80px",gap:8,padding:"6px 12px",marginBottom:4}}>
              {["Αιτιολογία","Ποσό","Ημ/νία","Σημείωση",""].map(h=>(
                <div key={h} style={{fontSize:11,fontWeight:600,color:"var(--text3)",textTransform:"uppercase",letterSpacing:".06em"}}>{h}</div>
              ))}
            </div>
            {monthExoda.length===0&&(
              <div style={{textAlign:"center",padding:"32px",color:"var(--text3)"}}>
                <div style={{fontSize:32,marginBottom:8}}>📊</div>
                <div style={{fontSize:13}}>Δεν υπάρχουν έξοδα για αυτόν τον μήνα</div>
              </div>
            )}
            {monthExoda.map((e,i)=>(
              <div key={e.id} style={{display:"grid",gridTemplateColumns:"2fr 1fr 1.2fr 2fr 80px",gap:8,alignItems:"center",padding:"10px 12px",borderBottom:"1px solid var(--beige3)",background:i%2===0?"var(--beige)":"var(--white)",borderRadius:6}}>
                <div style={{fontWeight:600,fontSize:13}}>{e.aitia}</div>
                <div style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:15,color:"var(--burg)"}}>{Number(e.poso).toFixed(2)}€</div>
                <div style={{fontSize:12,color:"var(--text2)"}}>{e.date?new Date(e.date).toLocaleDateString("el-GR"):"-"}</div>
                <div style={{fontSize:12,color:"var(--text3)",fontStyle:e.notes?"normal":"italic"}}>{e.notes||"-"}</div>
                <div style={{display:"flex",gap:4}}>
                  <button className="btn btn-ghost btn-xs" title="Επεξεργασία" onClick={()=>openExodo(e)}>✏️</button>
                  <button className="btn btn-ghost btn-xs" title="Διαγραφή" onClick={()=>delExodo(e)}>🗑️</button>
                </div>
              </div>
            ))}
            <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1.2fr 2fr 80px",gap:8,padding:"12px",background:"var(--green3)",borderRadius:"0 0 14px 14px",marginTop:4}}>
              <div style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:14,color:"var(--green)"}}>ΣΥΝΟΛΟ</div>
              <div style={{fontFamily:"Playfair Display,serif",fontWeight:900,fontSize:16,color:"var(--green)"}}>{totalExoda.toFixed(2)}€</div>
              <div/><div/><div/>
            </div>
            </div>
            </div>
          </div>

          {/* Category breakdown */}
          {catSummary.length>0&&(
            <div className="card" style={{marginTop:16}}>
              <div className="card-title"><Ico n="chart" s={16}/>Ανάλυση ανά κατηγορία</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:10}}>
                {catSummary.map(c=>(
                  <div key={c.cat} style={{padding:"12px 14px",background:"var(--beige)",borderRadius:12,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontWeight:600,fontSize:13}}>{c.cat}</span>
                    <span style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:15,color:"var(--burg)"}}>{c.total.toFixed(2)}€</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ADD EXODO MODAL */}
          {showAddExodo&&(
            <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setShowAddExodo(false)}>
              <div className="modal">
                <div className="modal-title">{exEditId?"Επεξεργασία εξόδου":"Νέο έξοδο"} — {MONTHS.find(m=>m.val===selMonth)?.label}<button className="modal-close" onClick={()=>setShowAddExodo(false)}>✕</button></div>
                <div className="fgroup">
                  <label className="flabel">Κατηγορία / Αιτιολογία *</label>
                  <select className="finput" value={newEx.aitia} onChange={e=>setNewEx({...newEx,aitia:e.target.value})}>
                    {EXODA_CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="f2">
                  <div className="fgroup">
                    <label className="flabel">Ποσό (€) *</label>
                    <input className="finput" type="number" step="0.01" min="0" value={newEx.poso} onChange={e=>setNewEx({...newEx,poso:e.target.value})} placeholder="0.00"/>
                  </div>
                  <div className="fgroup">
                    <label className="flabel">Ημερομηνία πληρωμής *</label>
                    <input className="finput" type="date" value={newEx.date} onChange={e=>setNewEx({...newEx,date:e.target.value})}/>
                  </div>
                </div>
                <div className="fgroup">
                  <label className="flabel">Σημείωση</label>
                  <input className="finput" value={newEx.notes} onChange={e=>setNewEx({...newEx,notes:e.target.value})} placeholder="π.χ. Γιώτα, Αυγούστου, κλπ"/>
                </div>
                <div style={{display:"flex",gap:10}}>
                  <button className="btn btn-primary" style={{flex:1}} onClick={saveExodo}>💾 Αποθήκευση</button>
                  <button className="btn btn-ghost" onClick={()=>setShowAddExodo(false)}>Ακύρωση</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── ΣΥΝΟΛΑ (admin only) ── */}
      {oikTab==="synolo"&&user.role==="admin"&&(
        <div className="card">
          <div className="card-title"><Ico n="trend" s={16}/>Ετήσια σύνοψη 2025-26</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:12,marginBottom:20}}>
            {MONTHS.map(m=>{
              const mEx=exoda.filter(e=>e.month===m.val).reduce((s,e)=>s+Number(e.poso),0);
              const mIn=kids.reduce((s,c)=>s+(c.didaktra==="paid"?c.amount:0),0);
              return mEx>0||mIn>0?(
                <div key={m.val} style={{padding:"14px 16px",background:"var(--beige)",borderRadius:12}}>
                  <div style={{fontSize:12,fontWeight:700,color:"var(--text3)",marginBottom:8}}>{m.label}</div>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <span style={{fontSize:12,color:"var(--green)"}}>Έσοδα</span>
                    <span style={{fontWeight:700,fontSize:13,color:"var(--green)"}}>{mIn}€</span>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                    <span style={{fontSize:12,color:"var(--burg)"}}>Έξοδα</span>
                    <span style={{fontWeight:700,fontSize:13,color:"var(--burg)"}}>{mEx.toFixed(2)}€</span>
                  </div>
                  <div style={{borderTop:"1px solid var(--beige3)",paddingTop:6,display:"flex",justifyContent:"space-between"}}>
                    <span style={{fontSize:12,fontWeight:700}}>Αποτέλεσμα</span>
                    <span style={{fontFamily:"Playfair Display,serif",fontWeight:700,fontSize:14,color:mIn-mEx>=0?"var(--green)":"var(--burg)"}}>{(mIn-mEx).toFixed(2)}€</span>
                  </div>
                </div>
              ):null;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΤΜΗΜΑΤΑ (μόνο Διοίκηση) ─────────────────────────────────────────────────
function Tmimata({ user, kids, setKids, users, reload, onDeleteKid }) {
  const [edit,setEdit] = useState(null);       // null ή η φόρμα τμήματος
  const [moveFrom,setMoveFrom] = useState(null);
  const [moveTo,setMoveTo] = useState("");
  const [busy,setBusy] = useState(false);
  const noDb = !DEMO && !!TM_STATE.error;       // ο πίνακας «tmimata» λείπει ακόμα από τη βάση
  const teachers = users.filter(u=>u.role==="teacher");
  const parents  = users.filter(u=>u.role==="parent");

  const openNew  = () => setEdit({ isNew:true, id:"", name:"", type:"paidiko", teacher:"", color:TM_COLORS[TMIMATA.length % TM_COLORS.length], fee:"280" });
  const openEdit = (t) => setEdit({ isNew:false, ...t, fee:String(t.fee??0) });
  const dbErr = (e) => alert("⚠️ "+(/relation|does not exist|schema cache/i.test(e.message||"") ? "Ο πίνακας τμημάτων δεν υπάρχει ακόμα στη βάση. Τρέξτε πρώτα το SQL «Βήμα 9» στο Supabase." : e.message));

  const save = async () => {
    const name = edit.name.trim();
    if(!name){ alert("Γράψτε όνομα τμήματος."); return; }
    if(TMIMATA.some(t=>t.id!==edit.id && t.name.trim().toLowerCase()===name.toLowerCase())){ alert("Υπάρχει ήδη τμήμα με αυτό το όνομα."); return; }
    const fee = Number(String(edit.fee).replace(",","."));
    if(!Number.isFinite(fee) || fee<0){ alert("Γράψτε έγκυρο ποσό διδάκτρων (ή 0)."); return; }
    const row = { name, type:edit.type, teacher:(edit.teacher||"").trim(), color:edit.color, fee };
    setBusy(true);
    try {
      if(DEMO){
        if(edit.isNew) TMIMATA.push({ id:"t-"+Date.now().toString(36), ...row });
        else { const i=TMIMATA.findIndex(t=>t.id===edit.id); if(i>=0) TMIMATA[i]={ ...TMIMATA[i], ...row }; }
      } else if(edit.isNew){
        const { error } = await sb.from("tmimata").insert({ id:"t-"+Date.now().toString(36), sort:TMIMATA.length+1, ...row });
        if(error) throw error;
      } else {
        const { error } = await sb.from("tmimata").update(row).eq("id",edit.id);
        if(error) throw error;
      }
      await reload(); setEdit(null);
    } catch(e){ dbErr(e); }
    finally { setBusy(false); }
  };

  const del = async (t) => {
    const n = kids.filter(c=>c.tmima===t.id).length;
    if(n>0){ alert(`Το τμήμα «${t.name}» έχει ακόμα ${n} παιδιά.\nΜεταφέρετε πρώτα τα παιδιά σε άλλο τμήμα (κουμπί «Μεταφορά παιδιών»).`); return; }
    const tn = teachers.filter(u=>u.tmima_id===t.id).length;
    if(tn>0){ alert(`Στο τμήμα «${t.name}» είναι συνδεδεμένες ${tn} δασκάλες.\nΑλλάξτε πρώτα το τμήμα τους από τη σελίδα «Χρήστες».`); return; }
    if(!window.confirm(`Διαγραφή του τμήματος «${t.name}»;`)) return;
    setBusy(true);
    try {
      if(DEMO){ const i=TMIMATA.findIndex(x=>x.id===t.id); if(i>=0) TMIMATA.splice(i,1); }
      else { const { error } = await sb.from("tmimata").delete().eq("id",t.id); if(error) throw error; }
      await reload();
    } catch(e){ dbErr(e); }
    finally { setBusy(false); }
  };

  const doMove = () => {
    if(!moveFrom || !moveTo || moveTo===moveFrom.id) return;
    const n = kids.filter(c=>c.tmima===moveFrom.id).length;
    if(!window.confirm(`Να μεταφερθούν ${n} παιδιά από «${moveFrom.name}» στο «${tmName(moveTo)}»;`)) return;
    setKids(prev=>prev.map(c=>c.tmima===moveFrom.id?{...c,tmima:moveTo}:c));
    setMoveFrom(null); setMoveTo("");
  };

  // ── ΕΛΕΓΧΟΣ ΑΝΤΙΣΤΟΙΧΙΑΣ: παιδιά ↔ τμήματα ↔ δασκάλες ↔ γονείς ──
  const tmIds = new Set(TMIMATA.map(t=>t.id));
  const kidIds = new Set(kids.map(c=>c.id));
  const issues = [];
  kids.filter(c=>!tmIds.has(c.tmima)).forEach(c=>issues.push({ sev:"err", text:`Το παιδί «${c.name}» ανήκει σε τμήμα που δεν υπάρχει.`, kid:c }));
  teachers.filter(u=>!tmIds.has(u.tmima_id)).forEach(u=>issues.push({ sev:"err", text:`Η δασκάλα «${u.name}» (${u.username}) δεν είναι συνδεδεμένη με υπάρχον τμήμα, οπότε δεν βλέπει κανένα παιδί. Διορθώστε το από «Χρήστες».` }));
  TMIMATA.forEach(t=>{
    const kn = kids.filter(c=>c.tmima===t.id).length, tn = teachers.filter(u=>u.tmima_id===t.id).length;
    if(kn>0 && tn===0) issues.push({ sev:"warn", text:`Το τμήμα «${t.name}» έχει ${kn} παιδιά αλλά δεν έχει λογαριασμό δασκάλας.` });
  });
  parents.forEach(u=>{
    const ids = childIdsOf(u);
    if(!ids.length) issues.push({ sev:"err", text:`Ο γονέας «${u.name}» (${u.username}) δεν είναι συνδεδεμένος με κανένα παιδί.` });
    ids.filter(id=>!kidIds.has(id)).forEach(id=>issues.push({ sev:"err", text:`Ο γονέας «${u.name}» (${u.username}) είναι συνδεδεμένος με παιδί που δεν υπάρχει στο Μητρώο.` }));
  });
  const linked = new Set(parents.flatMap(u=>childIdsOf(u)));
  const noParent = kids.filter(c=>!linked.has(Number(c.id)));
  if(noParent.length) issues.push({ sev:"info", text:`${noParent.length} παιδιά δεν έχουν λογαριασμό γονέα: ${noParent.slice(0,8).map(c=>c.name).join(", ")}${noParent.length>8?"…":""}` });
  const norm = (s)=>String(s||"").trim().toLowerCase().replace(/\s+/g," ");
  const byKey = new Map();
  kids.forEach(c=>{ const k=norm(c.name)+"|"+(c.birthdate||""); if(!byKey.has(k)) byKey.set(k,[]); byKey.get(k).push(c); });
  const dups = [...byKey.values()].filter(g=>g.length>1);
  dups.forEach(g=>issues.push({ sev:"warn", text:`Πιθανό διπλότυπο: «${g[0].name}» υπάρχει ${g.length} φορές.`, dup:g }));
  const problems = issues.filter(i=>i.sev!=="info").length;

  const sevStyle = { err:{bg:"#FEF2F2",bd:"#F3C9C9",ic:"⛔"}, warn:{bg:"#FFFBEB",bd:"#F5E3B3",ic:"⚠️"}, info:{bg:"var(--beige)",bd:"var(--beige3)",ic:"ℹ️"} };

  return (
    <div className="page-in">
      {noDb&&(
        <div style={{background:"#FEF2F2",border:"1px solid #F3C9C9",borderRadius:12,padding:"12px 16px",marginBottom:16,fontSize:13,color:"#991B1B"}}>
          ⚠️ Τα τμήματα δεν μπορούν ακόμα να αποθηκευτούν: λείπει το SQL «Βήμα 9» από τη βάση (Supabase → SQL Editor). Μέχρι τότε χρησιμοποιούνται τα 5 αρχικά τμήματα.
        </div>
      )}
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,flexWrap:"wrap"}}>
        <div style={{fontSize:13,color:"var(--text3)",flex:1,minWidth:200}}>Δεν υπάρχει όριο παιδιών ανά τμήμα. Εδώ ορίζετε ονόματα, δασκάλες και το προεπιλεγμένο δίδακτρο για νέα παιδιά.</div>
        <button className="btn btn-primary" onClick={openNew} disabled={noDb}>+ Νέο τμήμα</button>
      </div>

      <div className="card" style={{marginBottom:20}}>
        {TMIMATA.map(t=>{
          const kn = kids.filter(c=>c.tmima===t.id).length;
          const tAcc = teachers.filter(u=>u.tmima_id===t.id);
          return (
            <div key={t.id} style={{display:"flex",alignItems:"center",gap:14,padding:"14px 6px",borderBottom:"1px solid var(--beige3)",flexWrap:"wrap"}}>
              <div style={{width:14,height:14,borderRadius:5,background:t.color,flexShrink:0}}/>
              <div style={{flex:1,minWidth:180}}>
                <div style={{fontWeight:700,fontSize:14}}>{t.name} <span className="badge b-gray" style={{fontSize:10,marginLeft:6}}>{t.type==="vrefiko"?"Βρεφικό":"Παιδικό"}</span></div>
                <div style={{fontSize:12,color:"var(--text3)",marginTop:3}}>
                  {t.teacher?`Δασκάλα: ${t.teacher} · `:""}Λογαριασμός: {tAcc.length?tAcc.map(u=>u.name).join(", "):"— κανένας"}
                </div>
              </div>
              <div style={{textAlign:"center",minWidth:70}}><div style={{fontFamily:"Playfair Display,serif",fontSize:20,fontWeight:700,color:"var(--green)"}}>{kn}</div><div style={{fontSize:10,color:"var(--text3)"}}>παιδιά</div></div>
              <div style={{textAlign:"center",minWidth:70}}><div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:700}}>{t.fee||0}€</div><div style={{fontSize:10,color:"var(--text3)"}}>προεπιλογή</div></div>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                <button className="btn btn-ghost btn-xs" onClick={()=>openEdit(t)} disabled={noDb}>✏️ Επεξεργασία</button>
                <button className="btn btn-ghost btn-xs" onClick={()=>{setMoveFrom(t);setMoveTo("");}} disabled={kn===0}>↪️ Μεταφορά παιδιών</button>
                <button className="btn btn-ghost btn-xs" style={{color:"#B91C1C"}} onClick={()=>del(t)} disabled={noDb||busy}>🗑️</button>
              </div>
            </div>
          );
        })}
        {TMIMATA.length===0&&<div style={{padding:24,textAlign:"center",color:"var(--text3)",fontSize:13}}>Δεν υπάρχουν τμήματα. Πατήστε «+ Νέο τμήμα».</div>}
      </div>

      <div className="card">
        <div className="card-title"><Ico n="check" s={16}/>Έλεγχος αντιστοιχίας παιδιών · τμημάτων · δασκάλων · γονέων</div>
        {problems===0 ? (
          <div style={{background:"#ECFDF5",border:"1px solid #BFE9D3",borderRadius:10,padding:"12px 14px",fontSize:13,color:"#065F46",marginBottom:issues.length?10:0}}>
            ✅ Όλα συμφωνούν: κάθε παιδί ανήκει σε υπάρχον τμήμα και κάθε λογαριασμός δασκάλας/γονέα δείχνει σε σωστά δεδομένα.
          </div>
        ) : (
          <div style={{fontSize:12,color:"var(--text3)",marginBottom:10}}>Βρέθηκαν {problems} σημεία που θέλουν προσοχή:</div>
        )}
        {issues.map((i,idx)=>(
          <div key={idx} style={{background:sevStyle[i.sev].bg,border:`1px solid ${sevStyle[i.sev].bd}`,borderRadius:10,padding:"10px 14px",marginBottom:8,fontSize:13}}>
            <div style={{display:"flex",gap:8}}><span>{sevStyle[i.sev].ic}</span><span style={{flex:1}}>{i.text}</span></div>
            {i.kid&&(
              <div style={{marginTop:8,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <select className="select" defaultValue="" onChange={e=>{ const v=e.target.value; if(v) setKids(prev=>prev.map(c=>c.id===i.kid.id?{...c,tmima:v}:c)); }}>
                  <option value="">Μεταφορά σε τμήμα…</option>
                  {TMIMATA.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}
            {i.dup&&(
              <div style={{marginTop:8}}>
                {i.dup.map(c=>(
                  <div key={c.id} style={{display:"flex",alignItems:"center",gap:10,fontSize:12,padding:"4px 0",flexWrap:"wrap"}}>
                    <span style={{flex:1,minWidth:200}}><strong>{c.name}</strong> · {tmName(c.tmima)||"—"} · γεν. {c.birthdate||"—"} · {c.mit_name||c.pat_name||"χωρίς γονέα"}</span>
                    <button className="btn btn-ghost btn-xs" style={{color:"#B91C1C"}} onClick={async()=>{
                      if(!window.confirm(`Διαγραφή αυτής της εγγραφής του «${c.name}» (${tmName(c.tmima)||"—"});\nΘα διαγραφούν και τα δελτία/μηνύματά της. Δεν αναιρείται.`)) return;
                      setKids(prev=>prev.filter(k=>k.id!==c.id));
                      try { if(onDeleteKid) await onDeleteKid(c); } catch(e){ alert("⚠️ "+e.message); }
                    }}>🗑️ Διαγραφή αυτής</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {edit&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setEdit(null)}>
          <div className="modal">
            <div className="modal-title">{edit.isNew?"Νέο τμήμα":"Επεξεργασία τμήματος"}<button className="modal-close" onClick={()=>setEdit(null)}>✕</button></div>
            <div className="fgroup"><label className="flabel">Όνομα τμήματος *</label>
              <input className="finput" value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})} placeholder="π.χ. Παιδικό Γ"/></div>
            <div className="f2">
              <div className="fgroup"><label className="flabel">Τύπος</label>
                <select className="finput" value={edit.type} onChange={e=>setEdit({...edit,type:e.target.value})}><option value="vrefiko">Βρεφικό</option><option value="paidiko">Παιδικό</option></select></div>
              <div className="fgroup"><label className="flabel">Προεπιλεγμένο δίδακτρο (€)</label>
                <input className="finput" type="number" min="0" value={edit.fee} onChange={e=>setEdit({...edit,fee:e.target.value})}/></div>
            </div>
            <div className="fgroup"><label className="flabel">Όνομα υπεύθυνης δασκάλας <span style={{color:"var(--text3)",fontWeight:400}}>(το βλέπουν οι γονείς)</span></label>
              <input className="finput" value={edit.teacher} onChange={e=>setEdit({...edit,teacher:e.target.value})} placeholder="π.χ. Μαρία Παπαδοπούλου"/></div>
            <div className="fgroup"><label className="flabel">Χρώμα</label>
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                {TM_COLORS.map(c=><div key={c} onClick={()=>setEdit({...edit,color:c})} style={{width:28,height:28,borderRadius:8,background:c,cursor:"pointer",outline:edit.color===c?"3px solid var(--green)":"none",outlineOffset:2}}/>)}
              </div></div>
            <div style={{display:"flex",gap:10,marginTop:6}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={save} disabled={busy}>{busy?"Αποθήκευση…":"💾 Αποθήκευση"}</button>
              <button className="btn btn-ghost" onClick={()=>setEdit(null)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}

      {moveFrom&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setMoveFrom(null)}>
          <div className="modal">
            <div className="modal-title">↪️ Μεταφορά παιδιών<button className="modal-close" onClick={()=>setMoveFrom(null)}>✕</button></div>
            <div style={{fontSize:13,color:"var(--text2)",marginBottom:14}}>Όλα τα παιδιά του τμήματος <strong>{moveFrom.name}</strong> ({kids.filter(c=>c.tmima===moveFrom.id).length}) θα μεταφερθούν στο τμήμα που θα επιλέξετε.</div>
            <div className="fgroup"><label className="flabel">Νέο τμήμα</label>
              <select className="finput" value={moveTo} onChange={e=>setMoveTo(e.target.value)}>
                <option value="">Επιλέξτε…</option>
                {TMIMATA.filter(t=>t.id!==moveFrom.id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
              </select></div>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={doMove} disabled={!moveTo}>Μεταφορά</button>
              <button className="btn btn-ghost" onClick={()=>setMoveFrom(null)}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ΑΝΑΦΟΡΕΣ ────────────────────────────────────────────────────────────────
function Anafores({kids, user, users=[]}) {
  const hasKids = kids.length>0;
  // Αντίγραφο ασφαλείας: όλα τα δεδομένα σε ένα αρχείο που κρατάτε εσείς (μόνο Διοίκηση)
  const backup = () => {
    const data = { exported_at:new Date().toISOString(), tmimata:TMIMATA, kids, messages:PT_MESSAGES.list,
      users:users.map(u=>({ username:u.username, role:u.role, name:u.name, tmima_id:u.tmima_id||null, child_ids:u.child_ids||[] })) };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    a.download = `oneirochora-backup-${TODAY}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  const p=kids.filter(c=>c.present).length;
  const paid=kids.filter(c=>c.didaktra==="paid").length;
  const rev=kids.filter(c=>c.didaktra==="paid").reduce((s,c)=>s+(Number(c.amount)||0),0);
  return (
    <div className="page-in">
      {user&&user.role==="admin"&&(
        <div style={{display:"flex",justifyContent:"flex-end",marginBottom:14}}>
          <button className="btn btn-ghost" onClick={backup}>💾 Αντίγραφο ασφαλείας (λήψη αρχείου)</button>
        </div>
      )}
      {!hasKids && (
        <div style={{background:"#FFF8E7",border:"1.5px solid #F5B800",borderRadius:12,padding:"14px 16px",marginBottom:16,fontSize:13,color:"#78350F"}}>
          ℹ️ Δεν υπάρχουν ακόμα παιδιά καταχωρημένα στο Μητρώο — οι αναφορές θα ενημερωθούν αυτόματα μόλις προστεθούν.
        </div>
      )}
      <div className="g3" style={{marginBottom:22}}>
        <div style={{background:"var(--white)",borderRadius:"var(--radius)",padding:22,boxShadow:"var(--shadow)",textAlign:"center",border:"1px solid var(--beige3)"}}>
          <div style={{fontFamily:"Playfair Display,serif",fontSize:36,fontWeight:700,color:"var(--green)"}}>{hasKids?Math.round(p/kids.length*100)+"%":"—"}</div>
          <div style={{fontSize:12,color:"var(--text3)",marginTop:4}}>Μ.Ο. παρουσιών</div>
        </div>
        <div style={{background:"var(--white)",borderRadius:"var(--radius)",padding:22,boxShadow:"var(--shadow)",textAlign:"center",border:"1px solid var(--beige3)"}}>
          <div style={{fontFamily:"Playfair Display,serif",fontSize:36,fontWeight:700,color:"var(--green)"}}>{hasKids?Math.round(paid/kids.length*100)+"%":"—"}</div>
          <div style={{fontSize:12,color:"var(--text3)",marginTop:4}}>Ποσοστό είσπραξης</div>
        </div>
        <div style={{background:"var(--white)",borderRadius:"var(--radius)",padding:22,boxShadow:"var(--shadow)",textAlign:"center",border:"1px solid var(--beige3)"}}>
          <div style={{fontFamily:"Playfair Display,serif",fontSize:36,fontWeight:700,color:"var(--green)"}}>{rev}€</div>
          <div style={{fontSize:12,color:"var(--text3)",marginTop:4}}>Έσοδα μήνα</div>
        </div>
      </div>
      <div className="g2">
        <div className="card">
          <div className="card-title"><Ico n="smile" s={16}/>Παρουσίες ανά τμήμα</div>
          {TMIMATA.map(t=>{const tk=kids.filter(c=>c.tmima===t.id);const pr=tk.filter(c=>c.present).length;const pct=tk.length?Math.round(pr/tk.length*100):0;return(<div key={t.id} style={{marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}><span style={{fontWeight:600,fontSize:13}}>{t.name}</span><span style={{fontSize:12,color:"var(--text3)"}}>{pr}/{tk.length} ({pct}%)</span></div><div className="pbar" style={{height:7}}><div className="pbar-fill" style={{width:`${pct}%`,background:t.color}}/></div></div>);})}
        </div>
        <div className="card">
          <div className="card-title"><Ico n="euro" s={16}/>Δίδακτρα ανά τμήμα</div>
          {TMIMATA.map(t=>{const tk=kids.filter(c=>c.tmima===t.id);const pa=tk.filter(c=>c.didaktra==="paid").length;const pct=tk.length?Math.round(pa/tk.length*100):0;return(<div key={t.id} style={{marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}><span style={{fontWeight:600,fontSize:13}}>{t.name}</span><span style={{fontSize:12,color:"var(--text3)"}}>{pa}/{tk.length}</span></div><div className="pbar" style={{height:7}}><div className="pbar-fill" style={{width:`${pct}%`,background:pct>70?"#34D399":"#FCD34D"}}/></div></div>);})}
          <div style={{marginTop:16,padding:14,background:"var(--green3)",borderRadius:12,textAlign:"center"}}>
            <div style={{fontFamily:"Playfair Display,serif",fontSize:24,fontWeight:700,color:"var(--green)"}}>{rev}€</div>
            <div style={{fontSize:12,color:"var(--text3)"}}>Σύνολο εισπράξεων</div>
          </div>
        </div>
      </div>
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
        <button className="btn btn-primary" onClick={()=>window.print()}>📊 Εξαγωγή PDF</button>
        <button className="btn btn-ghost" onClick={()=>alert("Η εξαγωγή σε Excel θα ενεργοποιηθεί μαζί με τη μόνιμη αποθήκευση δεδομένων (Supabase).")}>📋 Excel</button>
      </div>
    </div>
  );
}

// ─── ΠΡΟΓΡΑΜΜΑ ───────────────────────────────────────────────────────────────
const DEFAULT_PROG={"Δευτέρα":["Πρωινό 08:00","Ελεύθερο παιχνίδι 09:00","Κύκλος 10:00","Μεσημεριανό 12:00","Ύπνος 13:00","Απόγευμα 15:00"],"Τρίτη":["Πρωινό 08:00","Μουσική 09:30","Τέχνη 10:30","Μεσημεριανό 12:00","Ύπνος 13:00","Εξωτερικό 15:00"],"Τετάρτη":["Πρωινό 08:00","Γυμναστική 09:00","Παιχνίδι 10:30","Μεσημεριανό 12:00","Ύπνος 13:00","Ανάγνωση 15:30"],"Πέμπτη":["Πρωινό 08:00","Θέατρο 09:30","Αγγλικά 10:30","Μεσημεριανό 12:00","Ύπνος 13:00","Παιχνίδι 15:00"],"Παρασκευή":["Πρωινό 08:00","Ελεύθερο 09:00","Μαγειρική 10:00","Μεσημεριανό 12:00","Ύπνος 13:00","Εκδηλώσεις 15:00"]};
const isOfficeRole = (u) => !!u && (u.role==="admin"||u.role==="secretary");

const PROG_TYPES = { vrefiko:{ label:"👶 Βρεφικό", title:"Πρόγραμμα Βρεφικού" }, paidiko:{ label:"🧒 Παιδικό", title:"Πρόγραμμα Παιδικού" } };
const EMPTY_PROG = { "Δευτέρα":[], "Τρίτη":[], "Τετάρτη":[], "Πέμπτη":[], "Παρασκευή":[] };

// Ένα πρόγραμμα (Βρεφικό ή Παιδικό)
function ProgramBoard({ type, canEdit }) {
  const [prog,saveProg] = useSetting("program_"+type, EMPTY_PROG);
  const [edit,setEdit] = useState(false), [draft,setDraft] = useState({}), [saving,setSaving] = useState(false);
  const cur = prog || EMPTY_PROG;
  const hasAny = GR_DAYS.some(d=>(cur[d]||[]).length>0);
  const startEdit = ()=>{ const d={}; GR_DAYS.forEach(day=>{ d[day]=(cur[day]||[]).join("\n"); }); setDraft(d); setEdit(true); };
  const doSave = async ()=>{
    setSaving(true);
    try{
      const v={}; GR_DAYS.forEach(day=>{ v[day]=(draft[day]||"").split("\n").map(s=>s.trim()).filter(Boolean); });
      await saveProg(v); setEdit(false);
    }catch(e){ alert("Δεν αποθηκεύτηκε: "+(e.message||e)); }
    setSaving(false);
  };
  return (
    <div className="card" style={{marginBottom:20}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10,marginBottom:12}}>
        <div className="card-title" style={{margin:0}}><Ico n="calendar" s={16}/>{PROG_TYPES[type].title}</div>
        {canEdit && !edit && <button className="btn btn-primary btn-sm" onClick={startEdit}>✏️ Επεξεργασία προγράμματος</button>}
        {canEdit && edit && (
          <div style={{display:"flex",gap:8}}>
            <button className="btn btn-primary btn-sm" onClick={doSave} disabled={saving}>{saving?"Αποθήκευση…":"💾 Αποθήκευση"}</button>
            <button className="btn btn-ghost btn-sm" onClick={()=>setEdit(false)}>Ακύρωση</button>
          </div>
        )}
      </div>
      {edit && <p style={{fontSize:12,color:"var(--text3)",marginBottom:10}}>Γράψτε μία δραστηριότητα σε κάθε γραμμή (π.χ. «Μουσική 09:30»). Ό,τι αλλάξετε το βλέπουν αμέσως και οι γονείς.</p>}
      {!edit && !hasAny && <div style={{fontSize:13,color:"var(--text3)",padding:"8px 0 14px"}}>{canEdit?"Δεν έχει συμπληρωθεί ακόμα πρόγραμμα. Πατήστε «Επεξεργασία προγράμματος».":"Το πρόγραμμα δεν έχει αναρτηθεί ακόμα."}</div>}
      <div className="prog-grid" style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:10}}>
        {GR_DAYS.map(day=>(
          <div key={day} style={{background:"var(--beige)",borderRadius:12,padding:13}}>
            <div style={{fontFamily:"Playfair Display,serif",fontWeight:600,fontSize:12,color:"var(--green)",textAlign:"center",marginBottom:10,paddingBottom:8,borderBottom:"1px solid var(--beige3)"}}>{day}</div>
            {edit
              ? <textarea className="finput" rows={8} value={draft[day]||""} onChange={e=>setDraft({...draft,[day]:e.target.value})} style={{width:"100%",fontSize:11,resize:"vertical"}}/>
              : (cur[day]||[]).map((item,i)=><div key={i} style={{fontSize:11,padding:"5px 9px",borderRadius:7,marginBottom:5,background:"var(--green3)",color:"var(--green)",fontWeight:500}}>{item}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

// Πρόγραμμα: ένα για Βρεφικό, ένα για Παιδικό. Ο γονέας βλέπει μόνο του παιδιού του.
function Programma({user, child}) {
  const canEdit = isOfficeRole(user);
  const childType = child ? (TMIMATA.find(t=>t.id===child.tmima)?.type) : null;
  const myType = user.role==="teacher" ? (TMIMATA.find(t=>t.id===user.tmima_id)?.type) : null;
  const [tab,setTab] = useState(myType||"vrefiko");
  const shown = childType || tab;
  return (
    <div className="page-in">
      {!childType && (
        <div className="pill-row" style={{marginBottom:14}}>
          {Object.keys(PROG_TYPES).map(k=><div key={k} className={`pill ${tab===k?"sel":""}`} onClick={()=>setTab(k)}>{PROG_TYPES[k].label}</div>)}
        </div>
      )}
      <ProgramBoard key={shown} type={shown} canEdit={canEdit}/>
    </div>
  );
}

// ─── ΜΕΝΟΥ ΦΑΓΗΤΟΥ (5 εβδομάδες που επαναλαμβάνονται) ─────────────────────────────
function mondayOf(iso){ const d=new Date(iso+"T12:00:00"); d.setDate(d.getDate()-((d.getDay()+6)%7)); return localISO(d); }
function menuInfoFor(menu, iso){
  if(!menu || !menu.start) return { week:0, day:null, meals:null };
  const s=new Date(mondayOf(menu.start)+"T12:00:00"), t=new Date(iso+"T12:00:00");
  const days=Math.round((t-s)/864e5);
  const week=((Math.floor(days/7)%5)+5)%5+1;
  const wd=(t.getDay()+6)%7;
  const day = wd<5 ? GR_DAYS[wd] : null;
  return { week, day, meals: day ? ((menu.weeks||{})[week]||{})[day]||null : null };
}
const MENU_MEALS = [["prwino","🌅 Πρωινό"],["mesimeri","☀️ Μεσημεριανό"],["apogeyma","🌇 Απογευματινό"]];
function Menou({user}) {
  const canEdit = isOfficeRole(user);
  const [menu,saveMenu,ready] = useSetting("menu", { start:"", weeks:{} });
  const info = menuInfoFor(menu, TODAY);
  const [wk,setWk] = useState(null);
  const sel = wk || info.week || 1;
  const [edit,setEdit] = useState(false), [draft,setDraft] = useState(null), [saving,setSaving] = useState(false);
  const startEdit = ()=>{ setDraft(JSON.parse(JSON.stringify({ start:(menu&&menu.start)||"", weeks:(menu&&menu.weeks)||{} }))); setEdit(true); };
  const setCell = (w,d,k,v)=>{ const n=JSON.parse(JSON.stringify(draft)); n.weeks[w]=n.weeks[w]||{}; n.weeks[w][d]=n.weeks[w][d]||{}; n.weeks[w][d][k]=v; setDraft(n); };
  const doSave = async ()=>{
    setSaving(true);
    try{ await saveMenu({ ...draft, start: draft.start ? mondayOf(draft.start) : "" }); setEdit(false); }
    catch(e){ alert("Δεν αποθηκεύτηκε: "+(e.message||e)); }
    setSaving(false);
  };
  const src = edit ? draft : (menu||{start:"",weeks:{}});
  const cell = (d,k)=>((src.weeks||{})[sel]||{})[d]?.[k]||"";
  return (
    <div className="page-in">
      {info.week>0 && (
        <div className="card" style={{marginBottom:16,background:"var(--green3)"}}>
          <div className="card-title" style={{margin:0,marginBottom:8}}>🍽️ Σήμερα{info.day?` — ${info.day}`:""} · {info.week}η εβδομάδα</div>
          {info.meals ? (
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10}}>
              {MENU_MEALS.map(([k,l])=><div key={k} style={{background:"var(--white)",borderRadius:10,padding:"10px 12px"}}><div style={{fontSize:11,fontWeight:700,color:"var(--text3)",marginBottom:4}}>{l}</div><div style={{fontSize:13}}>{info.meals[k]||"—"}</div></div>)}
            </div>
          ) : <div style={{fontSize:13,color:"var(--text3)"}}>{info.day?"Δεν έχει συμπληρωθεί το μενού για σήμερα.":"Σαββατοκύριακο — δεν υπάρχει μενού."}</div>}
        </div>
      )}
      <div className="card">
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10,marginBottom:12}}>
          <div className="card-title" style={{margin:0}}>🍽️ Μενού φαγητού</div>
          {canEdit && !edit && <button className="btn btn-primary btn-sm" onClick={startEdit}>✏️ Επεξεργασία μενού</button>}
          {canEdit && edit && (
            <div style={{display:"flex",gap:8}}>
              <button className="btn btn-primary btn-sm" onClick={doSave} disabled={saving}>{saving?"Αποθήκευση…":"💾 Αποθήκευση"}</button>
              <button className="btn btn-ghost btn-sm" onClick={()=>setEdit(false)}>Ακύρωση</button>
            </div>
          )}
        </div>
        {edit && (
          <div style={{background:"var(--beige)",borderRadius:10,padding:"10px 14px",marginBottom:12}}>
            <label className="flabel">Ποια Δευτέρα ξεκινά η 1η εβδομάδα;</label>
            <input type="date" className="finput" value={draft.start||""} onChange={e=>setDraft({...draft,start:e.target.value})} style={{maxWidth:200}}/>
            <div style={{fontSize:11,color:"var(--text3)",marginTop:6}}>Οι 5 εβδομάδες επαναλαμβάνονται κυκλικά (1η, 2η, 3η, 4η, 5η, ξανά 1η…). Έτσι η εφαρμογή ξέρει ποια εβδομάδα είναι σήμερα.</div>
          </div>
        )}
        {!edit && !(menu&&menu.start) && <div style={{fontSize:13,color:"var(--text3)",marginBottom:12}}>{canEdit?"Δεν έχει οριστεί ακόμα μενού. Πατήστε «Επεξεργασία μενού».":"Το μενού δεν έχει αναρτηθεί ακόμα."}</div>}
        <div className="pill-row" style={{marginBottom:14}}>
          {WEEK_OPTS.map((o,i)=><div key={o} className={`pill ${sel===i+1?"sel":""}`} onClick={()=>setWk(i+1)}>{o} εβδομάδα{info.week===i+1?" ⭐":""}</div>)}
        </div>
        <div style={{overflowX:"auto"}}>
          <table className="tbl" style={{width:"100%",minWidth:560}}>
            <thead><tr><th style={{width:100}}>Ημέρα</th>{MENU_MEALS.map(([k,l])=><th key={k}>{l}</th>)}</tr></thead>
            <tbody>
              {GR_DAYS.map(d=>(
                <tr key={d}>
                  <td style={{fontWeight:600}}>{d}</td>
                  {MENU_MEALS.map(([k])=>(
                    <td key={k}>{edit
                      ? <textarea className="finput" rows={2} value={cell(d,k)} onChange={e=>setCell(sel,d,k,e.target.value)} style={{width:"100%",fontSize:12,resize:"vertical"}}/>
                      : (cell(d,k)||<span style={{color:"var(--text3)"}}>—</span>)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── ΑΝΑΚΟΙΝΩΣΕΙΣ (όλοι διαβάζουν· γράφουν μόνο Γραμματεία/Διοίκηση) ──────────────────
function Anakoinoseis({user}) {
  const canPost = isOfficeRole(user);
  const { rows, setRows, ready, err, reload } = useLiveRows("announcements", q=>q.select("*").order("pinned",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}), []);
  const [f,setF] = useState(null);   // {id?,title,body,pinned,media}
  const [saving,setSaving] = useState(false);
  const [busy,setBusy] = useState(false);
  const [view,setView] = useState(null); // {items,index} για μεγάλη προβολή
  const freshRef = useRef([]), removedRef = useRef([]);
  const fileRef = useRef();
  const allPaths = rows.flatMap(r=>(r.media||[]).map(m=>m.path)).concat((f?.media||[]).map(m=>m.path));
  const urls = useSignedUrls(allPaths);
  const openNew = ()=>{ freshRef.current=[]; removedRef.current=[]; setF({title:"",body:"",pinned:false,media:[]}); };
  const openEdit = (r)=>{ freshRef.current=[]; removedRef.current=[]; setF({id:r.id,title:r.title,body:r.body||"",pinned:!!r.pinned,media:[...(r.media||[])]}); };
  const closeForm = async ()=>{
    if(busy) return;
    const orphans = freshRef.current.slice(); freshRef.current=[]; removedRef.current=[]; setF(null);
    for(const p of orphans) await removeMediaFile(p);
  };
  const addFiles = async (e)=>{
    const files=[...(e.target.files||[])]; e.target.value=""; if(!files.length) return;
    setBusy(true); const added=[], errs=[];
    for(const file of files){
      try{ const m = await uploadMedia("announcements", file); if(m.path) freshRef.current.push(m.path); added.push(m); }
      catch(er){ errs.push(`${file.name}: ${er.message||er}`); }
    }
    setF(cur=>cur?{...cur,media:[...(cur.media||[]),...added]}:cur); setBusy(false);
    if(errs.length) alert("Δεν ανέβηκαν:\n"+errs.join("\n"));
  };
  const removeMedia = (i)=>{
    const m=f.media[i]; if(!m) return;
    if(m.path){
      if(freshRef.current.includes(m.path)){ freshRef.current=freshRef.current.filter(p=>p!==m.path); removeMediaFile(m.path); }
      else removedRef.current.push(m.path);
    }
    setF({...f,media:f.media.filter((_,j)=>j!==i)});
  };
  const save = async ()=>{
    if(busy){ alert("Περιμένετε να ολοκληρωθεί το ανέβασμα."); return; }
    if(!f.title.trim()){ alert("Γράψτε έναν τίτλο."); return; }
    setSaving(true);
    try{
      const rec = { title:f.title.trim(), body:f.body||"", pinned:!!f.pinned, media:f.media||[] };
      if(!sb){
        if(f.id) setRows(rows.map(r=>r.id===f.id?{...r,...rec}:r));
        else setRows([{ id:Date.now(), ...rec, author_name:user.name, created_at:new Date().toISOString() },...rows]);
      } else if(f.id){
        const { error } = await sb.from("announcements").update(rec).eq("id",f.id); if(error) throw error; reload();
      } else {
        const { error } = await sb.from("announcements").insert({ ...rec, author_name:user.name }); if(error) throw error; reload();
      }
      const gone = removedRef.current.slice(); freshRef.current=[]; removedRef.current=[];
      setF(null);
      for(const p of gone) await removeMediaFile(p);
    }catch(e){ alert("Δεν αποθηκεύτηκε: "+(e.message||e)); }
    setSaving(false);
  };
  const del = async (r)=>{
    if(!window.confirm(`Διαγραφή της ανακοίνωσης «${r.title}»;`)) return;
    if(!sb){ setRows(rows.filter(x=>x.id!==r.id)); return; }
    const { error } = await sb.from("announcements").delete().eq("id",r.id);
    if(error){ alert("Δεν διαγράφηκε: "+error.message); return; }
    for(const m of (r.media||[])) await removeMediaFile(m.path);
    reload();
  };
  const sorted = [...rows].sort((a,b)=> (b.pinned?1:0)-(a.pinned?1:0) || String(b.created_at).localeCompare(String(a.created_at)));
  return (
    <div className="page-in">
      {canPost && <div style={{marginBottom:14}}><button className="btn btn-primary" onClick={openNew}>📢 Νέα ανακοίνωση</button></div>}
      {err && <div style={{fontSize:12,color:"var(--red)",marginBottom:10}}>Δεν φορτώθηκαν οι ανακοινώσεις: {err}</div>}
      {ready && sorted.length===0 && (
        <div style={{textAlign:"center",padding:"44px 20px",background:"var(--white)",borderRadius:"var(--radius)",border:"1.5px dashed var(--beige3)"}}>
          <div style={{fontSize:40,marginBottom:10}}>📢</div>
          <div style={{fontFamily:"Playfair Display,serif",fontSize:16,fontWeight:600}}>Δεν υπάρχουν ανακοινώσεις</div>
        </div>
      )}
      {sorted.map(r=>(
        <div key={r.id} style={{padding:"14px 16px",borderRadius:12,border:`1.5px solid ${r.pinned?"#F5B800":"var(--beige3)"}`,marginBottom:10,background:r.pinned?"#FFFBEB":"var(--white)"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:5,flexWrap:"wrap"}}>
            <span style={{fontSize:16}}>{r.pinned?"📌":"📢"}</span>
            <span style={{fontFamily:"Playfair Display,serif",fontWeight:600,fontSize:15,flex:1}}>{r.title}</span>
            {canPost && <button className="btn btn-ghost btn-sm" onClick={()=>openEdit(r)}>✏️</button>}
            {canPost && <button className="btn btn-danger btn-sm" onClick={()=>del(r)}>🗑️</button>}
          </div>
          {r.body && <div style={{fontSize:13,color:"var(--text2)",whiteSpace:"pre-wrap",marginBottom:6}}>{r.body}</div>}
          {(r.media||[]).length>0 && (
            <div className="media-grid" style={{margin:"8px 0 10px"}} onContextMenu={e=>e.preventDefault()}>
              {r.media.map((m,i)=><SecureMedia key={(m.path||m.url||"")+i} m={m} url={m.path?urls[m.path]:m.url} onOpen={()=>setView({items:r.media,index:i})} label="🔒 Μόνο προβολή"/>)}
            </div>
          )}
          <div style={{fontSize:11,color:"var(--text3)"}}>{new Date(r.created_at).toLocaleDateString("el-GR",{day:"numeric",month:"long",year:"numeric"})}{r.author_name?` · ${r.author_name}`:""}</div>
        </div>
      ))}
      {view && <Lightbox items={view.items} index={view.index} urls={urls} onClose={()=>setView(null)} onIndex={i=>setView({...view,index:i})}/>}
      {f && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&closeForm()}>
          <div className="modal">
            <div className="modal-title">{f.id?"✏️ Επεξεργασία ανακοίνωσης":"📢 Νέα ανακοίνωση"}<button className="modal-close" onClick={closeForm}>✕</button></div>
            <div className="fgroup"><label className="flabel">Τίτλος</label><input className="finput" value={f.title} onChange={e=>setF({...f,title:e.target.value})} placeholder="π.χ. Κλειστά την Παρασκευή"/></div>
            <div className="fgroup"><label className="flabel">Κείμενο</label><textarea className="finput" rows={6} value={f.body} onChange={e=>setF({...f,body:e.target.value})} style={{width:"100%",resize:"vertical"}}/></div>
            <div className="fgroup">
              <label className="flabel">Φωτογραφίες (προαιρετικά)</label>
              <div className="media-drop" onClick={()=>!busy&&fileRef.current.click()} style={{padding:"14px 10px"}}>
                <div style={{fontSize:24,marginBottom:4}}>{busy?"⏳":"📷"}</div>
                <div style={{fontWeight:600,fontSize:13}}>{busy?"Ανεβαίνουν τα αρχεία… περιμένετε":"Πατήστε για να προσθέσετε φωτογραφίες"}</div>
                <input ref={fileRef} type="file" multiple accept="image/*" style={{display:"none"}} onChange={addFiles}/>
              </div>
              {(f.media||[]).length>0 && (
                <div className="media-grid" style={{marginTop:10}} onContextMenu={e=>e.preventDefault()}>
                  {f.media.map((m,i)=><SecureMedia key={(m.path||m.url||"")+i} m={m} url={m.path?urls[m.path]:m.url} onRemove={()=>removeMedia(i)}/>)}
                </div>
              )}
            </div>
            <label style={{display:"flex",alignItems:"center",gap:8,fontSize:13,marginBottom:14,cursor:"pointer"}}><input type="checkbox" checked={f.pinned} onChange={e=>setF({...f,pinned:e.target.checked})}/> 📌 Καρφίτσωμα στην κορυφή</label>
            <div style={{display:"flex",gap:10}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={save} disabled={saving||busy}>{saving?"Αποθήκευση…":"Δημοσίευση"}</button>
              <button className="btn btn-ghost" onClick={closeForm}>Ακύρωση</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [user,setUser] = useState(null);
  const [page,setPage] = useState("dashboard");
  const [sbCollapsed, setSbCollapsed] = useState(()=>{ try { return window.innerWidth<=820; } catch { return false; } });

  // Auto-collapse sidebar on small screens
  useEffect(()=>{
    const check = () => { if(window.innerWidth<=820) setSbCollapsed(true); };
    check();
    window.addEventListener("resize", check);
    return ()=>window.removeEventListener("resize", check);
  }, []);

  // Set app favicon to Ονειροχώρα logo
  useEffect(()=>{
    const LOGO = "data:image/jpeg;base64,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kHuACbARjDHmUCoU2uAIOid6bqh/lng0wCn4EwvMsKhpFAOoKakibHEGkWqOGxiTAAeF0rkQiAcHcFwQai/eaKoRqqIuprjUpERgN1Yyyt7dYN1ItTx8o1zjYpYruZT9WFAEyagKSoKI61ot2NgmjXmkms/5sgZGajrBEWzFraLMqky1EJBeqOiHYMdiKQoVk2MWuGnjvERCAgRMCJRaFRo7dYN1ItTx8jOX2FpKjS9quqQFlmNFTtK6ZT3gKVoqCgW6GaHBgUD/AEH+/wCi45TlgZUkCsvSyS5Wn4U+vVExvqXR3+PWDdSLU8fH/fM3CpNMAAn5JRzikg0PGoOUwZzGmHm5UkA3+lFEFBpBrBoTxlPTCrk1CZivVN4zumn6+RMtHIin9yoNBuInx8OsG6kWp4+F7InQXlfyDXV4qkxQMSwqtKas0bWbhs0QOEWZzwqH+qQ6eGZtArmiVyfSNTRFdQWvmv6EzpBTq+EYtynHVHMgJCYIIja/frBupFqeO8Ra3dMXrE6lDAAsMyo7T0KuCl7FOgUoor1CwISCASA/2LiAaRcRJGB1jNrhgtGibLzpm/lmhziqDPOkXpzBZJ7gvD4d2sG6kWp47o81sqsCkwekU06B/aiZYo2FMW3u8yzFyjoVpzwoA/3HkBYqTaOZoHABnHDSXtim8YK1SwRT+AezLRI7rVBmxqxzPZrBupFqeOyhwVpe54LUClgEIcNSYrginRbCJvIQDEXpqNuttZQAYQA/3ggxDgzBTkf2IVeyRh/7qXBHBAaamFkKd7xDV4MnCPajiqx6awbqRelZ0q6rS/qaDiJZeU8guAyCcXjUc9i8vgiDtzNzk+khom8LD3X/AII2CJQQ4UeOikSz5gTiI1nZJizQyETSUmBT0Rt5MfBkLEwqkg9IRGyCCIwHAKKSovivCdAWgU4CZwRB2SZEHK43L3BNxHod/EM7gmIG1SbzT/wzURKCHUaPiRC24NUVfjgOAONSgLF2wCnB06kSDUjkCLuha2jIXxRh1cDgGQYOmwGsaTeZn/ihJCJQQCp+lZzmmNU3O20GbU1juhTB4GJROiAsRsDZ14/8c3/pP//aAAwDAQMCEAMQAAAQ88888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888884wwwwwwww088888888888888888888888884+wIFlEH5Z0FVwLMH4w8888888888888888884wGcc+fQhxzjjhRxBx1ruJTEw888888888888844XPFRilO//AP8A/wD/AP8A/wD/APxQAcaBiZcNPPPPPPPPPPFo9ExQv/0gSTSzQTCTiWGf/wD/APBibPU8888888888IDAiwuKeMD7C6TkimZSWDeAB/8A/wAH1TzzzzzzzzzygMUILK4CdcMZVIoKJLM38LJ6s4kGlTzzzzzzzzzygNE8gIFEHEFIr9AACx/JF5s+ZPkGlTzzzzzzzzzygMAEGFL3cEQUlEPEEE0sPIObGUEGlTzzzzzzzzzygP8A9+CVCYAcs9sRgTTDx1PRAEA/BpU8888888888oBNQVVs8999998XDCGCHAizhcQOCpU8888888888pnq889w0998898XDCBjwJAAAAD1wrU8888888888oD8999ZU38Y098XDAQ+GBLAAAAAUiU8888888888oD8989+ZcJH998XDAATGyCIAAAA+DU8888888888oD898HQYE8Y998XDAAARLiHAAAA+DU8888888888oD899YXs98c998XDAAAAmClIAAA+DU8888888888oD8999M2oTx498XDAAAAAoy4AAA+DU8888888888oD8999otl8c998XDAAAAADKQLAA+DU8888888888oB899998999998XLCAAAAAALjAAW/U8888888888la8wwwwwwwwww4YihBBBBBBxhBB2hU8888888888GnBNNBBBBBNNJBqFC2GACyCCCCCdhU8888888888Bu8/wD/AKsZYb//AP8AalAx0JKLzNwwwwhnPPPPPPPPPPKAYP8A/wD2TLW//wD/AOpQN1Vc4ABwMP6ODzzzzzzzzzzyy0X/APKWKXq//wD/AOpSjJrEIWwcMN4R7zzzzzzzzzzzyyMn9BJZYI7/AP8A6lKHuzAig8wwiYXPPPPPPPPPPPPLIXFv/wCScX//AP8A6lBnoww7D3vhBEvPPPPPPPPPPPPPPGxP/wBr7sn/AP8A6lGDAAgUKwQsMPPPPPPPPPPPPPPPPB7yQv8A8E/7/wDqUHfqeJAIa6cM8888888888888888s2yC2/8AxTf/AOpQ7Io8woOihzzzzzzzzzzzzzzzzzzyyCFMn/8AEB/qUDD+SDIzIc888888888888888888888sR6h//e/qUDDDKHRwc8888888888888888888888888TdKm9qUDDGM5ac8888888888888888888888888sMivpJqRCZ+M888888888888888888888888888888s1KrIrg8M888888888888888888888888888888888s9dYM8888888888888888888840288888888888808w084604081k04w0408888/9oACAEDEwE/EP8A1UHonJGne7befpbhN6QJD9cEyj6f2doKcYiA4B0JP65Sbsmnik0VPWqkQxRPSpkRKhWm8FSEJRQPolCCiZUYxEZ20kTr4oIx8xrigbLoVv1mjniOhO+VgI70laMNMrlE5ygXg6uE+jyp/Si/fTLigR8OpFX4aCxF8nUdhrdBzHyxwRqjwUDGOF/aMYEiyvO1Cd8sDXlQytPtCZKc3Oind7J4Q+JFvCfCPOds6cDplHrSJTxdQUEC4Zi2qyTzOtXhE2tLK4zVCd4CbEfM+nrZEGqfI06DwUwvtVcD+Yo1boOAJWy6Ems0Ld6oCpzMIFUFF2oalOSCcs10hLyy5HfX0aK6j+IO+qdBThlCGkcdIOZ9DSaF05Jt+hYgdKf/AL4b6HveI1ZPhUppKeYKcZBWaHbaUBIJRR0MRVZBskmzYkLVO5jPqZRTJ0Ag0PI6oUFNy5/V7ZlUEnTiiqvGfP4jVugRcJLoCJ2OhbT0eK1XRQfRCF6Lqjz/AIvSeuwCSivh0NqgzohCTRV9+gvW6HQj5/Eat1dlsAoViYKUJ3HFVx7RBWQO1CwwATF9dlIN5QPbKRioFliTB9DxGvIakzc8FsmjiHwBApE0nQSDww69bftOmHdwy1QPPRHKS/zRAepqKvjvYSRohdQhMhD6iRNJ0IKkzY1giN3lgfHbJCjSE26Jqy+cgwdpHHUAAUQ3PVImk6vfVrQNvKTPYD3Yb6W4InUgdNO5MyRNJ2Q8zlwnC2rawr/+x9fEEDQ46DyHkBR72mkTSdgGiiklgekCijQfr4gidE8Ox7zJE0naX2iEwesFMfa8yH9gMQR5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";
    try {
      let link = document.querySelector("link[rel~='icon']");
      if(!link){ link = document.createElement("link"); link.rel="icon"; document.head.appendChild(link); }
      link.href = LOGO;
      let apple = document.querySelector("link[rel='apple-touch-icon']");
      if(!apple){ apple = document.createElement("link"); apple.rel="apple-touch-icon"; document.head.appendChild(apple); }
      apple.href = LOGO;
      document.title = "Ονειροχώρα — Διαχείριση";
    } catch(e){}
  }, []);
  const [booting,setBooting] = useState(!DEMO);
  const [users,setUsers] = useState(DEMO?DEMO_USERS:[]);
  const [kids,setKidsState] = useState(KIDS0);
  const kidsRef = useRef(KIDS0);
  const snapRef = useRef(new Map());
  const roleRef = useRef(null);
  const uidRef = useRef(null);
  const flushTimer = useRef(null), reloadTimer = useRef(null);
  const flushing = useRef(false), dirty = useRef(false);
  const [tmVer,setTmVer] = useState(0);                // αλλάζει όταν ενημερώνονται τα τμήματα (ώστε να ξαναζωγραφιστεί η σελίδα)
  const [syncState,setSyncState] = useState("idle");   // idle | saving | saved | error
  const [syncErr,setSyncErr] = useState("");

  // Δοκιμαστική λειτουργία: οι γονείς του Μητρώου μπορούν να συνδεθούν τοπικά
  const allUsers = [
    ...users,
    ...kids.filter(k=>k.parent_username && k.parent_password && !users.some(u=>u.username===k.parent_username)).map(k=>{
      const nm = k.mit_name || k.pat_name || "Γονέας";
      return { id:"kid-"+k.id, username:k.parent_username, password:k.parent_password, role:"parent", name:nm, initials:nm.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase(), child_id:k.id };
    }),
  ];

  // ΑΠΟΘΗΚΕΥΣΗ: κάθε αλλαγή στα παιδιά πηγαίνει αυτόματα στη βάση (μετά από ~0,5″)
  const runFlush = async () => {
    if(!sb || !roleRef.current || roleRef.current==="parent") return;
    if(flushing.current){ dirty.current = true; return; }
    flushing.current = true; dirty.current = false;
    setSyncState("saving");
    try {
      await sbFlushKids(kidsRef.current, snapRef.current, roleRef.current);
      setSyncErr("");
      setSyncState(dirty.current ? "saving" : "saved");
      if(!dirty.current) setTimeout(()=>setSyncState(x=>x==="saved"?"idle":x), 2500);
    } catch(e) {
      setSyncErr(e.message||String(e)); setSyncState("error");
    } finally {
      flushing.current = false;
      if(dirty.current){ clearTimeout(flushTimer.current); flushTimer.current = setTimeout(runFlush, 300); }
    }
  };
  const editSeq = useRef(0);   // μετράει τις τοπικές αλλαγές· αν μια ανανέωση από τη βάση «πιάσει» αλλαγή στη μέση, πετιέται (ώστε να μην επιστρέψει παλιά τιμή)
  const setKids = (next) => {
    const val = typeof next==="function" ? next(kidsRef.current) : next;
    editSeq.current++;
    kidsRef.current = val; setKidsState(val);
    if(sb && roleRef.current && roleRef.current!=="parent"){
      dirty.current = true; setSyncState("saving");
      clearTimeout(flushTimer.current); flushTimer.current = setTimeout(runFlush, 500);
    }
  };
  const reloadKids = async () => {
    if(!sb || !roleRef.current || flushing.current || dirty.current) return;
    const seq = editSeq.current;
    try {
      const r = await sbLoadKids(roleRef.current);
      if(flushing.current || dirty.current || seq!==editSeq.current) return;
      kidsRef.current = r.kids; snapRef.current = r.snap; setKidsState(r.kids);
    } catch(e) { console.error(e); }
  };
  const scheduleReload = () => { clearTimeout(reloadTimer.current); reloadTimer.current = setTimeout(reloadKids, 700); };
  const reloadTmimata = async () => { if(sb){ try { await sbLoadTmimata(); } catch(e){ console.error(e); } } setTmVer(v=>v+1); };
  // Διαγραφή παιδιού: καθαρίζει και τους λογαριασμούς γονέα που έδειχναν σε αυτό
  const onDeleteKid = async (k) => {
    if(DEMO || !sb) return;
    const kid = Number(k.id);
    const affected = users.filter(u=>u.role==="parent" && childIdsOf(u).includes(kid));
    for(const u of affected){
      const rest = childIdsOf(u).filter(id=>id!==kid);
      if(rest.length) await sbAdmin("update",{ id:u.id, child_ids:rest });
      else await sbAdmin("delete",{ id:u.id });
    }
    if(affected.length) await reloadUsers();
  };
  const reloadUsers = async () => {
    if(!sb) return;
    const { data, error } = await sb.from("profiles").select("*").order("created_at");
    if(error) throw error;
    setUsers(data.map(toUser));
  };

  // Είσοδος μετά από επιτυχή σύνδεση: φορτώνει προφίλ, παιδιά, μηνύματα
  const enter = async (uid) => {
    const { data:p, error } = await sb.from("profiles").select("*").eq("id",uid).maybeSingle();
    if(error || !p){
      await sb.auth.signOut();
      throw new Error("Ο λογαριασμός δεν έχει ακόμα δικαιώματα πρόσβασης. Επικοινωνήστε με τη Διοίκηση.");
    }
    try { await sbLoadTmimata(); } catch(e){ console.error(e); }   // πρώτα τα τμήματα (τα χρειάζονται όλα τα υπόλοιπα)
    const u = toUser(p);
    roleRef.current = u.role; uidRef.current = u.id;
    const [kr, msgsRes, profs] = await Promise.all([
      sbLoadKids(u.role),
      sb.from("pt_messages").select("*").order("created_at",{ascending:false}).limit(300),
      u.role==="admin" ? sb.from("profiles").select("*").order("created_at") : Promise.resolve({ data:[] }),
    ]);
    if(msgsRes.error) throw msgsRes.error;
    kidsRef.current = kr.kids; snapRef.current = kr.snap; setKidsState(kr.kids);
    PT_MESSAGES.setAll(msgsRes.data||[]);
    setUsers((profs.data||[]).map(toUser));
    setUser(u);
    setPage(u.role==="parent"?"parent_portal":"dashboard");
  };
  const resetSession = () => {
    roleRef.current = null; uidRef.current = null;
    clearTimeout(flushTimer.current); clearTimeout(reloadTimer.current);
    dirty.current = false; flushing.current = false;
    kidsRef.current = []; snapRef.current = new Map(); setKidsState([]);
    PT_MESSAGES.setAll([]); STAFF_CHAT.setAll([], null); setUsers([]); setUser(null); setPage("dashboard"); setSyncState("idle");
  };

  // Εκκίνηση: αν υπάρχει ήδη συνδεδεμένη συνεδρία, μπαίνουμε κατευθείαν
  useEffect(()=>{
    if(DEMO) return;
    let alive = true;
    sb.auth.getSession()
      .then(async ({ data })=>{ if(data.session && alive){ try { await enter(data.session.user.id); } catch(e){ console.error(e); } } })
      .catch(()=>{})
      .finally(()=>{ if(alive) setBooting(false); });
    const { data:sub } = sb.auth.onAuthStateChange((ev)=>{ if(ev==="SIGNED_OUT" && alive && roleRef.current) resetSession(); });
    return ()=>{ alive=false; sub.subscription.unsubscribe(); };
  },[]);

  // Ζωντανή ενημέρωση: αλλαγές από άλλους χρήστες εμφανίζονται χωρίς ανανέωση σελίδας
  useEffect(()=>{
    if(DEMO || !user) return;
    const ch = sb.channel("oneiro-live")
      .on("postgres_changes",{ event:"INSERT", schema:"public", table:"pt_messages" }, pl=>PT_MESSAGES.receive(pl.new, uidRef.current))
      .on("postgres_changes",{ event:"UPDATE", schema:"public", table:"pt_messages" }, pl=>PT_MESSAGES.receiveUpdate(pl.new))
      .on("postgres_changes",{ event:"INSERT", schema:"public", table:"staff_messages" }, pl=>STAFF_CHAT.receive(pl.new))
      .on("postgres_changes",{ event:"UPDATE", schema:"public", table:"staff_messages" }, pl=>STAFF_CHAT.receiveUpdate(pl.new))
      .on("postgres_changes",{ event:"*", schema:"public", table:"kids" }, scheduleReload)
      .on("postgres_changes",{ event:"*", schema:"public", table:"daily_reports" }, scheduleReload)
      .on("postgres_changes",{ event:"*", schema:"public", table:"tmimata" }, ()=>{ sbLoadTmimata().then(()=>setTmVer(v=>v+1)).catch(()=>{}); })
      .subscribe();
    const onVis = () => { if(document.visibilityState==="visible") scheduleReload(); };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{ document.removeEventListener("visibilitychange", onVis); sb.removeChannel(ch); };
  },[user&&user.id]);

  // Προειδοποίηση αν κλείσει η σελίδα ενώ κάτι δεν έχει αποθηκευτεί ακόμα
  useEffect(()=>{
    const h = (e) => { if(dirty.current || flushing.current || syncState==="error"){ e.preventDefault(); e.returnValue=""; } };
    window.addEventListener("beforeunload", h);
    return ()=>window.removeEventListener("beforeunload", h);
  },[syncState]);

  const [pushNotifs, setPushNotifs] = useState([]);
  const [staffUnread, setStaffUnread] = useState(0);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [ptMsgsForPanel, setPtMsgsForPanel] = useState(PT_MESSAGES.list);

  // Keep the bell panel in sync with the shared parent-teacher message store
  useEffect(()=>{
    const unsub = PT_MESSAGES.subscribe(()=>setPtMsgsForPanel([...PT_MESSAGES.list]));
    return unsub;
  },[]);

  const recentPtMsgs = ptMsgsForPanel.filter(m=>{
    if(!user || m.from_role!=="parent") return false;
    if(user.role==="admin"||user.role==="secretary") return true;
    if(user.role==="teacher") return m.tmima===(user.tmima_id||user.tmima) || m.to_teacher===user.name;
    return false;
  }).slice(0,8);

  const unreadPtCount = recentPtMsgs.filter(m=>!m.read).length;

  const addPush = (icon, bg, title, body) => {
    const n = {id:Date.now(), icon, bg, title, body, time:"Μόλις τώρα"};
    setPushNotifs(p=>[n,...p.slice(0,4)]);
    setTimeout(()=>setPushNotifs(p=>p.filter(x=>x.id!==n.id)), 8000);
  };

  const dismissPush = (id) => setPushNotifs(p=>p.filter(x=>x.id!==id));

  // Ήχος + ειδοποίηση μέσα στην εφαρμογή για κάθε νέο μήνυμα (προσωπικό ← γονείς, γονείς ← προσωπικό)
  useEffect(()=>{
    if(!user) return;
    if(!DEMO) syncPushIfGranted();      // αυτή η συσκευή δέχεται ειδοποιήσεις για τον χρήστη που μπήκε
    if(user.role==="parent"){
      return PT_MESSAGES.subscribe((evt)=>{
        if(!evt || evt.type!=="new" || !evt.msg || evt.msg.from_role==="parent") return;
        const m = evt.msg;
        addPush("✉️","#E8F4E8",`Νέο μήνυμα από ${m.from_name||"την Ονειροχώρα"}`, (m.text||"").slice(0,60)+((m.text||"").length>60?"...":""));
        playNotifSound();
      });
    }
    if(!(user.role==="admin"||user.role==="secretary"||user.role==="teacher")) return;
    STAFF_CHAT.load(user.id);
    const unsubChat = STAFF_CHAT.subscribe((evt)=>{
      setStaffUnread(STAFF_CHAT.unreadCount());
      if(!evt || evt.type!=="new" || !evt.msg) return;
      const m = evt.msg;
      addPush("💬","#E6F4FA", m.to_user ? `Μήνυμα από ${m.from_name}` : `${m.from_name} · Όλο το προσωπικό`, (m.text||"").slice(0,60)+((m.text||"").length>60?"...":""));
      playNotifSound();
    });
    let initial = true;
    const unsub = PT_MESSAGES.subscribe((evt)=>{
      if(initial) return;
      if(!evt || evt.type!=="new" || !evt.msg || evt.msg.from_role!=="parent") return;
      const latest = evt.msg;
      const myTmima = user.tmima_id || user.tmima;
      const forMe = user.role==="admin"||user.role==="secretary"
        || (user.role==="teacher" && (latest.tmima===myTmima || latest.to_teacher===user.name));
      if(forMe){
        addPush("✉️","#E8F4E8",`Νέο μήνυμα από ${latest.from_name}`, latest.text.slice(0,60)+(latest.text.length>60?"...":""));
        playNotifSound();
      }
    });
    initial = false;
    return ()=>{ unsub(); unsubChat(); };
  },[user]);

  const logout = async () => {
    URL_CACHE.clear(); FILE_CACHE.clear();
    if(sb){
      if(dirty.current || flushing.current){ try { await runFlush(); } catch {} }
      await dropPushOnLogout();
      try { await sb.auth.signOut(); } catch {}
      resetSession();
    } else { setUser(null); setPage("dashboard"); }
  };

  if(booting) return (
    <>
      <style>{CSS}</style>
      <div className="boot"><div className="boot-spin"/><div>Φόρτωση…</div></div>
    </>
  );

  if(!user) return (
    <>
      <style>{CSS}</style>
      <Login users={allUsers} onLogin={DEMO ? (u=>{ setUser(u); setPage(u.role==="parent"?"parent_portal":"dashboard"); }) : enter}/>
    </>
  );

  if(user.role==="parent") return (
    <>
      <style>{CSS}</style>
      <div style={{display:"flex",flexDirection:"column",height:"100vh"}}>
        <div className="topbar">
          <div className="topbar-l"><h1>Ονειροχώρα</h1><p>Καλωσήρθατε, {user.name}</p></div>
          <div className="topbar-r">
            <span className="top-date"><Ico n="calendar" s={14}/>{new Date().toLocaleDateString("el-GR")}</span>
            <button className="sb-logout" style={{width:"auto",padding:"8px 16px",background:"#fff",color:"var(--text2)",border:"1px solid var(--beige3)"}} onClick={()=>setShowPw(true)}><Ico n="key" s={16}/>Κωδικός</button>
            <button className="sb-logout" style={{width:"auto",padding:"8px 16px",background:"#fff",color:"var(--text2)",border:"1px solid var(--beige3)"}} onClick={logout}><Ico n="logout" s={16}/>Έξοδος</button>
          </div>
        </div>
        <div className="notif-center">
          {pushNotifs.map(n=>(
            <div key={n.id} className="push-notif">
              <div className="push-icon" style={{background:n.bg}}>{n.icon}</div>
              <div style={{flex:1,minWidth:0}}>
                <div className="push-title">{n.title}</div>
                <div className="push-body">{n.body}</div>
                <div className="push-time">{n.time}</div>
              </div>
              <button className="push-close" onClick={()=>dismissPush(n.id)}>✕</button>
            </div>
          ))}
        </div>
        <div className="parent-content"><div style={{maxWidth:680,margin:"0 auto"}}><PushBanner/></div><ParentPortal user={user} kids={kids}/></div>
        {showPw && <ChangePassword user={user} onClose={()=>setShowPw(false)}/>}
      </div>
    </>
  );

  const NAV = [
    { key:"dashboard",    ico:"home",  label:"Αρχική",             roles:["admin","secretary","teacher"] },
    { key:"mitroo",       ico:"clipboard",  label:"Μητρώο",              roles:["admin","secretary","teacher"] },
    { key:"parousies",    ico:"check",   label:"Παρουσίες",           roles:["admin","secretary","teacher"] },
    { key:"deltion",      ico:"filetext",  label:"Ημερήσιο Δελτίο",    roles:["teacher","admin","secretary"] },
    { key:"istoriko",     ico:"clock",  label:"Ιστορικό",            roles:["admin","secretary"] },
    { key:"gallery",      ico:"image",  label:"Gallery",             roles:["admin","secretary","teacher"] },
    { key:"anakoinoseis", ico:"megaphone",  label:"Ανακοινώσεις",    roles:["admin","secretary","teacher"] },
    { key:"epikoinonia",  ico:"message",   label:"Επικοινωνία",         roles:["admin","secretary","teacher"] },
    { key:"synomilia",    ico:"users",     label:"Συνομιλία προσωπικού", roles:["admin","secretary","teacher"], badge: staffUnread||null },
    { key:"calendar",     ico:"calendar",  label:"Ημερολόγιο",          roles:["admin","secretary","teacher"] },
    { key:"dromologia",   ico:"bus",  label:"Δρομολόγια",          roles:["admin","secretary"] },
    { key:"oikonomika",   ico:"euro",   label:"Οικονομικά",          roles:["admin","secretary"] },
    { key:"programma",    ico:"grid",  label:"Πρόγραμμα",           roles:["admin","secretary","teacher"] },
    { key:"menu",         ico:"utensils",  label:"Μενού φαγητού",   roles:["admin","secretary","teacher"] },
    { key:"anafores",     ico:"chart",  label:"Αναφορές",            roles:["admin","secretary"] },
    { key:"tmimata",      ico:"smile",  label:"Τμήματα",              roles:["admin"] },
    { key:"xristes",      ico:"users",  label:"Χρήστες",              roles:["admin"] },
  ];

  const TITLES = {
    dashboard:"Αρχική", mitroo:"Μητρώο", parousies:"Παρουσίες",
    deltion:"Ημερήσιο Δελτίο", gallery:"Gallery Φωτογραφιών", epikoinonia:"Επικοινωνία", synomilia:"Συνομιλία προσωπικού",
    calendar:"Ημερολόγιο", dromologia:"Δρομολόγια",
    istoriko:"Ιστορικό", anakoinoseis:"Ανακοινώσεις", menu:"Μενού φαγητού",
    oikonomika:"Οικονομικά", programma:"Πρόγραμμα", anafores:"Αναφορές",
    tmimata:"Τμήματα", xristes:"Διαχείριση Χρηστών",
  };

  const SUBS = {
    dashboard:"Καλημέρα — "+todayGR, mitroo:`${kids.length} εγγεγραμμένα παιδιά — αλφαβητική σειρά`,
    parousies:"Παρουσίες "+new Date().toLocaleDateString("el-GR"),
    deltion:"Ενημέρωση γονέων σήμερα", gallery:"Φωτογραφίες & βίντεο",
    epikoinonia:"Μηνύματα προς γονείς", synomilia:"Μηνύματα μεταξύ Διοίκησης, Γραμματείας και δασκάλων", calendar:"Εκδηλώσεις & ημερολόγιο",
    academy:"Εκπαιδευτικό υλικό", dromologia:"Διαχείριση δρομολογίων",
    oikonomika:"Δίδακτρα & πληρωμές", programma:"Εβδομαδιαίο πρόγραμμα",
    istoriko:"Απουσίες & ημερήσια δελτία ανά μήνα", anakoinoseis:"Ενημερώσεις προς όλους", menu:"Εβδομαδιαίο μενού",
    anafores:"Στατιστικά & εξαγωγές",
    xristes:"Λογαριασμοί προσωπικού & γονέων",
  };

  const visNav = NAV.filter(n=>n.roles.includes(user.role));

  return (
    <>
      <style>{CSS}</style>
      <div className="shell">
        {/* Mobile overlay */}
        {!sbCollapsed && <div className="mobile-overlay" onClick={()=>setSbCollapsed(true)}/>}
        {/* SIDEBAR */}
        <div className={`sidebar ${sbCollapsed?"collapsed":""}`}>
          <button className="sb-toggle" onClick={()=>setSbCollapsed(!sbCollapsed)} title={sbCollapsed?"Άνοιγμα μενού":"Σύμπτυξη μενού"} aria-label="Εναλλαγή μενού">
            <Ico n={sbCollapsed?"chevR":"chevL"} s={14} sw={2.4}/>
          </button>
          <div className="sb-head">
            <div className="sb-brand">
              <div className="sb-icon" style={{padding:4}}><img src="data:image/jpeg;base64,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kHuACbARjDHmUCoU2uAIOid6bqh/lng0wCn4EwvMsKhpFAOoKakibHEGkWqOGxiTAAeF0rkQiAcHcFwQai/eaKoRqqIuprjUpERgN1Yyyt7dYN1ItTx8o1zjYpYruZT9WFAEyagKSoKI61ot2NgmjXmkms/5sgZGajrBEWzFraLMqky1EJBeqOiHYMdiKQoVk2MWuGnjvERCAgRMCJRaFRo7dYN1ItTx8jOX2FpKjS9quqQFlmNFTtK6ZT3gKVoqCgW6GaHBgUD/AEH+/wCi45TlgZUkCsvSyS5Wn4U+vVExvqXR3+PWDdSLU8fH/fM3CpNMAAn5JRzikg0PGoOUwZzGmHm5UkA3+lFEFBpBrBoTxlPTCrk1CZivVN4zumn6+RMtHIin9yoNBuInx8OsG6kWp4+F7InQXlfyDXV4qkxQMSwqtKas0bWbhs0QOEWZzwqH+qQ6eGZtArmiVyfSNTRFdQWvmv6EzpBTq+EYtynHVHMgJCYIIja/frBupFqeO8Ra3dMXrE6lDAAsMyo7T0KuCl7FOgUoor1CwISCASA/2LiAaRcRJGB1jNrhgtGibLzpm/lmhziqDPOkXpzBZJ7gvD4d2sG6kWp47o81sqsCkwekU06B/aiZYo2FMW3u8yzFyjoVpzwoA/3HkBYqTaOZoHABnHDSXtim8YK1SwRT+AezLRI7rVBmxqxzPZrBupFqeOyhwVpe54LUClgEIcNSYrginRbCJvIQDEXpqNuttZQAYQA/3ggxDgzBTkf2IVeyRh/7qXBHBAaamFkKd7xDV4MnCPajiqx6awbqRelZ0q6rS/qaDiJZeU8guAyCcXjUc9i8vgiDtzNzk+khom8LD3X/AII2CJQQ4UeOikSz5gTiI1nZJizQyETSUmBT0Rt5MfBkLEwqkg9IRGyCCIwHAKKSovivCdAWgU4CZwRB2SZEHK43L3BNxHod/EM7gmIG1SbzT/wzURKCHUaPiRC24NUVfjgOAONSgLF2wCnB06kSDUjkCLuha2jIXxRh1cDgGQYOmwGsaTeZn/ihJCJQQCp+lZzmmNU3O20GbU1juhTB4GJROiAsRsDZ14/8c3/pP//aAAwDAQMCEAMQAAAQ88888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888888884wwwwwwww088888888888888888888888884+wIFlEH5Z0FVwLMH4w8888888888888888884wGcc+fQhxzjjhRxBx1ruJTEw888888888888844XPFRilO//AP8A/wD/AP8A/wD/APxQAcaBiZcNPPPPPPPPPPFo9ExQv/0gSTSzQTCTiWGf/wD/APBibPU8888888888IDAiwuKeMD7C6TkimZSWDeAB/8A/wAH1TzzzzzzzzzygMUILK4CdcMZVIoKJLM38LJ6s4kGlTzzzzzzzzzygNE8gIFEHEFIr9AACx/JF5s+ZPkGlTzzzzzzzzzygMAEGFL3cEQUlEPEEE0sPIObGUEGlTzzzzzzzzzygP8A9+CVCYAcs9sRgTTDx1PRAEA/BpU8888888888oBNQVVs8999998XDCGCHAizhcQOCpU8888888888pnq889w0998898XDCBjwJAAAAD1wrU8888888888oD8999ZU38Y098XDAQ+GBLAAAAAUiU8888888888oD8989+ZcJH998XDAATGyCIAAAA+DU8888888888oD898HQYE8Y998XDAAARLiHAAAA+DU8888888888oD899YXs98c998XDAAAAmClIAAA+DU8888888888oD8999M2oTx498XDAAAAAoy4AAA+DU8888888888oD8999otl8c998XDAAAAADKQLAA+DU8888888888oB899998999998XLCAAAAAALjAAW/U8888888888la8wwwwwwwwww4YihBBBBBBxhBB2hU8888888888GnBNNBBBBBNNJBqFC2GACyCCCCCdhU8888888888Bu8/wD/AKsZYb//AP8AalAx0JKLzNwwwwhnPPPPPPPPPPKAYP8A/wD2TLW//wD/AOpQN1Vc4ABwMP6ODzzzzzzzzzzyy0X/APKWKXq//wD/AOpSjJrEIWwcMN4R7zzzzzzzzzzzyyMn9BJZYI7/AP8A6lKHuzAig8wwiYXPPPPPPPPPPPPLIXFv/wCScX//AP8A6lBnoww7D3vhBEvPPPPPPPPPPPPPPGxP/wBr7sn/AP8A6lGDAAgUKwQsMPPPPPPPPPPPPPPPPB7yQv8A8E/7/wDqUHfqeJAIa6cM8888888888888888s2yC2/8AxTf/AOpQ7Io8woOihzzzzzzzzzzzzzzzzzzyyCFMn/8AEB/qUDD+SDIzIc888888888888888888888sR6h//e/qUDDDKHRwc8888888888888888888888888TdKm9qUDDGM5ac8888888888888888888888888sMivpJqRCZ+M888888888888888888888888888888s1KrIrg8M888888888888888888888888888888888s9dYM8888888888888888888840288888888888808w084604081k04w0408888/9oACAEDEwE/EP8A1UHonJGne7befpbhN6QJD9cEyj6f2doKcYiA4B0JP65Sbsmnik0VPWqkQxRPSpkRKhWm8FSEJRQPolCCiZUYxEZ20kTr4oIx8xrigbLoVv1mjniOhO+VgI70laMNMrlE5ygXg6uE+jyp/Si/fTLigR8OpFX4aCxF8nUdhrdBzHyxwRqjwUDGOF/aMYEiyvO1Cd8sDXlQytPtCZKc3Oind7J4Q+JFvCfCPOds6cDplHrSJTxdQUEC4Zi2qyTzOtXhE2tLK4zVCd4CbEfM+nrZEGqfI06DwUwvtVcD+Yo1boOAJWy6Ems0Ld6oCpzMIFUFF2oalOSCcs10hLyy5HfX0aK6j+IO+qdBThlCGkcdIOZ9DSaF05Jt+hYgdKf/AL4b6HveI1ZPhUppKeYKcZBWaHbaUBIJRR0MRVZBskmzYkLVO5jPqZRTJ0Ag0PI6oUFNy5/V7ZlUEnTiiqvGfP4jVugRcJLoCJ2OhbT0eK1XRQfRCF6Lqjz/AIvSeuwCSivh0NqgzohCTRV9+gvW6HQj5/Eat1dlsAoViYKUJ3HFVx7RBWQO1CwwATF9dlIN5QPbKRioFliTB9DxGvIakzc8FsmjiHwBApE0nQSDww69bftOmHdwy1QPPRHKS/zRAepqKvjvYSRohdQhMhD6iRNJ0IKkzY1giN3lgfHbJCjSE26Jqy+cgwdpHHUAAUQ3PVImk6vfVrQNvKTPYD3Yb6W4InUgdNO5MyRNJ2Q8zlwnC2rawr/+x9fEEDQ46DyHkBR72mkTSdgGiiklgekCijQfr4gidE8Ox7zJE0naX2iEwesFMfa8yH9gMQR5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" alt="Ονειροχώρα" style={{width:"100%",height:"100%",objectFit:"contain"}}/></div>
              <div><h2>Ονειροχώρα</h2><span>Βρεφονηπιακός Σταθμός</span></div>
            </div>
          </div>
          <div className="sb-user">
            <div className="sb-av">{user.initials}</div>
            <div><div className="sb-uname">{user.name}</div>
              <div className="sb-urole">{user.role==="admin"?"Διοίκηση":user.role==="secretary"?"Γραμματεία":`Εκπαιδευτικός${tmName(user.tmima_id)?" · "+tmName(user.tmima_id):""}`}</div>
            </div>
          </div>
          <nav className="sb-nav">
            <div className="sb-section">Κύριο Μενού</div>
            {visNav.map(item=>(
              <div key={item.key} role="button" tabIndex={0} className={`nav-item ${page===item.key?"active":""}`} onClick={()=>{setPage(item.key); if(window.innerWidth<=820) setSbCollapsed(true);}} onKeyDown={e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); setPage(item.key); if(window.innerWidth<=820) setSbCollapsed(true);} }} title={item.label}>
                <span className="nav-ico"><Ico n={item.ico} s={19}/></span>
                <span className="nav-label">{item.label}</span>
                {item.badge?<span className="nav-badge">{item.badge}</span>:null}
              </div>
            ))}
          </nav>
          <div className="sb-foot">
            <button className="sb-logout" onClick={()=>setShowPw(true)} title="Αλλαγή κωδικού" style={{marginBottom:6}}><Ico n="key" s={17}/><span className="sb-logout-label">Αλλαγή κωδικού</span></button>
            <button className="sb-logout" onClick={logout} title="Αποσύνδεση"><Ico n="logout" s={17}/><span className="sb-logout-label">Αποσύνδεση</span></button>
          </div>
        </div>

        {/* MAIN */}
        <div className="main">
          <div className="topbar">
            <div className="topbar-lw">
              <button className="mobile-menu-btn" onClick={()=>setSbCollapsed(false)} aria-label="Άνοιγμα μενού" title="Μενού"><Ico n="menu" s={21}/></button>
              <div className="topbar-l">
                <h1>{TITLES[page]}</h1>
                <p>{SUBS[page]}</p>
              </div>
            </div>
            <div className="topbar-r">
              {!DEMO && syncState!=="idle" && (
                <span className={`sync-chip sync-${syncState}`} onClick={syncState==="error"?runFlush:undefined} title={syncState==="error"?("Πατήστε για νέα προσπάθεια. "+syncErr):""}>
                  {syncState==="saving"?"Αποθηκεύεται…":syncState==="saved"?"✓ Αποθηκεύτηκε":"⚠ Δεν αποθηκεύτηκε — πατήστε"}
                </span>
              )}
              {DEMO && <span className="demo-chip" title="Δοκιμαστικά δεδομένα — δεν είναι πραγματικά παιδιά">ΔΟΚΙΜΑΣΤΙΚΑ</span>}
              <GlobalSearch kids={kids} setPage={setPage}/>
              <span className="top-date"><Ico n="calendar" s={14}/>{new Date().toLocaleDateString("el-GR")}</span>
              <div style={{position:"relative"}}>
                <button className="top-notif" title="Ειδοποιήσεις" onClick={()=>setShowNotifPanel(!showNotifPanel)}>
                  <Ico n="bell" s={19}/>{unreadPtCount>0 && <span className="notif-dot"/>}
                </button>
                {showNotifPanel && (
                  <>
                    <div className="gsearch-overlay" onClick={()=>setShowNotifPanel(false)}/>
                    <div className="gsearch-results" style={{width:360}}>
                      <div className="gsr-header" style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <span><Ico n="bell" s={16}/>Ειδοποιήσεις</span>
                        {unreadPtCount>0 && <span className="badge b-red" style={{fontSize:10}}>{unreadPtCount} νέα</span>}
                      </div>
                      {(user.role==="admin"||user.role==="secretary"||user.role==="teacher") && recentPtMsgs.length>0 ? (
                        recentPtMsgs.map(m=>(
                          <div key={m.id} className="gsr-item" onClick={()=>{setPage("epikoinonia");setShowNotifPanel(false);}}>
                            <div className="gsr-av" style={{background:mkColor(m.from_name)}}>{m.from_name.charAt(0)}</div>
                            <div style={{flex:1,minWidth:0}}>
                              <div className="gsr-name">{m.from_name}</div>
                              <div className="gsr-meta">Γονέας του/της {m.child_name}</div>
                              <div className="gsr-match" style={{color:"var(--text2)",fontWeight:400}}>{m.text.slice(0,50)}{m.text.length>50?"...":""}</div>
                            </div>
                            {!m.read && <span style={{width:8,height:8,borderRadius:"50%",background:"var(--red)",flexShrink:0}}/>}
                          </div>
                        ))
                      ) : (
                        <div className="gsr-empty">
                          <div style={{fontSize:28,marginBottom:6}}>🔕</div>
                          <div>Καμία ειδοποίηση αυτή τη στιγμή</div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          {/* PUSH NOTIFICATION CENTER */}
          <div className="notif-center">
            {pushNotifs.map(n=>(
              <div key={n.id} className="push-notif">
                <div className="push-icon" style={{background:n.bg}}>{n.icon}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div className="push-title">{n.title}</div>
                  <div className="push-body">{n.body}</div>
                  <div className="push-time">{n.time}</div>
                </div>
                <button className="push-close" onClick={()=>dismissPush(n.id)}>✕</button>
              </div>
            ))}
          </div>
          <div className="content">
            <PushBanner/>
            {page==="dashboard"   && <Dashboard   user={user} kids={kids} setPage={setPage}/>}
            {page==="mitroo"      && <Paidia      user={user} kids={kids} setKids={setKids} onDeleteKid={onDeleteKid} onCreateParent={DEMO ? (async()=>{}) : (d=>sbAdmin("create",{ ...d, child_ids:[d.child_id], role:"parent", initials:(d.name||"?").split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase() }))}/>}
            {page==="parousies"   && <Parousies   user={user} kids={kids} setKids={setKids}/>}
            {page==="deltion"     && <Deltion     user={user} kids={kids} setKids={setKids}/>}
            {page==="gallery"     && <Gallery     user={user} kids={kids}/>}
            {page==="istoriko"    && <Istoriko    user={user} kids={kids}/>}
            {page==="anakoinoseis" && <Anakoinoseis user={user}/>}
            {page==="menu"        && <Menou       user={user}/>}
            {page==="epikoinonia" && <Epikoinonia user={user} kids={kids}/>}
            {page==="synomilia"   && <StaffChat user={user}/>}
            {page==="calendar"    && <Calendar    user={user}/>}
            {page==="dromologia"  && <Dromologia/>}
            {page==="oikonomika"  && <Oikonomika  user={user} kids={kids} setKids={setKids}/>}
            {page==="programma"   && <Programma user={user}/>}
            {page==="anafores"    && <Anafores    kids={kids} user={user} users={users}/>}
            {page==="tmimata"     && <Tmimata user={user} kids={kids} setKids={setKids} users={users} reload={reloadTmimata} onDeleteKid={onDeleteKid}/>}
            {page==="xristes"     && <Xristes     users={users} setUsers={setUsers} currentUser={user} kids={kids} reloadUsers={reloadUsers}/>}
          </div>
        </div>
      </div>
      {showPw && <ChangePassword user={user} onClose={()=>setShowPw(false)}/>}
    </>
  );
}
