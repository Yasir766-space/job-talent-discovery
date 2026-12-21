import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

test("candidate app inline scripts parse without syntax errors",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match=>! /\bsrc\s*=/.test(match[1]))
  .map(match=>({attrs:match[1],code:match[2].trim()}))
  .filter(item=>item.code);
 assert.ok(scripts.length>0,"expected at least one inline script");
 for(const [index,item] of scripts.entries()){
  assert.doesNotThrow(()=>new vm.Script(item.code,{filename:"public/index.inline."+index+".js"}), "inline script "+index+" must parse");
 }
});
