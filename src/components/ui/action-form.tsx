"use client";
import { useRef,useState,type ReactNode } from "react";
import { useRouter } from "next/navigation";
export function ActionForm({action,children,className,resetOnSuccess=false}:{action:(data:FormData)=>Promise<void>;children:ReactNode;className?:string;resetOnSuccess?:boolean}){
 const router=useRouter();const lock=useRef(false);const [pending,setPending]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 return <form onSubmit={async event=>{event.preventDefault();if(lock.current)return;const form=event.currentTarget;const data=new FormData(form);lock.current=true;setPending(true);setMessage("");try{await action(data);setError(false);setMessage("Saved successfully.");if(resetOnSuccess)form.reset();router.refresh();}catch(e){setError(true);setMessage(e instanceof Error?e.message:"Unable to save. Please try again.");}finally{lock.current=false;setPending(false);}}}>
 <fieldset disabled={pending} className={className}>{children}</fieldset>{pending&&<p className="mt-2 text-xs text-slate-600">Saving…</p>}{message&&<p role={error?"alert":"status"} className={`mt-2 text-sm ${error?"text-red-700":"text-green-700"}`}>{message}</p>}</form>;
}
