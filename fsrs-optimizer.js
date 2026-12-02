/*
 * FLASH offline FSRS-6 parameter optimizer.
 * Implements the FSRS-RS 6.6.2 data rules, per-grade initial-stability fit,
 * weighted BCE objective, gradient propagation through the FSRS recurrence,
 * Adam, L2 regularization and parameter clipping in local JavaScript.
 *
 * This is a transparent JS implementation of the published FSRS-RS training
 * method, not the compiled Rust crate. Floating point/optimizer RNG and a few
 * preprocessing details can differ from fsrs-rs; never label it bit-identical.
 */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_FSRS_OPTIMIZER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const DEFAULT = [0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542];
  const STDDEV = [6.43,9.66,17.58,27.85,0.57,0.28,0.6,0.12,0.39,0.18,0.33,0.3,0.09,0.16,0.57,0.25,1.03,0.31,0.32,0.14,0.27];
  const N = 21, f32 = Math.fround, S_MIN = 0.001, S_MAX = 100, D_MIN = 1, D_MAX = 10;
  const ZERO = new Float64Array(N);
  const c = value => ({ v: f32(value), g: ZERO });
  const param = (value, index) => { const g = new Float64Array(N); g[index] = 1; return { v: f32(value), g }; };
  function unary(a, value, derivative) { const g = new Float64Array(N); for (let i=0;i<N;i++) g[i]=a.g[i]*derivative; return {v:f32(value),g}; }
  function binary(a,b,value,da,db) { const g = new Float64Array(N); for(let i=0;i<N;i++)g[i]=a.g[i]*da+b.g[i]*db; return {v:f32(value),g}; }
  const add = (a,b) => binary(a,b,a.v+b.v,1,1);
  const sub = (a,b) => binary(a,b,a.v-b.v,1,-1);
  const mul = (a,b) => binary(a,b,a.v*b.v,b.v,a.v);
  const div = (a,b) => binary(a,b,a.v/b.v,1/b.v,-a.v/(b.v*b.v));
  const exp = a => { const y=Math.exp(a.v); return unary(a,y,y); };
  const log = a => unary(a,Math.log(a.v),1/a.v);
  const pow = (a,b) => { const y=Math.pow(a.v,b.v); return binary(a,b,y,b.v*Math.pow(a.v,b.v-1),y*Math.log(a.v)); };
  const neg = a => unary(a,-a.v,-1);
  const clamp = (a,lo,hi) => a.v < lo ? c(lo) : (a.v > hi ? c(hi) : a);
  const max1 = (a) => a.v >= 1 ? a : c(1);
  function curve(w, stability, elapsed) {
    const decay = neg(w[20]);
    const factor = sub(exp(div(c(Math.log(0.9)), decay)), c(1));
    const base = add(mul(div(c(Math.max(0,elapsed)), stability), factor), c(1));
    return pow(base, decay);
  }
  function stepState(state, rating, elapsed, w) {
    if (!state || !(state.s.v > 0)) {
      const s = clamp(w[rating-1], S_MIN, S_MAX);
      const dRaw = add(sub(w[4], exp(mul(w[5], c(rating-1)))), c(1));
      return { s, d: clamp(dRaw,D_MIN,D_MAX) };
    }
    const s = clamp(state.s,S_MIN,S_MAX), d = clamp(state.d,D_MIN,D_MAX);
    const r = curve(w,s,elapsed);
    let nextS;
    if (elapsed === 0) {
      let factor = mul(exp(mul(w[17],add(c(rating-3),w[18]))),pow(s,neg(w[19])));
      if (rating >= 2) factor = max1(factor);
      nextS = mul(s,factor);
    } else if (rating === 1) {
      let failure = mul(w[11],pow(d,neg(w[12])));
      failure = mul(failure,sub(pow(add(s,c(1)),w[13]),c(1)));
      failure = mul(failure,exp(mul(w[14],sub(c(1),r))));
      const floor = div(s,exp(mul(w[17],w[18])));
      nextS = failure.v <= floor.v ? failure : floor;
    } else {
      const hardPenalty = rating === 2 ? w[15] : c(1);
      const easyBonus = rating === 4 ? w[16] : c(1);
      let growth = exp(w[8]);
      growth = mul(growth,sub(c(11),d));
      growth = mul(growth,pow(s,neg(w[9])));
      growth = mul(growth,sub(exp(mul(sub(c(1),r),w[10])),c(1)));
      growth = mul(growth,hardPenalty); growth = mul(growth,easyBonus);
      nextS = mul(s,add(growth,c(1)));
    }
    const deltaD = mul(neg(w[6]),c(rating-3));
    const damping = div(mul(sub(c(10),d),deltaD),c(9));
    const rawD = add(d,damping);
    const initialEasyRaw = add(sub(w[4],exp(mul(w[5],c(3)))),c(1));
    const nextD = clamp(add(mul(w[7],sub(initialEasyRaw,rawD)),rawD),D_MIN,D_MAX);
    return { s: clamp(nextS,S_MIN,S_MAX), d: nextD };
  }
  function dualWeights(values) { return values.map((value,index)=>param(value,index)); }
  function reviewLossAndGradient(reviews, targetWeights, weights) {
    let state = null, loss = 0;
    const grad = new Float64Array(N);
    for (let i=0;i<reviews.length;i++) {
      const review = reviews[i];
      if (i > 0 && targetWeights[i] > 0 && state) {
        const s = clamp(state.s,S_MIN,S_MAX);
        const r = clamp(curve(weights,s,review.delta).v,1e-7,1-1e-7);
        // Recreate the differentiable curve (the clamp acts as a hard stop).
        let rd = curve(weights,s,review.delta);
        if (rd.v <= 1e-7 || rd.v >= 1-1e-7) rd = c(r);
        const label = review.rating > 1 ? 1 : 0;
        let itemLoss = mul(add(mul(c(label),log(rd)),mul(c(1-label),log(sub(c(1),rd)))),c(-targetWeights[i]));
        loss += itemLoss.v;
        for (let j=0;j<N;j++) grad[j] += itemLoss.g[j];
      }
      state = stepState(state, review.rating, review.delta, weights);
    }
    return { loss, grad };
  }
  function prepareItems(reviewLogs, options = {}) {
    const ignoreBefore = Number(options.ignoreBefore) || 0;
    const grouped = new Map();
    for (const log of (Array.isArray(reviewLogs) ? reviewLogs : [])) {
      if (!log || log.k === 'w' || ![1,2,3,4].includes(Number(log.g)) || (ignoreBefore && Number(log.t ?? log.reviewedAt ?? 0) < ignoreBefore)) continue;
      const id = String(log.c ?? log.cardId ?? '');
      if (!id) continue;
      if (!grouped.has(id)) grouped.set(id, []);
      grouped.get(id).push(log);
    }
    const cards = [];
    for (const [id, raw] of grouped) {
      raw.sort((a,b)=>Number(a.t||a.reviewedAt||0)-Number(b.t||b.reviewedAt||0));
      if (raw.length < 2) continue;
      const reviews = raw.map((entry,index) => ({
        rating: Number(entry.g ?? entry.grade),
        delta: index === 0 ? 0 : Math.max(0,Math.floor(Number.isFinite(Number(entry.e ?? entry.elapsedDays)) ? Number(entry.e ?? entry.elapsedDays) : 0)),
        t: Number(entry.t ?? entry.reviewedAt ?? 0)
      }));
      if (reviews.some(item=>!Number.isInteger(item.rating)||item.rating<1||item.rating>4)) continue;
      const rows=[];
      for(let j=1;j<reviews.length;j++) {
        const prefix=reviews.slice(0,j+1);
        const longCount=prefix.filter(item=>item.delta>0).length;
        if(longCount<1 || reviews[j].delta<=0)continue;
        rows.push({id, firstRating:reviews[0].rating, delta:prefix.find(item=>item.delta>0).delta, currentDelta:reviews[j].delta, rating:reviews[j].rating, timestamp:reviews[j].t, reviewIndex:j, longCount});
      }
      if(rows.length) cards.push({id,reviews,rows});
    }
    return cards;
  }
  function outlierFilter(cards) {
    const initRows=[];
    for(const card of cards)for(const row of card.rows)if(row.longCount===1)initRows.push({...row,cardRef:card});
    const groups=new Map();
    for(const row of initRows){const key=`${row.firstRating}:${row.currentDelta}`;if(!groups.has(row.firstRating))groups.set(row.firstRating,new Map());const group=groups.get(row.firstRating);if(!group.has(row.currentDelta))group.set(row.currentDelta,[]);group.get(row.currentDelta).push(row);}
    const removed=new Set(), keptInit=[];
    for(const [rating, deltaGroups] of groups){
      const sub=[...deltaGroups.entries()].sort((a,b)=>b[1].length-a[1].length||b[0]-a[0]);
      const total=sub.reduce((sum,item)=>sum+item[1].length,0), threshold=Math.max(20,Math.floor(total/20));let removedCount=0;
      for(const [delta, items] of [...sub].reverse()){
        if(removedCount+items.length>=threshold){
          if(items.length>=6&&delta<=(rating!==4?100:365))keptInit.push(...items);
          else removed.add(`${rating}:${delta}`);
        }else{removedCount+=items.length;removed.add(`${rating}:${delta}`);}
      }
    }
    const trainingRows=[];
    for(const card of cards){
      card.targetWeights=new Array(card.reviews.length).fill(0);
      for(const row of card.rows){
        if(!removed.has(`${row.firstRating}:${row.delta}`))trainingRows.push({...row,cardRef:card});
      }
    }
    trainingRows.sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id)||a.reviewIndex-b.reviewIndex);
    const length=Math.max(1,trainingRows.length-1);
    trainingRows.forEach((row,index)=>{row.weight=0.25+0.75*Math.pow(index/length,3);row.cardRef.targetWeights[row.reviewIndex]=row.weight;});
    const initKept=keptInit.filter(row=>!removed.has(`${row.firstRating}:${row.delta}`));
    return {trainingRows,initKept,removedCount:removed.size};
  }
  function initStability(items, averageRecall) {
    const groups=new Map(), counts=new Map();
    for(const row of items){
      if(!groups.has(row.firstRating))groups.set(row.firstRating,new Map());
      const inner=groups.get(row.firstRating);
      if(!inner.has(row.delta))inner.set(row.delta,{sum:0,count:0});
      const cell=inner.get(row.delta);cell.sum += row.rating>1?1:0;cell.count++;
      counts.set(row.firstRating,(counts.get(row.firstRating)||0)+1);
    }
    const found=new Map();
    for(const [rating,inner] of groups){
      const data=[...inner.entries()].sort((a,b)=>a[0]-b[0]).map(([dt,cell])=>({dt,recall:(cell.sum/cell.count*cell.count+averageRecall)/(cell.count+1),count:cell.count}));
      const defaultS=DEFAULT[rating-1];
      const loss=s=>data.reduce((sum,d)=>{const decay=-DEFAULT[20],factor=Math.pow(0.9,1/decay)-1;const pred=Math.pow(1+d.dt/s*factor,decay);const p=Math.min(1-1e-12,Math.max(1e-12,pred));return sum-(d.recall*Math.log(p)+(1-d.recall)*Math.log(1-p))*d.count;},0)+Math.abs(s-defaultS)/16;
      let low=0.001, high=100;
      for(let i=0;i<100;i++){const m1=low+(high-low)/3,m2=high-(high-low)/3;if(loss(m1)<loss(m2))high=m2;else low=m1;}
      found.set(rating,(high+low)/2);
    }
    return smoothAndFill(found,counts);
  }
  function smoothAndFill(found, counts) {
    const values=[null,found.get(1),found.get(2),found.get(3),found.get(4)];
    for(const [small,big] of [[1,2],[2,3],[3,4],[1,3],[2,4],[1,4]]){
      if(values[small]!=null&&values[big]!=null&&values[small]>values[big]){
        if((counts.get(small)||0)>(counts.get(big)||0))values[big]=values[small];else values[small]=values[big];
      }
    }
    const known=[1,2,3,4].filter(r=>values[r]!=null), n=known.length;
    if(n===0)return [...DEFAULT.slice(0,4)];
    if(n===1){const factor=values[known[0]]/DEFAULT[known[0]-1];return DEFAULT.slice(0,4).map(v=>Math.max(S_MIN,Math.min(100,v*factor))).sort((a,b)=>a-b);}
    if(n===2){
      if(values[1]==null&&values[2]==null&&values[3]!=null&&values[4]!=null){values[2]=Math.pow(values[3],1/(1-.54))*Math.pow(values[4],1-1/(1-.54));values[1]=Math.pow(values[2],1/.41)*Math.pow(values[3],1-1/.41);}
      else if(values[1]==null&&values[2]!=null&&values[3]==null&&values[4]!=null){values[3]=Math.pow(values[2],1-.54)*Math.pow(values[4],.54);values[1]=Math.pow(values[2],1/.41)*Math.pow(values[3],1-1/.41);}
      else if(values[1]==null&&values[2]!=null&&values[3]!=null&&values[4]==null){values[4]=Math.pow(values[2],1-1/.54)*Math.pow(values[3],1/.54);values[1]=Math.pow(values[2],1/.41)*Math.pow(values[3],1-1/.41);}
      else if(values[1]!=null&&values[2]==null&&values[3]==null&&values[4]!=null){const den=.41*(1-.54)+.54;values[2]=Math.pow(values[1],.41/den)*Math.pow(values[4],1-.41/den);values[3]=Math.pow(values[1],1-.54/den)*Math.pow(values[4],.54/den);}
      else if(values[1]!=null&&values[2]==null&&values[3]!=null&&values[4]==null){values[2]=Math.pow(values[1],.41)*Math.pow(values[3],1-.41);values[4]=Math.pow(values[2],1-1/.54)*Math.pow(values[3],1/.54);}
      else if(values[1]!=null&&values[2]!=null&&values[3]==null&&values[4]==null){values[3]=Math.pow(values[1],1-1/(1-.41))*Math.pow(values[2],1/(1-.41));values[4]=Math.pow(values[2],1-1/.54)*Math.pow(values[3],1/.54);}
    }
    if(n===3){
      if(values[1]==null){values[1]=Math.pow(values[2],1/.41)*Math.pow(values[3],1-1/.41);}
      else if(values[2]==null){values[2]=Math.pow(values[1],.41)*Math.pow(values[3],1-.41);}
      else if(values[3]==null){values[3]=Math.pow(values[2],1-.54)*Math.pow(values[4],.54);}
      else if(values[4]==null){values[4]=Math.pow(values[2],1-1/.54)*Math.pow(values[3],1/.54);}
    }
    return [1,2,3,4].map(r=>Math.max(S_MIN,Math.min(100,values[r]??DEFAULT[r-1])));
  }
  function clipParameters(w, numRelearningSteps=1, enableShortTerm=true) {
    const ceiling = numRelearningSteps>1 ? Math.min(2,Math.max(0.01,Math.sqrt(Math.max(0.01,-(Math.log(w[11]) + Math.log(Math.pow(2,w[13])-1) + w[14]*0.3)/numRelearningSteps)))) : 2;
    const bounds=[[.001,100],[.001,100],[.001,100],[.001,100],[1,10],[.001,4],[.001,4],[.001,.75],[0,4.5],[.001,.8],[.001,3.5],[.001,5],[.001,.25],[.001,.9],[0,4],[0,1],[1,6],[0,ceiling],[0,ceiling],[enableShortTerm?.01:0,.8],[.1,.8]];
    return w.map((v,i)=>Math.min(bounds[i][1],Math.max(bounds[i][0],v)));
  }
  function splitBatches(cards, maxPredictions=512) {
    const eligible=cards.filter(card=>card.targetWeights.some(x=>x>0)).map(card => {
      if (card.reviews.length <= 256) return card;
      return { ...card, reviews: card.reviews.slice(0, 256), targetWeights: card.targetWeights.slice(0, 256) };
    }).filter(card=>card.targetWeights.some(x=>x>0)).sort((a,b)=>a.reviews.length-b.reviews.length);
    const batches=[];let current=[], count=0;
    for(const card of eligible){const predictions=card.targetWeights.filter(x=>x>0).length;if(current.length&&count+predictions>maxPredictions){batches.push(current);current=[];count=0;}current.push(card);count+=predictions;}
    if(current.length)batches.push(current);return batches;
  }
  function batchGradient(cards, values) {
    const w=dualWeights(values);const grad=new Float64Array(N);let loss=0,count=0;
    for(const card of cards){const item=reviewLossAndGradient(card.reviews,card.targetWeights,w);loss+=item.loss;count+=card.targetWeights.filter(x=>x>0).length;for(let i=0;i<N;i++)grad[i]+=item.grad[i];}
    return {loss,grad,count};
  }
  function evaluate(cards, values) {
    let loss=0;const w=dualWeights(values);
    for(const card of cards)loss+=reviewLossAndGradient(card.reviews,card.targetWeights,w).loss;
    return loss;
  }
  function seededShuffle(input, seed=2023) {
    let state=seed>>>0;const out=input.slice();
    const next=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
    for(let i=out.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;
  }
  function train(cards, initial, progress, numRelearningSteps = 1) {
    const batches=splitBatches(cards,512);if(!batches.length)return initial.slice();
    const total=batches.reduce((n,b)=>n+b.reduce((s,card)=>s+card.targetWeights.filter(x=>x>0).length,0),0);
    const iterations=(Math.floor(total/512)+1)*5;let step=0;
    let w=initial.slice(),m=new Array(N).fill(0),v=new Array(N).fill(0),adamT=0;
    for(let epoch=0;epoch<5;epoch++){
      for(const batch of seededShuffle(batches,2023+epoch)){
        const {grad,count}=batchGradient(batch,w);const scale=count/Math.max(1,total);
        for(let i=0;i<N;i++)grad[i]+=2*(w[i]-initial[i])/(STDDEV[i]*STDDEV[i])*scale;
        adamT++;const b1=1-Math.pow(.9,adamT),b2=1-Math.pow(.999,adamT);
        const lr=.04*.5*(1+Math.cos(Math.PI*(step/Math.max(1,iterations))));
        for(let i=0;i<N;i++){m[i]=.9*m[i]+.1*grad[i];v[i]=.999*v[i]+.001*grad[i]*grad[i];const mh=m[i]/b1,vh=v[i]/b2;w[i]=Math.fround(w[i]-lr*mh/(Math.sqrt(vh)+1e-8));}
        w=clipParameters(w,numRelearningSteps,true);step++;
      }
      if(progress)progress({epoch:epoch+1,epochs:5,progress:(epoch+1)/5});
    }
    return w;
  }
  function summarize(reviewLogs, options = {}) {
    const cards=prepareItems(reviewLogs, options), filtered=outlierFilter(cards);
    const n=filtered.trainingRows.length;
    const uniqueCards=new Set(filtered.trainingRows.map(row=>row.id)).size;
    const totalUsable=cards.reduce((sum,card)=>sum+card.rows.length,0);
    return {cards:cards.length,uniqueCards,trainingObservations:n,initializationObservations:filtered.initKept.length,rawObservations:totalUsable,canOptimize:n>0};
  }
  function optimize(reviewLogs, options={}) {
    const cards=prepareItems(reviewLogs, options), filtered=outlierFilter(cards);
    const rows=filtered.trainingRows, initItems=filtered.initKept;
    const averageRecall=rows.length?rows.reduce((s,row)=>s+(row.rating>1?1:0),0)/rows.length:0;
    if(rows.length<8 || !initItems.length) return {status:'insufficient-data',weights:DEFAULT.slice(),observations:rows.length,initializationObservations:initItems.length,detail:'Au moins 8 observations FSRS exploitables et un groupe de calibration de la première révision sont nécessaires.'};
    const s0=initStability(initItems,averageRecall);
    const numRelearningSteps = Math.max(1, Math.min(4, Math.trunc(Number(options.numRelearningSteps) || 1)));
    let initial=clipParameters(s0.concat(DEFAULT.slice(4)),numRelearningSteps,true);
    if(rows.length===initItems.length || rows.length<64) {
      return {status:'initial-stability-only',weights:initial.map(f32),observations:rows.length,initializationObservations:initItems.length,detail:'Méthode FSRS-RS : seules les quatre stabilités initiales sont personnalisées pour ce volume de données.'};
    }
    const before=evaluate(cards.filter(card=>card.targetWeights.some(x=>x>0)),initial);
    const full=train(cards,initial,options.onProgress,numRelearningSteps);
    // Smooth the first four values using the calibrated count data, as FSRS-RS does.
    const countMap=new Map();for(const row of initItems)countMap.set(row.firstRating,(countMap.get(row.firstRating)||0)+1);
    const firstFound=new Map();for(let i=1;i<=4;i++)if(countMap.has(i))firstFound.set(i,full[i-1]);
    full.splice(0,4,...smoothAndFill(firstFound,countMap));
    const after=evaluate(cards.filter(card=>card.targetWeights.some(x=>x>0)),full);
    if(!full.every(Number.isFinite)||!Number.isFinite(after))return {status:'failed',weights:initial,observations:rows.length,initializationObservations:initItems.length,detail:'Le calcul a produit des paramètres non finis.'};
    if(after>before*1.05) return {status:'initial-stability-only',weights:initial.map(f32),observations:rows.length,initializationObservations:initItems.length,detail:'La perte ne s’améliore pas suffisamment ; les paramètres complets sont rejetés par sécurité.'};
    return {status:'full',weights:clipParameters(full,numRelearningSteps,true).map(f32),observations:rows.length,initializationObservations:initItems.length,lossBefore:before,lossAfter:after,detail:'Entraînement FSRS-6 local : BCE pondérée, gradients à travers les états, Adam, régularisation L2 et bornes de paramètres.'};
  }
  return Object.freeze({DEFAULT_WEIGHTS:Object.freeze(DEFAULT.slice()),prepareItems,summarize,optimize,clipParameters,initStability,smoothAndFill});
});
