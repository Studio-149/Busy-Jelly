import type {Problem} from "./config.ts";

export const SESSION_AGE=18000, LAST_PLAYBACK_AGE=36000;
export function sessionDelay(elapsed:number):number{
 // Quiet on slow devices and when the reply is expensive, responsive on a healthy LAN.
 return Math.max(3000,Math.min(8000,elapsed));
}
export function sessionRetry(issue:Problem,failures:number):number{
 return issue==="OFFLINE"||issue==="BAD REPLY"?Math.min(8000,2500*failures)
  :issue==="AUTH FAILED"||issue==="WAIT & RETRY"||issue==="REPLY TOO LARGE"?30000:8000;
}
export function sessionState(age:number,active:boolean,issue?:Problem):"fresh"|"recovering"|"unavailable"{
 if(!issue&&age<=SESSION_AGE)return "fresh";
 if(active&&age<=LAST_PLAYBACK_AGE&&(!issue||issue==="OFFLINE"||issue==="BAD REPLY"))return "recovering";
 return "unavailable";
}
