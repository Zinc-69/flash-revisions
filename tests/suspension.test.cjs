const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const app=fs.readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
test('suspension is reversible and does not rewrite due dates or FSRS memory',()=>{assert.match(app,/card\.suspended=card\.suspended!==true/);assert.match(app,/deck\.suspended=deck\.suspended!==true/);assert.match(app,/échéance d’origine est conservée/);assert.doesNotMatch(app,/card\.dueAt\s*=.*suspend/);});
test('normal queue and DS overlay both exclude suspended cards and chapters',()=>{assert.match(app,/function isCardEnabled\(card\)[\s\S]*?card\.suspended !== true && deck\?\.suspended !== true/);assert.match(app,/isCardEnabled\(card\) && \(Number\(card\.dueAt\)/);assert.match(app,/!card \|\| !isCardEnabled\(card\)/);assert.match(app,/cardsOverride\.filter\(isCardEnabled\)/);});
test('white review scopes exclude suspended cards',()=>{assert.match(app,/return allCards\.filter\(isCardEnabled\)/);});

test('isCardEnabled evaluates individual and chapter suspension as expected',()=>{
 const match=app.match(/function isCardEnabled\(card\) \{[^}]+\}/);assert.ok(match,'helper exists');
 const getDeck=id=>({id:'d1',suspended:globalThis.deckSuspended===true});
 const check=new Function('getDeck',`${match[0]}; return isCardEnabled;`)(getDeck);
 globalThis.deckSuspended=false;
 assert.equal(check({id:'c1',deckId:'d1'}),true);
 assert.equal(check({id:'c1',deckId:'d1',suspended:true}),false);
 globalThis.deckSuspended=true;
 assert.equal(check({id:'c1',deckId:'d1'}),false);
 delete globalThis.deckSuspended;
});
