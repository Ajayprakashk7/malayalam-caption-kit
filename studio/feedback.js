// Voluntary, memory-only session counters. No storage, network, input text,
// identifiers, timestamps, error messages or device information are collected.
(()=>{
  const events=new Set(["view_library","view_compare","view_variation","view_editor","mode_title","mode_lockup","mode_caption","mode_pack","mode_handoff","search_submitted","filter_font","filter_caption","filter_title","filter_all","copy_local_command","download_input"]);
  const operations=new Set(["compare","title","lockup","caption_check","caption_export","production_pack","editor_pack","sample_download"]);
  const outcomes=new Set(["success","error","discarded"]);
  function create(onChange=()=>{}){
    let enabled=false,epoch=0,counts=Object.create(null);
    function notify(){onChange({enabled,actions:Object.values(counts).reduce((a,b)=>a+b,0)});}
    function add(key){counts[key]=Math.min(999,(counts[key]||0)+1);notify();}
    return Object.freeze({
      setEnabled(value){enabled=value===true;epoch++;counts=Object.create(null);notify();},
      clear(){epoch++;counts=Object.create(null);notify();},
      event(name){if(enabled&&events.has(name))add(name);},
      attempt(name){if(!enabled||!operations.has(name))return ()=>{};const started=epoch;let finished=false;add(name+"_attempt");return outcome=>{if(!finished&&enabled&&started===epoch&&outcomes.has(outcome)){finished=true;add(name+"_"+outcome);}};},
      report(){return enabled?{schemaVersion:1,product:"Malayalam Type Studio",scope:"voluntary in-page session; counts only; not telemetry or confirmed adoption",counts:{...counts}}:null;}
    });
  }
  globalThis.MCKFeedback=Object.freeze({create});
})();
